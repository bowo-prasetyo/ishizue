// The Anchor screen (design §4.1): support in one tap, Begin, drift-free
// phases, holds that a tap can end, and announcements that do not tire.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../src/router.js'
import AnchorView from '../src/views/AnchorView.vue'
import { addStone, closeDb, deleteDatabase } from '../src/services/storage.js'
import { sessionRunning } from '../src/composables/useSession.js'
import { locale } from '../src/i18n/index.js'
import anchors from '../public/data/anchors.json'

let clock = 0
let frames = []
function runFrames(ms) {
  clock += ms
  const pending = frames
  frames = []
  pending.forEach((fn) => fn())
}

async function mountAnchor() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/')
  await router.isReady()
  const wrapper = mount(AnchorView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  localStorage.clear() // test setup only
  locale.value = 'en'
  await deleteDatabase()
  clock = 0
  frames = []
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('requestAnimationFrame', (fn) => frames.push(fn))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => anchors }))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(async () => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  await closeDb()
})

const phaseText = (w) => w.find('.phase').text()
const spoken = async (w) => {
  vi.advanceTimersByTime(100)
  await flushPromises()
  return w.find('[aria-live="polite"]').text()
}

describe('Anchor screen', () => {
  it('offers support and Begin at once, with a curated line when no stone is pinned', async () => {
    const w = await mountAnchor()
    expect(w.find('.person a').attributes('href')).toBe('/support')
    expect(w.find('.person a').text()).toBe('Need a person?')
    expect(w.find('button.begin').text()).toBe('Begin')
    await vi.waitFor(() => expect(w.find('blockquote').exists()).toBe(true))
    expect(anchors.map((a) => a.text.en)).toContain(w.find('blockquote').text())
    expect(w.find('figcaption').text()).toBe('A steady line')
    w.unmount()
  })

  it('shows the pinned stone instead', async () => {
    await addStone({ text: 'My own steady words.', pinned: true, locale: 'en' })
    const w = await mountAnchor()
    expect(w.find('blockquote').text()).toBe('My own steady words.')
    expect(w.find('figcaption').text()).toBe('Your stone')
    w.unmount()
  })

  it('defaults to the longer out-breath and one minute', async () => {
    const w = await mountAnchor()
    expect(w.find('input[name="cadence"]:checked').element.value).toBe('extended-exhale')
    expect(w.find('input[name="duration"]:checked').element.value).toBe('60')
    w.unmount()
  })

  it('breathes from the clock, keeps the support link, and ends on a whole breath', async () => {
    const w = await mountAnchor()
    await w.find('button.begin').trigger('click')
    expect(sessionRunning.value).toBe(true)
    expect(await spoken(w)).toBe('Breathing with you. Breathe in.')

    runFrames(1000)
    await flushPromises()
    expect(phaseText(w)).toBe('Breathe in')
    expect(w.find('.person a').exists()).toBe(true)

    runFrames(4000) // 5 s: out-breath
    await flushPromises()
    expect(phaseText(w)).toBe('Breathe out')
    expect(await spoken(w)).toBe('Breathe out')

    // A long gap (a hidden tab) lands in the right place, not behind.
    runFrames(32_500) // 37.5 s: cycle 3, out-breath
    await flushPromises()
    expect(phaseText(w)).toBe('Breathe out')

    runFrames(22_500) // 60 s: done
    await flushPromises()
    expect(sessionRunning.value).toBe(false)
    expect(phaseText(w)).toMatch(/That is all/)
    expect(w.find('button.begin').text()).toBe('Again')
    w.unmount()
  })

  it('lets a tap end a box-breathing hold', async () => {
    localStorage.setItem('ishizue:cadence', '"box"')
    const w = await mountAnchor()
    expect(w.text()).toMatch(/Skip the holds if they feel tight/)
    await w.find('button.begin').trigger('click')
    runFrames(5000)
    await flushPromises()
    expect(phaseText(w)).toBe('Hold')
    const end = w.findAll('button').find((b) => b.text() === 'End this hold')
    await end.trigger('click')
    runFrames(16)
    await flushPromises()
    expect(phaseText(w)).toBe('Breathe out')
    w.unmount()
  })

  it('stops on request', async () => {
    const w = await mountAnchor()
    await w.find('button.begin').trigger('click')
    await w.findAll('button').find((b) => b.text() === 'Stop').trigger('click')
    expect(sessionRunning.value).toBe(false)
    expect(phaseText(w)).toMatch(/Stopped/)
    w.unmount()
  })

  it('says nothing when announcements are off', async () => {
    localStorage.setItem('ishizue:announce', '"off"')
    const w = await mountAnchor()
    await w.find('button.begin').trigger('click')
    runFrames(5000)
    await flushPromises()
    expect(await spoken(w)).toBe('')
    await w.findAll('button').find((b) => b.text() === 'Stop').trigger('click')
    expect(await spoken(w)).toBe('')
    w.unmount()
  })
})
