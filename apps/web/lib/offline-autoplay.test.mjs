import test from 'node:test'
import assert from 'node:assert/strict'

// 1. Test Recent Searches logic
test('Recent searches stores, deduplicates, and limits history to max items', async () => {
  const store = new Map()
  globalThis.window = {}
  globalThis.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  }

  const { getRecentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } = await import('./recent-searches.ts')

  clearRecentSearches()
  assert.deepEqual(getRecentSearches(), [])

  addRecentSearch('Pushpa 2')
  addRecentSearch('Devara')
  addRecentSearch('pushpa 2') // Case-insensitive deduplication, should move to front

  let list = getRecentSearches()
  assert.equal(list.length, 2)
  assert.equal(list[0], 'pushpa 2')
  assert.equal(list[1], 'Devara')

  // Add more items to verify MAX limit of 8
  for (let i = 1; i <= 10; i++) {
    addRecentSearch(`Song ${i}`)
  }
  list = getRecentSearches()
  assert.equal(list.length, 8)
  assert.equal(list[0], 'Song 10')

  // Remove single item
  removeRecentSearch('Song 10')
  list = getRecentSearches()
  assert.equal(list.length, 7)
  assert.equal(list.includes('Song 10'), false)

  // Clear all
  clearRecentSearches()
  assert.deepEqual(getRecentSearches(), [])
})

// 2. Test formatBytes in offline storage
test('formatBytes accurately formats binary byte quantities', async () => {
  const { formatBytes } = await import('./utils.ts')

  assert.equal(formatBytes(0), '0 B')
  assert.equal(formatBytes(512), '512 B')
  assert.equal(formatBytes(1024), '1 KB')
  assert.equal(formatBytes(1536), '1.5 KB')
  assert.equal(formatBytes(1048576), '1 MB')
  assert.equal(formatBytes(1048576 * 4.2), '4.2 MB')
  assert.equal(formatBytes(1073741824 * 1.5), '1.5 GB')
})

// 4. Test fisherYates shuffle algorithm
test('fisherYates returns a valid permutation of the original array without loss', async () => {
  const { fisherYates } = await import('./utils.ts')
  const original = ['song-1', 'song-2', 'song-3', 'song-4', 'song-5', 'song-6']
  const shuffled = fisherYates(original)

  assert.equal(shuffled.length, original.length)
  assert.deepEqual([...shuffled].sort(), [...original].sort())
})

// 5. Test clamp helper
test('clamp constrains numbers within min and max boundaries', async () => {
  const { clamp } = await import('./utils.ts')
  assert.equal(clamp(50, 0, 100), 50)
  assert.equal(clamp(-10, 0, 100), 0)
  assert.equal(clamp(150, 0, 100), 100)
})
