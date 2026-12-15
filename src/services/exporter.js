// Versioned JSON backup and import of Personal Stones (design §3.4).
import { SCHEMA_VERSION } from './storage.js'

export const APP = 'ishizue'

export class BackupError extends Error {
  constructor(reason) {
    super(`Backup cannot be imported: ${reason}`)
    this.name = 'BackupError'
    this.reason = reason // 'notJson' | 'notIshizue' | 'newer' | 'unknownVersion'
  }
}

export function toBackupJson(stones, now = Date.now()) {
  return JSON.stringify({ app: APP, schemaVersion: SCHEMA_VERSION, exportedAt: now, stones }, null, 2)
}

// Each step turns a backup of version N into version N + 1. There is only one
// version so far; the next schema change adds `1: (backup) => ...` here.
const MIGRATIONS = {}

export function migrateBackup(data, target = SCHEMA_VERSION, migrations = MIGRATIONS) {
  let backup = data
  while (backup.schemaVersion < target) {
    const step = migrations[backup.schemaVersion]
    if (!step) throw new BackupError('unknownVersion')
    backup = { ...step(backup), schemaVersion: backup.schemaVersion + 1 }
  }
  return backup
}

/**
 * Parse a backup file and return its stones at the current schema version.
 * A backup from a newer Ishizue is refused rather than half-imported.
 */
export function parseBackup(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('notJson')
  }
  if (data?.app !== APP || !Array.isArray(data.stones)) throw new BackupError('notIshizue')
  if (!Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) throw new BackupError('unknownVersion')
  if (data.schemaVersion > SCHEMA_VERSION) throw new BackupError('newer')
  return migrateBackup(data).stones
}

// --- For Tsugite (design §4.3, docs/TSUGITE_CONTRACT.md) -------------------
// A separate format from the backup: one or more stones, offered to Tsugite
// as fragments to weave into a vignette or verse. A file, never a shared
// database read. Change it only together with Tsugite's ISHIZUE_BRIDGE.md.

export const TSUGITE_KIND = 'tsugite-fragments'
export const TSUGITE_SCHEMA_VERSION = 1

/** A stone as a Tsugite fragment (TSUGITE_CONTRACT.md §2). */
export function stoneToFragment(stone) {
  return {
    kind: 'line',
    text: stone.text,
    locale: stone.locale,
    createdAt: stone.createdAt,
    source: { type: APP, stoneId: stone.id },
  }
}

export function toTsugiteFragments(stones, now = Date.now()) {
  return JSON.stringify(
    {
      app: APP,
      kind: TSUGITE_KIND,
      schemaVersion: TSUGITE_SCHEMA_VERSION,
      exportedAt: now,
      fragments: stones.map(stoneToFragment),
    },
    null,
    2,
  )
}

const day = (now) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function tsugiteFileName(now = new Date()) {
  return `ishizue-for-tsugite-${day(now)}.json`
}

export function backupFileName(now = new Date()) {
  return `ishizue-stones-${day(now)}.json`
}

/** Offer a file download in the browser. */
export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
