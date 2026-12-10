// assets/js/camera-store.js

const DB_NAME = 'BBWS_Camera_DB';
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';
const MAX_TRIES = 10;

const GAS_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbwsvp4PLNRlyn3YwEPDk35bww9hbKDzjRF5ckeLPY_MEz5FBug2RJApqoxsAUU2RfLOXA/exec'; // Ganti jika URL GAS berubah

const wibDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const photoId = (kind, mode, eventId) => (kind === 'progress' || !kind ? String(mode) : `${kind}_${eventId}`);
let uploading = false;

/* ========== DATABASE ========== */
// Penyimpanan cadangan di memori bila IndexedDB tidak bisa dipakai sama sekali
// (mis. browser dalam aplikasi lain, mode privat). Foto hilang jika halaman ditutup.
const mem = { photos: new Map(), queue: new Map(), seq: 1 };
let useMem = false;
export const isMemoryMode = () => useMem;

function ensureStores(db) {
  if (!db.objectStoreNames.contains(STORE_PHOTOS)) db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
  if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
}

function openDB(version) {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
    req.onupgradeneeded = (e) => ensureStores(e.target.result);
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka database'));
    req.onblocked = () => reject(new Error('Database terkunci oleh tab lain. Tutup tab lain lalu coba lagi.'));
  });
}

let dbPromise = null;
export function initDB() {
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    if (!window.indexedDB) throw new Error('IndexedDB tidak tersedia di browser ini');
    let db = await openDB();
    // database lama bisa saja belum punya salah satu store: naikkan versi agar dibuat
    if (!db.objectStoreNames.contains(STORE_PHOTOS) || !db.objectStoreNames.contains(STORE_QUEUE)) {
      const v = db.version + 1; db.close(); db = await openDB(v);
    }
    db.onversionchange = () => { db.close(); dbPromise = null; };
    db.onclose = () => { dbPromise = null; };
    return db;
  })();
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

async function ready() {
  if (useMem) return false;
  try { await initDB(); return true; } catch (e) { console.warn('IndexedDB gagal, pakai memori:', e); useMem = true; return false; }
}

// Satu operasi = satu transaksi. Selesai hanya setelah transaksi benar-benar commit,
// sehingga error kuota/penyimpanan penuh ikut tertangkap.
function run(name, mode, fn) {
  return initDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(name, mode);
    let req;
    try { req = fn(t.objectStore(name)); } catch (e) { return reject(e); }
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onabort = () => reject(t.error || (req && req.error) || new Error('Transaksi dibatalkan'));
    t.onerror = () => reject(t.error || (req && req.error));
  }));
}

const memMap = (name) => (name === STORE_PHOTOS ? mem.photos : mem.queue);

async function dbAll(name) { return (await ready()) ? run(name, 'readonly', (s) => s.getAll()) : [...memMap(name).values()]; }
async function dbGet(name, key) { return (await ready()) ? run(name, 'readonly', (s) => s.get(key)) : memMap(name).get(key); }
async function dbDel(name, key) { if (await ready()) return run(name, 'readwrite', (s) => s.delete(key)); memMap(name).delete(key); }
async function dbPut(name, row) {
  if (await ready()) return run(name, 'readwrite', (s) => s.put(row));
  if (!row.id) row.id = mem.seq++;
  memMap(name).set(row.id, row); return row.id;
}
async function dbAdd(name, row) {
  if (await ready()) return run(name, 'readwrite', (s) => s.add(row));
  row.id = mem.seq++; memMap(name).set(row.id, row); return row.id;
}

// Minta browser agar data tidak dihapus otomatis saat memori HP menipis
export function requestPersistence() { try { return navigator.storage?.persist?.(); } catch (_) { return null; } }

/* ========== TUGAS AKTIF ========== */
// Tugas yang sedang dikerjakan: diisi tugas.html lewat sessionStorage/localStorage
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
  await dbPut(STORE_PHOTOS, row);
  return row;
}

export async function getLocalPhotos() {
  const result = {};
  (await dbAll(STORE_PHOTOS)).forEach((item) => { result[item.id] = item; });
  return result;
}

// Hanya mengosongkan slot progres 0/50/100 (setelah laporan terkirim). Foto tugas/kondisi tidak ikut terhapus.
export async function clearLocalPhotos() {
  for (const k of ['0', '50', '100']) await dbDel(STORE_PHOTOS, k);
  return true;
}

// Bersihkan foto kondisi/tugas dan antrean sukses yang lebih tua dari N hari.
export async function pruneOld(days = 7) {
  const limit = Date.now() - days * 86400000;
  for (const p of await dbAll(STORE_PHOTOS)) {
    if (!['0', '50', '100'].includes(p.id) && p.timestamp < limit) await dbDel(STORE_PHOTOS, p.id);
  }
  for (const i of await dbAll(STORE_QUEUE)) {
    if (i.status === 'success' && i.createdAt < limit) await dbDel(STORE_QUEUE, i.id);
  }
}

/* ========== ANTREAN UPLOAD ========== */
export async function addToUploadQueue(mode, base64Data, meta) {
  return dbAdd(STORE_QUEUE, { mode, imageData: base64Data, meta, status: 'pending', logSent: false, tries: 0, createdAt: Date.now() });
}

// Foto yang sudah tersimpan tetapi belum masuk antrean (mis. antrean sempat gagal) dimasukkan lagi.
async function requeueOrphans() {
  try {
    const [photos, queue] = await Promise.all([dbAll(STORE_PHOTOS), dbAll(STORE_QUEUE)]);
    const have = new Set(queue.map((i) => i.meta?.event_id));
    for (const p of photos) {
      const m = p.meta;
      if (m && m.event_id && m.drive_status !== 'uploaded' && p.imageData && !have.has(m.event_id)) {
        await addToUploadQueue(String(m.mode ?? p.id), p.imageData, m);
      }
    }
  } catch (e) { console.warn('requeueOrphans:', e); }
}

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
    await requeueOrphans();
    const items = (await dbAll(STORE_QUEUE)).filter((i) => i.status !== 'success' && i.imageData && (i.tries || 0) < MAX_TRIES);
    for (const item of items) {
      if (!item.logSent) { item.logSent = await sendLog(item, 'antrian'); await dbPut(STORE_QUEUE, item); }
      item.status = 'uploading'; await dbPut(STORE_QUEUE, item);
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
          item.imageData = null; // hemat memori; salinan tetap ada di store foto
          await dbPut(STORE_QUEUE, item);

          const p = await dbGet(STORE_PHOTOS, photoId(m.kind, item.mode, m.event_id));
          if (p && p.meta.event_id === m.event_id) {
            p.meta.drive_status = 'uploaded'; p.meta.drive_id = r.fileId; p.meta.drive_url = item.drive_url;
            await dbPut(STORE_PHOTOS, p);
          }
          await sendLog(item, 'terkirim');
        } else throw new Error('upload ditolak');
      } catch (_) {
        item.status = 'failed'; item.tries = (item.tries || 0) + 1; await dbPut(STORE_QUEUE, item);
        await sendLog(item, 'gagal');
      }
    }
  } finally { uploading = false; }
}

// Status foto progres hari ini (WIB): { '0': 'success', '50': 'pending' }
export async function getTodayProgress() {
  const today = wibDay(Date.now()), out = {};
  const rank = { success: 3, uploading: 2, pending: 1, failed: 1 };
  (await dbAll(STORE_QUEUE))
    .filter((i) => i.meta?.kind === 'progress' && wibDay(i.meta.captured_at) === today)
    .forEach((i) => { const k = String(i.mode); if (!out[k] || rank[i.status] > rank[out[k]]) out[k] = i.status; });
  return out;
}
