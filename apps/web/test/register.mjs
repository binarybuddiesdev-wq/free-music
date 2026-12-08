import { register } from 'node:module'

register('./alias-loader.mjs', import.meta.url)

// Browser APIs the persisted Zustand stores touch at import time
if (typeof globalThis.localStorage === 'undefined') {
  const data = new Map()
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
  }
}
