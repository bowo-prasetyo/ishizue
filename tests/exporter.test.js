import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { BackupError, backupFileName, migrateBackup, parseBackup, toBackupJson } from '../src/services/exporter.js'
import { addStone, closeDb, deleteDatabase, importStones, listStones } from '../src/services/storage.js'

beforeEach(async () => {
  await deleteDatabase()
})
afterAll(closeDb)

describe('backup and import', () => {
  it('round-trips stones through a versioned file', async () => {
    await addStone({ text: 'The ground is holding me.', pinned: true, locale: 'en' }, 1000)
    await addStone({ text: '呼吸まで急ぐ必要はない。', locale: 'ja' }, 2000)
    const before = await listStones()
    const file = toBackupJson(before, 5000)
    expect(JSON.parse(file)).toMatchObject({ app: 'ishizue', schemaVersion: 1, exportedAt: 5000 })

    await deleteDatabase()
    expect(await importStones(parseBackup(file))).toEqual({ added: 2, skipped: 0, invalid: 0 })
    expect(await listStones()).toEqual(before)
  })

  it('refuses files that are not Ishizue backups, with a reason', () => {
    const reason = (text) => {
      try {
        parseBackup(text)
      } catch (e) {
        expect(e).toBeInstanceOf(BackupError)
        return e.reason
      }
      return null
    }
    expect(reason('not json')).toBe('notJson')
    expect(reason('{"stones": []}')).toBe('notIshizue')
    expect(reason(JSON.stringify({ format: 'engawa-journal', version: 1, entries: [] }))).toBe('notIshizue')
    expect(reason(JSON.stringify({ app: 'ishizue', schemaVersion: 0, stones: [] }))).toBe('unknownVersion')
  })

  it('refuses a backup from a newer Ishizue instead of half-importing it', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'ishizue', schemaVersion: 2, stones: [{ id: 'a' }] }))).toThrow(
      expect.objectContaining({ reason: 'newer' }),
    )
  })

  it('migrates older backups step by step', () => {
    const migrations = {
      1: (b) => ({ ...b, stones: b.stones.map((s) => ({ ...s, tag: 'v2' })) }),
      2: (b) => ({ ...b, stones: b.stones.map((s) => ({ ...s, tag: `${s.tag}+v3` })) }),
    }
    const out = migrateBackup({ app: 'ishizue', schemaVersion: 1, stones: [{ id: 'a' }] }, 3, migrations)
    expect(out).toMatchObject({ schemaVersion: 3, stones: [{ id: 'a', tag: 'v2+v3' }] })
    expect(() => migrateBackup({ schemaVersion: 1, stones: [] }, 2, {})).toThrow(BackupError)
  })

  it('names files by local date', () => {
    expect(backupFileName(new Date(2026, 11, 3))).toBe('ishizue-stones-2026-12-03.json')
  })
})
