// "Clear all Ishizue data" (design §2.2).
//
// Engawa, Tsugite, Tsumugi and Shikii live on the same origin and share IndexedDB,
// localStorage and Cache Storage with Ishizue. So this removes only what is
// Ishizue's: never localStorage.clear(), never an unprefixed cache, never
// Clear-Site-Data.
import { deleteDatabase } from './storage.js'
import { PREFIX } from './settings.js'

export const CACHE_PREFIX = 'ishizue-'

/**
 * Ishizue's caches that may hold visitor data: prefixed, and not the app
 * shell. The precache holds only the app's own files, and deleting it would
 * break offline use until the next update (docs/PHASE1.md §5).
 */
export function isClearableCache(name) {
  return name.startsWith(CACHE_PREFIX) && !name.includes('-precache-')
}

export function clearSettingsKeys(storage = globalThis.localStorage) {
  if (!storage) return 0
  const keys = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key?.startsWith(PREFIX)) keys.push(key)
  }
  for (const key of keys) storage.removeItem(key)
  return keys.length
}

export async function clearCaches(cacheStorage = globalThis.caches) {
  if (!cacheStorage?.keys) return 0
  const names = (await cacheStorage.keys()).filter(isClearableCache)
  await Promise.all(names.map((name) => cacheStorage.delete(name)))
  return names.length
}

export async function clearAllIshizueData({ storage = globalThis.localStorage, cacheStorage = globalThis.caches } = {}) {
  await deleteDatabase()
  let storageBlocked = false
  try {
    clearSettingsKeys(storage)
  } catch {
    storageBlocked = true // storage can throw when blocked by privacy settings
  }
  await clearCaches(cacheStorage)
  return { storageBlocked }
}
