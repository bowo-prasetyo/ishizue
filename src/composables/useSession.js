import { ref } from 'vue'

/**
 * True while a breathing session runs. A new release waits for it to end
 * instead of reloading the page mid-breath (main.js, services/updates.js).
 */
export const sessionRunning = ref(false)
