// Paced-breathing cadences and drift-free phase timing (design §4.1).
//
// Everything here is a pure function of elapsed time. The view reads a clock
// (performance.now() now, the AudioContext clock once Phase 2 adds sound) on
// each animation frame and asks where in the rhythm that moment falls. Nothing
// counts timer ticks, so a throttled background tab or a slow frame cannot
// make the rhythm drift: when the page comes back, it is simply in the right
// place again.

/** Phases in the order they repeat. `level` 0 is empty lungs, 1 is full. */
export const CADENCES = {
  // The default: no holds, a longer out-breath (design §4.1).
  'extended-exhale': [
    { phase: 'in', ms: 4000 },
    { phase: 'out', ms: 6000 },
  ],
  box: [
    { phase: 'in', ms: 4000 },
    { phase: 'hold', ms: 4000 },
    { phase: 'out', ms: 4000 },
    { phase: 'rest', ms: 4000 },
  ],
  // About five and a half breaths a minute.
  'slow-wave': [
    { phase: 'in', ms: 5500 },
    { phase: 'out', ms: 5500 },
  ],
}

export const CADENCE_NAMES = Object.keys(CADENCES)
export const DEFAULT_CADENCE = 'extended-exhale'
export const DURATIONS = ['30', '60', 'open']

/** In "first-cycles" mode, every phase is announced for this many cycles. */
export const FIRST_CYCLES = 3

const STILL = new Set(['hold', 'rest'])

export function cadenceOf(name) {
  return CADENCES[name] ?? CADENCES[DEFAULT_CADENCE]
}

export function cycleLength(name) {
  return cadenceOf(name).reduce((sum, step) => sum + step.ms, 0)
}

/** Seconds of each phase, for labels such as "4 · 6". */
export function rhythmOf(name) {
  return cadenceOf(name).map((step) => step.ms / 1000)
}

// A gentle ease, so the ring slows as the lungs fill and empty.
const ease = (x) => (1 - Math.cos(Math.PI * Math.min(Math.max(x, 0), 1))) / 2

/**
 * Where a moment falls in the rhythm.
 * Returns { cycle, index, phase, progress, remaining, level }:
 * cycle counts from 0, index is the phase's place in the cycle, progress runs
 * 0 → 1 through the phase, remaining is milliseconds left in it, and level is
 * how full the breath is (0 → 1), eased.
 */
export function phaseAt(name, elapsedMs) {
  const steps = cadenceOf(name)
  const length = cycleLength(name)
  const elapsed = Math.max(0, elapsedMs)
  const cycle = Math.floor(elapsed / length)
  let t = elapsed - cycle * length
  let index = 0
  while (t >= steps[index].ms && index < steps.length - 1) {
    t -= steps[index].ms
    index++
  }
  const step = steps[index]
  const progress = Math.min(t / step.ms, 1)
  const level = { in: ease(progress), hold: 1, out: 1 - ease(progress), rest: 0 }[step.phase]
  return { cycle, index, phase: step.phase, progress, remaining: step.ms - t, level }
}

/**
 * How long a session lasts. A timed session is rounded up to whole cycles, so
 * it never stops halfway through a breath; an open session has no end.
 */
export function sessionLength(name, duration) {
  if (duration === 'open') return Infinity
  const seconds = Number(duration)
  if (!Number.isFinite(seconds) || seconds <= 0) return Infinity
  const length = cycleLength(name)
  return Math.ceil((seconds * 1000) / length) * length
}

/** Whether the phase at this moment is a hold, which a tap may end early. */
export function isStill(phase) {
  return STILL.has(phase)
}

/**
 * Milliseconds to skip so that a hold ends now (design §4.1: holds can feel
 * tight when anxious, and a tap ends them). 0 outside a hold.
 */
export function skipForHold(name, elapsedMs) {
  const at = phaseAt(name, elapsedMs)
  return isStill(at.phase) ? at.remaining : 0
}

/**
 * Whether a phase change should be spoken (design §4.1, `ishizue:announce`).
 * "first-cycles" speaks every phase for the first few cycles, then only the
 * start of each cycle, so a long session does not become a stream of words.
 */
export function shouldAnnounce(mode, cycle, index) {
  if (mode === 'every-phase') return true
  if (mode === 'first-cycles') return cycle < FIRST_CYCLES || index === 0
  return false
}
