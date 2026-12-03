// ---------------------------------------------------------------------------
// Content storage.
//
// • Demo / local: localStorage, seeded from src/seed.js.
// • Production:    one row in Supabase (`site_content`) + a public Storage
//                  bucket for photos. Enabled automatically by .env variables.
//
// The rest of the app only talks to loadContent(), saveContent(), uploadImage().
// ---------------------------------------------------------------------------

import { seed } from './seed.js'
import { config, useSupabase } from './config.js'
import { clone } from './util.js'
import { fileToDataUrl } from './images.js'

/** Fill in any missing fields (also makes future data additions painless). */
function normalize(data) {
  const base = clone(seed)
  if (!data || typeof data !== 'object') return base
  return {
    ...base,
    ...data,
    salon: { ...base.salon, ...(data.salon || {}) },
    contact: { ...base.contact, ...(data.contact || {}) },
    social: { ...base.social, ...(data.social || {}) },
    booking: { ...base.booking, ...(data.booking || {}) },
    reviewsMeta: { ...base.reviewsMeta, ...(data.reviewsMeta || {}) },
    services: Array.isArray(data.services) ? data.services : base.services,
    gallery: Array.isArray(data.gallery) ? data.gallery : base.gallery,
    hours: Array.isArray(data.hours) ? data.hours : base.hours,
    reviews: Array.isArray(data.reviews) ? data.reviews : base.reviews,
    accent: data.accent || base.accent,
    heroImage: data.heroImage || base.heroImage
  }
}

// ---------------------------------------------------------------------------
// Supabase REST helpers (no SDK needed, works on any static host)
// ---------------------------------------------------------------------------

function sbHeaders(extra = {}) {
  return {
    apikey: config.supabaseKey,
    Authorization: `Bearer ${config.supabaseKey}`,
    ...extra
  }
}

async function supabaseLoad() {
  const url = `${config.supabaseUrl}/rest/v1/${config.supabaseTable}?id=eq.1&select=data`
  const res = await fetch(url, { headers: sbHeaders() })
  if (!res.ok) throw new Error(`Supabase read failed (${res.status})`)
  const rows = await res.json()
  if (!Array.isArray(rows) || rows.length === 0) return clone(seed)
  return normalize(rows[0].data)
}

async function supabaseSave(content) {
  const url = `${config.supabaseUrl}/rest/v1/${config.supabaseTable}`
  const res = await fetch(url, {
    method: 'POST',
    headers: sbHeaders({
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    }),
    body: JSON.stringify({ id: 1, data: content, updated_at: new Date().toISOString() })
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Supabase save failed (${res.status}). ${detail}`)
  }
}

async function supabaseUpload(file) {
  const ext = (file.name.split('.').pop() || 'webp').toLowerCase()
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const res = await fetch(
    `${config.supabaseUrl}/storage/v1/object/${config.supabaseBucket}/${path}`,
    {
      method: 'POST',
      headers: sbHeaders({
        'Content-Type': file.type || 'image/webp',
        'x-upsert': 'true'
      }),
      body: file
    }
  )
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Upload failed (${res.status}). ${detail}`)
  }
  return `${config.supabaseUrl}/storage/v1/object/public/${config.supabaseBucket}/${path}`
}

async function supabaseDeleteImage(url) {
  const marker = `/storage/v1/object/public/${config.supabaseBucket}/`
  if (!url || !url.includes(marker)) return
  const path = url.split(marker)[1]
  if (!path) return
  try {
    await fetch(`${config.supabaseUrl}/storage/v1/object/${config.supabaseBucket}/${path}`, {
      method: 'DELETE',
      headers: sbHeaders()
    })
  } catch {
    // Best effort cleanup — an orphaned image does not break the site.
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function loadContent() {
  if (useSupabase) {
    try {
      return await supabaseLoad()
    } catch (error) {
      console.error(error)
      return clone(seed)
    }
  }
  try {
    const raw = localStorage.getItem(config.storageKey)
    return raw ? normalize(JSON.parse(raw)) : clone(seed)
  } catch (error) {
    console.warn('Local content could not be read, using sample data.', error)
    return clone(seed)
  }
}

export async function saveContent(content) {
  if (useSupabase) {
    await supabaseSave(content)
    return
  }
  try {
    localStorage.setItem(config.storageKey, JSON.stringify(content))
  } catch (error) {
    if (error && (error.name === 'QuotaExceededError' || error.code === 22)) {
      throw new Error(
        'Prostor za fotografije je pun. Obrišite nekoliko fotografija ili ih ubacite u manjoj rezoluciji.'
      )
    }
    throw error
  }
}

export async function uploadImage(file) {
  if (useSupabase) return supabaseUpload(file)
  return fileToDataUrl(file)
}

/** Remove images that are no longer used (Supabase only, best effort). */
export async function cleanupImages(removedUrls) {
  if (!useSupabase) return
  await Promise.all([...new Set(removedUrls)].map(supabaseDeleteImage))
}

export function resetDemoData() {
  localStorage.removeItem(config.storageKey)
}
