// Frontend uchun Supabase env konfiguratsiyasi (.env dan o'qiladi)
export const SUPABASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL
    ? String(import.meta.env.VITE_SUPABASE_URL).trim().replace(/\/+$/, '')
    : '';

export const SUPABASE_PUBLISHABLE_KEY =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY
    ? String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY).trim()
    : '';

export const isFrontendSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
