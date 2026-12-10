import { formatPrice, phoneToIntl } from './util.js'

const DAYS = [
  ['ponedeljak', 'Monday'],
  ['utorak', 'Tuesday'],
  ['sreda', 'Wednesday'],
  ['cetvrtak', 'Thursday'],
  ['petak', 'Friday'],
  ['subota', 'Saturday'],
  ['nedelja', 'Sunday']
]

const OG_IMAGE = { path: 'images/og-image.jpg', width: 1200, height: 630 }

function plain(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'dj')
    .trim()
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function absolute(path, siteUrl) {
  try {
    return new URL(path, siteUrl).href
  } catch {
    return siteUrl
  }
}

function clip(text, max) {
  const value = String(text).replace(/\s+/g, ' ').trim()
  if (value.length <= max) return value
  const cut = value.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[\s,.;:–—-]+$/, '')}…`
}

export function splitAddress(address) {
  const parts = String(address || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  const last = parts.length > 1 ? parts[parts.length - 1] : ''
  const postalCode = (last.match(/\b\d{5}\b/) || [''])[0]
  const city = last.replace(/\b\d{5}\b/, '').replace(/\s+/g, ' ').trim()
  const street = parts.length > 1 ? parts.slice(0, -1).join(', ') : parts[0] || ''
  return { street, city, postalCode }
}

export function cityFrom(address) {
  return splitAddress(address).city
}

export function geoFrom(url) {
  const text = String(url || '')
  const match = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) || text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  if (!match) return null
  const lat = Number(match[1])
  const lng = Number(match[2])
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
}

function mainPhone(content) {
  return String(content.contact.fiksni || '').trim() || String(content.contact.mobilni || '').trim()
}

function priceNumber(price) {
  const text = String(price || '').trim()
  if (!/^[\d\s.,]+$/.test(text)) return null
  const value = Number(text.replace(/[\s.]/g, '').replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : null
}

export function pageTitle(content) {
  const name = content.salon.name || 'Frizerski salon'
  const kicker = String(content.salon.kicker || '').trim()
  const city = cityFrom(content.contact.address)
  const parts = [kicker]
  if (city && !plain(kicker).includes(plain(city))) parts.push(city)
  const tail = parts.filter(Boolean).join(', ')
  return clip(tail ? `${name} — ${tail}` : name, 65)
}

export function pageDescription(content) {
  const name = content.salon.name
  const kicker = String(content.salon.kicker || '').trim()
  const services = content.services
    .map((s) => String(s.name || '').trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n))
  const phone = mainPhone(content)
  const sentences = [
    [name, kicker ? kicker.charAt(0).toLowerCase() + kicker.slice(1) : ''].filter(Boolean).join(', ') +
      (content.contact.address ? ` — ${content.contact.address}.` : '.'),
    services.length ? `${services.join(', ')}.` : '',
    phone ? `Zakažite termin: ${phone}.` : ''
  ]
  return clip(sentences.filter(Boolean).join(' '), 160)
}

function openingHours(hours) {
  const groups = new Map()
  for (const row of hours) {
    const time = String(row.time || '').match(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/)
    if (!time) continue
    const ends = String(row.day || '')
      .split(/\s*[-–—]\s*/)
      .map((d) => DAYS.findIndex(([key]) => key === plain(d)))
    if (!ends.length || ends.length > 2 || ends.some((i) => i < 0)) continue
    const [from, to = from] = ends
    const days = []
    for (let i = from; ; i = (i + 1) % 7) {
      days.push(DAYS[i][1])
      if (i === to || days.length === 7) break
    }
    const pad = (n) => String(n).padStart(2, '0')
    const opens = `${pad(time[1])}:${time[2]}`
    const closes = `${pad(time[3])}:${time[4]}`
    const key = `${opens}-${closes}`
    if (!groups.has(key)) groups.set(key, { opens, closes, days: [] })
    for (const day of days) if (!groups.get(key).days.includes(day)) groups.get(key).days.push(day)
  }
  return [...groups.values()].map((g) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: g.days,
    opens: g.opens,
    closes: g.closes
  }))
}

export function structuredData(content, siteUrl) {
  const { street, city, postalCode } = splitAddress(content.contact.address)
  const geo = geoFrom(content.contact.mapUrl)
  const prices = content.services.map((s) => priceNumber(s.price)).filter((p) => p !== null)
  const phones = [content.contact.fiksni, content.contact.mobilni].map(phoneToIntl).filter(Boolean)
  const sameAs = [content.social.instagram, content.social.facebook].filter((u) => /^https?:\/\//i.test(u || ''))
  const offers = content.services
    .filter((s) => String(s.name || '').trim())
    .map((s) => {
      const offer = { '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name.trim() } }
      const price = priceNumber(s.price)
      if (price !== null) {
        offer.price = String(price)
        offer.priceCurrency = 'RSD'
      }
      return offer
    })

  const data = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    '@id': `${siteUrl}#salon`,
    name: content.salon.name,
    description: pageDescription(content),
    slogan: content.salon.tagline || undefined,
    url: siteUrl,
    image: [absolute(content.heroImage, siteUrl), absolute(OG_IMAGE.path, siteUrl)],
    logo: absolute('images/logo.webp', siteUrl),
    telephone: phones[0],
    address: {
      '@type': 'PostalAddress',
      streetAddress: street || undefined,
      addressLocality: city || undefined,
      postalCode: postalCode || undefined,
      addressCountry: 'RS'
    },
    geo: geo ? { '@type': 'GeoCoordinates', latitude: geo.lat, longitude: geo.lng } : undefined,
    hasMap: content.contact.mapUrl || undefined,
    areaServed: city ? { '@type': 'City', name: city } : undefined,
    openingHoursSpecification: openingHours(content.hours),
    priceRange: prices.length ? `${Math.min(...prices)}–${Math.max(...prices)} RSD` : undefined,
    currenciesAccepted: 'RSD',
    sameAs: sameAs.length ? sameAs : undefined,
    hasOfferCatalog: offers.length
      ? { '@type': 'OfferCatalog', name: 'Cenovnik', itemListElement: offers }
      : undefined
  }
  return JSON.parse(JSON.stringify(data))
}

export function headTags(content, siteUrl) {
  const title = pageTitle(content)
  const description = pageDescription(content)
  const ogImage = absolute(OG_IMAGE.path, siteUrl)
  const json = JSON.stringify(structuredData(content, siteUrl)).replace(/</g, '\\u003c')
  const meta = (attr, key, value) => `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`
  return [
    `<title>${escapeHtml(title)}</title>`,
    meta('name', 'description', description),
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    `<link rel="canonical" href="${escapeHtml(siteUrl)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'sr_RS'),
    meta('property', 'og:site_name', content.salon.name),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', siteUrl),
    meta('property', 'og:image', ogImage),
    meta('property', 'og:image:width', String(OG_IMAGE.width)),
    meta('property', 'og:image:height', String(OG_IMAGE.height)),
    meta('property', 'og:image:alt', `${content.salon.name} — ${content.contact.address}`),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', ogImage),
    `<link rel="preload" as="image" href="${escapeHtml(content.heroImage)}" fetchpriority="high" />`,
    `<script type="application/ld+json">${json}</script>`
  ].join('\n    ')
}

export function staticBody(content) {
  const e = escapeHtml
  const phones = [
    ['Fiksni', content.contact.fiksni],
    ['Mobilni', content.contact.mobilni]
  ].filter(([, n]) => phoneToIntl(n))
  const services = content.services.filter((s) => String(s.name || '').trim())
  const lines = [
    '<div class="static-fallback">',
    '  <img src="images/logo.webp" alt="" width="96" height="96" />',
    `  <h1>${e(content.salon.name)}</h1>`,
    content.salon.kicker ? `  <p class="static-kicker">${e(content.salon.kicker)}</p>` : '',
    content.salon.tagline ? `  <p>${e(content.salon.tagline)}</p>` : '',
    content.contact.address ? `  <p>${e(content.contact.address)}</p>` : '',
    ...phones.map(([label, n], i) =>
      i === 0
        ? `  <p><a class="btn btn-primary" href="tel:${e(phoneToIntl(n))}">Pozovi: ${e(n)}</a></p>`
        : `  <p><a href="tel:${e(phoneToIntl(n))}">${label}: ${e(n)}</a></p>`
    ),
    services.length ? '  <h2>Cenovnik</h2>' : '',
    services.length
      ? `  <ul>${services.map((s) => `<li>${e(s.name)}${s.price ? ` — ${e(formatPrice(s.price))}` : ''}</li>`).join('')}</ul>`
      : '',
    content.hours.length ? '  <h2>Radno vreme</h2>' : '',
    content.hours.length
      ? `  <ul>${content.hours.map((r) => `<li>${e(r.day)}: ${e(r.time)}</li>`).join('')}</ul>`
      : '',
    '</div>'
  ]
  return lines.filter(Boolean).join('\n        ')
}

export function renderIndex(template, content, siteUrl) {
  const head = /(<!--seo-->)[\s\S]*?(<!--\/seo-->)/
  const body = /(<!--static-->)[\s\S]*?(<!--\/static-->)/
  if (!head.test(template) || !body.test(template)) return null
  return template
    .replace(head, (_, a, b) => `${a}\n    ${headTags(content, siteUrl)}\n    ${b}`)
    .replace(body, (_, a, b) => `${a}\n        ${staticBody(content)}\n        ${b}`)
}

export function renderSitemap(siteUrl, date = new Date()) {
  const day = date.toISOString().slice(0, 10)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${escapeHtml(siteUrl)}</loc><lastmod>${day}</lastmod></url>`,
    '</urlset>',
    ''
  ].join('\n')
}
