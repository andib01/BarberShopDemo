import { seed } from './seed.js'
import { config } from './config.js'
import { clone, createId } from './util.js'
import { renderIndex, renderSitemap } from './seo.js'

const str = (value) => (value === null || value === undefined ? '' : String(value))
const obj = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {})

function list(value, fallback, mapItem) {
  if (!Array.isArray(value)) return clone(fallback)
  return value.filter((item) => item && typeof item === 'object').map(mapItem)
}

export function normalize(data) {
  const base = clone(seed)
  const d = obj(data)
  const booking = obj(d.booking)
  return {
    salon: { ...base.salon, ...obj(d.salon) },
    accent: str(d.accent) || base.accent,
    heroImage: str(d.heroImage) || base.heroImage,
    services: list(d.services, base.services, (s) => ({
      id: str(s.id) || createId('s'),
      name: str(s.name),
      description: str(s.description),
      price: str(s.price)
    })),
    gallery: list(d.gallery, base.gallery, (p) => ({
      id: str(p.id) || createId('p'),
      src: str(p.src),
      alt: str(p.alt)
    })).filter((p) => p.src),
    contact: { ...base.contact, ...obj(d.contact) },
    hours: list(d.hours, base.hours, (r) => ({
      id: str(r.id) || createId('h'),
      day: str(r.day),
      time: str(r.time)
    })),
    reviewsMeta: { ...base.reviewsMeta, ...obj(d.reviewsMeta) },
    reviews: list(d.reviews, base.reviews, (r) => ({
      id: str(r.id) || createId('r'),
      name: str(r.name),
      text: str(r.text)
    })),
    social: { ...base.social, ...obj(d.social) },
    booking: {
      note: 'note' in booking ? str(booking.note) : base.booking.note
    }
  }
}

export function serialize(content) {
  return `${JSON.stringify(content, null, 2)}\n`
}

// Public site

export async function loadPublicContent() {
  try {
    const res = await fetch(config.contentPath, { cache: 'no-cache' })
    if (!res.ok) throw new Error(`content.json: HTTP ${res.status}`)
    return normalize(await res.json())
  } catch (error) {
    console.error('Sadržaj sajta nije učitan.', error)
    return null
  }
}

// Admin

export async function loadContentForEdit(client) {
  const headSha = await client.headSha()
  const text = await client.readText(config.contentPath, headSha)
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }
  return { content: normalize(data), headSha }
}

async function seoFiles(client, content, baseSha) {
  try {
    const template = await client.readText('index.html', baseSha)
    const html = template ? renderIndex(template, content, config.siteUrl) : null
    if (!html) return []
    return [
      { path: 'index.html', text: html },
      { path: 'sitemap.xml', text: renderSitemap(config.siteUrl) }
    ]
  } catch (error) {
    console.error('SEO fajlovi nisu osveženi.', error)
    return []
  }
}

export async function saveContentToRepo(client, { baseSha, content, newImages = [], removePaths = [] }) {
  const stamp = new Date().toLocaleString('sr-RS')
  return client.commit({
    baseSha,
    message: `Izmene sa admin stranice (${stamp})`,
    files: [
      ...newImages.map(({ path, blob }) => ({ path, blob })),
      { path: config.contentPath, text: serialize(content) },
      ...(await seoFiles(client, content, baseSha)),
      ...removePaths.map((path) => ({ path, remove: true }))
    ]
  })
}

export function uploadedImagePaths(content) {
  const prefix = `${config.uploadDir}/`
  return [content.heroImage, ...content.gallery.map((p) => p.src)].filter(
    (src) => typeof src === 'string' && src.startsWith(prefix)
  )
}
