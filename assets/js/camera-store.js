// assets/js/camera-store.js

const DB_NAME = 'BBWS_Camera_DB';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';
const MAX_TRIES = 10;

const GAS_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbwtrtqcocpYEFq1IK0arNzj0WHw5w8jSf7XJqMyAPHVt6c5XJ4uJaVF-yNrh3ekMfiwgQ/exec'; // Ganti jika URL GAS berubah

const wait = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const wibDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const photoId = (kind, mode, eventId) => (kind === 'progress' || !kind ? String(mode) : `${kind}_${eventId}`);
let uploading = false;

/* ========== DATABASE ========== */
let dbPromise = null;
export function initDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = (e) => {
      const db = e.target.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      db.onclose = () => { dbPromise = null; };
      resolve(db);
    };
    req.onerror = (e) => { dbPromise = null; reject(e.target.error); };
  });
  return dbPromise;
}

const store = async (name, mode = 'readonly') => (await initDB()).transaction(name, mode).objectStore(name);

/* ========== TUGAS AKTIF ========== */
// Tugas yang sedang dikerjakan: diisi halaman tugas.html lewat sessionStorage/localStorage
// ('bbws_active_task' = JSON {id, judul, nama_saluran, daerah_irigasi, progres, returnUrl})
// atau lewat query ?tugas=ID&judul=...&progres=50. Jika Anda sudah punya versi sendiri, pakai yang itu.
export async function getActiveTaskContext() {
  try {
    const raw = sessionStorage.getItem('bbws_active_task') || localStorage.getItem('bbws_active_task');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  const q = new URLSearchParams(location.search), id = q.get('tugas');
  if (!id) return null;
  const ret = q.get('return') || '';
  return { id, judul: q.get('judul') || '', progres: q.get('progres') || null, returnUrl: /^[\w./-]+\.html$/.test(ret) ? ret : null };
}

/* ========== FOTO LOKAL ========== */
// Foto progres memakai id '0' / '50' / '100' (slot form Lapkin). Foto kondisi/tugas memakai id unik.
export async function savePhotoLocally(mode, base64Data, meta) {
  const row = { id: photoId(meta?.kind, mode, meta?.event_id), imageData: base64Data, meta, timestamp: Date.now() };
  await wait((await store(STORE_PHOTOS, 'readwrite')).put(row));
  return row;
}

export async function getLocalPhotos() {
  const all = await wait((await store(STORE_PHOTOS)).getAll());
  const result = {};
  all.forEach((item) => { result[item.id] = item; });
  return result;
}

// Hanya mengosongkan slot progres 0/50/100 (setelah laporan terkirim). Foto tugas/kondisi tidak ikut terhapus.
export async function clearLocalPhotos() {
  const s = await store(STORE_PHOTOS, 'readwrite');
  await Promise.all(['0', '50', '100'].map((k) => wait(s.delete(k))));
  return true;
}

// Bersihkan foto kondisi/tugas dan antrean sukses yang lebih tua dari N hari agar IndexedDB tidak penuh.
export async function pruneOld(days = 7) {
  const limit = Date.now() - days * 86400000;
  const ps = await store(STORE_PHOTOS, 'readwrite');
  (await wait(ps.getAll())).forEach((p) => {
    if (!['0', '50', '100'].includes(p.id) && p.timestamp < limit) ps.delete(p.id);
  });
  const qs = await store(STORE_QUEUE, 'readwrite');
  (await wait(qs.getAll())).forEach((i) => {
    if (i.status === 'success' && i.createdAt < limit) qs.delete(i.id);
  });
}

/* ========== ANTREAN UPLOAD ========== */
export async function addToUploadQueue(mode, base64Data, meta) {
  return wait((await store(STORE_QUEUE, 'readwrite')).add({
    mode, imageData: base64Data, meta, status: 'pending', logSent: false, tries: 0, createdAt: Date.now()
  }));
}

const qAll = async () => wait((await store(STORE_QUEUE)).getAll());
// Setiap put membuka transaksi baru. Transaksi IndexedDB otomatis tertutup saat menunggu fetch,
// jadi tidak boleh dipakai ulang setelah await jaringan.
const qPut = async (it) => wait((await store(STORE_QUEUE, 'readwrite')).put(it));

// Catatan kirim -> spreadsheet (GAS upsert berdasarkan event_id).
// Untuk Supabase: supabase.from('foto_progres_log').upsert(row, { onConflict: 'event_id' })
async function sendLog(it, status) {
  const m = it.meta;
  try {
    const res = await fetch(GAS_UPLOAD_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'log_foto', event_id: m.event_id, status, kind: m.kind, template: m.template, progres: it.mode,
        id_petugas: m.petugas_id, nama_petugas: m.petugas_nama, daerah_irigasi: m.daerah_irigasi, tugas_id: m.tugas_id,
        captured_at: m.captured_at, time_source: m.time_source, gps_status: m.gps_status, lat: m.lat, lng: m.lng,
        address: m.address, drive_id: it.drive_id || '', drive_url: it.drive_url || '', tries: it.tries || 0
      })
    });
    return res.ok;
  } catch (_) { return false; }
}

export async function processUploadQueue() {
  if (uploading || !navigator.onLine) return;
  uploading = true;
  try {
    const items = (await qAll()).filter((i) => i.status !== 'success' && i.imageData && (i.tries || 0) < MAX_TRIES);
    for (const item of items) {
      if (!item.logSent) { item.logSent = await sendLog(item, 'antrian'); await qPut(item); }
      item.status = 'uploading'; await qPut(item);
      try {
        const m = item.meta;
        const res = await fetch(GAS_UPLOAD_URL, {
          method: 'POST',
          body: JSON.stringify({
            action: 'upload_foto_sesi', event_id: m.event_id, kind: m.kind,
            filename: `BBWS_${m.petugas_id}_${m.kind}_${item.mode}pct_${String(m.event_id).slice(0, 8)}.jpg`,
            mimeType: 'image/jpeg', base64: item.imageData.split(',')[1],
            id_petugas: m.petugas_id, nama_petugas: m.petugas_nama, daerah_irigasi: m.daerah_irigasi,
            progres: item.mode, lat: m.lat, lng: m.lng, address: m.address, captured_at: m.captured_at
          })
        });
        const r = await res.json();
        if (r.status === 'success' || r.fileId) {
          item.status = 'success';
          item.drive_id = r.fileId;
          item.drive_url = r.url || `https://drive.google.com/file/d/${r.fileId}/view`;
          item.imageData = null; // hemat memori; salinan tetap ada di STORE_PHOTOS
          await qPut(item);

          const ps = await store(STORE_PHOTOS, 'readwrite');
          const p = await wait(ps.get(photoId(m.kind, item.mode, m.event_id)));
          if (p && p.meta.event_id === m.event_id) {
            p.meta.drive_status = 'uploaded'; p.meta.drive_id = r.fileId; p.meta.drive_url = item.drive_url;
            await wait(ps.put(p));
          }
          await sendLog(item, 'terkirim');
        } else throw new Error('upload ditolak');
      } catch (_) {
        item.status = 'failed'; item.tries = (item.tries || 0) + 1; await qPut(item);
        await sendLog(item, 'gagal');
      }
    }
  } finally { uploading = false; }
}

// Status foto progres hari ini (WIB): { '0': 'success', '50': 'pending' }
export async function getTodayProgress() {
  const today = wibDay(Date.now()), out = {};
  const rank = { success: 3, uploading: 2, pending: 1, failed: 1 };
  (await qAll())
    .filter((i) => i.meta?.kind === 'progress' && wibDay(i.meta.captured_at) === today)
    .forEach((i) => { const k = String(i.mode); if (!out[k] || rank[i.status] > rank[out[k]]) out[k] = i.status; });
  return out;
}
