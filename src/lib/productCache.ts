import { openDB } from 'idb';

const DB_NAME = 'saas-pos-db';
const STORE_NAME = 'products';
const VERSION = 1;

export const initDB = async () => {
  return openDB(DB_NAME, VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updated_at', 'updated_at');
      }
    },
  });
};

export const cacheProducts = async (products: any[]) => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  
  // Clear old cache first? Or upsert?
  // Clearing is safer to remove deleted items, but slower.
  // For now, let's clear and bulk add for simplicity on full sync.
  await store.clear();
  
  for (const product of products) {
    await store.put(product);
  }
  await tx.done;
  localStorage.setItem('last_products_sync', new Date().toISOString());
};

export const getCachedProducts = async () => {
  const db = await initDB();
  return db.getAll(STORE_NAME);
};

export const getLastSyncTime = () => {
  return localStorage.getItem('last_products_sync');
};
