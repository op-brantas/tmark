// assets/js/camera-store.js

const DB_NAME = 'BBWS_Camera_DB';
const DB_VERSION = 1;
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';

const GAS_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbwtrtqcocpYEFq1IK0arNzj0WHw5w8jSf7XJqMyAPHVt6c5XJ4uJaVF-yNrh3ekMfiwgQ/exec';

export function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

export async function savePhotoLocally(mode, base64Data, meta) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    const photoData = {
      id: String(mode),
      imageData: base64Data,
      meta: meta,
      timestamp: Date.now()
    };
    const req = store.put(photoData);
    req.onsuccess = () => resolve(photoData);
    req.onerror = () => reject(req.error);
  });
}

export async function getLocalPhotos() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const store = tx.objectStore(STORE_PHOTOS);
    const req = store.getAll();
    req.onsuccess = () => {
      const result = {};
      req.result.forEach(item => { result[item.id] = item; });
      resolve(result);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function clearLocalPhotos() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    const req = store.clear();
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function addToUploadQueue(mode, base64Data, meta) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    const queueItem = {
      mode: mode,
      imageData: base64Data,
      meta: meta,
      status: 'pending',
      createdAt: Date.now()
    };
    const req = store.add(queueItem);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function processUploadQueue() {
  const db = await initDB();
  const tx = db.transaction(STORE_QUEUE, 'readwrite');
  const store = tx.objectStore(STORE_QUEUE);
  const req = store.getAll();

  req.onsuccess = async () => {
    const items = req.result.filter(i => i.status === 'pending' || i.status === 'failed');

    for (const item of items) {
      item.status = 'uploading';
      store.put(item);

      try {
        const payload = {
          action: 'upload_foto_sesi',
          filename: `BBWS_${item.meta.petugas_id}_${item.mode}pct_${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          base64: item.imageData.split(',')[1],
          id_petugas: item.meta.petugas_id,
          nama_petugas: item.meta.petugas_nama,
          daerah_irigasi: item.meta.daerah_irigasi,
          progres: item.mode,
          lat: item.meta.lat,
          lng: item.meta.lng,
          address: item.meta.address,
          captured_at: item.meta.captured_at
        };

        const res = await fetch(GAS_UPLOAD_URL, {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        const result = await res.json();
        if (result.status === 'success' || result.fileId) {
          item.status = 'success';
          item.drive_id = result.fileId;

          const photoTx = db.transaction(STORE_PHOTOS, 'readwrite');
          const photoStore = photoTx.objectStore(STORE_PHOTOS);
          const getPhoto = photoStore.get(String(item.mode));
          getPhoto.onsuccess = () => {
            const p = getPhoto.result;
            if (p) {
              p.meta.drive_status = 'uploaded';
              p.meta.drive_id = result.fileId;
              photoStore.put(p);
            }
          };
        } else {
          item.status = 'failed';
        }
      } catch (err) {
        item.status = 'failed';
      }
      store.put(item);
    }
  };
}
