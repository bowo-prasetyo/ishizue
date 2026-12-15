import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BreathSound,
  FADE_SECONDS,
  KNOCK,
  boundariesBetween,
  crossfadeLoop,
  swellTarget,
  synthRain,
} from '../src/services/audio.js'
import { FakeAudioContext } from './fake-audio.js'

beforeEach(() => {
  FakeAudioContext.created = []
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

const make = (nav = {}) => new BreathSound({ createContext: () => new FakeAudioContext(), nav })

describe('breath timeline for sound', () => {
  it('lists the phase starts in a window, in order', () => {
    expect(boundariesBetween('extended-exhale', 0, 20_000)).toEqual([
      { at: 0, phase: 'in', ms: 4000, cycle: 0, index: 0 },
      { at: 4000, phase: 'out', ms: 6000, cycle: 0, index: 1 },
      { at: 10_000, phase: 'in', ms: 4000, cycle: 1, index: 0 },
      { at: 14_000, phase: 'out', ms: 6000, cycle: 1, index: 1 },
    ])
    expect(boundariesBetween('box', 4001, 12_001).map((b) => [b.at, b.phase])).toEqual([[8000, 'out'], [12_000, 'rest']])
  })

  it('stops at the end of a timed session and handles empty windows', () => {
    expect(boundariesBetween('slow-wave', 50_000, 70_000, 66_000).map((b) => b.at)).toEqual([55_000, 60_500])
    expect(boundariesBetween('box', 100, 100)).toEqual([])
  })

  it('swells the bed in on the in-breath and down on the out-breath; the pulse has no bed', () => {
    expect(swellTarget('earth-drone', 'in')).toBe(1)
    expect(swellTarget('earth-drone', 'out')).toBeLessThan(1)
    expect(swellTarget('soft-rain', 'rest')).toBeLessThan(1)
    expect(swellTarget('stone-pulse', 'in')).toBeNull()
  })
})

describe('synthesis', () => {
  it('makes bounded, non-silent rain', () => {
    const data = synthRain(8000, 8000)
    const peak = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    expect(peak).toBeGreaterThan(0.1)
    expect(peak).toBeLessThanOrEqual(0.8 + 1e-6)
  })

  it('crossfades a loop seamlessly', () => {
    const out = crossfadeLoop(Float32Array.from({ length: 110 }, (_, i) => i), 10)
    expect(out).toHaveLength(100)
    expect(out[0]).toBeCloseTo(100)
  })
})

describe('BreathSound', () => {
  it('starts nothing at all for "silent"', async () => {
    const sound = make()
    expect(await sound.start('silent')).toBe(false)
    expect(await sound.start('no-such-preset')).toBe(false)
    expect(FakeAudioContext.created).toHaveLength(0)
  })

  it('fades in over 1.5 s to the chosen volume, and asks to mix with other audio', async () => {
    const nav = { audioSession: { type: 'auto' } }
    const sound = make(nav)
    expect(await sound.start('earth-drone', 0.5)).toBe(true)
    const ctx = FakeAudioContext.created[0]
    expect(ctx.state).toBe('running')
    expect(sound.master.gain.events.at(-1)).toEqual(['linear', 0.25, FADE_SECONDS])
    expect(nav.audioSession.type).toBe('ambient')
    // The drone is made of oscillators: no files.
    expect(ctx.of('oscillator').length).toBeGreaterThan(0)
  })

  it('fades out over 1.5 s, then suspends', async () => {
    const sound = make()
    await sound.start('soft-rain')
    const ctx = FakeAudioContext.created[0]
    ctx.currentTime = 10
    const stopped = sound.stop()
    expect(sound.master.gain.events.at(-1)).toEqual(['linear', 0, 10 + FADE_SECONDS])
    expect(ctx.state).toBe('running')
    await vi.advanceTimersByTimeAsync(FADE_SECONDS * 1000 + 200)
    await stopped
    expect(ctx.state).toBe('suspended')
  })

  it('swells the drone with each phase, from where the last one left off', async () => {
    const sound = make()
    await sound.start('earth-drone')
    sound.cue({ phase: 'in', ms: 4000 }, 2)
    sound.cue({ phase: 'out', ms: 6000 }, 6)
    const events = sound.bed.gain.events
    expect(events).toContainEqual(['linear', 1, 6])
    expect(events).toContainEqual(['set', 1, 6])
    expect(events.at(-1)).toEqual(['linear', swellTarget('earth-drone', 'out'), 12])
  })

  it('knocks at the turn of each breath, not during holds', async () => {
    const sound = make()
    await sound.start('stone-pulse')
    const ctx = FakeAudioContext.created[0]
    sound.cue({ phase: 'in', ms: 4000 }, 1)
    sound.cue({ phase: 'hold', ms: 4000 }, 5)
    sound.cue({ phase: 'out', ms: 4000 }, 9)
    const knocks = ctx.of('oscillator')
    expect(knocks.map((o) => o.started)).toEqual([1, 9])
    expect(knocks[1].frequency.events.at(-1)).toEqual(['exp', KNOCK.out, 9.05])
  })

  it('cancels what was scheduled after a moment, keeping what came before', async () => {
    const sound = make()
    await sound.start('stone-pulse')
    const ctx = FakeAudioContext.created[0]
    sound.cue({ phase: 'in', ms: 4000 }, 1)
    sound.cue({ phase: 'out', ms: 6000 }, 5)
    ctx.currentTime = 3
    sound.cancelAfter(3)
    const [first, second] = ctx.of('oscillator')
    expect(first.stopped).toBe(1 + KNOCK.decay + 0.05) // its own scheduled end
    expect(second.stopped).toBe(3) // cancelled
  })

  it('fades out at the end of a timed session', async () => {
    const sound = make()
    await sound.start('soft-rain', 1)
    sound.fadeOutAt(60)
    expect(sound.master.gain.events.slice(-2)).toEqual([['set', 1, 60 - FADE_SECONDS], ['linear', 0, 60]])
  })

  it('reports failure instead of throwing when audio cannot start', async () => {
    const sound = new BreathSound({ createContext: () => { throw new Error('NotAllowed') }, nav: {} })
    expect(await sound.start('earth-drone')).toBe(false)
  })
})
