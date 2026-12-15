import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_STONE_LENGTH,
  addStone,
  closeDb,
  deleteDatabase,
  getPinnedStone,
  importStones,
  listStones,
  normalizeStone,
  pinStone,
  removeStone,
  updateStone,
} from '../src/services/storage.js'

beforeEach(async () => {
  await deleteDatabase()
})
afterAll(closeDb)

describe('stones', () => {
  it('adds, lists newest first, updates and removes', async () => {
    const first = await addStone({ text: '  first  ', locale: 'ja' }, 1000)
    const second = await addStone({ text: 'second' }, 2000)
    expect(first).toMatchObject({ schemaVersion: 1, text: 'first', locale: 'ja', pinned: false, createdAt: 1000 })
    expect((await listStones()).map((s) => s.text)).toEqual(['second', 'first'])

    const edited = await updateStone(first.id, 'first, revised', 3000)
    expect(edited).toMatchObject({ text: 'first, revised', createdAt: 1000, updatedAt: 3000 })

    await removeStone(second.id)
    expect((await listStones()).map((s) => s.id)).toEqual([first.id])
  })

  it('refuses empty or overlong text with a reason the UI can show', async () => {
    await expect(addStone({ text: '   ' })).rejects.toMatchObject({ reason: 'empty' })
    await expect(addStone({ text: 'x'.repeat(MAX_STONE_LENGTH + 1) })).rejects.toMatchObject({ reason: 'tooLong' })
    const stone = await addStone({ text: 'ok' })
    await expect(updateStone(stone.id, '')).rejects.toMatchObject({ reason: 'empty' })
  })

  it('keeps at most one stone pinned', async () => {
    const a = await addStone({ text: 'a', pinned: true }, 1)
    const b = await addStone({ text: 'b', pinned: true }, 2)
    expect((await getPinnedStone()).id).toBe(b.id)
    expect((await listStones()).filter((s) => s.pinned)).toHaveLength(1)

    await pinStone(a.id)
    expect((await getPinnedStone()).id).toBe(a.id)
    expect((await listStones()).filter((s) => s.pinned)).toHaveLength(1)

    await pinStone(null)
    expect(await getPinnedStone()).toBeNull()
  })

  it('imports new stones, skips existing ids and junk, and keeps a single pin', async () => {
    const local = await addStone({ text: 'local', pinned: true }, 1000)
    const result = await importStones([
      { id: local.id, createdAt: 1000, text: 'older copy', pinned: false },
      { id: 'imported-1', createdAt: 3000, text: 'from backup', pinned: true },
      { id: 'imported-2', createdAt: 4000, text: 'another', locale: 'id' },
      { id: 'bad', createdAt: 'yesterday', text: 'no' },
      { text: 'no id' },
      null,
    ])
    expect(result).toEqual({ added: 2, skipped: 1, invalid: 3 })
    const stones = await listStones()
    expect(stones.map((s) => s.text)).toEqual(['another', 'from backup', 'local'])
    expect(stones.filter((s) => s.pinned).map((s) => s.id)).toEqual([local.id])
  })

  it('takes an imported pin when nothing is pinned yet', async () => {
    await importStones([
      { id: 'x', createdAt: 1, text: 'x', pinned: true },
      { id: 'y', createdAt: 2, text: 'y', pinned: true },
    ])
    expect((await listStones()).filter((s) => s.pinned).map((s) => s.id)).toEqual(['x'])
  })

  it('normalizes unexpected fields away', () => {
    expect(normalizeStone({ id: 'a', createdAt: 1, text: ' hi ', pinned: 'yes', locale: 'fr', extra: '<script>' })).toEqual({
      schemaVersion: 1,
      id: 'a',
      createdAt: 1,
      updatedAt: 1,
      text: 'hi',
      pinned: false,
      locale: 'en',
    })
  })
})
