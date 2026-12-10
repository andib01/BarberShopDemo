import { loadPublicContent } from './store.js'
import { renderSite } from './site.js'
import { seed } from './seed.js'
import { phoneToIntl } from './util.js'

const params = new URLSearchParams(window.location.search)
const isPreview = params.has('preview')

if (isPreview) {
  renderSite(seed, { preview: true })
  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return
    const data = event.data
    if (!data || data.type !== 'preview-content' || !data.content) return
    renderSite(data.content, { preview: true })
  })
  window.parent?.postMessage({ type: 'preview-ready' }, window.location.origin)
} else {
  start()
}

async function start() {
  const content = await loadPublicContent()
  if (!content) return
  renderSite(content)
  updateSchema(content)
}

// Structured data

const DAY_CODES = {
  ponedeljak: 'Mo',
  utorak: 'Tu',
  sreda: 'We',
  cetvrtak: 'Th',
  petak: 'Fr',
  subota: 'Sa',
  nedelja: 'Su'
}

function dayCode(text) {
  const key = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
  return DAY_CODES[key] || ''
}

function openingHours(hours) {
  const result = []
  for (const row of hours) {
    const time = String(row.time || '').match(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/)
    if (!time) continue
    const days = String(row.day || '')
      .split(/\s*[-–—]\s*/)
      .map(dayCode)
    if (!days.length || days.some((d) => !d) || days.length > 2) continue
    const pad = (n) => String(n).padStart(2, '0')
    result.push(`${days.join('-')} ${pad(time[1])}:${time[2]}-${pad(time[3])}:${time[4]}`)
  }
  return result
}

function updateSchema(content) {
  const id = 'salon-schema'
  document.getElementById(id)?.remove()
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: content.salon.name,
    description: content.salon.tagline,
    url: new URL('./', window.location.href).href,
    image: new URL(content.heroImage, window.location.href).href,
    telephone: phoneToIntl(content.contact.mobilni) || phoneToIntl(content.contact.fiksni) || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: content.contact.address,
      addressCountry: 'RS'
    },
    openingHours: openingHours(content.hours)
  }
  const script = document.createElement('script')
  script.id = id
  script.type = 'application/ld+json'
  script.textContent = JSON.stringify(schema)
  document.head.append(script)
}
