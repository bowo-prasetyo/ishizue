// Procedural breath sounds with the Web Audio API (design §4.2, docs/PHASE2.md §3).
// Everything is synthesized in the browser: no audio file is ever downloaded.
//
// Sound follows the breath on the AudioContext's own clock. Cues are
// scheduled a few seconds ahead (the "two clocks" pattern), so they keep time
// even when the screen is off and the page's timers are slowed, and the
// Anchor screen reads the same clock while sound plays, so ring and sound
// never drift apart.
import { cadenceOf, cycleLength } from './breath.js'

export const PRESETS = ['silent', 'earth-drone', 'soft-rain', 'stone-pulse']
export const DEFAULT_PRESET = 'silent'
export const DEFAULT_VOLUME = 0.6
/** Fade-in and fade-out time (design §4.2). */
export const FADE_SECONDS = 1.5
/** How far ahead cues are scheduled, and how often the schedule is topped up. */
export const LOOKAHEAD_MS = 4000
export const SCHEDULE_EVERY_MS = 500

/** The swell of the bed for each phase: fuller on the in-breath, softer on the out-breath. */
export const SWELL = {
  'earth-drone': { low: 0.45, high: 1 },
  'soft-rain': { low: 0.7, high: 1 },
  'stone-pulse': null,
}

/**
 * Phase starts in [fromMs, toMs) of elapsed session time, before endMs.
 * Returns [{ at, phase, ms, cycle, index }], in order.
 */
export function boundariesBetween(name, fromMs, toMs, endMs = Infinity) {
  const steps = cadenceOf(name)
  const length = cycleLength(name)
  const out = []
  const stop = Math.min(toMs, endMs)
  if (!(stop > fromMs)) return out
  for (let cycle = Math.max(0, Math.floor(fromMs / length)); cycle * length < stop; cycle++) {
    let at = cycle * length
    for (let index = 0; index < steps.length; index++) {
      if (at >= fromMs && at < stop) out.push({ at, phase: steps[index].phase, ms: steps[index].ms, cycle, index })
      at += steps[index].ms
    }
  }
  return out
}

/** Where the bed's level should arrive by the end of a phase (0 → 1 scale). */
export function swellTarget(preset, phase) {
  const swell = SWELL[preset]
  if (!swell) return null
  return phase === 'in' || phase === 'hold' ? swell.high : swell.low
}

/** Mix the tail of a buffer into its head so it loops without a click. */
export function crossfadeLoop(data, fadeSamples) {
  const length = data.length - fadeSamples
  const out = new Float32Array(length)
  out.set(data.subarray(0, length))
  for (let i = 0; i < fadeSamples; i++) {
    const w = i / fadeSamples
    out[i] = data[i] * w + data[length + i] * (1 - w)
  }
  return out
}

function normalize(data, peak = 0.8) {
  let max = 0
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]))
  if (max > 0) for (let i = 0; i < data.length; i++) data[i] *= peak / max
  return data
}

/** Soft rain: pink-ish noise with sparse droplets (from Engawa's soundscape). */
export function synthRain(length, sampleRate, random = Math.random) {
  const data = new Float32Array(length)
  // Paul Kellet's economy pink-noise filter.
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05
  }
  // Fewer, softer droplets than Engawa's eaves: rain heard from indoors.
  const drops = Math.floor((length / sampleRate) * 4)
  for (let d = 0; d < drops; d++) {
    const start = Math.floor(random() * length)
    const decay = sampleRate * (0.002 + random() * 0.005)
    const amp = 0.04 + random() * 0.16
    const span = Math.min(length - start, Math.floor(decay * 6))
    for (let i = 0; i < span; i++) data[start + i] += (random() * 2 - 1) * amp * Math.exp(-i / decay)
  }
  return normalize(data)
}

/** The earth drone's voices: a low A with its fifth, each a pair of slowly beating partials. */
export const DRONE_VOICES = [
  { frequency: 55, amp: 0.55, beat: 0.11 },
  { frequency: 82.41, amp: 0.3, beat: 0.17 },
  { frequency: 110, amp: 0.12, beat: 0.23 },
]

/** The stone pulse: a muted knock, a little higher at the start of the in-breath. */
export const KNOCK = { in: 196, out: 147, decay: 0.32 }

function clamp(value) {
  return Math.min(1, Math.max(0, Number(value) || 0))
}

function defaultContext() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext
  return new Ctx()
}

export class BreathSound {
  constructor({ createContext = defaultContext, nav = globalThis.navigator } = {}) {
    this.createContext = createContext
    this.nav = nav
    this.ctx = null
    this.master = null
    this.bed = null // gain that swells with the breath
    this.voice = null // { preset, nodes } currently built
    this.pulses = [] // scheduled knocks: { when, nodes }
    this.volume = DEFAULT_VOLUME
    this.stopTimer = null
  }

  get supported() {
    return typeof globalThis.AudioContext === 'function' || typeof globalThis.webkitAudioContext === 'function'
  }

  get running() {
    return this.ctx?.state === 'running'
  }

  /** The audio clock in milliseconds. */
  now() {
    return (this.ctx?.currentTime ?? 0) * 1000
  }

  /**
   * Start a preset, fading in. Call from a click or key handler: browsers
   * only let audio start on a user gesture. "silent" starts nothing at all.
   */
  async start(preset, volume = this.volume) {
    if (preset === 'silent' || !PRESETS.includes(preset)) return false
    if (!this.ctx) {
      try {
        this.ctx = this.createContext()
      } catch {
        return false
      }
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(this.ctx.destination)
    }
    // Where supported (Safari), mix with other audio and follow the ring/silent switch.
    try {
      if (this.nav?.audioSession) this.nav.audioSession.type = 'ambient'
    } catch {
      // not settable here: the browser's default applies
    }
    clearTimeout(this.stopTimer)
    if (this.ctx.state !== 'running') await this.ctx.resume()
    if (this.voice?.preset !== preset) this.#build(preset)
    this.volume = clamp(volume)
    this.#ramp(this.master.gain, this.volume ** 2, FADE_SECONDS)
    return this.running
  }

  /** Fade out, then suspend the context to save battery. */
  stop() {
    if (!this.ctx) return Promise.resolve()
    this.cancelAfter(this.ctx.currentTime)
    this.#ramp(this.master.gain, 0, FADE_SECONDS)
    clearTimeout(this.stopTimer)
    return new Promise((resolve) => {
      this.stopTimer = setTimeout(async () => {
        if (this.ctx.state === 'running') await this.ctx.suspend().catch(() => {})
        resolve()
      }, FADE_SECONDS * 1000 + 100)
    })
  }

  setVolume(value) {
    this.volume = clamp(value)
    if (this.running) this.master.gain.setTargetAtTime(this.volume ** 2, this.ctx.currentTime, 0.2)
  }

  /**
   * Cue one phase starting at `whenSeconds` on the audio clock and lasting
   * `ms`: the bed swells towards its level for that phase, and the stone
   * pulse knocks at the start of each in- and out-breath.
   */
  cue({ phase, ms }, whenSeconds) {
    if (!this.ctx || !this.voice) return
    const when = Math.max(whenSeconds, this.ctx.currentTime)
    const target = swellTarget(this.voice.preset, phase)
    if (target != null && this.bed) {
      this.bed.gain.setValueAtTime(this.bed.lastTarget ?? target, when)
      this.bed.gain.linearRampToValueAtTime(target, when + ms / 1000)
      this.bed.lastTarget = target
    }
    if (this.voice.preset === 'stone-pulse' && (phase === 'in' || phase === 'out')) this.#knock(KNOCK[phase], when)
  }

  /** Fade to silence at a moment on the audio clock: the end of a timed session. */
  fadeOutAt(whenSeconds) {
    if (!this.ctx) return
    const start = Math.max(this.ctx.currentTime, whenSeconds - FADE_SECONDS)
    this.master.gain.setValueAtTime(this.volume ** 2, start)
    this.master.gain.linearRampToValueAtTime(0, start + FADE_SECONDS)
  }

  /** Forget everything scheduled after a moment: a hold ended early, or sound stopped. */
  cancelAfter(whenSeconds) {
    if (!this.ctx) return
    if (this.bed) {
      const value = this.bed.gain.value
      this.bed.gain.cancelScheduledValues(whenSeconds)
      this.bed.gain.setValueAtTime(value, whenSeconds)
      this.bed.lastTarget = value
    }
    this.pulses = this.pulses.filter(({ when, nodes }) => {
      if (when < whenSeconds) return true
      for (const node of nodes) {
        try {
          node.stop()
        } catch {
          // already stopped
        }
      }
      return false
    })
  }

  /** Smoothly move a gain from where it is now to a value. */
  #ramp(param, value, seconds) {
    const now = this.ctx.currentTime
    param.cancelScheduledValues(now)
    param.setValueAtTime(param.value, now)
    param.linearRampToValueAtTime(value, now + seconds)
  }

  #build(preset) {
    const { ctx } = this
    for (const node of this.voice?.nodes ?? []) {
      try {
        node.stop?.()
        node.disconnect()
      } catch {
        // already gone
      }
    }
    this.pulses = []
    this.bed = ctx.createGain()
    this.bed.gain.value = SWELL[preset]?.low ?? 1
    this.bed.lastTarget = this.bed.gain.value
    this.bed.connect(this.master)
    const nodes = [this.bed]
    if (preset === 'earth-drone') nodes.push(...this.#drone())
    if (preset === 'soft-rain') nodes.push(...this.#rain())
    this.voice = { preset, nodes }
  }

  #drone() {
    const { ctx } = this
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    filter.connect(this.bed)
    const nodes = [filter]
    for (const { frequency, amp, beat } of DRONE_VOICES) {
      for (const sign of [-1, 1]) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = frequency + (sign * beat) / 2
        gain.gain.value = amp / 2
        osc.connect(gain).connect(filter)
        osc.start()
        nodes.push(osc, gain)
      }
    }
    return nodes
  }

  #rain() {
    const { ctx } = this
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 2400
    const gain = ctx.createGain()
    gain.gain.value = 0.5
    filter.connect(gain).connect(this.bed)
    const nodes = [filter, gain]
    const fade = Math.floor(ctx.sampleRate * 0.5)
    for (const seconds of [7.3, 11.1]) {
      const frames = Math.floor(ctx.sampleRate * seconds)
      const buffer = ctx.createBuffer(2, frames, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) buffer.copyToChannel(crossfadeLoop(synthRain(frames + fade, ctx.sampleRate), fade), ch)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(filter)
      source.start()
      nodes.push(source)
    }
    return nodes
  }

  /** A muted knock on stone: a short low tone and a breath of filtered noise. */
  #knock(frequency, when) {
    const { ctx } = this
    const out = ctx.createGain()
    out.gain.value = 0.55
    out.connect(this.bed)
    const osc = ctx.createOscillator()
    const tone = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(frequency * 1.08, when)
    osc.frequency.exponentialRampToValueAtTime(frequency, when + 0.05)
    tone.gain.setValueAtTime(0, when)
    tone.gain.linearRampToValueAtTime(0.8, when + 0.006)
    tone.gain.exponentialRampToValueAtTime(0.0001, when + KNOCK.decay)
    osc.connect(tone).connect(out)
    osc.start(when)
    osc.stop(when + KNOCK.decay + 0.05)

    const frames = Math.floor(ctx.sampleRate * 0.06)
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (frames / 5))
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 900
    band.Q.value = 1.2
    const tick = ctx.createGain()
    tick.gain.value = 0.18
    noise.connect(band).connect(tick).connect(out)
    noise.start(when)
    this.pulses.push({ when, nodes: [osc, noise] })
    // Forget knocks that have finished.
    const done = ctx.currentTime - 1
    this.pulses = this.pulses.filter((p) => p.when > done)
  }
}
