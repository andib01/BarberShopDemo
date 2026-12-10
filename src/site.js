import { h, clear, formatPrice, phoneToIntl, safeUrl } from './util.js'
import { applyAccent } from './accents.js'

const logoUrl = 'images/logo.webp'

const icon = {
  scissors: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.09 4.2 2 2 0 0 1 4.08 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  viber: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.48 2 3 5.05 3 10c0 2.8 1.2 5.07 3.2 6.5V21l3.1-1.7c.9.15 1.8.2 2.7.2 5.52 0 9-3.05 9-8s-3.48-8-9-8z"/><path d="M8.5 8.5c2 3 4.5 5.5 7.5 7.5"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 8.8c.3 2.8 2 4.5 4.8 4.8"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5v4h3v7h4v-7h3l1-4h-4V7.5a1.5 1.5 0 0 1 1.5-1.5H16V3z"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`
}

function mainPhone(content) {
  return String(content.contact.mobilni || '').trim() || String(content.contact.fiksni || '').trim()
}

function brandMark() {
  const mark = h('span', { class: 'brand-mark' })
  if (logoUrl) {
    mark.append(h('img', { class: 'brand-logo', src: logoUrl, alt: '' }))
  } else {
    mark.append(h('span', { html: icon.scissors }))
  }
  return mark
}

export function renderSite(content, { preview = false } = {}) {
  applyAccent(content.accent)
  closeLightbox()
  document.body.classList.remove('modal-open')
  const keepScroll = preview ? window.scrollY : 0
  const app = document.getElementById('app')
  if (typeof window.__reviewsCleanup === 'function') {
    window.__reviewsCleanup()
    window.__reviewsCleanup = null
  }
  clear(app)
  document.title = content.salon.kicker
    ? `${content.salon.name} - ${content.salon.kicker}`
    : content.salon.name || 'Muški frizerski salon'
  const description = document.querySelector('meta[name="description"]')
  if (description) {
    description.content = [content.salon.tagline, content.contact.address, mainPhone(content)].filter(Boolean).join(' · ')
  }

  const openBooking = () => openBookingModal()
  const reviewsSection = renderReviews(content)

  app.append(
    renderHeader(content, openBooking),
    h(
      'main',
      {},
      renderHero(content, openBooking),
      renderPrices(content, openBooking),
      renderGallery(content),
      reviewsSection,
      renderContact(content)
    ),
    renderFooter(content),
    renderMobileCta(openBooking),
    renderBookingModal(content)
  )

  setupBookingModal()
  window.__reviewsCleanup = setupReviewsCarousel(reviewsSection)
  if (preview) {
    document.body.classList.add('is-preview')
    if (keepScroll) requestAnimationFrame(() => window.scrollTo(0, keepScroll))
  }
}

// Header

function renderHeader(content, openBooking) {
  const nav = h('nav', { class: 'site-nav', 'aria-label': 'Glavna navigacija' })
  const links = [
    ['#cenovnik', 'Cenovnik'],
    ['#galerija', 'Galerija'],
    ['#recenzije', 'Recenzije'],
    ['#kontakt', 'Kontakt']
  ]
  for (const [href, label] of links) nav.append(h('a', { href }, label))

  return h(
    'header',
    { class: 'site-header' },
    h(
      'div',
      { class: 'header-inner' },
      h(
        'a',
        { class: 'brand', href: '#top', 'aria-label': `${content.salon.name} — ${content.salon.kicker}` },
        brandMark(),
        h('span', { class: 'brand-name' }, content.salon.name)
      ),
      nav,
      h(
        'button',
        { class: 'btn btn-primary header-book', type: 'button', onclick: openBooking },
        'Zakaži termin'
      )
    )
  )
}

// Hero

function renderHero(content, openBooking) {
  return h(
    'section',
    { class: 'hero', id: 'top' },
    h(
      'div',
      { class: 'hero-media', 'aria-hidden': 'true' },
      h('img', {
        src: safeUrl(content.heroImage),
        alt: '',
        fetchpriority: 'high',
        decoding: 'async'
      })
    ),
    h('div', { class: 'hero-shade', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'hero-inner' },
      logoUrl ? h('img', { class: 'hero-logo', src: logoUrl, alt: '', decoding: 'async' }) : null,
      h('p', { class: 'eyebrow' }, content.salon.kicker),
      h('h1', { class: 'hero-title' }, content.salon.name),
      h('p', { class: 'hero-tagline' }, content.salon.tagline),
      h(
        'div',
        { class: 'hero-actions' },
        h('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: openBooking }, 'Zakaži termin'),
        h('a', { class: 'btn btn-ghost btn-lg', href: '#cenovnik' }, 'Pogledaj cenovnik')
      ),
      h(
        'div',
        { class: 'hero-meta' },
        h('span', { class: 'hero-meta-item' }, h('span', { html: icon.pin }), content.contact.address),
        mainPhone(content)
          ? h(
              'a',
              { class: 'hero-meta-item', href: `tel:${phoneToIntl(mainPhone(content))}` },
              h('span', { html: icon.phone }),
              mainPhone(content)
            )
          : null
      )
    )
  )
}

// Prices

function renderPrices(content, openBooking) {
  const list = h('ul', { class: 'price-list' })
  for (const service of content.services) {
    list.append(
      h(
        'li',
        { class: 'price-row' },
        h(
          'div',
          { class: 'price-copy' },
          h('h3', {}, service.name),
          service.description ? h('p', {}, service.description) : null
        ),
        h('span', { class: 'price-leader', 'aria-hidden': 'true' }),
        h('span', { class: 'price-value' }, formatPrice(service.price))
      )
    )
  }

  if (!content.services.length) {
    list.append(h('li', { class: 'empty-note' }, 'Cenovnik uskoro stiže.'))
  }

  return h(
    'section',
    { class: 'section section-prices', id: 'cenovnik' },
    h(
      'div',
      { class: 'section-inner' },
      h(
        'div',
        { class: 'section-head' },
        h('p', { class: 'eyebrow' }, 'Cenovnik'),
        h('h2', {}, 'Usluge i cene'),
        h('p', { class: 'section-note' }, 'Bez skrivenih troškova. Cene su u dinarima, po terminu.')
      ),
      list,
      h(
        'div',
        { class: 'section-cta' },
        h('p', {}, 'Nisi siguran šta ti treba? Pozovi i dogovorićemo se.'),
        h('button', { class: 'btn btn-primary', type: 'button', onclick: openBooking }, 'Zakaži termin')
      )
    )
  )
}

// Gallery

function galleryTile(photo, index, extraClass) {
  return h(
    'button',
    {
      class: `gallery-item${extraClass}`,
      type: 'button',
      'data-gallery-index': index,
      'aria-label': `Otvori fotografiju ${index + 1}`
    },
    h('img', {
      src: safeUrl(photo.src),
      alt: photo.alt || 'Fotografija iz salona',
      loading: 'lazy',
      decoding: 'async'
    })
  )
}

function tileClasses(count, index) {
  const classes = []
  if (count >= 5 && index >= 5) {
    const leftover = (count - 5) % 4
    const firstOfLastRow = count - leftover
    if (leftover && index >= firstOfLastRow) {
      if (leftover === 1) classes.push('wide-4')
      else if (leftover === 2 || index === firstOfLastRow) classes.push('wide-2')
    }
  }
  if (index > 0 && (count - 1) % 2 === 1 && index === count - 1) classes.push('m-wide')
  return classes.map((c) => ` ${c}`).join('')
}

function renderGallery(content) {
  const photos = content.gallery
  if (!photos.length) return null
  const grid = h('div', { class: `gallery-grid${photos.length < 5 ? ` gallery-count-${photos.length}` : ''}` })
  photos.forEach((photo, i) => grid.append(galleryTile(photo, i, tileClasses(photos.length, i))))

  const section = h(
    'section',
    { class: 'section section-gallery', id: 'galerija' },
    h(
      'div',
      { class: 'section-inner' },
      h('div', { class: 'section-head' }, h('p', { class: 'eyebrow' }, 'Galerija'), h('h2', {}, 'Naš rad')),
      grid
    )
  )

  section.addEventListener('click', (event) => {
    const tile = event.target.closest('[data-gallery-index]')
    if (tile) openLightbox(photos, Number(tile.dataset.galleryIndex))
  })

  return section
}

// Lightbox

function openLightbox(photos, startIndex) {
  closeLightbox()
  const lastFocused = document.activeElement
  let index = startIndex
  let scale = 1
  let tx = 0
  let ty = 0
  const MAX_SCALE = 4
  const ZOOM_STEP = 2.5

  const img = h('img', { class: 'lightbox-img', alt: '', draggable: 'false' })
  const stage = h('div', { class: 'lightbox-stage' }, img)
  const counter = h('p', { class: 'lightbox-counter', 'aria-live': 'polite' })
  const btn = (cls, label, svg, onclick) =>
    h('button', { class: `lightbox-btn ${cls}`, type: 'button', 'aria-label': label, onclick }, h('span', { html: svg }))
  const prevBtn = btn('lightbox-prev', 'Prethodna fotografija', icon.chevronLeft, () => go(-1))
  const nextBtn = btn('lightbox-next', 'Sledeća fotografija', icon.chevronRight, () => go(1))
  const closeBtn = btn('lightbox-close', 'Zatvori', icon.close, () => closeLightbox())

  const root = h(
    'div',
    { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Galerija' },
    h('div', { class: 'lightbox-top' }, counter, closeBtn),
    stage,
    photos.length > 1 ? prevBtn : null,
    photos.length > 1 ? nextBtn : null
  )

  function apply(animate = true) {
    img.style.transition = animate ? '' : 'none'
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`
    root.classList.toggle('is-zoomed', scale > 1)
  }

  function clampPan() {
    const rect = stage.getBoundingClientRect()
    const w = img.offsetWidth * scale
    const hgt = img.offsetHeight * scale
    const maxX = Math.max(0, (w - rect.width) / 2)
    const maxY = Math.max(0, (hgt - rect.height) / 2)
    tx = Math.min(maxX, Math.max(-maxX, tx))
    ty = Math.min(maxY, Math.max(-maxY, ty))
  }

  function resetZoom() {
    scale = 1
    tx = 0
    ty = 0
    apply()
  }

  function zoomAt(clientX, clientY, nextScale) {
    const rect = stage.getBoundingClientRect()
    const ox = clientX - (rect.left + rect.width / 2)
    const oy = clientY - (rect.top + rect.height / 2)
    const ratio = nextScale / scale
    tx = ox - (ox - tx) * ratio
    ty = oy - (oy - ty) * ratio
    scale = nextScale
    if (scale <= 1) {
      scale = 1
      tx = 0
      ty = 0
    }
    clampPan()
  }

  function show() {
    const photo = photos[index]
    scale = 1
    tx = 0
    ty = 0
    apply(false)
    img.src = safeUrl(photo.src)
    img.alt = photo.alt || 'Fotografija iz salona'
    counter.textContent = `${index + 1} / ${photos.length}`
    for (const offset of [-1, 1]) {
      const neighbour = photos[(index + offset + photos.length) % photos.length]
      if (neighbour) new Image().src = safeUrl(neighbour.src)
    }
  }

  function go(delta) {
    if (photos.length < 2) return
    index = (index + delta + photos.length) % photos.length
    show()
  }

  const pointers = new Map()
  let gesture = null
  let moved = false
  let lastTap = 0

  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const onImage = event.target === img
    stage.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    moved = false
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      gesture = {
        type: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2
      }
    } else {
      gesture = { type: scale > 1 ? 'pan' : 'swipe', x: event.clientX, y: event.clientY, tx, ty, onImage }
    }
  })

  stage.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId) || !gesture) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const target = Math.min(MAX_SCALE, Math.max(1, gesture.scale * (dist / gesture.dist)))
      zoomAt(gesture.cx, gesture.cy, target)
      apply(false)
      moved = true
      return
    }
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true
    if (gesture.type === 'pan') {
      tx = gesture.tx + dx
      ty = gesture.ty + dy
      clampPan()
      apply(false)
    } else if (gesture.type === 'swipe') {
      img.style.transition = 'none'
      img.style.transform = `translate(${dx}px, 0)`
    }
  })

  function endPointer(event) {
    if (!pointers.has(event.pointerId)) return
    pointers.delete(event.pointerId)
    if (!gesture) return
    if (gesture.type === 'pinch') {
      if (pointers.size === 0) gesture = null
      else {
        const [p] = [...pointers.values()]
        gesture = { type: 'pan', x: p.x, y: p.y, tx, ty }
      }
      apply()
      return
    }
    const dx = event.clientX - gesture.x
    const { type, onImage } = gesture
    gesture = null
    if (type === 'swipe' && moved) {
      if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1)
      else apply()
      return
    }
    if (moved || event.type === 'pointercancel') return
    if (!onImage) {
      if (scale === 1) closeLightbox()
      return
    }
    const now = Date.now()
    if (event.pointerType !== 'mouse' && now - lastTap > 320) {
      lastTap = now
      return
    }
    lastTap = 0
    if (scale > 1) resetZoom()
    else {
      zoomAt(event.clientX, event.clientY, ZOOM_STEP)
      apply()
    }
  }
  stage.addEventListener('pointerup', endPointer)
  stage.addEventListener('pointercancel', endPointer)

  stage.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault()
      const target = Math.min(MAX_SCALE, Math.max(1, scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15)))
      zoomAt(event.clientX, event.clientY, target)
      apply(false)
    },
    { passive: false }
  )

  const onKey = (event) => {
    if (event.key === 'Escape') closeLightbox()
    else if (event.key === 'ArrowLeft') go(-1)
    else if (event.key === 'ArrowRight') go(1)
    else if (event.key === 'Tab') {
      const focusables = [...root.querySelectorAll('button')]
      const i = focusables.indexOf(document.activeElement)
      const nextI = event.shiftKey ? (i <= 0 ? focusables.length - 1 : i - 1) : (i + 1) % focusables.length
      focusables[nextI].focus()
      event.preventDefault()
    }
  }
  const onResize = () => {
    clampPan()
    apply(false)
  }
  document.addEventListener('keydown', onKey)
  window.addEventListener('resize', onResize)

  window.__lightboxCleanup = () => {
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', onResize)
    root.remove()
    document.body.classList.remove('modal-open')
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus()
  }

  document.body.append(root)
  document.body.classList.add('modal-open')
  show()
  closeBtn.focus()
}

function closeLightbox() {
  if (typeof window.__lightboxCleanup === 'function') {
    const cleanup = window.__lightboxCleanup
    window.__lightboxCleanup = null
    cleanup()
  }
}

// Reviews

function renderReviews(content) {
  const meta = content.reviewsMeta || {}
  const reviews = Array.isArray(content.reviews) ? content.reviews : []
  if (!reviews.length) return null
  const track = h('div', { class: 'reviews-track', 'data-reviews-track': true })

  for (const review of reviews) {
    const initial = Array.from(String(review.name || '').trim())[0] || '?'
    track.append(
      h(
        'article',
        { class: 'review-card', role: 'group', 'aria-roledescription': 'slide' },
        h(
          'div',
          { class: 'review-top' },
          h('span', { class: 'review-avatar', 'aria-hidden': 'true' }, initial),
          h(
            'div',
            { class: 'review-person' },
            h('strong', { class: 'review-name' }, review.name),
            h('span', { class: 'review-source' }, 'Recenzija sa Google-a')
          )
        ),
        h('span', { class: 'review-stars', 'aria-label': '5 od 5 zvezdica' }, '★★★★★'),
        h('p', { class: 'review-text' }, review.text)
      )
    )
  }

  return h(
    'section',
    { class: 'section section-reviews', id: 'recenzije', 'data-reviews-carousel': true },
    h(
      'div',
      { class: 'section-inner' },
      h(
        'div',
        { class: 'section-head' },
        h('p', { class: 'eyebrow' }, 'Recenzije'),
        h('h2', {}, 'Šta kažu naši klijenti'),
        meta.rating
          ? h(
              'p',
              { class: 'review-summary' },
              h('span', { class: 'review-stars', 'aria-hidden': 'true' }, '★★★★★'),
              h(
                'span',
                {},
                meta.count
                  ? `${meta.rating} na Google-u · ${meta.count} recenzija`
                  : `${meta.rating} na Google-u`
              )
            )
          : null
      ),
      h(
        'div',
        { class: 'reviews-carousel' },
        h(
          'button',
          {
            class: 'reviews-arrow reviews-prev',
            type: 'button',
            'aria-label': 'Prethodna recenzija',
            'data-reviews-prev': true
          },
          h('span', { html: icon.chevronLeft })
        ),
        h(
          'div',
          {
            class: 'reviews-viewport',
            role: 'region',
            'aria-roledescription': 'carousel',
            'aria-label': 'Recenzije klijenata'
          },
          track
        ),
        h(
          'button',
          {
            class: 'reviews-arrow reviews-next',
            type: 'button',
            'aria-label': 'Sledeća recenzija',
            'data-reviews-next': true
          },
          h('span', { html: icon.chevronRight })
        )
      ),
      h('div', { class: 'reviews-dots', 'data-reviews-dots': true }),
      meta.url
        ? h(
            'div',
            { class: 'reviews-cta' },
            h(
              'a',
              {
                class: 'btn btn-ghost',
                href: safeUrl(meta.url),
                target: '_blank',
                rel: 'noopener noreferrer'
              },
              'Pogledaj sve recenzije na Google-u'
            )
          )
        : null
    )
  )
}

function setupReviewsCarousel(root) {
  if (!root) return () => {}
  const track = root.querySelector('[data-reviews-track]')
  const prevBtn = root.querySelector('[data-reviews-prev]')
  const nextBtn = root.querySelector('[data-reviews-next]')
  const dotsWrap = root.querySelector('[data-reviews-dots]')
  const viewport = root.querySelector('.reviews-viewport')
  if (!track || !prevBtn || !nextBtn || !dotsWrap || !viewport) return () => {}

  const slides = Array.from(track.children)
  if (!slides.length) return () => {}

  const mobileQuery = window.matchMedia('(max-width: 900px)')
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  let index = 0
  let visible = mobileQuery.matches ? 1 : 3
  let maxIndex = Math.max(0, slides.length - visible)
  let timer = null
  let hovered = false
  let touching = false
  let startX = 0
  let currentX = 0

  function stepSize() {
    const gap = parseFloat(getComputedStyle(track).gap) || 0
    return slides[0].getBoundingClientRect().width + gap
  }

  function syncDots() {
    Array.from(dotsWrap.children).forEach((dot, dotIndex) => {
      const active = dotIndex === index
      dot.classList.toggle('is-active', active)
      dot.setAttribute('aria-current', active ? 'true' : 'false')
    })
  }

  function equalize() {
    slides.forEach((slide) => {
      slide.style.minHeight = ''
    })
    const shown = slides.slice(index, index + visible)
    const tallest = shown.reduce((max, slide) => Math.max(max, slide.getBoundingClientRect().height), 0)
    shown.forEach((slide) => {
      slide.style.minHeight = `${tallest}px`
    })
  }

  function apply() {
    track.style.transition = reducedQuery.matches ? 'none' : ''
    track.style.transform = `translateX(-${index * stepSize()}px)`
    syncDots()
    equalize()
  }

  function buildDots() {
    clear(dotsWrap)
    for (let dotIndex = 0; dotIndex <= maxIndex; dotIndex += 1) {
      dotsWrap.append(
        h(
          'button',
          {
            class: `reviews-dot${dotIndex === index ? ' is-active' : ''}`,
            type: 'button',
            'aria-label': `Recenzija ${dotIndex + 1}`,
            onclick: () => {
              goTo(dotIndex)
              resume()
            }
          }
        )
      )
    }
  }

  function goTo(nextIndex) {
    index = Math.max(0, Math.min(nextIndex, maxIndex))
    apply()
  }

  function next() {
    index = index >= maxIndex ? 0 : index + 1
    apply()
  }

  function prev() {
    index = index <= 0 ? maxIndex : index - 1
    apply()
  }

  function stop() {
    if (timer) clearInterval(timer)
    timer = null
  }

  function start() {
    stop()
    if (reducedQuery.matches || hovered || touching) return
    timer = setInterval(() => {
      next()
    }, 6000)
  }

  function resume() {
    start()
  }

  function recompute() {
    visible = mobileQuery.matches ? 1 : 3
    maxIndex = Math.max(0, slides.length - visible)
    index = Math.min(index, maxIndex)
    buildDots()
    apply()
  }

  function onResize() {
    recompute()
  }

  function onMouseEnter() {
    hovered = true
    stop()
  }

  function onMouseLeave() {
    hovered = false
    resume()
  }

  function onTouchStart(event) {
    touching = true
    startX = event.touches[0].clientX
    currentX = startX
    stop()
  }

  function onTouchMove(event) {
    currentX = event.touches[0].clientX
  }

  function onTouchEnd() {
    touching = false
    const delta = startX - currentX
    if (Math.abs(delta) > 40) {
      if (delta > 0) next()
      else prev()
    }
    resume()
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      prev()
      resume()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      next()
      resume()
    }
  }

  function onReducedChange() {
    if (reducedQuery.matches) stop()
    else resume()
  }

  function onPrevClick() {
    prev()
    resume()
  }

  function onNextClick() {
    next()
    resume()
  }

  prevBtn.addEventListener('click', onPrevClick)
  nextBtn.addEventListener('click', onNextClick)
  root.addEventListener('mouseenter', onMouseEnter)
  root.addEventListener('mouseleave', onMouseLeave)
  viewport.addEventListener('touchstart', onTouchStart, { passive: true })
  viewport.addEventListener('touchmove', onTouchMove, { passive: true })
  viewport.addEventListener('touchend', onTouchEnd, { passive: true })
  viewport.addEventListener('touchcancel', onTouchEnd, { passive: true })
  root.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', onResize)
  if (typeof reducedQuery.addEventListener === 'function') {
    reducedQuery.addEventListener('change', onReducedChange)
  }

  buildDots()
  apply()
  start()

  return () => {
    stop()
    prevBtn.removeEventListener('click', onPrevClick)
    nextBtn.removeEventListener('click', onNextClick)
    root.removeEventListener('mouseenter', onMouseEnter)
    root.removeEventListener('mouseleave', onMouseLeave)
    viewport.removeEventListener('touchstart', onTouchStart)
    viewport.removeEventListener('touchmove', onTouchMove)
    viewport.removeEventListener('touchend', onTouchEnd)
    viewport.removeEventListener('touchcancel', onTouchEnd)
    root.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('resize', onResize)
    if (typeof reducedQuery.removeEventListener === 'function') {
      reducedQuery.removeEventListener('change', onReducedChange)
    }
  }
}

// Contact / hours / map

function renderContact(content) {
  const { contact, hours } = content
  const fixedIntl = phoneToIntl(contact.fiksni)
  const mobileIntl = phoneToIntl(contact.mobilni)
  const mapEmbed = `https://www.google.com/maps?q=${encodeURIComponent(contact.address)}&output=embed`
  const today = ['Nedelja', 'Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota'][new Date().getDay()]

  const info = h(
    'div',
    { class: 'contact-info' },
    h(
      'div',
      { class: 'info-block' },
      h('p', { class: 'info-label' }, 'Adresa'),
      h('p', { class: 'info-big' }, contact.address),
      contact.mapUrl
        ? h(
            'a',
            { class: 'text-link', href: safeUrl(contact.mapUrl), target: '_blank', rel: 'noopener' },
            'Otvori u Google mapama'
          )
        : null
    ),
    h(
      'div',
      { class: 'info-block' },
      h('p', { class: 'info-label' }, 'Kontakt'),
      mobileIntl
        ? h('a', { class: 'info-big', href: `tel:${mobileIntl}` }, h('span', { class: 'info-phone-label' }, 'Mobilni: '), contact.mobilni)
        : null,
      fixedIntl
        ? h('a', { class: 'info-big', href: `tel:${fixedIntl}` }, h('span', { class: 'info-phone-label' }, 'Fiksni: '), contact.fiksni)
        : null
    ),
    h(
      'div',
      { class: 'info-block info-hours' },
      h('p', { class: 'info-label' }, 'Radno vreme'),
      h(
        'ul',
        { class: 'hours-list' },
        ...hours.map((row) =>
          h(
            'li',
            { class: String(row.day).trim().toLowerCase() === today.toLowerCase() ? 'is-today' : null },
            h('span', {}, row.day),
            h('strong', {}, row.time)
          )
        )
      )
    )
  )

  return h(
    'section',
    { class: 'section section-contact', id: 'kontakt' },
    h(
      'div',
      { class: 'section-inner' },
      h(
        'div',
        { class: 'section-head' },
        h('p', { class: 'eyebrow' }, 'Lokacija i kontakt'),
        h('h2', {}, 'Svrati ili zakaži'),
        h('p', { class: 'section-note' }, 'Tu smo svakog radnog dana i subotom. Najbrže ćeš nas dobiti pozivom.')
      ),
      h(
        'div',
        { class: 'contact-grid' },
        info,
        h(
          'div',
          { class: 'map-wrap' },
          h('iframe', {
            src: mapEmbed,
            title: `Mapa — ${contact.address}`,
            loading: 'lazy',
            referrerpolicy: 'no-referrer-when-downgrade',
            allowfullscreen: true
          })
        )
      )
    )
  )
}

// Footer

function renderFooter(content) {
  const { social } = content
  const socials = h('div', { class: 'footer-social' })
  if (social.instagram) {
    socials.append(
      h(
        'a',
        { href: safeUrl(social.instagram), target: '_blank', rel: 'noopener', 'aria-label': 'Instagram' },
        h('span', { html: icon.instagram })
      )
    )
  }
  if (social.facebook) {
    socials.append(
      h(
        'a',
        { href: safeUrl(social.facebook), target: '_blank', rel: 'noopener', 'aria-label': 'Facebook' },
        h('span', { html: icon.facebook })
      )
    )
  }

  return h(
    'footer',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'footer-inner' },
      h(
        'div',
        { class: 'footer-brand' },
        brandMark(),
        h('div', {}, h('strong', {}, content.salon.name), h('span', {}, content.contact.address))
      ),
      socials,
      h(
        'div',
        { class: 'footer-meta' },
        h('span', {}, `© ${new Date().getFullYear()} ${content.salon.name}`),
        h('a', { class: 'footer-admin', href: './admin.html' }, 'ADMIN')
      )
    )
  )
}

function renderMobileCta(openBooking) {
  return h(
    'div',
    { class: 'mobile-cta' },
    h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: openBooking }, 'Zakaži termin')
  )
}

// Booking modal

function bookingNumbers(content) {
  const { booking, contact } = content
  const numbers = []
  const seen = new Set()
  const add = (label, number) => {
    const intl = phoneToIntl(number)
    if (!intl || seen.has(intl)) return
    seen.add(intl)
    numbers.push({ label, number, intl })
  }
  add('Mobilni', contact.mobilni)
  add('Fiksni', contact.fiksni)
  return numbers
}

function renderBookingModal(content) {
  const numbers = bookingNumbers(content)

  return h(
    'div',
    { class: 'booking-modal', id: 'booking-modal', hidden: true },
    h('div', { class: 'booking-backdrop', 'data-close': true }),
    h(
      'div',
      {
        class: 'booking-panel',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'booking-title'
      },
      h(
        'button',
        { class: 'booking-close', type: 'button', 'aria-label': 'Zatvori', 'data-close': true },
        h('span', { html: icon.close })
      ),
      h('p', { class: 'eyebrow' }, 'Rezervacija'),
      h('h2', { id: 'booking-title' }, 'Zakaži termin'),
      content.booking.note ? h('p', { class: 'booking-note' }, content.booking.note) : null,
      h(
        'div',
        { class: 'booking-channels' },
        ...numbers.map((item, index) =>
          h(
            'a',
            { class: `booking-channel${index === 0 ? ' is-preferred' : ''}`, href: `tel:${item.intl}` },
            h('span', { class: 'channel-icon', html: icon.phone }),
            h('span', { class: 'channel-copy' }, h('strong', {}, item.label), h('span', {}, item.number))
          )
        ),
        numbers.length ? null : h('p', { class: 'booking-note' }, 'Broj telefona uskoro.')
      ),
      h('p', { class: 'booking-foot' }, content.contact.address)
    )
  )
}

function setupBookingModal() {
  const modal = document.getElementById('booking-modal')
  if (!modal) return
  let lastFocused = null

  modal.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) closeBookingModal()
  })

  if (window.__bookingKeyHandler) {
    document.removeEventListener('keydown', window.__bookingKeyHandler)
  }
  window.__bookingKeyHandler = (event) => {
    if (event.key === 'Escape' && !modal.hidden) closeBookingModal()
  }
  document.addEventListener('keydown', window.__bookingKeyHandler)

  function openBookingModal() {
    lastFocused = document.activeElement
    modal.hidden = false
    document.body.classList.add('modal-open')
    const first = modal.querySelector('.booking-channel, .booking-close')
    if (first) setTimeout(() => first.focus(), 30)
  }

  function closeBookingModal() {
    modal.hidden = true
    document.body.classList.remove('modal-open')
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus()
  }

  window.__openBooking = openBookingModal
}

function openBookingModal() {
  if (typeof window.__openBooking === 'function') window.__openBooking()
}
