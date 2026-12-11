// assets/js/upload.js  (v2 — mengikuti kontrak GAS final: outbox log_foto -> action "upload_foto")
import { GAS } from './config.js';
import { initSupabase } from './supabase.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function compressToJpegBlob(file, max = 1280, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal mengompres gambar'))), 'image/jpeg', quality));
}

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(r.error || new Error('Gagal membaca gambar'));
  r.readAsDataURL(blob);
});

// SHA-256 dari byte JPEG yang sama persis dengan yang dikirim (GAS mencocokkan checksum ini)
async function sha256Hex(blob) {
  if (!crypto?.subtle) return null; // konteks tidak aman (bukan HTTPS): lewati checksum
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Dipertahankan agar kode lain yang mengimpornya tidak rusak (mengembalikan base64 JPEG)
export async function compressImage(file, max = 1280, quality = 0.82) {
  return blobToBase64(await compressToJpegBlob(file, max, quality));
}

/**
 * Unggah SATU foto (profil / tugas) lewat alur outbox yang sama dengan foto laporan:
 *   1) daftarkan baris log_foto (status 'antrian')
 *   2) kirim ke GAS (action 'upload_foto') dengan token login
 *   3) ulangi dengan jeda bila GAS membalas 'busy' atau error yang boleh diulang
 *
 * @param {File}   file       berkas gambar
 * @param {string} prefix     'PROFIL' | 'TUGAS'
 * @param {string} idPetugas  ID petugas pengunggah
 * @returns {Promise<string>} fileId Google Drive
 */
export async function uploadImage(file, prefix, idPetugas) {
  const client = initSupabase();
  const jenis = String(prefix || '').toLowerCase(); // 'profil' | 'tugas'
  const blob = await compressToJpegBlob(file);
  const [base64, sha256] = await Promise.all([blobToBase64(blob), sha256Hex(blob)]);
  const eventId = crypto.randomUUID();

  // 1. Outbox: log harus ada SEBELUM GAS dipanggil. Kegagalan di sini tidak boleh disembunyikan.
  const { error: logErr } = await client.from('log_foto').insert({
    event_id: eventId,
    id_petugas: idPetugas,
    jenis_foto: jenis,
    progres: null,
    status: 'antrian',
    file_size: blob.size,
    sha256,
    captured_at: new Date().toISOString()
  });
  if (logErr && logErr.code !== '23505') {
    throw new Error('Gagal mendaftarkan foto: ' + logErr.message);
  }

  // 2. Token login (dipakai GAS bila WAJIB_LOGIN aktif)
  const { data: sess } = await client.auth.getSession();
  const accessToken = sess?.session?.access_token || null;

  // 3. Kirim dengan percobaan ulang
  const jeda = [0, 1500, 4000, 9000];
  let terakhir = null;
  for (const ms of jeda) {
    if (ms) await sleep(ms);

    let json;
    try {
      const res = await fetch(GAS.uploadUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'upload_foto',
          event_id: eventId,
          mimeType: 'image/jpeg',
          id_petugas: idPetugas,
          base64,
          access_token: accessToken
        })
      });
      json = await res.json();
    } catch (_) {
      terakhir = new Error('Koneksi ke server upload gagal');
      continue;
    }

    if (json.status === 'success' && json.fileId) return json.fileId;
    if (json.status === 'skipped') throw new Error('Foto ini sudah diganti dengan yang lebih baru');
    if (json.status === 'busy') { terakhir = new Error('Server sedang sibuk'); continue; }

    terakhir = new Error(json.message || json.code || 'Gagal upload dari GAS');
    if (json.retry === false) break; // kegagalan permanen: jangan diulang
  }
  throw terakhir || new Error('Gagal upload dari GAS');
}
