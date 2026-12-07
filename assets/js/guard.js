// ============================================================
// guard.js — Auth guard reusable
// ============================================================
import { checkSession, logout } from './supabase.js';
import { PATHS, STORAGE, ROLES } from './config.js';

/**
 * Pastikan user sudah login. Return profile atau redirect.
 */
export async function requireAuth() {
  const session = await checkSession();
  if (!session || !session.profile) {
    window.location.href = PATHS.login;
    return null;
  }
  // cache profil untuk fallback offline
  try {
    localStorage.setItem(STORAGE.lastProfile, JSON.stringify(session.profile));
  } catch (e) {}
  return session.profile;
}

/**
 * Pastikan user adalah admin. Redirect ke home jika bukan.
 */
export async function requireAdmin() {
  const profile = await requireAuth();
  if (!profile) return null;
  if (profile.role !== ROLES.ADMIN) {
    alert('Halaman ini hanya untuk Admin.');
    window.location.href = PATHS.home;
    return null;
  }
  return profile;
}

/**
 * Cek role tanpa redirect (untuk kondisional UI).
 */
export function hasRole(profile, role) {
  return profile && profile.role === role;
}

/**
 * Ambil profil dari cache lokal (untuk fallback offline).
 */
export function getCachedProfile() {
  try {
    const raw = localStorage.getItem(STORAGE.lastProfile);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export async function doLogout() {
  await logout();
}
