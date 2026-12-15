// Personal Anchor Stones in the "ishizue" IndexedDB database (design §3.1).
// Nothing here ever leaves the device.
//
// Engawa ("engawa") and Tsugite ("tsugite") share this origin's IndexedDB:
// this module opens, upgrades and deletes only DB_NAME (design §2.2).
import { openDB, deleteDB } from 'idb'

export const DB_NAME = 'ishizue'
export const DB_VERSION = 1
export const SCHEMA_VERSION = 1
export const MAX_STONE_LENGTH = 280
const STONES = 'stones'
const LOCALES = ['en', 'ja', 'id']

let dbPromise = null

function db() {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        const store = database.createObjectStore(STONES, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt')
      }
    },
    blocking() {
      // Another tab is upgrading or deleting the database: step aside.
      closeDb()
    },
  })
  return dbPromise
}

export async function closeDb() {
  const pending = dbPromise
  dbPromise = null
  if (pending) (await pending.catch(() => null))?.close()
}

/** Delete Ishizue's database, and only it. */
export async function deleteDatabase() {
  await closeDb()
  await deleteDB(DB_NAME)
}

export class StoneTextError extends Error {
  constructor(reason) {
    super(`Stone text is ${reason}`)
    this.name = 'StoneTextError'
    this.reason = reason // 'empty' | 'tooLong'
  }
}

function cleanText(text) {
  const value = typeof text === 'string' ? text.trim() : ''
  if (!value) throw new StoneTextError('empty')
  if (value.length > MAX_STONE_LENGTH) throw new StoneTextError('tooLong')
  return value
}

/** Validate and normalize a stone record; returns null when it is not usable. */
export function normalizeStone(raw) {
  if (raw == null || typeof raw !== 'object') return null
  const { id, createdAt, updatedAt, text } = raw
  if (typeof id !== 'string' || id.length === 0 || id.length > 100) return null
  if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_STONE_LENGTH) return null
  if (!Number.isFinite(createdAt) || !Number.isFinite(updatedAt ?? createdAt)) return null
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    createdAt,
    updatedAt: updatedAt ?? createdAt,
    text: text.trim(),
    pinned: raw.pinned === true,
    locale: LOCALES.includes(raw.locale) ? raw.locale : 'en',
  }
}

/** All stones, newest first. */
export async function listStones() {
  const all = await (await db()).getAllFromIndex(STONES, 'createdAt')
  return all.reverse()
}

export async function getPinnedStone() {
  return (await listStones()).find((stone) => stone.pinned) ?? null
}

export async function addStone({ text, locale = 'en', pinned = false }, now = Date.now()) {
  const stone = normalizeStone({ id: globalThis.crypto.randomUUID(), createdAt: now, text: cleanText(text), locale, pinned })
  const tx = (await db()).transaction(STONES, 'readwrite')
  if (stone.pinned) await unpinOthers(tx.store, stone.id)
  await tx.store.put(stone)
  await tx.done
  return stone
}

export async function updateStone(id, text, now = Date.now()) {
  const value = cleanText(text)
  const tx = (await db()).transaction(STONES, 'readwrite')
  const stone = await tx.store.get(id)
  if (!stone) throw new Error('No such stone')
  const updated = { ...stone, text: value, updatedAt: now }
  await tx.store.put(updated)
  await tx.done
  return updated
}

export async function removeStone(id) {
  await (await db()).delete(STONES, id)
}

async function unpinOthers(store, keepId) {
  for (const stone of await store.getAll()) {
    if (stone.pinned && stone.id !== keepId) await store.put({ ...stone, pinned: false })
  }
}

/**
 * Pin one stone (or none, with null). At most one stone is pinned, so pinning
 * unpins the others in the same transaction (design §3.1).
 */
export async function pinStone(id) {
  const tx = (await db()).transaction(STONES, 'readwrite')
  await unpinOthers(tx.store, id)
  if (id != null) {
    const stone = await tx.store.get(id)
    if (!stone) throw new Error('No such stone')
    await tx.store.put({ ...stone, pinned: true })
  }
  await tx.done
}

/**
 * Add stones from a backup. Stones whose id already exists are skipped, not
 * overwritten (design §3.4); unusable records are skipped too. An imported
 * pin is kept only when nothing is pinned yet, so at most one stone stays pinned.
 */
export async function importStones(records) {
  const tx = (await db()).transaction(STONES, 'readwrite')
  const existing = await tx.store.getAll()
  const ids = new Set(existing.map((s) => s.id))
  let pinned = existing.some((s) => s.pinned)
  const result = { added: 0, skipped: 0, invalid: 0 }
  for (const raw of Array.isArray(records) ? records : []) {
    const stone = normalizeStone(raw)
    if (!stone) {
      result.invalid++
      continue
    }
    if (ids.has(stone.id)) {
      result.skipped++
      continue
    }
    if (stone.pinned) {
      if (pinned) stone.pinned = false
      else pinned = true
    }
    ids.add(stone.id)
    await tx.store.put(stone)
    result.added++
  }
  await tx.done
  return result
}
