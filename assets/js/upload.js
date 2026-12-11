// assets/js/upload.js
import { GAS } from './config.js';

export async function compressImage(file, max = 1280, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', quality).split(',')[1];
}

/**
 * Upload SATU foto (profil / tugas) ke Google Apps Script.
 *
 * Memakai action "upload_umum" supaya tidak bertabrakan dengan alur foto laporan
 * (action "upload_foto" + tabel log_foto) yang dipakai halaman kamera. Foto profil
 * dan tugas tidak perlu masuk antrean log_foto, jadi tidak ada insert ke Supabase di sini.
 *
 * @param {File}   file       berkas gambar
 * @param {string} prefix     'PROFIL' | 'TUGAS' (menentukan folder Drive di sisi GAS)
 * @param {string} idPetugas  ID petugas pengunggah
 * @returns {Promise<string>} fileId Google Drive
 */
export async function uploadImage(file, prefix, idPetugas) {
  const kind = String(prefix || '').toLowerCase();
  const base64 = await compressImage(file);
  const eventId = crypto.randomUUID();

  const res = await fetch(GAS.uploadUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'upload_umum',
      kind,
      event_id: eventId,
      filename: `${kind.toUpperCase()}_${idPetugas}_${eventId}.jpg`,
      mimeType: 'image/jpeg',
      id_petugas: idPetugas,
      base64
    })
  });
  if (!res.ok) throw new Error(`Server upload menjawab ${res.status}`);

  let json;
  try { json = await res.json(); } catch { throw new Error('Respons server upload tidak valid'); }

  if (json.fileId) return json.fileId;
  throw new Error(json.message || 'Gagal upload dari GAS');
}
