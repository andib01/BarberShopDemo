import './style.css'
import { config, useSupabase } from './config.js'
import { loadContent, saveContent, uploadImage, cleanupImages } from './store.js'
import { clone, createId, debounce, h, clear } from './util.js'
import { accents, applyAccent } from './accents.js'
import { compressImage } from './images.js'

const app = document.getElementById('app')
const AUTH_KEY = 'frizerski-admin-auth-v1'

const tabs = [
  { id: 'home', label: 'Početna', hint: 'Naziv, slogan i glavna fotografija' },
  { id: 'prices', label: 'Cenovnik', hint: 'Usluge, opisi i cene' },
  { id: 'photos', label: 'Fotografije', hint: 'Galerija i naslovna slika' },
  { id: 'reviews', label: 'Recenzije', hint: 'Recenzije i Google link' },
  { id: 'contact', label: 'Kontakt', hint: 'Adresa, telefon i radno vreme' },
  { id: 'booking', label: 'Rezervacije', hint: 'Kako te ljudi zakažu' },
  { id: 'design', label: 'Izgled', hint: 'Boja sajta' }
]

let saved = null
let draft = null
let dirty = false
let activeTab = 'home'
let toastTimer = null
let els = {}
let authEnabled = false

boot()

async function boot() {
  if (config.adminPassword) {
    authEnabled = true
    if (sessionStorage.getItem(AUTH_KEY) !== 'ok') {
      renderLogin()
      return
    }
  }

  saved = await loadContent()
  draft = clone(saved)
  applyAccent(draft.accent)
  renderShell()
  renderEditor()
  pushPreview()
}

// ---------------------------------------------------------------------------
// Login (soft gate — see README for real protection options)
// ---------------------------------------------------------------------------

function renderLogin() {
  clear(app)
  const error = h('p', { class: 'login-error', role: 'alert' })

  const form = h(
    'form',
    { class: 'login-card' },
    h('span', { class: 'login-mark' }, 'F'),
    h('h1', {}, 'Dobrodošli nazad'),
    h('p', { class: 'login-note' }, 'Unesite lozinku da biste otvorili administraciju.'),
    h(
      'label',
      { class: 'a-field' },
      h('span', { class: 'a-label' }, 'Lozinka'),
      h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true, autofocus: true })
    ),
    error,
    h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'submit' }, 'Uđi')
  )

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const value = new FormData(form).get('password')
    if (value === config.adminPassword) {
      sessionStorage.setItem(AUTH_KEY, 'ok')
      bootstrapAfterLogin()
    } else {
      error.textContent = 'Pogrešna lozinka. Pokušaj ponovo.'
    }
  })

  app.append(h('div', { class: 'login-screen' }, form))
}

async function bootstrapAfterLogin() {
  saved = await loadContent()
  draft = clone(saved)
  applyAccent(draft.accent)
  renderShell()
  renderEditor()
  pushPreview()
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

function renderShell() {
  clear(app)

  const nav = h(
    'aside',
    { class: 'admin-nav', 'aria-label': 'Delovi administracije' },
    h('p', { class: 'admin-nav-title' }, 'Šta želiš da urediš?'),
    ...tabs.map((tab) =>
      h(
        'button',
        {
          class: `admin-nav-btn${activeTab === tab.id ? ' is-active' : ''}`,
          type: 'button',
          dataset: { tab: tab.id },
          onclick: () => switchTab(tab.id)
        },
        h('strong', {}, tab.label),
        h('span', {}, tab.hint)
      )
    )
  )

  const editor = h('section', { class: 'admin-editor', id: 'admin-editor' })

  const frame = h('iframe', {
    class: 'preview-frame',
    src: 'index.html?preview=1',
    title: 'Pregled sajta'
  })
  frame.addEventListener('load', () => pushPreview())

  const preview = h(
    'aside',
    { class: 'admin-preview', 'aria-label': 'Pregled sajta' },
    h(
      'div',
      { class: 'preview-head' },
      h('span', { class: 'preview-dot' }),
      h('span', {}, 'Pregled sajta'),
      h('span', { class: 'preview-live' }, 'Uživo')
    ),
    frame
  )

  const saveStatus = h('div', { class: 'save-status' })

  const undoBtn = h(
    'button',
    { class: 'a-btn a-btn-ghost a-btn-lg', type: 'button', onclick: undo, disabled: true },
    'Poništi'
  )
  const saveBtn = h(
    'button',
    { class: 'a-btn a-btn-primary a-btn-lg save-btn', type: 'button', onclick: save },
    'Sačuvaj'
  )

  const savebar = h(
    'div',
    { class: 'savebar' },
    h('div', { class: 'savebar-inner' }, saveStatus, h('div', { class: 'savebar-actions' }, undoBtn, saveBtn))
  )

  const topbar = h(
    'header',
    { class: 'admin-top' },
    h(
      'a',
      { class: 'admin-brand', href: 'index.html' },
      h('span', { class: 'brand-mark' }, h('span', {}, 'F')),
      h('span', { class: 'admin-brand-text' }, h('strong', {}, draft.salon.name), h('span', {}, 'Administracija'))
    ),
    h(
      'div',
      { class: 'admin-top-actions' },
      useSupabase
        ? null
        : h(
            'span',
            {
              class: 'demo-pill',
              title: 'Probna verzija: izmene se čuvaju samo u ovom pregledaču.'
            },
            'Demo'
          ),
      h(
        'button',
        { class: 'a-btn a-btn-ghost preview-toggle', type: 'button', onclick: togglePreview },
        'Pregled'
      ),
      h('a', { class: 'a-btn a-btn-ghost', href: 'index.html', target: '_blank', rel: 'noopener' }, 'Pogledaj sajt'),
      authEnabled
        ? h(
            'button',
            {
              class: 'a-btn a-btn-ghost',
              type: 'button',
              onclick: () => {
                sessionStorage.removeItem(AUTH_KEY)
                location.reload()
              }
            },
            'Odjavi se'
          )
        : null
    )
  )

  app.append(
    h(
      'div',
      { class: 'admin-shell' },
      topbar,
      h('div', { class: 'admin-layout' }, nav, editor, preview),
      savebar
    ),
    h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' })
  )

  els = {
    editor,
    preview: frame,
    saveStatus,
    undoBtn,
    saveBtn,
    nav,
    toast: app.querySelector('.toast')
  }

  updateSavebar()
  window.addEventListener('beforeunload', (event) => {
    if (!dirty) return
    event.preventDefault()
    event.returnValue = ''
  })
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'preview-ready') pushPreview()
  })
}

function switchTab(id) {
  activeTab = id
  renderEditor()
  for (const btn of els.nav.querySelectorAll('.admin-nav-btn')) {
    btn.classList.toggle('is-active', btn.dataset.tab === id)
  }
  for (const btn of els.nav.querySelectorAll('.admin-nav-btn')) {
    if (btn.dataset.tab === id) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  if (window.matchMedia('(max-width: 1180px)').matches) {
    document.body.classList.remove('show-preview')
  }
}

function togglePreview() {
  document.body.classList.toggle('show-preview')
  if (document.body.classList.contains('show-preview')) pushPreview()
}

// ---------------------------------------------------------------------------
// Editor routing
// ---------------------------------------------------------------------------

function renderEditor() {
  if (!els.editor) return
  clear(els.editor)
  const map = {
    home: editorHome,
    prices: editorPrices,
    photos: editorPhotos,
    reviews: editorReviews,
    contact: editorContact,
    booking: editorBooking,
    design: editorDesign
  }
  els.editor.append((map[activeTab] || editorHome)())
  els.editor.scrollTop = 0
}

function panel(title, note, ...children) {
  return h(
    'div',
    { class: 'a-panel' },
    h('div', { class: 'a-panel-head' }, h('h2', {}, title), note ? h('p', {}, note) : null),
    ...children
  )
}

function textField(label, value, onInput, opts = {}) {
  const input = h('input', {
    type: opts.type || 'text',
    value: value ?? '',
    placeholder: opts.placeholder || '',
    inputmode: opts.inputmode || null,
    autocomplete: 'off'
  })
  input.addEventListener('input', () => {
    onInput(input.value)
    markDirty()
  })
  return h(
    'label',
    { class: 'a-field' },
    h('span', { class: 'a-label' }, label),
    input,
    opts.hint ? h('small', { class: 'a-hint' }, opts.hint) : null
  )
}

function textArea(label, value, onInput, opts = {}) {
  const area = h('textarea', { rows: opts.rows || 4, placeholder: opts.placeholder || '' })
  area.value = value ?? ''
  area.addEventListener('input', () => {
    onInput(area.value)
    markDirty()
  })
  return h(
    'label',
    { class: 'a-field' },
    h('span', { class: 'a-label' }, label),
    area,
    opts.hint ? h('small', { class: 'a-hint' }, opts.hint) : null
  )
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

function editorHome() {
  const heroThumb = h('img', { class: 'hero-thumb', src: draft.heroImage, alt: 'Naslovna fotografija' })
  const uploadStatus = h('p', { class: 'upload-status' })
  const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: true })
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    uploadStatus.textContent = 'Obrađujem fotografiju…'
    try {
      const compressed = await compressImage(file, { maxDimension: 1800, quality: 0.8 })
      const url = await uploadImage(compressed)
      draft.heroImage = url
      heroThumb.src = url
      uploadStatus.textContent = 'Fotografija je spremna. Klikni „Sačuvaj” da bude na sajtu.'
      markDirty()
    } catch (error) {
      uploadStatus.textContent = ''
      toast(error.message || 'Fotografiju nije moguće učitati.', 'error')
    }
  })

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Osnovni podaci',
      'Ovo je prvo što posetilac vidi. Kratko i jasno je najbolje.',
      textField('Naziv salona', draft.salon.name, (v) => (draft.salon.name = v), {
        hint: 'Prikazuje se u zaglavlju, naslovu i podnožju.'
      }),
      textField('Mala oznaka iznad naslova', draft.salon.kicker, (v) => (draft.salon.kicker = v), {
        placeholder: 'npr. Muški frizerski salon · Beograd'
      }),
      textField('Slogan', draft.salon.tagline, (v) => (draft.salon.tagline = v), {
        hint: 'Jedna rečenica koja opisuje salon.'
      })
    ),
    panel(
      'Glavna fotografija',
      'Velika slika na vrhu sajta. Preporuka: horizontalna fotografija salona ili rada.',
      h(
        'div',
        { class: 'hero-editor' },
        heroThumb,
        h(
          'div',
          { class: 'hero-editor-actions' },
          h('button', { class: 'a-btn a-btn-primary', type: 'button', onclick: () => fileInput.click() }, 'Postavi novu fotografiju'),
          h('small', { class: 'a-hint' }, 'Fotografija se automatski smanjuje i optimizuje.'),
          uploadStatus,
          fileInput
        )
      )
    )
  )
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

function editorPrices() {
  const rows = draft.services.map((service, index) =>
    h(
      'div',
      { class: 'price-edit-card' },
      h(
        'div',
        { class: 'price-edit-top' },
        h('span', { class: 'price-edit-index' }, String(index + 1).padStart(2, '0')),
        h(
          'div',
          { class: 'reorder-group' },
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              title: 'Pomeri gore',
              'aria-label': 'Pomeri gore',
              disabled: index === 0,
              onclick: () => move(draft.services, index, index - 1)
            },
            '↑'
          ),
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              title: 'Pomeri dole',
              'aria-label': 'Pomeri dole',
              disabled: index === draft.services.length - 1,
              onclick: () => move(draft.services, index, index + 1)
            },
            '↓'
          ),
          h(
            'button',
            {
              class: 'a-btn a-btn-danger-ghost',
              type: 'button',
              onclick: () => removeService(index)
            },
            'Obriši'
          )
        )
      ),
      h(
        'div',
        { class: 'price-edit-fields' },
        textField('Naziv usluge', service.name, (v) => (service.name = v), {
          placeholder: 'npr. Šišanje + brada'
        }),
        textField('Cena (RSD)', service.price, (v) => (service.price = v), {
          placeholder: 'npr. 2.500',
          hint: 'Upiši samo broj, bez „RSD”.'
        }),
        textField('Kratak opis', service.description, (v) => (service.description = v), {
          placeholder: 'npr. Kompletan svež izgled u jednom terminu.'
        })
      )
    )
  )

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Usluge i cene',
      'Dodaj, obriši ili preuredi usluge. Cene se odmah vide u pregledu sa desne strane.',
      h('div', { class: 'price-edit-list' }, ...rows),
      h(
        'button',
        { class: 'a-btn a-btn-dashed', type: 'button', onclick: addService },
        '+ Dodaj novu uslugu'
      )
    )
  )
}

function move(list, from, to) {
  if (to < 0 || to >= list.length) return
  const [item] = list.splice(from, 1)
  list.splice(to, 0, item)
  markDirty()
  renderEditor()
}

function addService() {
  draft.services.push({
    id: createId('s'),
    name: 'Nova usluga',
    description: '',
    price: '0'
  })
  markDirty()
  renderEditor()
  const cards = els.editor.querySelectorAll('.price-edit-card')
  const last = cards[cards.length - 1]
  last?.querySelector('input')?.focus()
}

function removeService(index) {
  const service = draft.services[index]
  if (!confirm(`Obrisati uslugu „${service.name}”?`)) return
  draft.services.splice(index, 1)
  markDirty()
  renderEditor()
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

function editorPhotos() {
  const gallery = h('div', { class: 'photo-grid' })

  draft.gallery.forEach((photo, index) => {
    const altInput = h('input', {
      type: 'text',
      value: photo.alt || '',
      placeholder: 'Opis fotografije',
      'aria-label': 'Opis fotografije'
    })
    altInput.addEventListener('input', () => {
      photo.alt = altInput.value
      markDirty()
    })

    gallery.append(
      h(
        'div',
        { class: 'photo-card' },
        h('img', { src: photo.src, alt: photo.alt || '', loading: 'lazy' }),
        altInput,
        h(
          'div',
          { class: 'photo-actions' },
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              'aria-label': 'Pomeri levo',
              disabled: index === 0,
              onclick: () => moveGallery(index, index - 1)
            },
            '←'
          ),
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              'aria-label': 'Pomeri desno',
              disabled: index === draft.gallery.length - 1,
              onclick: () => moveGallery(index, index + 1)
            },
            '→'
          ),
          h(
            'button',
            { class: 'a-btn a-btn-danger-ghost', type: 'button', onclick: () => removePhoto(index) },
            'Obriši'
          )
        )
      )
    )
  })

  if (!draft.gallery.length) {
    gallery.append(h('p', { class: 'a-empty' }, 'Još nema fotografija. Dodaj prvu ispod.'))
  }

  const status = h('p', { class: 'upload-status' })
  const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true })
  const addBtn = h(
    'button',
    { class: 'a-btn a-btn-dashed', type: 'button', onclick: () => fileInput.click() },
    '+ Dodaj fotografije'
  )

  fileInput.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || [])
    fileInput.value = ''
    if (!files.length) return
    addBtn.disabled = true
    let done = 0
    for (const file of files) {
      status.textContent = `Obrađujem ${done + 1} od ${files.length}…`
      try {
        const compressed = await compressImage(file, { maxDimension: 1200, quality: 0.76 })
        const url = await uploadImage(compressed)
        draft.gallery.push({ id: createId('p'), src: url, alt: '' })
        done += 1
        markDirty()
      } catch (error) {
        toast(error.message || 'Neka fotografija nije uspela.', 'error')
      }
    }
    addBtn.disabled = false
    status.textContent = ''
    if (done) toast(`Dodato fotografija: ${done}. Klikni „Sačuvaj” da budu na sajtu.`)
    renderEditor()
  })

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Galerija',
      'Fotografije se automatski smanjuju. Prva fotografija zauzima najviše prostora u mreži, pa je postavi kao najbolju.',
      gallery,
      addBtn,
      status,
      fileInput
    ),
    heroPhotoPanel()
  )
}

function heroPhotoPanel() {
  const thumb = h('img', { class: 'hero-thumb', src: draft.heroImage, alt: 'Naslovna fotografija' })
  const status = h('p', { class: 'upload-status' })
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true })
  input.addEventListener('change', async () => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    status.textContent = 'Obrađujem fotografiju…'
    try {
      const compressed = await compressImage(file, { maxDimension: 1800, quality: 0.8 })
      const url = await uploadImage(compressed)
      draft.heroImage = url
      thumb.src = url
      status.textContent = 'Spremno. Klikni „Sačuvaj”.'
      markDirty()
    } catch (error) {
      status.textContent = ''
      toast(error.message || 'Fotografiju nije moguće učitati.', 'error')
    }
  })
  return panel(
    'Naslovna fotografija',
    'Velika slika na vrhu početne strane.',
    h(
      'div',
      { class: 'hero-editor' },
      thumb,
      h(
        'div',
        { class: 'hero-editor-actions' },
        h('button', { class: 'a-btn a-btn-primary', type: 'button', onclick: () => input.click() }, 'Promeni naslovnu'),
        status,
        input
      )
    )
  )
}

function moveGallery(from, to) {
  if (to < 0 || to >= draft.gallery.length) return
  const [item] = draft.gallery.splice(from, 1)
  draft.gallery.splice(to, 0, item)
  markDirty()
  renderEditor()
}

function removePhoto(index) {
  if (!confirm('Obrisati ovu fotografiju iz galerije?')) return
  draft.gallery.splice(index, 1)
  markDirty()
  renderEditor()
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

function editorReviews() {
  const rows = draft.reviews.map((review, index) =>
    h(
      'div',
      { class: 'price-edit-card' },
      h(
        'div',
        { class: 'price-edit-top' },
        h('span', { class: 'price-edit-index' }, String(index + 1).padStart(2, '0')),
        h(
          'div',
          { class: 'reorder-group' },
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              title: 'Pomeri gore',
              'aria-label': 'Pomeri gore',
              disabled: index === 0,
              onclick: () => move(draft.reviews, index, index - 1)
            },
            '↑'
          ),
          h(
            'button',
            {
              class: 'a-btn a-btn-icon',
              type: 'button',
              title: 'Pomeri dole',
              'aria-label': 'Pomeri dole',
              disabled: index === draft.reviews.length - 1,
              onclick: () => move(draft.reviews, index, index + 1)
            },
            '↓'
          ),
          h(
            'button',
            {
              class: 'a-btn a-btn-danger-ghost',
              type: 'button',
              onclick: () => removeReview(index)
            },
            'Obriši'
          )
        )
      ),
      textField('Ime', review.name, (v) => (review.name = v), {
        placeholder: 'Ime klijenta'
      }),
      textArea('Tekst recenzije', review.text, (v) => (review.text = v), {
        rows: 4,
        placeholder: 'Tekst recenzije'
      })
    )
  )

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Google recenzije',
      'Ovi podaci se prikazuju uz listu recenzija na sajtu.',
      textField('Link ka Google recenzijama', draft.reviewsMeta.url, (v) => (draft.reviewsMeta.url = v), {
        placeholder: 'https://www.google.com/...'
      }),
      textField('Ocena na Google-u', draft.reviewsMeta.rating, (v) => (draft.reviewsMeta.rating = v), {
        placeholder: 'npr. 5,0'
      }),
      textField('Broj recenzija', draft.reviewsMeta.count, (v) => (draft.reviewsMeta.count = v), {
        placeholder: 'npr. 29'
      })
    ),
    panel(
      'Recenzije',
      'Dodaj, obriši ili preuredi recenzije. Sve recenzije se prikazuju sa 5 zvezdica.',
      h('div', { class: 'price-edit-list' }, ...rows),
      draft.reviews.length ? null : h('p', { class: 'a-empty' }, 'Još nema recenzija. Dodaj prvu ispod.'),
      h(
        'button',
        { class: 'a-btn a-btn-dashed', type: 'button', onclick: addReview },
        '+ Dodaj recenziju'
      )
    )
  )
}

function addReview() {
  draft.reviews.push({
    id: createId('r'),
    name: '',
    text: ''
  })
  markDirty()
  renderEditor()
  const cards = els.editor.querySelectorAll('.price-edit-card')
  const last = cards[cards.length - 1]
  last?.querySelector('input')?.focus()
}

function removeReview(index) {
  const review = draft.reviews[index]
  if (!confirm(`Obrisati recenziju „${review.name || 'bez imena'}”?`)) return
  draft.reviews.splice(index, 1)
  markDirty()
  renderEditor()
}

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

function editorContact() {
  const hours = draft.hours.map((row, index) =>
    h(
      'div',
      { class: 'hours-edit-row' },
      textField('Dan', row.day, (v) => (row.day = v), { placeholder: 'npr. Subota' }),
      textField('Vreme', row.time, (v) => (row.time = v), { placeholder: 'npr. 09:00 – 17:00' }),
      h(
        'div',
        { class: 'hours-edit-actions' },
        h(
          'button',
          {
            class: 'a-btn a-btn-icon',
            type: 'button',
            'aria-label': 'Pomeri gore',
            disabled: index === 0,
            onclick: () => move(draft.hours, index, index - 1)
          },
          '↑'
        ),
        h(
          'button',
          {
            class: 'a-btn a-btn-icon',
            type: 'button',
            'aria-label': 'Pomeri dole',
            disabled: index === draft.hours.length - 1,
            onclick: () => move(draft.hours, index, index + 1)
          },
          '↓'
        ),
        h(
          'button',
          {
            class: 'a-btn a-btn-danger-ghost',
            type: 'button',
            onclick: () => {
              if (!confirm(`Obrisati dan „${row.day}”?`)) return
              draft.hours.splice(index, 1)
              markDirty()
              renderEditor()
            }
          },
          'Obriši'
        )
      )
    )
  )

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Lokacija i kontakt',
      'Podaci koje mušterije koriste da te pronađu i pozovu.',
      textField('Adresa', draft.contact.address, (v) => (draft.contact.address = v), {
        placeholder: 'Ulica i broj, grad'
      }),
      textField('Fiksni telefon', draft.contact.fiksni, (v) => (draft.contact.fiksni = v), {
        type: 'tel',
        placeholder: 'npr. 013 343 533'
      }),
      textField('Mobilni telefon', draft.contact.mobilni, (v) => (draft.contact.mobilni = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49'
      }),
      textField('Link za mapu', draft.contact.mapUrl, (v) => (draft.contact.mapUrl = v), {
        hint: 'Ostavi prazno ako ne želiš dugme „Otvori u Google mapama”.'
      })
    ),
    panel(
      'Radno vreme',
      'Prikazuje se u delu sa kontaktom. Možeš dodati i napomenu kao red (npr. „Praznik — zatvoreno”).',
      h('div', { class: 'hours-edit' }, ...hours),
      h(
        'button',
        {
          class: 'a-btn a-btn-dashed',
          type: 'button',
          onclick: () => {
            draft.hours.push({ id: createId('h'), day: 'Novi dan', time: '09:00 – 17:00' })
            markDirty()
            renderEditor()
          }
        },
        '+ Dodaj red'
      )
    ),
    panel(
      'Društvene mreže',
      'Ostavi prazno ako salon nema profil.',
      textField('Instagram', draft.social.instagram, (v) => (draft.social.instagram = v), {
        placeholder: 'https://instagram.com/...'
      }),
      textField('Facebook', draft.social.facebook, (v) => (draft.social.facebook = v), {
        placeholder: 'https://facebook.com/...'
      })
    )
  )
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

function editorBooking() {
  const methods = [
    {
      id: 'phone',
      title: 'Telefon',
      text: 'Mušterija te direktno poziva. Najbrže i najjednostavnije.'
    },
    {
      id: 'viber',
      title: 'Viber',
      text: 'Otvara se Viber razgovor sa gotovom porukom koju mušterija samo pošalje.'
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp',
      text: 'Otvara se WhatsApp sa gotovom porukom. Dobro za mlade mušterije.'
    }
  ]

  const methodCards = methods.map((method) => {
    const input = h('input', {
      type: 'radio',
      name: 'booking-method',
      value: method.id,
      checked: draft.booking.method === method.id
    })
    const card = h(
      'label',
      { class: `method-card${draft.booking.method === method.id ? ' is-selected' : ''}` },
      input,
      h('span', { class: 'method-check' }),
      h('strong', {}, method.title),
      h('span', {}, method.text)
    )
    input.addEventListener('change', () => {
      draft.booking.method = method.id
      for (const other of document.querySelectorAll('.method-card')) {
        other.classList.toggle('is-selected', other.querySelector('input')?.checked)
      }
      markDirty()
    })
    return card
  })

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Kako te ljudi zakažu?',
      'Izaberi glavni način rezervacije. Ostali načini ostaju vidljivi na sajtu, ali će izabrani biti istaknut.',
      h('div', { class: 'method-grid' }, ...methodCards)
    ),
    panel(
      'Brojevi za rezervacije',
      'Možeš koristiti isti broj za sve. Ako se razlikuju, upiši svaki posebno.',
      textField('Telefon', draft.booking.phone, (v) => (draft.booking.phone = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49'
      }),
      textField('Viber broj', draft.booking.viber, (v) => (draft.booking.viber = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49'
      }),
      textField('WhatsApp broj', draft.booking.whatsapp, (v) => (draft.booking.whatsapp = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49'
      }),
      h(
        'button',
        {
          class: 'a-btn a-btn-small',
          type: 'button',
          onclick: () => {
            draft.booking.viber = draft.booking.phone
            draft.booking.whatsapp = draft.booking.phone
            markDirty()
            renderEditor()
            toast('Isti broj je upisan za Viber i WhatsApp.')
          }
        },
        'Koristi telefonski broj za sve'
      ),
      textArea('Napomena uz rezervaciju', draft.booking.note, (v) => (draft.booking.note = v), {
        rows: 3,
        hint: 'Kratka poruka na vrhu prozora za rezervaciju.'
      })
    )
  )
}

// ---------------------------------------------------------------------------
// Design
// ---------------------------------------------------------------------------

function editorDesign() {
  const swatches = accents.map((accent) => {
    const input = h('input', {
      type: 'radio',
      name: 'accent',
      value: accent.id,
      checked: draft.accent === accent.id
    })
    const swatch = h(
      'label',
      { class: 'accent-card' },
      input,
      h('span', { class: 'accent-dot', style: { background: accent.value } }),
      h('span', { class: 'accent-name' }, accent.name),
      h('span', { class: 'accent-check' }, '✓')
    )
    input.addEventListener('change', () => {
      draft.accent = accent.id
      applyAccent(accent.id)
      for (const card of document.querySelectorAll('.accent-card')) {
        card.classList.toggle('is-selected', card.querySelector('input')?.checked)
      }
      markDirty()
    })
    return swatch
  })

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Boja sajta',
      'Jedna topla boja za dugmad i detalje. Ostalo ostaje tamno i minimalistički.',
      h('div', { class: 'accent-grid' }, ...swatches)
    ),
    panel(
      'Mali savet',
      'Ne moraš sve da menjaš odjednom. Klikni na deo koji želiš, izmeni, pa pritisni „Sačuvaj”. Ako ti se ne svidi, pritisni „Poništi” i sve se vraća kako je bilo.'
    )
  )
}

// ---------------------------------------------------------------------------
// Save / undo / dirty state
// ---------------------------------------------------------------------------

function markDirty() {
  dirty = true
  updateSavebar()
  pushPreview()
}

function updateSavebar() {
  if (!els.saveStatus) return
  const clean = !dirty
  els.saveStatus.innerHTML = ''
  els.saveStatus.append(
    h('span', { class: `status-dot${clean ? '' : ' is-dirty'}` }),
    h('span', {}, clean ? 'Sve izmene su sačuvane.' : 'Ima nesačuvanih izmena.')
  )
  els.undoBtn.disabled = clean
  els.saveBtn.disabled = false
}

async function save() {
  els.saveBtn.disabled = true
  els.saveBtn.textContent = 'Čuvam…'
  try {
    const previous = saved
    await saveContent(draft)

    const previousUrls = [previous.heroImage, ...previous.gallery.map((p) => p.src)]
    const currentUrls = new Set([draft.heroImage, ...draft.gallery.map((p) => p.src)])
    const removed = previousUrls.filter((url) => url && !currentUrls.has(url))

    saved = clone(draft)
    dirty = false
    updateSavebar()
    toast('Sačuvano! Izmene su odmah na sajtu.')
    cleanupImages(removed)
  } catch (error) {
    console.error(error)
    toast(error.message || 'Čuvanje nije uspelo. Pokušaj ponovo.', 'error', 7000)
  } finally {
    els.saveBtn.disabled = false
    els.saveBtn.textContent = 'Sačuvaj'
  }
}

function undo() {
  if (dirty && !confirm('Poništiti sve nesačuvane izmene?')) return
  draft = clone(saved)
  dirty = false
  applyAccent(draft.accent)
  renderEditor()
  updateSavebar()
  pushPreview()
  toast('Izmene su poništene.')
}

const pushPreview = debounce(() => {
  const frame = els.preview
  if (!frame || !frame.contentWindow) return
  frame.contentWindow.postMessage({ type: 'preview-content', content: draft }, '*')
}, 140)

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function toast(message, type = 'success', duration = 4000) {
  if (!els.toast) return
  clearTimeout(toastTimer)
  els.toast.textContent = message
  els.toast.className = `toast is-visible ${type === 'error' ? 'is-error' : 'is-success'}`
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible')
  }, duration)
}

// Default admin accent before content loads (the saved accent is applied in boot).
applyAccent('gold')
