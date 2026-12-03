// ---------------------------------------------------------------------------
// Central configuration.
//
// Demo mode (default): everything is stored in the browser's localStorage.
// Production mode: set the VITE_SUPABASE_* variables (see .env.example) and the
// exact same admin UI will write to Supabase instead. No code changes needed.
// ---------------------------------------------------------------------------

const env = import.meta.env

export const config = {
  // Leave empty for the demo (admin opens without a password).
  // Set VITE_ADMIN_PASSWORD to show a simple login screen.
  // NOTE: this is a soft, client-side gate. For real protection use Supabase
  // Auth or protect /admin.html at the hosting provider level (see README).
  adminPassword: env.VITE_ADMIN_PASSWORD || '',

  supabaseUrl: (env.VITE_SUPABASE_URL || '').replace(/\/+$/, ''),
  supabaseKey: env.VITE_SUPABASE_ANON_KEY || '',
  supabaseTable: env.VITE_SUPABASE_TABLE || 'site_content',
  supabaseBucket: env.VITE_SUPABASE_BUCKET || 'photos',

  storageKey: 'frizerski-salon-content-v1'
}

export const useSupabase = Boolean(config.supabaseUrl && config.supabaseKey)
