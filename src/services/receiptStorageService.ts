import type { StoredReceiptImage } from '../types/expense';

const DB_NAME = 'controlgastos_receipts_db';
const DB_VERSION = 1;
const STORE_NAME = 'receipts';

/**
 * Servicio de almacenamiento local estructurado en IndexedDB para las imágenes
 * y documentos de tickets vinculados a los gastos.
 */
export class ReceiptStorageService {
  private static openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB no disponible en este entorno.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Error al abrir la base de datos local de tickets.'));
    });
  }

  public static async saveReceipt(receipt: StoredReceiptImage): Promise<void> {
    const db = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(receipt);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('No se pudo guardar la imagen del ticket en el almacenamiento local.'));
      };
    });
  }

  public static async getReceipt(id: string): Promise<StoredReceiptImage | null> {
    const db = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredReceiptImage | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('No se pudo leer la imagen del ticket.'));
      };
    });
  }

  public static async deleteReceipt(id: string): Promise<void> {
    const db = await this.openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('No se pudo eliminar la imagen del ticket.'));
      };
    });
  }

  public static async countReceipts(): Promise<number> {
    try {
      const db = await this.openDatabase();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.count();
        req.onsuccess = () => {
          db.close();
          resolve(req.result);
        };
        req.onerror = () => {
          db.close();
          resolve(0);
        };
      });
    } catch {
      return 0;
    }
  }
}
