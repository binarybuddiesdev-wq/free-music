import type { Track } from './types'

export interface StoredSong { id: string; track: Track; blob: Blob; bytes: number; savedAt: number }

const DB_NAME = 'pulse'
const STORE = 'songs'
let opened: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { opened = null; reject(req.error ?? new Error('Storage unavailable')) }
  })
  return opened
}

/** Resolves when the transaction commits (not when the request is queued), so "saved" means saved. */
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const request = work(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(request.result)
    tx.onerror = () => reject(tx.error ?? new Error('Storage failed'))
    tx.onabort = () => reject(tx.error ?? new Error('Storage is full or blocked'))
  })
}

export const putSong = (song: StoredSong): Promise<IDBValidKey> => run('readwrite', (s) => s.put(song))
export const deleteSong = (id: string): Promise<undefined> => run('readwrite', (s) => s.delete(id))
export const clearSongs = (): Promise<undefined> => run('readwrite', (s) => s.clear())
export const allSongs = (): Promise<StoredSong[]> => run('readonly', (s) => s.getAll() as IDBRequest<StoredSong[]>)
