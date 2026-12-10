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

export async function uploadImage(file, prefix, id) {
  const imageBase64 = await compressImage(file);
  const res = await fetch(GAS.uploadUrl, {
    method: 'POST',
    body: JSON.stringify({ 
      imageBase64, 
      filename: `${prefix}_${id}_${Date.now()}.jpg`, 
      folderId: '' 
    }),
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }
  });
  const json = await res.json();
  if (json.status === 'success' || json.fileId) return json.fileId;
  throw new Error(json.message || 'Gagal upload dari GAS');
}
