// assets/js/upload.js
import { GAS } from './config.js';
import { initSupabase } from './supabase.js';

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

export async function uploadImage(file, prefix, idPetugas) {
  const client = initSupabase();
  const imageBase64 = await compressImage(file);
  const eventId = crypto.randomUUID();
  const filename = `${eventId}.jpg`;

  // 1. Daftarkan log ke Supabase terlebih dahulu (outbox)
  try {
    const { error } = await client.from('log_foto').insert({
      event_id: eventId,
      id_petugas: idPetugas,
      jenis_foto: 'tugas', // atau 'profil'
      progres: null,
      status: 'antrian',
      file_size: imageBase64.length * 0.75
    });
    if (error && error.code !== '23505') throw error;
  } catch (err) {
    console.warn('Gagal daftar log:', err);
  }

  // 2. Upload ke GAS dengan format yang benar
  const res = await fetch(GAS.uploadUrl, {
    method: 'POST',
    body: JSON.stringify({
      action: 'upload_foto',
      event_id: eventId,
      filename: filename,
      mimeType: 'image/jpeg',
      id_petugas: idPetugas,
      base64: imageBase64
    }),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }
  });

  const json = await res.json();
  if (json.status === 'success' || json.fileId) return json.fileId;
  throw new Error(json.message || 'Gagal upload dari GAS');
}
