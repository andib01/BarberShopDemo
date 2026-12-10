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

function busy(button, text) {
  const original = button.textContent
  button.disabled = true
  button.textContent = text
  return () => {
    button.disabled = false
    button.textContent = original
  }
}

export function extractKey(text) {
  const match = String(text || '').match(/github_pat_[A-Za-z0-9_]+/)
  return match ? match[0] : ''
}

export async function verifyKey(token) {
  try {
    await createClient(token).checkAccess()
    return ''
  } catch (err) {
    if (err.kind === 'auth' || err.kind === 'notfound' || err.kind === 'forbidden') {
      return 'Ovaj link više ne radi. Javi se da ti pošalju novi.'
    }
    return err.message || 'Povezivanje nije uspelo. Pokušaj ponovo.'
  }
}

export function renderSetup(app, { reason = 'first', notice = '', onSuccess }) {
  clear(app)
  const intro =
    reason === 'expired'
      ? 'Ključ na ovom telefonu više ne važi. Javi se osobi koja ti je napravila sajt da ti pošalje novi link za povezivanje.'
      : 'Ovaj telefon još nije povezan sa sajtom. Javi se osobi koja ti je napravila sajt da ti pošalje link za povezivanje.'

  const error = h('p', { class: 'login-error', role: 'alert' }, notice)

  async function connect(token, button) {
    error.textContent = ''
    const done = busy(button, 'Povezujem…')
    const problem = await verifyKey(token)
    done()
    if (problem) {
      error.textContent = problem
      return
    }
    onSuccess(token)
  }

  const pasteBtn = h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'button' }, 'Nalepi link iz poruke')
  pasteBtn.addEventListener('click', async () => {
    let text = ''
    try {
      text = await navigator.clipboard.readText()
    } catch {
      error.textContent = 'Telefon nije dozvolio lepljenje. Dodirni ponovo i izaberi „Nalepi” (Paste).'
      return
    }
    const token = extractKey(text)
    if (!token) {
      error.textContent = 'Link nije pronađen. U poruci dugo pritisni link, izaberi „Kopiraj”, pa dodirni dugme ponovo.'
      return
    }
    connect(token, pasteBtn)
  })

  const card = h(
    'div',
    { class: 'login-card setup-card' },
    h('span', { class: 'login-mark' }, 'F'),
    h('h1', {}, 'Povezivanje telefona'),
    h('p', { class: 'login-note' }, intro),
    h(
      'p',
      { class: 'login-note' },
      'Kada dobiješ poruku sa linkom, samo ga dodirni. Ako si u aplikaciji sa početnog ekrana: u poruci dugo pritisni link → „Kopiraj”, pa ovde dodirni dugme.'
    ),
    pasteBtn,
    error
  )

  app.append(h('div', { class: 'login-screen' }, card))
}
