// assets/js/supabase.js

// assets/js/supabase.js
import { SUPABASE, GAS, STORAGE, PATHS } from './config.js';
import { driveUrl } from './format.js';

const SUPABASE_URL = "https://taxbhpyjzbetsmxyxzwd.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRheGJocHlqemJldHNteHl4endkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ5MTQsImV4cCI6MjExMjIwMDkxNH0.dDZWXCIni1gvehgaQI4l4SJ9-2zTqKGEbJf9C48a3MQ";
const GAS_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbwtrtqcocpYEFq1IK0arNzj0WHw5w8jSf7XJqMyAPHVt6c5XJ4uJaVF-yNrh3ekMfiwgQ/exec";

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

// Alias lama; logikanya satu sumber di format.js (driveUrl)
export function getDriveImageUrl(fileId, fallback = DEFAULT_PEGAWAI_IMG) {
  return driveUrl(fileId, fallback);
}

// ==========================================
// FUNGSI LOGIN (BERSIH DARI DUPLIKASI)
// ==========================================
export async function login(idPetugas, password) {
  const client = initSupabase();
  if (!client) throw new Error("Supabase belum siap.");

  // Paksa ID Petugas menjadi HURUF BESAR agar cocok dengan database
  const cleanId = idPetugas.trim().toUpperCase();

  // 1. Cari email asli berdasarkan ID Petugas
  const { data: userProfile } = await client
    .from("users")
    .select("email_apps")
    .eq("id_petugas", cleanId)
    .maybeSingle();

  let email = "";

  // 2. Tentukan email
  if (userProfile && userProfile.email_apps) {
    email = userProfile.email_apps;
  } else {
    // Fallback jika tidak ketemu
    email = cleanId.toLowerCase().replace(/\s+/g, "") + "@bbws-brantas.go.id";
  }

  // 3. Proses Login
  const { data, error } = await client.auth.signInWithPassword({
    email: email,
    password: password
  });

  if (error) throw error;

  // 4. Ambil profil lengkap
  const { data: profile, error: profError } = await client
    .from("users")
    .select("*")
    .eq("auth_id", data.user.id)
    .single();

  if (profError) throw profError;

  // 5. Simpan session
  localStorage.setItem(STORAGE.session, JSON.stringify({
    access_token: data.session?.access_token ?? null,
    refresh_token: data.session?.refresh_token ?? null,
    user: data.user,
    profile
  }));
  localStorage.setItem(LAST_PROFILE_CACHE_KEY, JSON.stringify(profile));

  return { user: data.user, profile };
}

export async function checkSession() {
  try {
    const client = initSupabase();
    if (!client) {
      const cached = localStorage.getItem(LAST_PROFILE_CACHE_KEY);
      return cached ? { session: null, profile: JSON.parse(cached), isCached: true } : null;
    }

    const { data, error } = await client.auth.getSession();

    if (error || !data || !data.session) {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          localStorage.removeItem(k);
        }
      });
      const cached = localStorage.getItem(LAST_PROFILE_CACHE_KEY);
      return cached ? { session: null, profile: JSON.parse(cached), isCached: true } : null;
    }

    const { data: profile } = await client
      .from("users")
      .select("*")
      .eq("auth_id", data.session.user.id)
      .single();

    if (profile) {
      localStorage.setItem(LAST_PROFILE_CACHE_KEY, JSON.stringify(profile));
      return { session: data.session, profile, isCached: false };
    }

    const cached = localStorage.getItem(LAST_PROFILE_CACHE_KEY);
    return cached ? { session: data.session, profile: JSON.parse(cached), isCached: true } : null;
  } catch (e) {
    const cached = localStorage.getItem(LAST_PROFILE_CACHE_KEY);
    return cached ? { session: null, profile: JSON.parse(cached), isCached: true } : null;
  }
}

export async function refreshUserProfile() {
  const sessionData = await checkSession();
  if (!sessionData) return null;

  const client = initSupabase();
  let profile = sessionData.profile || {};

  try {
    const userId = sessionData.session?.user?.id || sessionData.user?.id;
    if (client && userId) {
      const { data, error } = await client
        .from("users")
        .select("*")
        .eq("auth_id", userId)
        .single();

      if (!error && data) {
        profile = { ...profile, ...data };
        localStorage.setItem(LAST_PROFILE_CACHE_KEY, JSON.stringify(profile));
      }
    }
  } catch (e) {
    console.warn("Mode offline: menggunakan cache profil sesi lokal.");
  }

  return profile;
}

export async function logout() {
  const client = initSupabase();
  if (client) {
    await client.auth.signOut();
  }
  localStorage.removeItem(STORAGE.session);
  localStorage.removeItem(LAST_PROFILE_CACHE_KEY);
  window.location.href = PATHS.login;
}
