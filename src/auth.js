import { config } from './config.js'
import { createClient, bytesToBase64, base64ToBytes } from './github.js'
import { h, clear } from './util.js'

const ITERATIONS = 600000
const SESSION_KEY = 'flash-cut-admin-session-v2'

// Crypto

async function deriveKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptToken(token, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, ITERATIONS)
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token))
  return {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    cipher: 'AES-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(data)),
    created: new Date().toISOString()
  }
}

export async function decryptToken(keyFile, password) {
  try {
    const key = await deriveKey(password, base64ToBytes(keyFile.salt), keyFile.iterations || ITERATIONS)
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(keyFile.iv) },
      key,
      base64ToBytes(keyFile.data)
    )
    return new TextDecoder().decode(plain)
  } catch {
    return null
  }
}

export async function storeKey(client, password, baseSha) {
  const keyFile = await encryptToken(client.token, password)
  return client.commit({
    baseSha,
    message: 'Admin: nova lozinka',
    files: [{ path: config.keyPath, text: `${JSON.stringify(keyFile, null, 2)}\n` }]
  })
}

export function passwordProblem(password, repeat) {
  if (password.length < config.minPasswordLength) {
    return `Lozinka mora imati bar ${config.minPasswordLength} znakova. Najlakše: nekoliko reči, npr. „makaze-plava-kafa-2025”.`
  }
  if (repeat !== undefined && password !== repeat) return 'Lozinke se ne poklapaju.'
  return ''
}

// Session

export function getSessionToken() {
  return sessionStorage.getItem(SESSION_KEY) || ''
}

export function setSessionToken(token) {
  sessionStorage.setItem(SESSION_KEY, token)
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY)
}

export async function fetchKeyFile() {
  try {
    const res = await fetch(config.keyPath, { cache: 'no-cache' })
    if (!res.ok) return null
    const file = await res.json()
    return file && file.data && file.salt && file.iv ? file : null
  } catch {
    return null
  }
}

// Screens

function field(label, input, hint) {
  return h(
    'label',
    { class: 'a-field' },
    h('span', { class: 'a-label' }, label),
    input,
    hint ? h('small', { class: 'a-hint' }, hint) : null
  )
}

function busy(button, text) {
  const original = button.textContent
  button.disabled = true
  button.textContent = text
  return () => {
    button.disabled = false
    button.textContent = original
  }
}

export function renderLogin(app, { keyFile, onSuccess, onSetup, notice = '' }) {
  clear(app)
  const error = h('p', { class: 'login-error', role: 'alert' }, notice)
  const password = h('input', {
    type: 'password',
    name: 'password',
    autocomplete: 'current-password',
    required: true,
    autofocus: true
  })
  const submit = h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'submit' }, 'Uđi')

  const form = h(
    'form',
    { class: 'login-card' },
    h('span', { class: 'login-mark' }, 'F'),
    h('h1', {}, 'Dobrodošli nazad'),
    h('p', { class: 'login-note' }, 'Unesite lozinku da biste otvorili administraciju.'),
    field('Lozinka', password),
    error,
    submit,
    h(
      'button',
      { class: 'login-link', type: 'button', onclick: () => onSetup('forgot') },
      'Zaboravili ste lozinku?'
    )
  )

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.textContent = ''
    const done = busy(submit, 'Proveravam…')
    const token = await decryptToken(keyFile, password.value)
    done()
    if (!token) {
      error.textContent = 'Pogrešna lozinka. Pokušajte ponovo.'
      password.select()
      return
    }
    onSuccess(token)
  })

  app.append(h('div', { class: 'login-screen' }, form))
  password.focus()
}

export function renderSetup(app, { reason = 'first', onSuccess, onCancel }) {
  clear(app)
  const intro = {
    first: 'Prvo podešavanje: povežite administraciju sa sajtom. Ovo se radi samo jednom.',
    forgot: 'Nova lozinka: napravite novi ključ na GitHub-u i izaberite novu lozinku.',
    expired: 'Ključ za pristup više ne važi (GitHub briše ključeve koji se ne koriste godinu dana). Napravite novi ključ.'
  }[reason]

  const tokenUrl = 'https://github.com/settings/personal-access-tokens/new'
  const error = h('p', { class: 'login-error', role: 'alert' })
  const tokenInput = h('input', {
    type: 'password',
    name: 'token',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'github_pat_…',
    required: true
  })
  const pass1 = h('input', { type: 'password', autocomplete: 'new-password', required: true })
  const pass2 = h('input', { type: 'password', autocomplete: 'new-password', required: true })
  const submit = h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'submit' }, 'Sačuvaj i uđi')

  const steps = h(
    'ol',
    { class: 'setup-steps' },
    h(
      'li',
      {},
      'Otvorite ',
      h('a', { href: tokenUrl, target: '_blank', rel: 'noopener' }, 'GitHub → novi ključ'),
      ` i prijavite se na nalog salona (${config.owner}).`
    ),
    h('li', {}, 'Token name: upišite „Sajt admin”. Expiration: izaberite „No expiration”.'),
    h(
      'li',
      {},
      'Repository access: „Only select repositories” → izaberite ',
      h('strong', {}, config.repo),
      '.'
    ),
    h(
      'li',
      {},
      'Permissions → Repository permissions → ',
      h('strong', {}, 'Contents'),
      ' → „Read and write”.'
    ),
    h('li', {}, 'Kliknite „Generate token”, kopirajte ga i nalepite ispod.')
  )

  const form = h(
    'form',
    { class: 'login-card setup-card' },
    h('span', { class: 'login-mark' }, 'F'),
    h('h1', {}, reason === 'first' ? 'Podešavanje' : 'Novi ključ'),
    h('p', { class: 'login-note' }, intro),
    steps,
    field('Ključ (token) sa GitHub-a', tokenInput),
    field(
      'Nova lozinka za administraciju',
      pass1,
      `Bar ${config.minPasswordLength} znakova. Zapišite je na sigurno mesto.`
    ),
    field('Ponovite lozinku', pass2),
    error,
    submit,
    onCancel ? h('button', { class: 'login-link', type: 'button', onclick: onCancel }, 'Nazad na prijavu') : null
  )

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.textContent = ''
    const token = tokenInput.value.trim()
    const problem = passwordProblem(pass1.value, pass2.value)
    if (!token) {
      error.textContent = 'Nalepite ključ sa GitHub-a.'
      return
    }
    if (problem) {
      error.textContent = problem
      return
    }
    const done = busy(submit, 'Povezujem…')
    try {
      const client = createClient(token)
      await client.checkAccess()
      await storeKey(client, pass1.value)
      done()
      onSuccess(token)
    } catch (err) {
      done()
      error.textContent = err.message || 'Povezivanje nije uspelo.'
    }
  })

  app.append(h('div', { class: 'login-screen' }, form))
  tokenInput.focus()
}
