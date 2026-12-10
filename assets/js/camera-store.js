// assets/js/camera-store.js (FINAL - Terintegrasi Supabase)

import { initSupabase } from './supabase.js';

const DB_NAME = 'BBWS_Camera_DB';
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';
const STORE_CONTEXT = 'active_context';
const MAX_TRIES = 10;

const GAS_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbwsvp4PLNRlyn3YwEPDk35bww9hbKDzjRF5ckeLPY_MEz5FBug2RJApqoxsAUU2RfLOXA/exec';

const wibDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const photoId = (kind, mode, eventId) => (kind === 'progress' || !kind ? String(mode) : `${kind}_${eventId}`);
let uploading = false;

// ==========================================
// 1. DATABASE INDEXEDDB
// ==========================================
const mem = { photos: new Map(), queue: new Map(), seq: 1 };
let useMem = false;
export const isMemoryMode = () => useMem;

function ensureStores(db) {
  if (!db.objectStoreNames.contains(STORE_PHOTOS)) db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
  if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
  if (!db.objectStoreNames.contains(STORE_CONTEXT)) db.createObjectStore(STORE_CONTEXT, { keyPath: 'key' });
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
    if (!window.indexedDB) throw new Error('IndexedDB tidak tersedia');
    let db = await openDB();
    if (!db.objectStoreNames.contains(STORE_PHOTOS) || !db.objectStoreNames.contains(STORE_QUEUE) || !db.objectStoreNames.contains(STORE_CONTEXT)) {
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

export function requestPersistence() { try { return navigator.storage?.persist?.(); } catch (_) { return null; } }

// ==========================================
// 2. KONTEKS (Sesi & Tugas)
// ==========================================
export async function saveActiveTaskContext(contextData) {
  await dbPut(STORE_CONTEXT, { key: 'current_task', data: contextData, updatedAt: Date.now() });
  return true;
}

export async function getActiveTaskContext() {
  const row = await dbGet(STORE_CONTEXT, 'current_task');
  if (row?.data) return row.data;
  const raw = sessionStorage.getItem('bbws_active_task') || localStorage.getItem('bbws_active_task');
  if (raw) try { return JSON.parse(raw); } catch (_) {}
  return null;
}

async function getSesiRecord() { return (await dbGet(STORE_CONTEXT, 'sesi'))?.data || null; }
async function putSesiRecord(data) { await dbPut(STORE_CONTEXT, { key: 'sesi', data, updatedAt: Date.now() }); }

async function getOrCreateSesi(idPetugas) {
  let s = await getSesiRecord();
  if (!s || s.id_petugas !== idPetugas) {
    s = { id: crypto.randomUUID(), id_petugas: idPetugas, synced: false, createdAt: Date.now() };
    await putSesiRecord(s);
  }
  return s;
}

export async function getSesiId() { return (await getSesiRecord())?.id || null; }
export async function endSesi() { await dbDel(STORE_CONTEXT, 'sesi'); return true; }

// ==========================================
// 3. FOTO LOKAL
// ==========================================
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

export async function clearLocalPhotos() {
  for (const k of ['0', '50', '100']) await dbDel(STORE_PHOTOS, k);
  return true;
}

export async function pruneOld(days = 7) {
  const limit = Date.now() - days * 86400000;
  for (const p of await dbAll(STORE_PHOTOS)) {
    if (!['0', '50', '100'].includes(p.id) && p.timestamp < limit) await dbDel(STORE_PHOTOS, p.id);
  }
  for (const i of await dbAll(STORE_QUEUE)) {
    if (i.status === 'success' && i.createdAt < limit) await dbDel(STORE_QUEUE, i.id);
  }
}

// ==========================================
// 4. ANTREAN UPLOAD & SUPABASE
// ==========================================
export async function addToUploadQueue(mode, base64Data, meta) {
  const modeStr = String(mode);
  const idPetugas = meta?.petugas_id || meta?.id_petugas;
  if (!idPetugas) throw new Error('petugas_id tidak ada pada meta');

  const sesi = await getOrCreateSesi(idPetugas);
  const eventId = crypto.randomUUID();

  // Simpan ke Antrean
  const queueId = await dbAdd(STORE_QUEUE, {
    event_id: eventId,
    sesi_id: sesi.id,
    mode: modeStr,
    imageData: base64Data,
    meta: { ...meta, event_id: eventId },
    status: 'pending',
    tries: 0,
    createdAt: Date.now()
  });

  // Tambahkan event_id ke data foto lokal
  const photo = await dbGet(STORE_PHOTOS, photoId(meta?.kind, mode, null));
  if (photo) {
    photo.meta = { ...photo.meta, event_id: eventId, sesi_id: sesi.id };
    await dbPut(STORE_PHOTOS, photo);
  }

  return eventId;
}

async function sendLogToSupabase(item) {
  const client = initSupabase();
  if (!client) return false;

  try {
    // 1. Pastikan Sesi ada
    if (item.sesi_id) {
      const { data: sesiData } = await client.from('sesi').select('id').eq('id', item.sesi_id).maybeSingle();
      if (!sesiData) {
        await client.from('sesi').insert({ id: item.sesi_id, id_petugas: item.meta.petugas_id });
      }
    }

    // 2. Kirim Log Foto
    const payload = {
      event_id: item.event_id,
      sesi_id: item.sesi_id,
      id_petugas: item.meta.petugas_id,
      jenis_foto: item.meta.kind === 'tugas' ? 'tugas' : 'progress',
      progres: String(item.mode),
      status: 'antrian',
      lat: item.meta.lat || null,
      lng: item.meta.lng || null,
      captured_at: item.meta.captured_at || new Date().toISOString()
    };
    
    const { error } = await client.from('log_foto').insert(payload);
    if (error && error.code !== '23505') throw error;
    
    return true;
  } catch (err) {
    console.warn('Gagal kirim log ke Supabase:', err);
    return false;
  }
}

// ==========================================
// 5. PROSES ANTREAN
// ==========================================
export async function processUploadQueue() {
  if (uploading || !navigator.onLine) return;
  uploading = true;
  try {
    const items = (await dbAll(STORE_QUEUE)).filter((i) => i.status !== 'success' && i.imageData && (i.tries || 0) < MAX_TRIES);
    
    for (const item of items) {
      // 1. Kirim Log ke Supabase (Outbox)
      if (!item.logSynced) {
        item.logSynced = await sendLogToSupabase(item);
        await dbPut(STORE_QUEUE, item);
      }

      // 2. Upload ke GAS
      item.status = 'uploading';
      await dbPut(STORE_QUEUE, item);
      
      try {
        const m = item.meta;
        const res = await fetch(GAS_UPLOAD_URL, {
          method: 'POST',
          body: JSON.stringify({
            action: 'upload_foto',
            event_id: item.event_id,
            filename: `${item.event_id}.jpg`,
            mimeType: 'image/jpeg',
            id_petugas: m.petugas_id,
            base64: item.imageData.split(',')[1]
          })
        });
        
        const r = await res.json();
        if (r.status === 'success' || r.fileId) {
          item.status = 'success';
          item.drive_id = r.fileId;
          item.drive_url = r.url;
          item.imageData = null; // Hapus base64 dari antrean setelah sukses
          await dbPut(STORE_QUEUE, item);

          // Update data foto lokal agar sinkron
          const p = await dbGet(STORE_PHOTOS, photoId(m.kind, item.mode, item.event_id));
          if (p && p.meta.event_id === item.event_id) {
            p.meta.drive_status = 'uploaded';
            p.meta.drive_id = r.fileId;
            await dbPut(STORE_PHOTOS, p);
          }
        } else {
          throw new Error('Upload ditolak oleh GAS');
        }
      } catch (err) {
        item.status = 'failed';
        item.tries = (item.tries || 0) + 1;
        await dbPut(STORE_QUEUE, item);
      }
    }
  } finally {
    uploading = false;
  }
}

export async function getTodayProgress() {
  const today = wibDay(Date.now()), out = {};
  const rank = { success: 3, uploading: 2, pending: 1, failed: 1 };
  (await dbAll(STORE_QUEUE))
    .filter((i) => i.meta?.kind === 'progress' && wibDay(i.meta.captured_at) === today)
    .forEach((i) => { const k = String(i.mode); if (!out[k] || rank[i.status] > rank[out[k]]) out[k] = i.status; });
  return out;
}
