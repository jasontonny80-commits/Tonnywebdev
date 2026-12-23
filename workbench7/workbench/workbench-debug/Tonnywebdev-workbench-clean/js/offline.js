const DB_NAME = 'electrical-workbench-offline';
const STORE = 'snapshots';
let opening;

function openDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB is unavailable.'));
  return opening ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error || new Error('Could not open offline storage.'));
    request.onblocked = () => reject(new Error('Offline storage is blocked.'));
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Offline storage request failed.'));
  });
}

export async function offlineGet(key) {
  try {
    const db = await openDb();
    return await requestResult(db.transaction(STORE, 'readonly').objectStore(STORE).get(key)) ?? null;
  } catch (error) {
    console.warn('Could not read offline content:', error);
    return null;
  }
}

export async function offlinePut(key, value) {
  try {
    const db = await openDb();
    await requestResult(db.transaction(STORE, 'readwrite').objectStore(STORE).put(value, key));
    return true;
  } catch (error) {
    console.warn('Could not save offline content:', error);
    return false;
  }
}

export async function offlineDelete(key) {
  try {
    const db = await openDb();
    await requestResult(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(key));
  } catch (error) {
    console.warn('Could not clear offline content:', error);
  }
}
