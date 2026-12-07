// ============================================================
// format.js — Helper formatting
// ============================================================
import { PATHS } from './config.js';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli',
                'Agustus','September','Oktober','November','Desember'];

export function toIsoDate(input) {
  if (!input) return '';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const d = new Date(input);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTanggal(dateInput, opts = {}) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  if (opts.short) {
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }
  if (opts.full) {
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  return d.toLocaleDateString('id-ID', {
    day: '2-digit', month: '2-digit', year: 'numeric'
  });
}

export function formatJam(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function formatAngka(n) {
  if (n == null || isNaN(n)) return '0';
  return Number(n).toLocaleString('id-ID');
}

/**
 * Ubah Google Drive ID atau URL menjadi URL gambar.
 * @param {string} idOrUrl - Drive file ID atau URL lengkap
 * @param {string} fallback - URL fallback
 */
export function driveUrl(idOrUrl, fallback = PATHS.pegawaiFallback) {
  if (!idOrUrl || String(idOrUrl).trim() === '') return fallback;
  const val = String(idOrUrl).trim();
  if (val.startsWith('http://') || val.startsWith('https://')) return val;
  if (val.startsWith('data:')) return val;
  return `https://lh3.googleusercontent.com/d/${val}`;
}

export function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function debounce(fn, delay = 200) {
  let t = null;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), delay);
  };
}

export function throttle(fn, limit = 100) {
  let inThrottle = false;
  return function (...args) {
    if (!inThrottle) {
      fn.apply(this, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}
