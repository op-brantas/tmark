// assets/js/camera-store.js

const DB_NAME = 'BBWS_Camera_DB';
const DB_VERSION = 2;
const STORE_PHOTOS = 'photos';
const STORE_QUEUE = 'upload_queue';
const STORE_CONTEXT = 'active_context';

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
      if (!db.objectStoreNames.contains(STORE_CONTEXT)) {
        db.createObjectStore(STORE_CONTEXT, { keyPath: 'key' });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

export async function saveActiveTaskContext(contextData) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONTEXT, 'readwrite');
    const store = tx.objectStore(STORE_CONTEXT);
    const req = store.put({ key: 'current_task', data: contextData, updatedAt: Date.now() });
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function getActiveTaskContext() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONTEXT, 'readonly');
    const store = tx.objectStore(STORE_CONTEXT);
    const req = store.get('current_task');
    req.onsuccess = () => resolve(req.result?.data || null);
    req.onerror = () => reject(req.error);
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
      req.result.forEach((item) => {
        result[item.id] = item;
      });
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
      mode: String(mode),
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

async function getPendingQueueItems(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const store = tx.objectStore(STORE_QUEUE);
    const req = store.getAll();
    req.onsuccess = () => {
      resolve(req.result.filter((i) => i.status === 'pending' || i.status === 'failed'));
    };
    req.onerror = () => reject(req.error);
  });
}

async function updateQueueItemStatus(db, item, status, driveId = null) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    item.status = status;
    if (driveId) item.drive_id = driveId;
    const req = store.put(item);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function processUploadQueue() {
  const db = await initDB();
  const items = await getPendingQueueItems(db);

  for (const item of items) {
    await updateQueueItemStatus(db, item, 'uploading');
    const rawBase64 = String(item.imageData || '').includes(',')
      ? item.imageData.split(',')[1]
      : item.imageData;

    try {
      const payload = {
        action: 'upload_foto_sesi',
        filename: `BBWS_${item.meta?.petugas_id || 'PETUGAS'}_${item.mode}pct_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        base64: rawBase64,
        id_petugas: item.meta?.petugas_id || '',
        nama_petugas: item.meta?.petugas_nama || '',
        tugas_id: item.meta?.tugas_id || '',
        daerah_irigasi: item.meta?.daerah_irigasi || '',
        nama_saluran: item.meta?.nama_saluran || '',
        progres: item.mode,
        lat: item.meta?.lat,
        lng: item.meta?.lng,
        address: item.meta?.address,
        captured_at: item.meta?.captured_at
      };

      const res = await fetch(GAS_UPLOAD_URL, {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const result = await res.json();
      if (result.status === 'success' || result.fileId) {
        await updateQueueItemStatus(db, item, 'success', result.fileId);

        const photoDb = await initDB();
        const pTx = photoDb.transaction(STORE_PHOTOS, 'readwrite');
        const pStore = pTx.objectStore(STORE_PHOTOS);
        const getReq = pStore.get(String(item.mode));
        getReq.onsuccess = () => {
          if (getReq.result) {
            getReq.result.meta = {
              ...getReq.result.meta,
              drive_status: 'uploaded',
              drive_id: result.fileId
            };
            pStore.put(getReq.result);
          }
        };
      } else {
        await updateQueueItemStatus(db, item, 'failed');
      }
    } catch (_) {
      await updateQueueItemStatus(db, item, 'failed');
    }
  }
}
