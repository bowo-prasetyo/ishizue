// Ishizue, Engawa, Tsugite, Tsumugi and Shikii share an origin, and with it
// IndexedDB, localStorage and Cache Storage. Clearing Ishizue must leave all
// four neighbors' data intact (design §2.2).
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDB } from 'idb'
import { addStone, closeDb, listStones } from '../src/services/storage.js'
import { writePreference } from '../src/services/settings.js'
import { clearAllIshizueData, isClearableCache } from '../src/services/clear.js'

function fakeCaches(names) {
  const set = new Set(names)
  return {
    keys: async () => [...set],
    delete: async (name) => set.delete(name),
    names: () => [...set].sort(),
  }
}

const ENGAWA_ENTRY = { id: 'e1', createdAt: 1, updatedAt: 1, text: 'An Engawa journal entry' }
const TSUGITE_FRAGMENT = { schemaVersion: 1, id: 'f1', createdAt: 1, updatedAt: 1, kind: 'scrap', text: 'A Tsugite scrap' }

const TSUMUGI_THREAD = { schemaVersion: 1, id: 't1', createdAt: 1, updatedAt: 1, waymarkId: null, inwardNote: 'I was rushing.', outwardStep: 'I listened.', reflection: '', locale: 'en' }
const SHIKII_NOTE = { schemaVersion: 1, id: 'n1', createdAt: 1, updatedAt: 1, kind: 'observation', thresholdId: null, context: 'Shoes by the step.', takeaway: '', locale: 'en' }

async function seedNeighbors() {
  const engawa = await openDB('engawa', 2, {
    upgrade(database) {
      database.createObjectStore('entries', { keyPath: 'id' })
      database.createObjectStore('meta', { keyPath: 'id' })
    },
  })
  await engawa.put('entries', ENGAWA_ENTRY)
  engawa.close()
  const tsugite = await openDB('tsugite', 1, {
    upgrade(database) {
      for (const store of ['fragments', 'bindings', 'works']) database.createObjectStore(store, { keyPath: 'id' })
    },
  })
  await tsugite.put('fragments', TSUGITE_FRAGMENT)
  tsugite.close()
  const tsumugi = await openDB('tsumugi', 1, {
    upgrade(database) {
      database.createObjectStore('threads', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      database.createObjectStore('compass', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
    },
  })
  await tsumugi.put('threads', TSUMUGI_THREAD)
  tsumugi.close()
  localStorage.setItem('tsumugi:focusMood', '"neighborly"')
  localStorage.setItem('tsumugi:logLock', '{"salt":"c2FsdA==","hash":"aGFzaA==","iterations":1000}')
  const shikii = await openDB('shikii', 1, {
    upgrade(database) {
      database.createObjectStore('notes', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      database.createObjectStore('postures', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
    },
  })
  await shikii.put('notes', SHIKII_NOTE)
  shikii.close()
  localStorage.setItem('shikii:situation', '"repair"')
  localStorage.setItem('shikii:notesLock', '{"salt":"c2FsdA==","hash":"aGFzaA==","iterations":1000}')
  localStorage.setItem('engawa:locale', '"ja"')
  localStorage.setItem('engawa:theme', '"night"')
  localStorage.setItem('tsugite:climate', '"tropical"')
  localStorage.setItem('unrelated', 'keep me')
}

beforeEach(() => {
  localStorage.clear() // test setup only: the app itself never does this
})

describe('clear all Ishizue data', () => {
  it('removes Ishizue’s database, keys and data caches, and nothing of Engawa’s, Tsugite’s, Tsumugi’s or Shikii’s', async () => {
    await seedNeighbors()
    await addStone({ text: 'My breath does not have to rush.', pinned: true })
    writePreference('cadence', 'box')
    writePreference('locale', 'id')
    const caches = fakeCaches([
      'ishizue-later-data-v1',
      'ishizue-precache-v2-https://bowo-prasetyo.github.io/ishizue/',
      'workbox-precache-v2-https://bowo-prasetyo.github.io/engawa/',
      'engawa-sounds',
      'tsugite-models-v1',
      'tsugite-precache-v2-https://bowo-prasetyo.github.io/tsugite/',
      'tsumugi-precache-v2-https://bowo-prasetyo.github.io/tsumugi/',
      'tsumugi-later-data-v1',
      'shikii-precache-v2-https://bowo-prasetyo.github.io/shikii/',
    ])

    const result = await clearAllIshizueData({ storage: localStorage, cacheStorage: caches })
    expect(result).toEqual({ storageBlocked: false })

    // Ishizue is gone...
    expect(await listStones()).toEqual([])
    expect(Object.keys(localStorage).filter((k) => k.startsWith('ishizue:'))).toEqual([])
    expect(caches.names()).not.toContain('ishizue-later-data-v1')
    // ...but its offline app shell stays (it holds no visitor data).
    expect(caches.names()).toContain('ishizue-precache-v2-https://bowo-prasetyo.github.io/ishizue/')

    // Engawa is untouched.
    const engawa = await openDB('engawa', 2)
    expect(await engawa.getAll('entries')).toEqual([ENGAWA_ENTRY])
    engawa.close()
    expect(localStorage.getItem('engawa:locale')).toBe('"ja"')
    expect(localStorage.getItem('engawa:theme')).toBe('"night"')
    expect(caches.names()).toContain('workbox-precache-v2-https://bowo-prasetyo.github.io/engawa/')
    expect(caches.names()).toContain('engawa-sounds')

    // Tsugite is untouched.
    const tsugite = await openDB('tsugite', 1)
    expect(await tsugite.getAll('fragments')).toEqual([TSUGITE_FRAGMENT])
    tsugite.close()
    expect(localStorage.getItem('tsugite:climate')).toBe('"tropical"')
    expect(caches.names()).toContain('tsugite-models-v1')
    expect(caches.names()).toContain('tsugite-precache-v2-https://bowo-prasetyo.github.io/tsugite/')

    // Tsumugi is untouched.
    const tsumugi = await openDB('tsumugi', 1)
    expect(await tsumugi.getAll('threads')).toEqual([TSUMUGI_THREAD])
    tsumugi.close()
    expect(localStorage.getItem('tsumugi:focusMood')).toBe('"neighborly"')
    expect(localStorage.getItem('tsumugi:logLock')).toContain('"iterations":1000')
    expect(caches.names()).toContain('tsumugi-precache-v2-https://bowo-prasetyo.github.io/tsumugi/')
    expect(caches.names()).toContain('tsumugi-later-data-v1')

    // Shikii is untouched.
    const shikii = await openDB('shikii', 1)
    expect(await shikii.getAll('notes')).toEqual([SHIKII_NOTE])
    shikii.close()
    expect(localStorage.getItem('shikii:situation')).toBe('"repair"')
    expect(localStorage.getItem('shikii:notesLock')).toContain('"iterations":1000')
    expect(caches.names()).toContain('shikii-precache-v2-https://bowo-prasetyo.github.io/shikii/')

    expect(localStorage.getItem('unrelated')).toBe('keep me')
    await closeDb()
  })

  it('reports when the browser blocks clearing settings, and still deletes the stones', async () => {
    await addStone({ text: 'Still here?' })
    const blocked = {
      get length() { throw new Error('SecurityError') },
    }
    const result = await clearAllIshizueData({ storage: blocked, cacheStorage: fakeCaches([]) })
    expect(result).toEqual({ storageBlocked: true })
    expect(await listStones()).toEqual([])
    await closeDb()
  })

  it('only treats prefixed, non-precache caches as clearable', () => {
    expect(isClearableCache('ishizue-data-v1')).toBe(true)
    expect(isClearableCache('ishizue-precache-v2-x')).toBe(false)
    expect(isClearableCache('engawa-anything')).toBe(false)
    expect(isClearableCache('tsugite-models-v1')).toBe(false)
    expect(isClearableCache('tsumugi-later-data-v1')).toBe(false)
    expect(isClearableCache('shikii-precache-v2-x')).toBe(false)
    expect(isClearableCache('workbox-precache-v2-x')).toBe(false)
  })

  it('never clears storage wholesale, sends Clear-Site-Data or deletes a database by hand', async () => {
    const { readFileSync, readdirSync } = await import('node:fs')
    const files = readdirSync('src', { recursive: true }).filter((f) => /\.(js|vue)$/.test(f))
    for (const file of files) {
      // Comments may name these calls to warn against them; code may not.
      const source = readFileSync(`src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      expect(source, file).not.toMatch(/localStorage\.clear\(|sessionStorage\.clear\(|Clear-Site-Data|indexedDB\.deleteDatabase|caches\.delete\(/)
    }
  })

  it('opens only the "ishizue" database and registers the worker at the app root', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('src/services/storage.js', 'utf8')).toMatch(/export const DB_NAME = 'ishizue'/)
    // The app root (/ishizue/), found from any language page, never the origin root.
    const main = readFileSync('src/main.js', 'utf8')
    expect(main).toMatch(/const root = appRoot\(location\.href, pageLocale\(\)\)/)
    expect(main).toMatch(/register\(new URL\('sw\.js', root\), \{ scope: root\.pathname \}\)/)
    const { appRoot } = await import('../src/i18n/pages.js')
    expect(appRoot('https://bowo-prasetyo.github.io/ishizue/ja/#/ground', 'ja').pathname).toBe('/ishizue/')
    expect(readFileSync('vite.config.js', 'utf8')).toMatch(/cacheId: 'ishizue'/)
  })
})
