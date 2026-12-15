// Optional haptic cues with navigator.vibrate() (design §4.2, docs/PHASE2.md §4).
//
// A progressive enhancement: Android browsers support it; Safari on iPhone
// and iPad and most desktop browsers do not, and every browser ignores it
// while the page is hidden or the screen is off. So it is feature-detected,
// never assumed, and a call can never throw.

/** Vibration patterns in milliseconds, felt at the start of each phase. */
export const PATTERNS = {
  in: [40], // one short pulse: breathe in
  out: [25, 90, 25], // two softer pulses: breathe out
  hold: null, // stillness is felt as stillness
  rest: null,
}

// Navigators that have been asked to vibrate, so stopping never calls
// vibrate() on a page that has not: Chrome logs that as an error before the
// visitor's first tap.
const buzzed = new WeakSet()

export function hapticsSupported(nav = globalThis.navigator) {
  return typeof nav?.vibrate === 'function'
}

/** Pulse for a phase. Returns true when a vibration was requested. */
export function pulseFor(phase, nav = globalThis.navigator) {
  const pattern = PATTERNS[phase]
  if (!pattern || !hapticsSupported(nav)) return false
  try {
    const ok = nav.vibrate(pattern) === true
    if (ok) buzzed.add(nav)
    return ok
  } catch {
    return false
  }
}

/** Stop any vibration in progress. */
export function stopHaptics(nav = globalThis.navigator) {
  if (!hapticsSupported(nav) || !buzzed.has(nav)) return
  buzzed.delete(nav)
  try {
    nav.vibrate(0)
  } catch {
    // nothing to stop
  }
}
