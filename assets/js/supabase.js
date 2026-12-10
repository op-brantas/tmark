// assets/js/supabase.js

import { SUPABASE, GAS, STORAGE, PATHS } from './config.js';
import { driveUrl } from './format.js';

const SUPABASE_URL = "https://taxbhpyjzbetsmxyxzwd.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRheGJocHlqemJldHNteHl4endkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ5MTQsImV4cCI6MjExMjIwMDkxNH0.dDZWXCIni1gvehgaQI4l4SJ9-2zTqKGEbJf9C48a3MQ";

const DEFAULT_PEGAWAI_IMG = PATHS.pegawaiFallback;
const LAST_PROFILE_CACHE_KEY = STORAGE.lastProfile;

let supabaseClient = null;

export function initSupabase() {
  if (supabaseClient) return supabaseClient;
  if (typeof window.supabase !== "undefined") {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return supabaseClient;
  }
  console.error("Supabase SDK belum dimuat di HTML.");
  return null;
}

export function getDriveImageUrl(fileId, fallback = DEFAULT_PEGAWAI_IMG) {
  return driveUrl(fileId, fallback);
}

// ==========================================
// FUNGSI LOGIN
// ==========================================
export async function login(idPetugas, password) {
  const client = initSupabase();
  if (!client) throw new Error("Supabase belum siap.");

  const cleanId = idPetugas.trim().toUpperCase();

  // Cari email asli dari ID Petugas (via tabel users)
  const { data: userProfile } = await client
    .from("users")
    .select("email_apps")
    .eq("id_petugas", cleanId)
    .maybeSingle();

  const email = userProfile?.email_apps || (cleanId.toLowerCase().replace(/\s+/g, "") + "@bbws-brantas.go.id");

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const { data: profile, error: profError } = await client
    .from("users")
    .select("*")
    .eq("auth_id", data.user.id)
    .single();

  if (profError) throw profError;

  // Hanya simpan profil, token sudah disimpan otomatis oleh Supabase di sb-*-auth-token
  localStorage.setItem(LAST_PROFILE_CACHE_KEY, JSON.stringify(profile));

  return { user: data.user, profile };
}

// ==========================================
// FUNGSI CHECK SESSION (DIPERBAIKI)
// ==========================================
function readCache() {
  try { return JSON.parse(localStorage.getItem(LAST_PROFILE_CACHE_KEY)); } catch { return null; }
}

export async function checkSession() {
  const client = initSupabase();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const cached = readCache();

  if (!client) return offline && cached ? { session: null, profile: cached, isCached: true } : null;

  try {
    const { data, error } = await client.auth.getSession();
    const session = data?.session;

    if (error || !session) {
      if (offline && cached) return { session: null, profile: cached, isCached: true };
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
      localStorage.removeItem(LAST_PROFILE_CACHE_KEY);
      return null; // halaman akan redirect ke login
    }

    const { data: profile } = await client
      .from('users').select('*').eq('auth_id', session.user.id).maybeSingle();

    if (profile) {
      localStorage.setItem(LAST_PROFILE_CACHE_KEY, JSON.stringify(profile));
      return { session, profile, isCached: false };
    }

    // Jika profil gagal dimuat (jaringan), pakai cache hanya jika milik pengguna yang sama
    if (cached && cached.auth_id === session.user.id) return { session, profile: cached, isCached: true };
    return null;
  } catch {
    return cached ? { session: null, profile: cached, isCached: true } : null;
  }
}

// ==========================================
// FUNGSI REFRESH PROFILE (LEBIH EFISIEN)
// ==========================================
export async function refreshUserProfile() {
  const sessionData = await checkSession();
  if (!sessionData?.profile) return null;
  return sessionData.profile;
}

// ==========================================
// FUNGSI LOGOUT (BERSIH TOTAL)
// ==========================================
export async function logout() {
  const client = initSupabase();
  try { await client?.auth.signOut(); } catch (_) {}
  
  // Bersihkan semua data lokal
  Object.keys(localStorage)
    .filter((k) => k.startsWith('sb-') || k.startsWith('bbws_laporan_draft') || k === 'bbws_wilayah_history_v2')
    .forEach((k) => localStorage.removeItem(k));
    
  localStorage.removeItem(STORAGE.session);
  localStorage.removeItem(LAST_PROFILE_CACHE_KEY);
  
  // Hapus foto dari IndexedDB
  try {
    const { clearLocalPhotos } = await import('./camera-store.js');
    await clearLocalPhotos();
  } catch (_) {}
  
  window.location.href = PATHS.login;
}
