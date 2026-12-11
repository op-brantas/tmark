// assets/js/camera-store.js (v2 — selaras dengan GAS v2)
// Perubahan utama dari versi sebelumnya:
//  - URL GAS diambil dari config.js (satu sumber kebenaran), bukan konstanta sendiri
//  - mengirim access_token + sha256 ke GAS
//  - membaca status balasan GAS: success / skipped / busy / error(retry:false)
//  - backoff antar percobaan; 'busy' tidak menambah hitungan gagal
//  - sesi di Supabase dibuat dengan upsert (tanpa select-lalu-insert), galat sesi tidak lagi diabaikan
//  - foto yang diambil ulang pada sesi yang sama ditandai 'diganti'
//  - getSesiId(idPetugas) memeriksa pemilik sesi; ada retryFailed() dan getQueueSummary()

import { initSupabase } from './supabase.js';
import { GAS } from './config.js';

const DB_NAME = 'BBWS_Camera_DB';
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';
const STORE_CONTEXT = 'active_context';
const MAX_TRIES = 10;
const BACKOFF_MS = [0, 5000, 15000, 60000, 180000, 600000];
const TERMINAL = new Set(['success', 'skipped', 'dead', 'diganti']);
const AUTH_CODES = new Set(['TIDAK_LOGIN', 'TOKEN_TIDAK_VALID', 'AUTH_ERROR']);

const wibDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const photoId = (kind, mode, eventId) => (kind === 'progress' || !kind ? String(mode) : `${kind}_${eventId}`);
const backoff = (tries) => BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)];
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

// Jika idPetugas diberikan, sesi hanya dikembalikan bila milik petugas tersebut (hindari sesi akun lain)
export async function getSesiId(idPetugas) {
  const s = await getSesiRecord();
  if (!s) return null;
  if (idPetugas && s.id_petugas !== idPetugas) return null;
  return s.id;
}
// Panggil setelah laporan berhasil dikirim agar laporan berikutnya memakai sesi baru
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
    if (['success', 'skipped', 'diganti'].includes(i.status) && i.createdAt < limit) await dbDel(STORE_QUEUE, i.id);
  }
}

// ==========================================
// 4. ANTREAN UPLOAD & SUPABASE
// ==========================================
async function digestDataUrl(dataUrl) {
  try {
    const bin = atob(String(dataUrl).split(',')[1] || '');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    let sha256 = null;
    if (crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', bytes);
      sha256 = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return { sha256, size: bytes.length };
  } catch (_) {
    return { sha256: null, size: null };
  }
}

async function markReplacedRemote(eventId) {
  // Upaya terbaik: RLS bisa menolak. Item lokal sudah 'diganti' sehingga tidak akan diunggah.
  try {
    const client = initSupabase();
    await client?.from('log_foto').update({ status: 'diganti' }).eq('event_id', eventId).in('status', ['antrian', 'gagal']);
  } catch (_) {}
}

export async function addToUploadQueue(mode, base64Data, meta) {
  const modeStr = String(mode);
  const idPetugas = meta?.petugas_id || meta?.id_petugas;
  if (!idPetugas) throw new Error('petugas_id tidak ada pada meta');

  const sesi = await getOrCreateSesi(idPetugas);
  const eventId = crypto.randomUUID();
  const kind = meta?.kind || 'progress';
  const { sha256, size } = await digestDataUrl(base64Data);

  // Foto progres yang diambil ulang pada sesi yang sama menggantikan yang lama (jika belum terunggah)
  if (kind === 'progress') {
    const lama = (await dbAll(STORE_QUEUE)).filter((i) =>
      i.sesi_id === sesi.id && String(i.mode) === modeStr && (i.meta?.kind || 'progress') === 'progress' && !TERMINAL.has(i.status));
    for (const old of lama) {
      old.status = 'diganti';
      old.imageData = null;
      await dbPut(STORE_QUEUE, old);
      markReplacedRemote(old.event_id);
    }
  }

  await dbAdd(STORE_QUEUE, {
    event_id: eventId,
    sesi_id: sesi.id,
    mode: modeStr,
    imageData: base64Data,
    sha256,
    size,
    meta: { ...meta, event_id: eventId },
    status: 'pending',
    tries: 0,
    nextTryAt: 0,
    createdAt: Date.now()
  });

  // Tambahkan event_id & sesi_id ke data foto lokal
  const photo = await dbGet(STORE_PHOTOS, photoId(meta?.kind, mode, meta?.event_id));
  if (photo) {
    photo.meta = { ...photo.meta, event_id: eventId, sesi_id: sesi.id };
    await dbPut(STORE_PHOTOS, photo);
  }

  return eventId;
}

async function sendLogToSupabase(item) {
  const client = initSupabase();
  if (!client) return false;
  const m = item.meta || {};

  try {
    // 1. Pastikan baris sesi ada (idempoten, hanya butuh hak INSERT)
    if (item.sesi_id) {
      const { error: sesiErr } = await client.from('sesi')
        .upsert({ id: item.sesi_id, id_petugas: m.petugas_id }, { onConflict: 'id', ignoreDuplicates: true });
      if (sesiErr) throw sesiErr;
    }

    // 2. Kirim log foto (outbox)
    const { error } = await client.from('log_foto').insert({
      event_id: item.event_id,
      sesi_id: item.sesi_id,
      id_petugas: m.petugas_id,
      jenis_foto: m.kind === 'tugas' ? 'tugas' : 'progress',
      progres: String(item.mode),
      status: 'antrian',
      lat: m.lat || null,
      lng: m.lng || null,
      captured_at: m.captured_at || new Date().toISOString(),
      file_size: item.size ?? null,
      sha256: item.sha256 ?? null
    });
    if (error && error.code !== '23505') throw error;
    return true;
  } catch (err) {
    console.warn('Gagal kirim log ke Supabase:', err);
    return false;
  }
}

async function getAccessToken() {
  try {
    const client = initSupabase();
    const { data } = await client.auth.getSession(); // memperbarui token kedaluwarsa otomatis
    return data?.session?.access_token || null;
  } catch (_) { return null; }
}

// ==========================================
// 5. PROSES ANTREAN
// ==========================================
async function markSuccess(item, r) {
  const m = item.meta || {};
  item.status = 'success';
  item.drive_id = r.fileId;
  item.drive_url = r.url;
  item.last_error = null;
  item.imageData = null; // buang base64 dari antrean setelah sukses
  await dbPut(STORE_QUEUE, item);

  const p = await dbGet(STORE_PHOTOS, photoId(m.kind, item.mode, item.event_id));
  if (p && p.meta?.event_id === item.event_id) {
    p.meta.drive_status = 'uploaded';
    p.meta.drive_id = r.fileId;
    await dbPut(STORE_PHOTOS, p);
  }
}

async function markFailure(item, err) {
  item.tries = (item.tries || 0) + 1;
  item.last_error = String(err?.message || err).slice(0, 200);
  const permanen = err?.permanent && !AUTH_CODES.has(err?.code);
  item.status = permanen ? 'dead' : 'failed';
  item.nextTryAt = permanen ? 0 : Date.now() + backoff(item.tries);
  await dbPut(STORE_QUEUE, item);
}

async function processItem(item, token) {
  const m = item.meta || {};
  try {
    // 1. Outbox: log harus terdaftar di Supabase sebelum GAS dipanggil
    if (!item.logSynced) {
      item.logSynced = await sendLogToSupabase(item);
      await dbPut(STORE_QUEUE, item);
      if (!item.logSynced) throw new Error('Log belum terkirim ke Supabase');
    }

    // 2. Upload ke GAS
    item.status = 'uploading';
    await dbPut(STORE_QUEUE, item);

    const res = await fetch(GAS.uploadUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'upload_foto',
        event_id: item.event_id,
        filename: `${item.event_id}.jpg`,
        mimeType: 'image/jpeg',
        id_petugas: m.petugas_id,
        base64: item.imageData.split(',')[1],
        access_token: token
      })
    });
    const r = await res.json();

    if (r.status === 'success' && r.fileId) return markSuccess(item, r);

    if (r.status === 'skipped') { // sudah diganti di server
      item.status = 'skipped'; item.imageData = null;
      return dbPut(STORE_QUEUE, item);
    }
    if (r.status === 'busy') { // sedang diproses pihak lain: tunda tanpa menambah hitungan gagal
      item.status = 'pending'; item.nextTryAt = Date.now() + backoff(2);
      return dbPut(STORE_QUEUE, item);
    }

    const e = new Error(r.message || r.code || 'Upload ditolak oleh GAS');
    e.permanent = r.retry === false;
    e.code = r.code;
    throw e;
  } catch (err) {
    await markFailure(item, err);
  }
}

export async function processUploadQueue() {
  if (uploading || !navigator.onLine) return;
  uploading = true;
  try {
    const now = Date.now();
    const items = (await dbAll(STORE_QUEUE))
      .filter((i) => !TERMINAL.has(i.status) && i.imageData && (i.tries || 0) < MAX_TRIES && (i.nextTryAt || 0) <= now)
      .sort((a, b) => a.createdAt - b.createdAt);
    if (!items.length) return;

    const token = await getAccessToken();
    for (const item of items) await processItem(item, token);
  } finally {
    uploading = false;
  }
}

// Setel ulang item yang macet / gagal permanen (mis. tombol "Coba lagi" di UI)
export async function retryFailed() {
  let n = 0;
  for (const i of await dbAll(STORE_QUEUE)) {
    if (['failed', 'dead', 'pending', 'uploading'].includes(i.status) && i.imageData) {
      i.status = 'pending'; i.tries = 0; i.nextTryAt = 0;
      await dbPut(STORE_QUEUE, i); n++;
    }
  }
  return n;
}

export async function getQueueSummary() {
  const out = { total: 0, pending: 0, uploading: 0, failed: 0, dead: 0, success: 0 };
  for (const i of await dbAll(STORE_QUEUE)) {
    out.total++;
    if (i.status in out) out[i.status]++;
  }
  return out;
}

export async function getTodayProgress() {
  const today = wibDay(Date.now()), out = {};
  const rank = { success: 4, skipped: 4, uploading: 3, pending: 2, failed: 1, dead: 0 };
  (await dbAll(STORE_QUEUE))
    .filter((i) => i.meta?.kind === 'progress' && i.status !== 'diganti' && wibDay(i.meta.captured_at) === today)
    .forEach((i) => { const k = String(i.mode); if (!out[k] || (rank[i.status] ?? 0) > (rank[out[k]] ?? 0)) out[k] = i.status; });
  return out;
}
