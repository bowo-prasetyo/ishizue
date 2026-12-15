// The Anchor's sound: one engine for the app, its preset and volume saved as
// preferences (design §3.3, §4.2). Silent by default.
import { reactive, readonly } from 'vue'
import { BreathSound } from '../services/audio.js'
import { readPreference, readVolume, writePreference, writeVolume } from '../services/settings.js'

export const engine = new BreathSound()

const state = reactive({
  supported: engine.supported,
  playing: false,
  preset: readPreference('audioPreset'),
  volume: readVolume(),
})

/** Start the chosen preset. Must be called from a click or key handler. */
async function play() {
  if (state.preset === 'silent') return false
  state.playing = true
  const ok = await engine.start(state.preset, state.volume)
  if (!ok) state.playing = false
  return ok
}

function stop() {
  state.playing = false
  return engine.stop()
}

function setPreset(preset) {
  if (writePreference('audioPreset', preset)) state.preset = preset
}

function setVolume(value) {
  if (!writeVolume(value)) return
  state.volume = readVolume()
  engine.setVolume(state.volume)
}

export function useSound() {
  return { state: readonly(state), play, stop, setPreset, setVolume, engine }
}
