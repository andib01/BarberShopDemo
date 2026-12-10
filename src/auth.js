import { config } from './config.js'
import { createClient } from './github.js'
import { h, clear } from './util.js'

const DEVICE_KEY = 'flash-cut-admin-device-key'

export function getDeviceKey() {
  try {
    return localStorage.getItem(DEVICE_KEY) || ''
  } catch {
    return ''
  }
}

export function setDeviceKey(token) {
  try {
    localStorage.setItem(DEVICE_KEY, token)
  } catch {}
}

export function forgetDevice() {
  try {
    localStorage.removeItem(DEVICE_KEY)
  } catch {}
}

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

export function renderSetup(app, { reason = 'first', onSuccess }) {
  clear(app)
  const intro = {
    first: 'Ovaj uređaj još nije povezan sa sajtom. Povezivanje se radi samo jednom po uređaju.',
    expired: 'Ključ na ovom uređaju više ne važi (opozvan je ili ga je GitHub obrisao). Napravite novi ključ.'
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
  const submit = h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'submit' }, 'Poveži ovaj uređaj')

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
    h('li', {}, 'Token name: naziv uređaja, npr. „Telefon Ana”. Expiration: „No expiration”.'),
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
    h('li', {}, 'Kliknite „Generate token”, kopirajte ga i nalepite ispod. Zatim se odjavite sa GitHub-a.')
  )

  const form = h(
    'form',
    { class: 'login-card setup-card' },
    h('span', { class: 'login-mark' }, 'F'),
    h('h1', {}, reason === 'first' ? 'Povezivanje uređaja' : 'Novi ključ'),
    h('p', { class: 'login-note' }, intro),
    steps,
    field('Ključ (token) sa GitHub-a', tokenInput, 'Ključ ostaje samo na ovom uređaju.'),
    error,
    submit
  )

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    error.textContent = ''
    const token = tokenInput.value.trim()
    if (!token) {
      error.textContent = 'Nalepite ključ sa GitHub-a.'
      return
    }
    const done = busy(submit, 'Povezujem…')
    try {
      await createClient(token).checkAccess()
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
