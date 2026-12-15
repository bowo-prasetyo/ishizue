// Theme and motion preferences, reflected on <html> so CSS can follow them
// (design §3.3). Breathing preferences are read where they are used.
import { ref, watchEffect } from 'vue'
import { PREFERENCES, readPreference, writePreference } from '../services/settings.js'

const theme = ref(readPreference('theme'))
const motion = ref(readPreference('motion'))

watchEffect(() => {
  const root = globalThis.document?.documentElement
  if (!root) return
  // "system" follows prefers-color-scheme; browsers cannot sense ambient light.
  if (theme.value === 'system') root.removeAttribute('data-theme')
  else root.dataset.theme = theme.value
  if (motion.value === 'reduced') root.dataset.motion = 'reduced'
  else root.removeAttribute('data-motion')
})

/** True when movement should be replaced by stillness. */
export function prefersReducedMotion() {
  if (motion.value === 'reduced') return true
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function usePreferences() {
  function set(target, key, value) {
    if (writePreference(key, value)) target.value = value
  }
  return {
    theme,
    motion,
    THEMES: PREFERENCES.theme.values,
    MOTIONS: PREFERENCES.motion.values,
    setTheme: (value) => set(theme, 'theme', value),
    setMotion: (value) => set(motion, 'motion', value),
  }
}
