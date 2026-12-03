// Small DOM + formatting helpers shared by the public site and the admin area.

/** Create an element: h('div', { class: 'x' }, 'text', otherNode) */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue
    if (key === 'class') el.className = value
    else if (key === 'text') el.textContent = value
    else if (key === 'dataset') Object.assign(el.dataset, value)
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value)
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value)
    } else if (key === 'html') {
      el.innerHTML = value // only used with trusted, local SVG icons
    } else if (value === true) {
      el.setAttribute(key, '')
    } else {
      el.setAttribute(key, String(value))
    }
  }
  appendChildren(el, children)
  return el
}

function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue
    el.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild)
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

export function createId(prefix = 'id') {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${rand}`
}

/** Display a stored price string with the currency appended. */
export function formatPrice(price) {
  const text = String(price ?? '').trim()
  if (!text) return ''
  return /rsd|дин/i.test(text) ? text : `${text} RSD`
}

/** Turn a local Serbian number into an international one for links. */
export function phoneToIntl(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '')
  if (!digits) return ''
  if (digits.startsWith('+')) return digits
  if (digits.startsWith('00')) return `+${digits.slice(2)}`
  if (digits.startsWith('0')) return `+381${digits.slice(1)}`
  if (digits.startsWith('381')) return `+${digits}`
  return `+${digits}`
}

export function phoneToWa(phone) {
  return phoneToIntl(phone).replace(/\D/g, '')
}

/** Only allow harmless URL schemes in href attributes. */
export function safeUrl(url) {
  const value = String(url || '').trim()
  if (!value) return ''
  if (/^(https?:|mailto:|tel:|viber:|sms:)/i.test(value)) return value
  if (/^data:image\//i.test(value)) return value
  if (value.startsWith('/') || value.startsWith('./')) return value
  return '#'
}

export function isDirty(a, b) {
  return JSON.stringify(a) !== JSON.stringify(b)
}

export function debounce(fn, wait = 120) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), wait)
  }
}

export function todayISO() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
