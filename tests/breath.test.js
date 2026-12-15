import { describe, expect, it } from 'vitest'
import {
  CADENCES,
  cycleLength,
  phaseAt,
  rhythmOf,
  sessionLength,
  shouldAnnounce,
  skipForHold,
  FIRST_CYCLES,
} from '../src/services/breath.js'

describe('cadences', () => {
  it('match the design: 4–6, 4–4–4–4 and 5.5–5.5', () => {
    expect(rhythmOf('extended-exhale')).toEqual([4, 6])
    expect(rhythmOf('box')).toEqual([4, 4, 4, 4])
    expect(rhythmOf('slow-wave')).toEqual([5.5, 5.5])
    expect(CADENCES['extended-exhale'].map((s) => s.phase)).toEqual(['in', 'out'])
    expect(CADENCES.box.map((s) => s.phase)).toEqual(['in', 'hold', 'out', 'rest'])
  })

  it('the default has no holds', () => {
    expect(CADENCES['extended-exhale'].some((s) => s.phase === 'hold' || s.phase === 'rest')).toBe(false)
  })

  it('falls back to the default for an unknown name', () => {
    expect(cycleLength('nonsense')).toBe(10_000)
  })
})

describe('phaseAt', () => {
  it('finds the phase and how full the breath is', () => {
    expect(phaseAt('extended-exhale', 0)).toMatchObject({ cycle: 0, index: 0, phase: 'in', level: 0 })
    expect(phaseAt('extended-exhale', 2000)).toMatchObject({ phase: 'in', progress: 0.5 })
    expect(phaseAt('extended-exhale', 2000).level).toBeCloseTo(0.5)
    expect(phaseAt('extended-exhale', 4000)).toMatchObject({ phase: 'out', index: 1, level: 1, remaining: 6000 })
    expect(phaseAt('extended-exhale', 10_000)).toMatchObject({ cycle: 1, phase: 'in' })
    expect(phaseAt('box', 5000)).toMatchObject({ phase: 'hold', level: 1, remaining: 3000 })
    expect(phaseAt('box', 13_000)).toMatchObject({ phase: 'rest', level: 0 })
  })

  it('depends only on elapsed time, so it cannot drift', () => {
    // An hour later, still exactly on the cycle boundary.
    expect(phaseAt('slow-wave', 11_000 * 327)).toMatchObject({ cycle: 327, index: 0, progress: 0 })
    // A frame that arrives late lands in the right place, not one tick behind.
    expect(phaseAt('extended-exhale', 9_999_999 + 1)).toEqual(phaseAt('extended-exhale', 10_000_000))
  })

  it('treats negative time as the start', () => {
    expect(phaseAt('box', -50)).toMatchObject({ cycle: 0, phase: 'in', level: 0 })
  })
})

describe('sessions', () => {
  it('round timed sessions up to whole cycles', () => {
    expect(sessionLength('extended-exhale', '30')).toBe(30_000)
    expect(sessionLength('extended-exhale', '60')).toBe(60_000)
    expect(sessionLength('box', '30')).toBe(32_000)
    expect(sessionLength('slow-wave', '60')).toBe(66_000)
    expect(sessionLength('box', 'open')).toBe(Infinity)
  })

  it('lets a tap end a hold, and nothing else', () => {
    expect(skipForHold('box', 5000)).toBe(3000)
    expect(skipForHold('box', 13_500)).toBe(2500)
    expect(skipForHold('box', 1000)).toBe(0)
    expect(skipForHold('extended-exhale', 5000)).toBe(0)
    // After the skip, the next phase starts.
    expect(phaseAt('box', 5000 + skipForHold('box', 5000))).toMatchObject({ phase: 'out', progress: 0 })
  })
})

describe('announcements', () => {
  it('follow the chosen mode', () => {
    expect(shouldAnnounce('off', 0, 0)).toBe(false)
    expect(shouldAnnounce('every-phase', 50, 1)).toBe(true)
    for (let cycle = 0; cycle < FIRST_CYCLES; cycle++) expect(shouldAnnounce('first-cycles', cycle, 1)).toBe(true)
    expect(shouldAnnounce('first-cycles', FIRST_CYCLES, 1)).toBe(false)
    expect(shouldAnnounce('first-cycles', FIRST_CYCLES + 4, 0)).toBe(true)
  })
})
