# Frizerski salon — demo site + mini admin

A fast, minimal one-page site for a barbershop, plus a very simple admin panel
for the owner. Serbian copy is visitor-facing; this README is in English.

- **Frontend:** Vite + plain HTML/CSS/JavaScript (no framework, no build magic).
- **Public site:** `index.html`
- **Admin:** `admin.html` (button "ADMIN" in the footer, plus a small link in the header)
- **Data:** everything (texts, prices, photos, hours, booking) lives in one content object.
- **Demo storage:** browser `localStorage`, seeded from `src/seed.js`.
- **Production storage:** optional free Supabase (one JSON row + Storage bucket).
- **Hosting:** any static host free tier — Cloudflare Pages, Netlify or Vercel.
- **Cost:** €0/month for a normal barbershop site.

---

## 1. Run locally

```bash
npm install
npm run dev
```

Open the printed URL (usually `http://localhost:5173`).
Admin: `http://localhost:5173/admin.html`.

Production build:

```bash
npm run build
npm run preview
```

In demo mode, changes are saved **only in the browser you used**. Clearing site
data (or another device/browser) shows the sample content again. Connect
Supabase (section 4) for real, shared persistence.

---

## 2. Deploy for free

The build output is a fully static `dist/` folder.

### Cloudflare Pages (recommended, generous free tier)

1. Push this folder to a GitHub/GitLab repository.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Build command: `npm run build` · Output directory: `dist`.
4. Add environment variables from section 3/4 if needed, then deploy.
5. Optional custom domain: add it in Pages → Custom domains.

### Netlify

Create a site from the Git repo. Build command `npm run build`, publish
directory `dist`. Add the same environment variables.

### Vercel

Import the repo, framework preset **Vite**, output directory `dist`. Add the
same environment variables.

`public/_headers` adds basic security headers and noindex for the admin page on
hosts that support it (Cloudflare Pages / Netlify).

---

## 3. Turn on the admin password

Copy `.env.example` to `.env` and set:

```env
VITE_ADMIN_PASSWORD=your-password-here
```

Restart `npm run dev` / redeploy. Visiting `/admin.html` now shows a login
screen; the session lasts until the browser tab is closed or "Odjavi se" is
clicked.

> **Important:** this is a soft gate. Vite embeds the value in the public JS, so
> a determined person can read it. For real protection, put the admin page
> behind **Cloudflare Access** (free for small teams) or host-level basic auth,
> and/or add Supabase Auth. The admin UI is deliberately separate at
> `/admin.html`, which makes protecting that single path easy.

---

## 4. Connect Supabase (free) for real persistence

Supabase's free tier is enough: one row for content, one public bucket for
photos.

1. Create a project at <https://supabase.com>.
2. Open **SQL Editor** and run:

```sql
-- Content: one JSON row.
create table if not exists public.site_content (
  id integer primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

-- Demo-friendly policies. See the security note below before going live.
create policy "site content read"   on public.site_content for select using (true);
create policy "site content insert" on public.site_content for insert with check (true);
create policy "site content update" on public.site_content for update using (true) with check (true);
```

3. Create the photo bucket and policies:

```sql
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

create policy "photos public read" on storage.objects
for select using (bucket_id = 'photos');

create policy "photos public insert" on storage.objects
for insert with check (bucket_id = 'photos');

create policy "photos public update" on storage.objects
for update using (bucket_id = 'photos') with check (bucket_id = 'photos');

create policy "photos public delete" on storage.objects
for delete using (bucket_id = 'photos');
```

4. Copy the project URL and **anon public** key into `.env`:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

5. Restart / redeploy. The same admin now writes to Supabase, and images upload
   to Storage. No code changes required.

**Security note:** the policies above are open (good for a demo, not for a
public production site). Before launch, either:

- protect `/admin.html` with Cloudflare Access, or
- switch to Supabase Auth (email/password), sign the admin in, and change the
  write/update/delete policies to require `auth.role() = 'authenticated'`.

The frontend already hides the admin behind `admin.html`; adding real auth is a
small, isolated change in `src/admin.js` + Supabase policies.

---

## 5. How the owner uses the admin

1. Open the website and click **ADMIN** in the footer.
2. Pick a section on the left (Početna, Cenovnik, Fotografije…).
3. Edit. The phone preview on the right updates as you type.
4. Press **Sačuvaj**. A green confirmation appears.
5. Press **Poništi** to throw away unsaved changes.
6. Photos: click **Dodaj fotografije**; they are resized/compressed in the
   browser (WebP/JPEG, max ~1200px; hero ~1800px) so the site stays fast.
7. Booking: choose Telefon / Viber / WhatsApp. The chosen method is highlighted
   on the site; all filled channels remain visible in the booking window. The
   optional form composes a message and opens the chosen channel (with
   copy-to-clipboard fallback for Viber/phone).

The "Demo" pill in the admin header means changes are saved only in this
browser. It disappears once Supabase env variables are configured.

---

## 6. Project structure

```
index.html            public page shell
admin.html            admin page shell
src/
  main.js             public page boot / live-preview listener / JSON-LD
  admin.js            admin screens, editors, save + undo, live preview
  site.js             public page renderer (data → DOM)
  seed.js             default content: texts, services, photos, hours…
  store.js            localStorage + Supabase adapters, image upload/cleanup
  images.js           client-side resize/compress
  accents.js          accent presets
  config.js           env-driven configuration
  util.js             DOM + phone/URL helpers
  style.css           all styles (public + admin)
public/images/        placeholder photos (Unsplash, free to use)
public/_headers       small security headers / admin noindex
```

Everything editable is in the content object (`src/seed.js` is the initial
example). All content is normalized in `store.js`, so adding a new field later
won't break saved data.

---

## 7. Placeholders to replace before launch

- Salon name: **Frizerski salon [Ime]**.
- Tagline, about text, address, phone, email, maps link, social profiles.
- Prices (RSD), service names/descriptions, working hours.
- Photos: the bundled images are Unsplash placeholders; replace with the
  salon's own photos via the admin.
- Booking numbers and preferred channel.
- Accent colour (gold by default; copper, olive or wine presets available).

Google Fonts and the Google Maps embed are loaded from the free public
services; if either is blocked, the site still works with system fonts / a
"open in maps" link.
