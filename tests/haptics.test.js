import { describe, expect, it, vi } from 'vitest'
import { PATTERNS, hapticsSupported, pulseFor, stopHaptics } from '../src/services/haptics.js'

describe('haptics', () => {
  it('is detected, never assumed', () => {
    expect(hapticsSupported({})).toBe(false) // Safari on iPhone, most desktops
    expect(hapticsSupported(undefined)).toBe(false)
    expect(hapticsSupported({ vibrate: () => true })).toBe(true)
  })

  it('pulses once to breathe in, twice to breathe out, and keeps holds still', () => {
    const vibrate = vi.fn(() => true)
    expect(pulseFor('in', { vibrate })).toBe(true)
    expect(pulseFor('out', { vibrate })).toBe(true)
    expect(pulseFor('hold', { vibrate })).toBe(false)
    expect(pulseFor('rest', { vibrate })).toBe(false)
    expect(vibrate.mock.calls).toEqual([[PATTERNS.in], [PATTERNS.out]])
    expect(PATTERNS.out.filter((_, i) => i % 2 === 0)).toHaveLength(2)
  })

  it('fails quietly where vibration is missing, refused or throws', () => {
    expect(pulseFor('in', {})).toBe(false)
    expect(pulseFor('in', { vibrate: () => false })).toBe(false)
    expect(pulseFor('in', { vibrate: () => { throw new Error('blocked') } })).toBe(false)
    const throwing = { vibrate: vi.fn(() => true) }
    pulseFor('in', throwing)
    throwing.vibrate.mockImplementation(() => { throw new Error('blocked') })
    expect(() => stopHaptics(throwing)).not.toThrow()
    expect(() => stopHaptics({})).not.toThrow()
  })

  it('only cancels vibration it started', () => {
    const vibrate = vi.fn(() => true)
    stopHaptics({ vibrate })
    expect(vibrate).not.toHaveBeenCalled()
    const nav = { vibrate }
    pulseFor('out', nav)
    stopHaptics(nav)
    stopHaptics(nav)
    expect(vibrate.mock.calls).toEqual([[[25, 90, 25]], [0]])
  })
})
