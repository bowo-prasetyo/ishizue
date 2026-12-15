import { describe, expect, it, vi } from 'vitest'
import { createWakeLock, wakeLockSupported } from '../src/services/wakeLock.js'

function fakes({ refuse = false } = {}) {
  const doc = new EventTarget()
  doc.visibilityState = 'visible'
  const locks = []
  const nav = {
    wakeLock: {
      request: vi.fn(async (type) => {
        if (refuse) throw new Error('NotAllowedError')
        const lock = new EventTarget()
        lock.type = type
        lock.released = false
        lock.release = vi.fn(async () => {
          lock.released = true
          lock.dispatchEvent(new Event('release'))
        })
        locks.push(lock)
        return lock
      }),
    },
  }
  // What a browser does when the page is hidden: it lets go of the lock.
  const hide = () => {
    doc.visibilityState = 'hidden'
    for (const lock of locks) if (!lock.released) lock.release()
    doc.dispatchEvent(new Event('visibilitychange'))
  }
  const show = () => {
    doc.visibilityState = 'visible'
    doc.dispatchEvent(new Event('visibilitychange'))
  }
  return { doc, nav, locks, hide, show }
}

describe('wake lock', () => {
  it('is detected, never assumed', () => {
    expect(wakeLockSupported({})).toBe(false)
    expect(wakeLockSupported(undefined)).toBe(false)
    expect(wakeLockSupported({ wakeLock: { request() {} } })).toBe(true)
  })

  it('does nothing at all where unsupported', async () => {
    const lock = createWakeLock({ nav: {}, doc: new EventTarget() })
    expect(lock.supported).toBe(false)
    expect(await lock.acquire()).toBe(false)
    await expect(lock.release()).resolves.toBeUndefined()
  })

  it('keeps the screen on, asks again when the page returns, and lets go when released', async () => {
    const { doc, nav, locks, hide, show } = fakes()
    const lock = createWakeLock({ nav, doc })
    expect(await lock.acquire()).toBe(true)
    expect(lock.active).toBe(true)
    expect(locks[0].type).toBe('screen')
    expect(await lock.acquire()).toBe(true) // already held: no second request
    expect(nav.wakeLock.request).toHaveBeenCalledTimes(1)

    hide()
    expect(lock.active).toBe(false)
    show()
    await vi.waitFor(() => expect(lock.active).toBe(true))
    expect(nav.wakeLock.request).toHaveBeenCalledTimes(2)

    await lock.release()
    expect(lock.active).toBe(false)
    expect(locks.every((l) => l.released)).toBe(true)
    hide()
    show()
    await Promise.resolve()
    expect(nav.wakeLock.request).toHaveBeenCalledTimes(2) // not wanted any more
  })

  it('lets go of a lock that arrives after the session ended', async () => {
    const { doc, nav, locks } = fakes()
    const lock = createWakeLock({ nav, doc })
    const pending = lock.acquire()
    await lock.release()
    expect(await pending).toBe(false)
    expect(locks[0].released).toBe(true)
    expect(lock.active).toBe(false)
  })

  it('fails quietly when the browser refuses', async () => {
    const { doc, nav } = fakes({ refuse: true })
    const lock = createWakeLock({ nav, doc })
    expect(await lock.acquire()).toBe(false)
    expect(lock.active).toBe(false)
    await lock.release()
  })
})
