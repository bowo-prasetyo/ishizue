// Keeping the screen awake during a Pocket Mode session (design §4.3,
// docs/PHASE3.md §3). Feature-detected: where the Screen Wake Lock API is
// missing the Anchor says the screen may dim, rather than pretending.
//
// Browsers release a wake lock whenever the page is hidden, so while one is
// wanted it is asked for again each time the page becomes visible.

export function wakeLockSupported(nav = globalThis.navigator) {
  return typeof nav?.wakeLock?.request === 'function'
}

export function createWakeLock({ nav = globalThis.navigator, doc = globalThis.document } = {}) {
  let sentinel = null
  let wanted = false

  async function request() {
    try {
      const lock = await nav.wakeLock.request('screen')
      // Released (or the session ended) while the request was pending.
      if (!wanted) {
        lock.release().catch(() => {})
        return false
      }
      sentinel = lock
      lock.addEventListener?.('release', () => {
        if (sentinel === lock) sentinel = null
      })
      return true
    } catch {
      return false // refused: battery saver, hidden page, permissions policy
    }
  }

  function onVisibility() {
    if (wanted && !sentinel && doc?.visibilityState === 'visible') request()
  }

  return {
    get supported() {
      return wakeLockSupported(nav)
    },
    get active() {
      return sentinel !== null
    },
    /** Ask to keep the screen on, now and whenever the page is shown again. */
    async acquire() {
      if (!wakeLockSupported(nav)) return false
      if (!wanted) {
        wanted = true
        doc?.addEventListener('visibilitychange', onVisibility)
      }
      return sentinel ? true : request()
    },
    /** Let the screen sleep again. Safe to call at any time. */
    async release() {
      wanted = false
      doc?.removeEventListener('visibilitychange', onVisibility)
      const lock = sentinel
      sentinel = null
      try {
        await lock?.release()
      } catch {
        // already released by the browser
      }
    },
  }
}
