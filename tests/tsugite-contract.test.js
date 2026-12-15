// The file Ishizue gives Tsugite (design §4.3, docs/TSUGITE_CONTRACT.md).
// Tsugite keeps the same example file in tests/fixtures and reads it in its
// own ishizue-bridge test: if this shape changes, change both repositories.
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  TSUGITE_KIND,
  TSUGITE_SCHEMA_VERSION,
  stoneToFragment,
  toTsugiteFragments,
  tsugiteFileName,
} from '../src/services/exporter.js'
import { MAX_STONE_LENGTH, normalizeStone } from '../src/services/storage.js'

const example = JSON.parse(readFileSync('tests/fixtures/ishizue-for-tsugite.json', 'utf8'))

// Stones as Ishizue stores them, matching the example file.
const stones = example.fragments.map((f, i) =>
  normalizeStone({ id: f.source.stoneId, text: f.text, locale: f.locale, createdAt: f.createdAt, updatedAt: f.createdAt + 5, pinned: i === 0 }),
)

// Tsugite's limits on what it reads (its src/services/storage.js).
const TSUGITE = { maxId: 100, maxText: 6000, maxLocale: 10, maxSourceType: 40 }

describe('Tsugite contract', () => {
  it('writes exactly the example file for the same stones', () => {
    expect(JSON.parse(toTsugiteFragments(stones, example.exportedAt))).toEqual(example)
  })

  it('has the agreed envelope', () => {
    const file = JSON.parse(toTsugiteFragments(stones))
    expect(Object.keys(file).sort()).toEqual(['app', 'exportedAt', 'fragments', 'kind', 'schemaVersion'])
    expect(file.app).toBe('ishizue')
    expect(file.kind).toBe(TSUGITE_KIND)
    expect(TSUGITE_KIND).toBe('tsugite-fragments')
    expect(file.schemaVersion).toBe(TSUGITE_SCHEMA_VERSION)
    expect(TSUGITE_SCHEMA_VERSION).toBe(1)
    expect(Number.isFinite(file.exportedAt)).toBe(true)
  })

  it('sends each stone as a line, and nothing private', () => {
    for (const stone of stones) {
      const fragment = stoneToFragment(stone)
      expect(Object.keys(fragment).sort()).toEqual(['createdAt', 'kind', 'locale', 'source', 'text'])
      expect(Object.keys(fragment.source).sort()).toEqual(['stoneId', 'type'])
      expect(fragment).toMatchObject({ kind: 'line', source: { type: 'ishizue', stoneId: stone.id } })
      // Pinning is Ishizue's own business; it is not sent.
      expect(fragment).not.toHaveProperty('pinned')
    }
  })

  it('stays inside what Tsugite reads', () => {
    expect(MAX_STONE_LENGTH).toBeLessThanOrEqual(TSUGITE.maxText)
    expect('ishizue'.length).toBeLessThanOrEqual(TSUGITE.maxSourceType)
    for (const f of JSON.parse(toTsugiteFragments(stones)).fragments) {
      expect(f.text.trim()).toBe(f.text)
      expect(f.text.length).toBeGreaterThan(0)
      // Tsugite's fragment id is "ishizue-" + the stone id, at most 100
      // characters, so a stone id may be at most 92.
      expect(`ishizue-${f.source.stoneId}`.length).toBeLessThanOrEqual(TSUGITE.maxId)
      expect(f.locale.length).toBeLessThanOrEqual(TSUGITE.maxLocale)
      expect(Number.isFinite(f.createdAt) && f.createdAt >= 0).toBe(true)
    }
  })

  it('gives stones ids short enough for Tsugite', async () => {
    const { addStone, closeDb, deleteDatabase } = await import('../src/services/storage.js')
    const stone = await addStone({ text: 'Steady.', locale: 'en' })
    expect(stone.id.length).toBeLessThanOrEqual(92)
    await closeDb()
    await deleteDatabase()
  })

  it('names the file so it is not mistaken for a backup', () => {
    expect(tsugiteFileName(new Date(2026, 11, 15))).toBe('ishizue-for-tsugite-2026-12-15.json')
  })
})
