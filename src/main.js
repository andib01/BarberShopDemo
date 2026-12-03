import './style.css'
import { loadContent } from './store.js'
import { renderSite } from './site.js'
import { seed } from './seed.js'
import { config } from './config.js'

const params = new URLSearchParams(window.location.search)
const isPreview = params.has('preview')

if (isPreview) {
  // The admin panel sends an unsaved draft here for a true live preview.
  renderSite(seed, { preview: true })
  window.addEventListener('message', (event) => {
    const data = event.data
    if (!data || data.type !== 'preview-content' || !data.content) return
    renderSite(data.content, { preview: true })
    updateSchema(data.content)
  })
  window.parent?.postMessage({ type: 'preview-ready' }, '*')
} else {
  start()
}

async function start() {
  const content = await loadContent()
  renderSite(content)
  updateSchema(content)

  // If the admin saves in another tab, refresh the public page automatically.
  window.addEventListener('storage', async (event) => {
    if (event.key !== config.storageKey) return
    const fresh = await loadContent()
    renderSite(fresh)
    updateSchema(fresh)
  })
}

function updateSchema(content) {
  const id = 'salon-schema'
  document.getElementById(id)?.remove()
  if (isPreview) return
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: content.salon.name,
    description: content.salon.tagline,
    image: new URL(content.heroImage, window.location.href).href,
    telephone: content.contact.phone,
    email: content.contact.email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: content.contact.address,
      addressCountry: 'RS'
    },
    priceRange: '$$',
    openingHours: content.hours.map((row) => `${row.day} ${row.time}`)
  }
  const script = document.createElement('script')
  script.id = id
  script.type = 'application/ld+json'
  script.textContent = JSON.stringify(schema)
  document.head.append(script)
}
