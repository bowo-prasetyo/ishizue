// Small preferences live in localStorage under the "ishizue:" prefix, so they
// can be read synchronously before the first render (design §3.3).
// Engawa ("engawa:") and Tsugite ("tsugite:") share this origin's
// localStorage: never touch a key without this prefix (design §2.2).
export const PREFIX = 'ishizue:'

/** Allowed values and defaults for every preference (design §3.3). */
export const PREFERENCES = {
  locale: { values: ['en', 'ja', 'id'], fallback: null },
  theme: { values: ['system', 'washi', 'sumi'], fallback: 'system' },
  cadence: { values: ['extended-exhale', 'box', 'slow-wave'], fallback: 'extended-exhale' },
  duration: { values: ['30', '60', 'open'], fallback: '60' },
  announce: { values: ['off', 'first-cycles', 'every-phase'], fallback: 'first-cycles' },
  motion: { values: ['system', 'reduced'], fallback: 'system' },
  audioPreset: { values: ['silent', 'earth-drone', 'soft-rain', 'stone-pulse'], fallback: 'silent' },
  haptics: { values: [false, true], fallback: false },
  pocket: { values: [false, true], fallback: false },
}

/** Sound volume, 0 to 1 (design §4.2). */
export function readVolume(fallback = 0.6) {
  const value = readSetting('volume', fallback)
  return typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback
}

export function writeVolume(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return false
  writeSetting('volume', Math.min(1, Math.max(0, number)))
  return true
}

function store() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null // storage can throw when blocked by browser privacy settings
  }
}

export function readSetting(key, fallback = null) {
  try {
    const raw = store()?.getItem(PREFIX + key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function writeSetting(key, value) {
  try {
    store()?.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Quota or privacy mode: preferences are a convenience, so ignore.
  }
}

/** A known preference, or its default when the stored value is missing or unknown. */
export function readPreference(key) {
  const { values, fallback } = PREFERENCES[key]
  const value = readSetting(key, fallback)
  return values.includes(value) ? value : fallback
}

export function writePreference(key, value) {
  if (!PREFERENCES[key].values.includes(value)) return false
  writeSetting(key, value)
  return true
}
