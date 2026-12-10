// Simpanan dalam peranti (IndexedDB). Ini salinan kerja aplikasi: semua rekod ditulis di sini
// dahulu, kemudian disync ke Google Sheets bila ada internet.
import { openDB } from 'idb';
import { COLLECTION_NAMES } from './schema.js';

const DB_NAME = 'rekod-kedai';
const DB_VERSION = 1;

let dbPromise;

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const name of COLLECTION_NAMES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
        // meta: maklumat sync dan akaun (bukan data perniagaan, tidak disync ke Sheets).
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      }
    });
  }
  return dbPromise;
}

export async function getAll(collection) {
  return (await getDb()).getAll(collection);
}

export async function putMany(collection, records) {
  const db = await getDb();
  const tx = db.transaction(collection, 'readwrite');
  for (const r of records) tx.store.put(r);
  await tx.done;
}

export async function replaceAll(collection, records) {
  const db = await getDb();
  const tx = db.transaction(collection, 'readwrite');
  await tx.store.clear();
  for (const r of records) tx.store.put(r);
  await tx.done;
}

export async function getMeta(key) {
  return (await getDb()).get('meta', key);
}

export async function setMeta(key, value) {
  return (await getDb()).put('meta', value, key);
}

// Padam semua data dalam peranti, contohnya bila peniaga log keluar.
// Data dalam Google Drive tidak terjejas.
export async function clearDevice() {
  const db = await getDb();
  const tx = db.transaction([...COLLECTION_NAMES, 'meta'], 'readwrite');
  for (const name of [...COLLECTION_NAMES, 'meta']) tx.objectStore(name).clear();
  await tx.done;
}
