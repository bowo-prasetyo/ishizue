// Pocket Mode (design §4.3, docs/PHASE3.md §2): the essentials only, the
// header out of the way, and the screen kept on only while a session runs.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../src/router.js'
import App from '../src/App.vue'
import { closeDb, deleteDatabase } from '../src/services/storage.js'
import { locale } from '../src/i18n/index.js'
import { usePreferences } from '../src/composables/usePreferences.js'
import anchors from '../public/data/anchors.json'

let clock = 0
let frames = []
const { setPocket } = usePreferences()

async function mountApp(path = '/') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const byText = (w, text) => w.findAll('button').find((b) => b.text() === text)

function fakeWakeLock() {
  const locks = []
  const request = vi.fn(async () => {
    const lock = { released: false, release: vi.fn(async () => (lock.released = true)), addEventListener() {} }
    locks.push(lock)
    return lock
  })
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
  return { request, locks }
}

beforeEach(async () => {
  localStorage.clear() // test setup only
  locale.value = 'en'
  setPocket(false)
  await deleteDatabase()
  clock = 0
  frames = []
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('requestAnimationFrame', (fn) => frames.push(fn))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => anchors }))
  vi.stubGlobal('scrollTo', () => {})
})
afterEach(async () => {
  delete navigator.wakeLock
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  await closeDb()
})

describe('Pocket Mode', () => {
  it('is off by default, and keeps only the essentials once on', async () => {
    const { wrapper: w } = await mountApp()
    expect(w.find('header').exists()).toBe(true)
    expect(w.find('.anchor').classes()).not.toContain('pocket')

    await byText(w, 'Pocket Mode').trigger('click')
    await flushPromises()
    expect(localStorage.getItem('ishizue:pocket')).toBe('true')
    expect(w.find('.anchor').classes()).toContain('pocket')
    expect(w.find('header').exists()).toBe(false)
    expect(w.find('.options').exists()).toBe(false)
    // What stays: the steady line, Begin, the rhythm in words, support, a way out.
    await vi.waitFor(() => expect(w.find('blockquote').exists()).toBe(true))
    expect(document.activeElement.textContent.trim()).toBe('Begin')
    expect(w.text()).toContain('Longer out-breath · 1 minute')
    expect(w.find('a[href="/support"]').exists()).toBe(true)
    expect(byText(w, 'Leave Pocket Mode')).toBeTruthy()

    await byText(w, 'Leave Pocket Mode').trigger('click')
    await flushPromises()
    expect(w.find('header').exists()).toBe(true)
    expect(localStorage.getItem('ishizue:pocket')).toBe('false')
    w.unmount()
  })

  it('shows the header on other pages, even in Pocket Mode', async () => {
    setPocket(true)
    const { wrapper: w } = await mountApp('/stones')
    expect(w.find('header').exists()).toBe(true)
    w.unmount()
  })

  it('keeps the screen on while a session runs, and lets go when it ends', async () => {
    const { request, locks } = fakeWakeLock()
    setPocket(true)
    const { wrapper: w } = await mountApp()
    expect(w.text()).not.toMatch(/may dim/)
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    expect(request).toHaveBeenCalledWith('screen')
    expect(byText(w, 'Leave Pocket Mode')).toBeUndefined()
    await byText(w, 'Stop').trigger('click')
    await flushPromises()
    expect(locks[0].released).toBe(true)

    // A timed session that ends on its own lets go too.
    await byText(w, 'Again').trigger('click')
    await flushPromises()
    clock = 61_000
    frames.splice(0).forEach((fn) => fn())
    await flushPromises()
    expect(locks[1].released).toBe(true)
    w.unmount()
  })

  it('does not hold the screen on outside Pocket Mode', async () => {
    const { request } = fakeWakeLock()
    const { wrapper: w } = await mountApp()
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    expect(request).not.toHaveBeenCalled()
    w.unmount()
  })

  it('lets go when the page is left mid-session', async () => {
    const { locks } = fakeWakeLock()
    setPocket(true)
    const { wrapper: w } = await mountApp()
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    w.unmount()
    await flushPromises()
    expect(locks[0].released).toBe(true)
  })

  it('says the screen may dim where it cannot be kept on', async () => {
    setPocket(true)
    const { wrapper: w } = await mountApp()
    expect(w.text()).toMatch(/may dim/)
    w.unmount()
  })
})
