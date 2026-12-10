import { config } from './config.js'
import { loadContentForEdit, saveContentToRepo, uploadedImagePaths } from './store.js'
import { createClient } from './github.js'
import {
  fetchKeyFile,
  getSessionToken,
  setSessionToken,
  logout,
  renderLogin,
  renderSetup,
  storeKey,
  passwordProblem
} from './auth.js'
import { clone, createId, debounce, h, clear, isWebUrl, phoneToIntl } from './util.js'
import { accents, applyAccent } from './accents.js'
import { compressImage } from './images.js'

const app = document.getElementById('app')

const tabs = [
  { id: 'home', label: 'Početna', hint: 'Naziv, slogan i glavna fotografija' },
  { id: 'prices', label: 'Cenovnik', hint: 'Usluge, opisi i cene' },
  { id: 'photos', label: 'Fotografije', hint: 'Galerija i naslovna slika' },
  { id: 'reviews', label: 'Recenzije', hint: 'Recenzije i Google link' },
  { id: 'contact', label: 'Kontakt', hint: 'Adresa, telefon i radno vreme' },
  { id: 'booking', label: 'Rezervacije', hint: 'Broj za zakazivanje' },
  { id: 'design', label: 'Izgled', hint: 'Boja sajta' },
  { id: 'help', label: 'Pomoć', hint: 'Uputstvo i lozinka' }
]

let client = null
let headSha = ''
let saved = null
let draft = null
let dirty = false
let activeTab = 'home'
let toastTimer = null
let els = {}

const pending = new Map()
const localUrls = new Map()

applyAccent('gold')
boot()

// Boot / access

async function boot() {
  const token = getSessionToken()
  if (token) {
    openAdmin(token)
    return
  }
  showLoading('Učitavam…')
  const keyFile = await fetchKeyFile()
  if (!keyFile) {
    showSetup('first')
    return
  }
  renderLogin(app, {
    keyFile,
    onSuccess: openAdmin,
    onSetup: (reason) => showSetup(reason)
  })
}

function showSetup(reason) {
  renderSetup(app, {
    reason,
    onSuccess: openAdmin,
    onCancel: reason === 'first' ? null : () => boot()
  })
}

async function openAdmin(token) {
  setSessionToken(token)
  client = createClient(token)
  showLoading('Učitavam sadržaj sajta…')
  try {
    const result = await loadContentForEdit(client)
    headSha = result.headSha
    saved = result.content
    draft = clone(saved)
  } catch (error) {
    if (error.kind === 'auth' || error.kind === 'notfound' || error.kind === 'forbidden') {
      logout()
      showSetup('expired')
      return
    }
    showFatal(error.message || 'Sadržaj nije moguće učitati.')
    return
  }
  applyAccent(draft.accent)
  renderShell()
  renderEditor()
  pushPreview()
}

function showLoading(text) {
  clear(app)
  app.append(h('div', { class: 'login-screen' }, h('p', { class: 'admin-loading' }, text)))
}

function showFatal(message) {
  clear(app)
  app.append(
    h(
      'div',
      { class: 'login-screen' },
      h(
        'div',
        { class: 'login-card' },
        h('h1', {}, 'Nešto nije u redu'),
        h('p', { class: 'login-note' }, message),
        h('button', { class: 'a-btn a-btn-primary a-btn-lg', type: 'button', onclick: () => location.reload() }, 'Pokušaj ponovo')
      )
    )
  )
}

function signOut() {
  if (dirty && !confirm('Imate nesačuvane izmene. Ipak se odjaviti?')) return
  dirty = false
  logout()
  location.reload()
}

// Shell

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
      h(
        'button',
        { class: 'a-btn a-btn-ghost preview-toggle', type: 'button', onclick: togglePreview },
        'Pregled'
      ),
      h('a', { class: 'a-btn a-btn-ghost', href: 'index.html', target: '_blank', rel: 'noopener' }, 'Pogledaj sajt'),
      h('button', { class: 'a-btn a-btn-ghost', type: 'button', onclick: signOut }, 'Odjavi se')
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
    if (event.origin !== window.location.origin) return
    if (event.source !== els.preview?.contentWindow) return
    if (event.data?.type === 'preview-ready') pushPreview()
  })
}

function switchTab(id) {
  activeTab = id
  renderEditor()
  for (const btn of els.nav.querySelectorAll('.admin-nav-btn')) {
    const active = btn.dataset.tab === id
    btn.classList.toggle('is-active', active)
    if (active) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  if (window.matchMedia('(max-width: 1180px)').matches) {
    document.body.classList.remove('show-preview')
  }
}

function togglePreview() {
  document.body.classList.toggle('show-preview')
  if (document.body.classList.contains('show-preview')) pushPreview()
}

// Editor routing + form helpers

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
    design: editorDesign,
    help: editorHelp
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

function iconButton(label, symbol, disabled, onclick) {
  return h(
    'button',
    { class: 'a-btn a-btn-icon', type: 'button', title: label, 'aria-label': label, disabled, onclick },
    symbol
  )
}

function deleteButton(onclick) {
  return h('button', { class: 'a-btn a-btn-danger-ghost', type: 'button', onclick }, 'Obriši')
}

function rowControls(items, index, onDelete) {
  return h(
    'div',
    { class: 'reorder-group' },
    iconButton('Pomeri gore', '↑', index === 0, () => move(items, index, index - 1)),
    iconButton('Pomeri dole', '↓', index === items.length - 1, () => move(items, index, index + 1)),
    deleteButton(onDelete)
  )
}

function move(items, from, to) {
  if (to < 0 || to >= items.length) return
  const [item] = items.splice(from, 1)
  items.splice(to, 0, item)
  markDirty()
  renderEditor()
}

function focusLastCard() {
  const cards = els.editor.querySelectorAll('.price-edit-card')
  cards[cards.length - 1]?.querySelector('input')?.focus()
}

// Photo uploads

function displayUrl(src) {
  return localUrls.get(src) || src
}

async function preparePhoto(file, options) {
  const compressed = await compressImage(file, options)
  const url = URL.createObjectURL(compressed)
  pending.set(url, compressed)
  return url
}

function heroPhotoPanel(title, note) {
  const thumb = h('img', { class: 'hero-thumb', src: displayUrl(draft.heroImage), alt: 'Naslovna fotografija' })
  const status = h('p', { class: 'upload-status' })
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true })
  input.addEventListener('change', async () => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    status.textContent = 'Obrađujem fotografiju…'
    try {
      draft.heroImage = await preparePhoto(file, { maxDimension: 1800, quality: 0.8 })
      thumb.src = draft.heroImage
      status.textContent = 'Fotografija je spremna. Klikni „Sačuvaj” da bude na sajtu.'
      markDirty()
    } catch (error) {
      status.textContent = ''
      toast(error.message || 'Fotografiju nije moguće učitati.', 'error', 9000)
    }
  })
  return panel(
    title,
    note,
    h(
      'div',
      { class: 'hero-editor' },
      thumb,
      h(
        'div',
        { class: 'hero-editor-actions' },
        h('button', { class: 'a-btn a-btn-primary', type: 'button', onclick: () => input.click() }, 'Postavi novu fotografiju'),
        h('small', { class: 'a-hint' }, 'Fotografija se automatski smanjuje i optimizuje.'),
        status,
        input
      )
    )
  )
}

// Home

function editorHome() {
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
    heroPhotoPanel(
      'Glavna fotografija',
      'Velika slika na vrhu sajta. Preporuka: horizontalna fotografija salona ili rada.'
    )
  )
}

// Prices

function editorPrices() {
  const rows = draft.services.map((service, index) =>
    h(
      'div',
      { class: 'price-edit-card' },
      h(
        'div',
        { class: 'price-edit-top' },
        h('span', { class: 'price-edit-index' }, String(index + 1).padStart(2, '0')),
        rowControls(draft.services, index, () => removeItem(draft.services, index, `uslugu „${service.name}”`))
      ),
      h(
        'div',
        { class: 'price-edit-fields' },
        textField('Naziv usluge', service.name, (v) => (service.name = v), {
          placeholder: 'npr. Šišanje + brada'
        }),
        textField('Cena', service.price, (v) => (service.price = v), {
          placeholder: 'npr. 1.200',
          hint: 'Upiši broj (RSD se dodaje sam) ili tekst, npr. „od 1.500 RSD”.'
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
        {
          class: 'a-btn a-btn-dashed',
          type: 'button',
          onclick: () => {
            draft.services.push({ id: createId('s'), name: 'Nova usluga', description: '', price: '' })
            markDirty()
            renderEditor()
            focusLastCard()
          }
        },
        '+ Dodaj novu uslugu'
      )
    )
  )
}

function removeItem(items, index, what) {
  if (!confirm(`Obrisati ${what}?`)) return
  items.splice(index, 1)
  markDirty()
  renderEditor()
}

// Photos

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
        h('img', { src: displayUrl(photo.src), alt: photo.alt || '', loading: 'lazy' }),
        altInput,
        h(
          'div',
          { class: 'photo-actions' },
          iconButton('Pomeri levo', '←', index === 0, () => move(draft.gallery, index, index - 1)),
          iconButton('Pomeri desno', '→', index === draft.gallery.length - 1, () =>
            move(draft.gallery, index, index + 1)
          ),
          deleteButton(() => removeItem(draft.gallery, index, 'ovu fotografiju iz galerije'))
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
    for (const [i, file] of files.entries()) {
      status.textContent = `Obrađujem ${i + 1} od ${files.length}…`
      try {
        const url = await preparePhoto(file, { maxDimension: 1200, quality: 0.76 })
        draft.gallery.push({ id: createId('p'), src: url, alt: '' })
        done += 1
        markDirty()
      } catch (error) {
        toast(error.message || 'Neka fotografija nije uspela.', 'error', 9000)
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
      'Možeš dodati koliko god fotografija želiš, sve se prikazuju u galeriji. Prva je najveća, pa postavi najbolju. Opis se ne prikazuje na sajtu, služi samo za Google pretragu.',
      gallery,
      addBtn,
      status,
      fileInput
    ),
    heroPhotoPanel('Naslovna fotografija', 'Velika slika na vrhu početne strane.')
  )
}

// Reviews

function editorReviews() {
  const rows = draft.reviews.map((review, index) =>
    h(
      'div',
      { class: 'price-edit-card' },
      h(
        'div',
        { class: 'price-edit-top' },
        h('span', { class: 'price-edit-index' }, String(index + 1).padStart(2, '0')),
        rowControls(draft.reviews, index, () =>
          removeItem(draft.reviews, index, `recenziju „${review.name || 'bez imena'}”`)
        )
      ),
      textField('Ime', review.name, (v) => (review.name = v), { placeholder: 'Ime klijenta' }),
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
      'Dodaj, obriši ili preuredi recenzije. Sve recenzije se prikazuju sa 5 zvezdica. Ako obrišeš sve, deo sa recenzijama se ne prikazuje.',
      h('div', { class: 'price-edit-list' }, ...rows),
      draft.reviews.length ? null : h('p', { class: 'a-empty' }, 'Još nema recenzija. Dodaj prvu ispod.'),
      h(
        'button',
        {
          class: 'a-btn a-btn-dashed',
          type: 'button',
          onclick: () => {
            draft.reviews.push({ id: createId('r'), name: '', text: '' })
            markDirty()
            renderEditor()
            focusLastCard()
          }
        },
        '+ Dodaj recenziju'
      )
    )
  )
}

// Contact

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
        iconButton('Pomeri gore', '↑', index === 0, () => move(draft.hours, index, index - 1)),
        iconButton('Pomeri dole', '↓', index === draft.hours.length - 1, () => move(draft.hours, index, index + 1)),
        deleteButton(() => removeItem(draft.hours, index, `dan „${row.day}”`))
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
      textField('Mobilni telefon', draft.contact.mobilni, (v) => (draft.contact.mobilni = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49'
      }),
      textField('Fiksni telefon', draft.contact.fiksni, (v) => (draft.contact.fiksni = v), {
        type: 'tel',
        placeholder: 'npr. 013 343 533',
        hint: 'Ostavi prazno ako ne postoji.'
      }),
      textField('Link za mapu', draft.contact.mapUrl, (v) => (draft.contact.mapUrl = v), {
        hint: 'Ostavi prazno ako ne želiš dugme „Otvori u Google mapama”.'
      })
    ),
    panel(
      'Radno vreme',
      'Prikazuje se u delu sa kontaktom. Dane piši punim imenom (npr. „Ponedeljak”) da bi današnji dan bio istaknut. Možeš dodati i napomenu kao red (npr. „Praznik — zatvoreno”).',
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
      'Nalepi pun link do profila salona. Ostavi prazno ako salon nema profil — ikonica se tada ne prikazuje.',
      textField('Instagram', draft.social.instagram, (v) => (draft.social.instagram = v), {
        placeholder: 'https://instagram.com/...'
      }),
      textField('Facebook', draft.social.facebook, (v) => (draft.social.facebook = v), {
        placeholder: 'https://facebook.com/...'
      })
    )
  )
}

// Booking

function editorBooking() {
  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Zakazivanje termina',
      'Dugme „Zakaži termin” na sajtu otvara prozor sa brojevima za poziv.',
      textField('Glavni broj za zakazivanje', draft.booking.phone, (v) => (draft.booking.phone = v), {
        type: 'tel',
        placeholder: 'npr. 064 427 54 49',
        hint: 'Prikazuje se prvi. Mobilni i fiksni iz dela „Kontakt” se prikazuju ispod njega.'
      }),
      textArea('Napomena uz rezervaciju', draft.booking.note, (v) => (draft.booking.note = v), {
        rows: 3,
        hint: 'Kratka poruka na vrhu prozora za rezervaciju.'
      })
    )
  )
}

// Design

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
      { class: `accent-card${draft.accent === accent.id ? ' is-selected' : ''}` },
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
    )
  )
}

// Help + change password

function editorHelp() {
  const pass1 = h('input', { type: 'password', autocomplete: 'new-password' })
  const pass2 = h('input', { type: 'password', autocomplete: 'new-password' })
  const status = h('p', { class: 'upload-status' })
  const button = h('button', { class: 'a-btn a-btn-primary', type: 'button' }, 'Promeni lozinku')
  button.addEventListener('click', async () => {
    const problem = passwordProblem(pass1.value, pass2.value)
    if (problem) {
      status.textContent = problem
      return
    }
    button.disabled = true
    status.textContent = 'Čuvam novu lozinku…'
    try {
      headSha = await storeKey(client, pass1.value, headSha)
      pass1.value = ''
      pass2.value = ''
      status.textContent = 'Lozinka je promenjena. Od sada se prijavljuješ novom lozinkom.'
    } catch (error) {
      status.textContent = error.message || 'Promena nije uspela.'
    } finally {
      button.disabled = false
    }
  })

  const tip = (title, text) => h('div', { class: 'help-item' }, h('strong', {}, title), h('p', {}, text))

  return h(
    'div',
    { class: 'a-stack' },
    panel(
      'Kako radi',
      null,
      tip(
        '1. Izmeni',
        'Izaberi deo levo (Cenovnik, Fotografije…), promeni šta želiš. Pregled desno se menja odmah, ali to vidiš samo ti.'
      ),
      tip('2. Sačuvaj', 'Klikni „Sačuvaj”. Izmene se na pravom sajtu pojavljuju za oko 1–2 minuta.'),
      tip('Pogrešila sam?', '„Poništi” vraća sve na poslednje sačuvano stanje. Svaka sačuvana verzija sajta se čuva zauvek, pa se uvek može vratiti i starija.'),
      tip('Odjava', 'Kada zatvoriš karticu pregledača, automatski si odjavljena. Na tuđem računaru uvek klikni „Odjavi se”.')
    ),
    panel(
      'Promena lozinke',
      `Lozinka za ulazak u administraciju. Bar ${config.minPasswordLength} znakova — najlakše je nekoliko reči.`,
      h('label', { class: 'a-field' }, h('span', { class: 'a-label' }, 'Nova lozinka'), pass1),
      h('label', { class: 'a-field' }, h('span', { class: 'a-label' }, 'Ponovi novu lozinku'), pass2),
      button,
      status
    ),
    panel(
      'Važno jednom godišnje',
      null,
      tip(
        'Domen',
        'Domen sajta se plaća godišnje. Kod firme gde je domen kupljen uključi automatsko produženje i proveri da kartica nije istekla. Ako domen istekne, sajt prestaje da radi.'
      ),
      tip(
        'Zaboravljena lozinka',
        'Na ekranu za prijavu klikni „Zaboravili ste lozinku?” i prati korake. Potreban je samo GitHub nalog salona.'
      ),
      tip(
        'GitHub nalog',
        'Sačuvaj lozinku i „recovery codes” za GitHub nalog salona na sigurnom mestu. Bez njih se nalog ne može povratiti.'
      )
    )
  )
}

// Validation

function validate(content) {
  if (!content.salon.name.trim()) return 'Upiši naziv salona (deo „Početna”).'
  const unnamed = content.services.findIndex((s) => !s.name.trim())
  if (unnamed !== -1) return `Usluga broj ${unnamed + 1} nema naziv (deo „Cenovnik”).`
  if (!phoneToIntl(content.booking.phone) && !phoneToIntl(content.contact.mobilni) && !phoneToIntl(content.contact.fiksni)) {
    return 'Upiši bar jedan broj telefona (deo „Kontakt” ili „Rezervacije”).'
  }
  const links = [
    ['Link za mapu', content.contact.mapUrl],
    ['Instagram', content.social.instagram],
    ['Facebook', content.social.facebook],
    ['Link ka Google recenzijama', content.reviewsMeta.url]
  ]
  for (const [label, url] of links) {
    if (!isWebUrl(url)) return `„${label}” mora da počinje sa https:// (ili ostavi prazno).`
  }
  return ''
}

// Save / undo / dirty state

function markDirty() {
  dirty = true
  updateSavebar()
  pushPreview()
}

function updateSavebar() {
  if (!els.saveStatus) return
  const clean = !dirty
  clear(els.saveStatus)
  els.saveStatus.append(
    h('span', { class: `status-dot${clean ? '' : ' is-dirty'}` }),
    h('span', {}, clean ? 'Sve izmene su sačuvane.' : 'Ima nesačuvanih izmena.')
  )
  els.undoBtn.disabled = clean
}

function newUploadPath(file) {
  const ext = file.type === 'image/jpeg' ? 'jpg' : 'webp'
  const rand = Math.random().toString(36).slice(2, 8)
  return `${config.uploadDir}/${Date.now()}-${rand}.${ext}`
}

async function save() {
  const problem = validate(draft)
  if (problem) {
    toast(problem, 'error', 7000)
    return
  }

  els.saveBtn.disabled = true
  els.saveBtn.textContent = 'Čuvam…'
  try {
    const final = clone(draft)
    const newImages = []
    const assigned = new Map()
    const persist = (src) => {
      if (!pending.has(src)) return src
      if (!assigned.has(src)) {
        const blob = pending.get(src)
        const path = newUploadPath(blob)
        assigned.set(src, path)
        newImages.push({ path, blob })
      }
      return assigned.get(src)
    }
    final.heroImage = persist(final.heroImage)
    for (const photo of final.gallery) photo.src = persist(photo.src)

    const stillUsed = new Set(uploadedImagePaths(final))
    const removePaths = [...new Set(uploadedImagePaths(saved))].filter((path) => !stillUsed.has(path))

    headSha = await saveContentToRepo(client, { baseSha: headSha, content: final, newImages, removePaths })

    for (const [url, path] of assigned) {
      localUrls.set(path, url)
      pending.delete(url)
    }
    discardPending()

    saved = final
    draft = clone(final)
    dirty = false
    updateSavebar()
    renderEditor()
    pushPreview()
    toast('Sačuvano! Izmene će na sajtu biti vidljive za oko 1–2 minuta.', 'success', 6000)
  } catch (error) {
    console.error(error)
    if (error.kind === 'auth') {
      toast(`${error.message} Tvoje izmene nisu sačuvane.`, 'error', 12000)
    } else {
      toast(error.message || 'Čuvanje nije uspelo. Pokušaj ponovo.', 'error', 9000)
    }
  } finally {
    els.saveBtn.disabled = false
    els.saveBtn.textContent = 'Sačuvaj'
  }
}

function discardPending() {
  for (const url of pending.keys()) URL.revokeObjectURL(url)
  pending.clear()
}

function undo() {
  if (dirty && !confirm('Poništiti sve nesačuvane izmene?')) return
  draft = clone(saved)
  discardPending()
  dirty = false
  applyAccent(draft.accent)
  renderEditor()
  updateSavebar()
  pushPreview()
  toast('Izmene su poništene.')
}

function previewContent() {
  const content = clone(draft)
  content.heroImage = displayUrl(content.heroImage)
  for (const photo of content.gallery) photo.src = displayUrl(photo.src)
  return content
}

const pushPreview = debounce(() => {
  const frame = els.preview
  if (!frame || !frame.contentWindow || !draft) return
  frame.contentWindow.postMessage({ type: 'preview-content', content: previewContent() }, window.location.origin)
}, 140)

// Toast

function toast(message, type = 'success', duration = 4000) {
  if (!els.toast) return
  clearTimeout(toastTimer)
  els.toast.textContent = message
  els.toast.className = `toast is-visible ${type === 'error' ? 'is-error' : 'is-success'}`
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible')
  }, duration)
}
