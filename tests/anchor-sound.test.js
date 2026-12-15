// Sound and touch on the Anchor (design §4.2, docs/PHASE2.md §1): silent by
// default, started by Begin's own click, on the audio clock while it plays,
// and a toggle that changes nothing about the breath.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAudioContext } from './fake-audio.js'

vi.hoisted(() => {
  // Before the app's modules load: the sound engine is made once, at import.
  globalThis.AudioContext = class {}
})

const { flushPromises, mount } = await import('@vue/test-utils')
const { createMemoryHistory, createRouter } = await import('vue-router')
const { routes } = await import('../src/router.js')
const { default: AnchorView } = await import('../src/views/AnchorView.vue')
const { closeDb, deleteDatabase } = await import('../src/services/storage.js')
const { locale } = await import('../src/i18n/index.js')
const { useSound } = await import('../src/composables/useSound.js')
const anchors = (await import('../public/data/anchors.json')).default

let clock = 0
let frames = []
const ctx = () => FakeAudioContext.created.at(-1)
function runFrames(ms) {
  clock += ms
  if (ctx()) ctx().currentTime += ms / 1000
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

const byText = (w, text) => w.findAll('button').find((b) => b.text() === text)
const sound = useSound()

beforeEach(async () => {
  localStorage.clear() // test setup only
  locale.value = 'en'
  await deleteDatabase()
  clock = 0
  frames = []
  FakeAudioContext.created = []
  sound.engine.ctx = null
  sound.engine.createContext = () => new FakeAudioContext()
  sound.setPreset('silent')
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('requestAnimationFrame', (fn) => frames.push(fn))
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => anchors }))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
})
afterEach(async () => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  await closeDb()
})

describe('Anchor sound', () => {
  it('is silent by default and makes no audio context', async () => {
    const w = await mountAnchor()
    expect(w.find('input[name="sound"][value="silent"]').element.checked).toBe(true)
    expect(w.find('input[type="range"]').exists()).toBe(false)
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    expect(FakeAudioContext.created).toHaveLength(0)
    expect(w.find('button[aria-pressed]').exists()).toBe(false)
    w.unmount()
  })

  it('starts the chosen sound from Begin, once suggests headphones, and keeps the breath on the audio clock', async () => {
    const w = await mountAnchor()
    await w.find('input[name="sound"][value="earth-drone"]').setValue()
    expect(w.text()).toMatch(/headphones/i)
    expect(w.find('input[type="range"]').exists()).toBe(true)
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    expect(ctx().state).toBe('running')
    const toggle = w.find('button[aria-pressed]')
    expect(toggle.attributes('aria-pressed')).toBe('true')

    // The page clock stalls (a frozen tab), the audio clock does not.
    ctx().currentTime += 4.5
    runFrames(0)
    await flushPromises()
    expect(w.find('.phase').text()).toBe('Breathe out')
    // Phases ahead are cued on the audio clock, a few seconds early.
    expect(sound.engine.bed.gain.events).toContainEqual(['linear', 1, 4])
    w.unmount()

    const again = await mountAnchor()
    await again.find('input[name="sound"][value="soft-rain"]').setValue()
    expect(again.text()).not.toMatch(/headphones/i)
    again.unmount()
  })

  it('turns sound off and on without a jump in the breath', async () => {
    const w = await mountAnchor()
    await w.find('input[name="sound"][value="stone-pulse"]').setValue()
    await byText(w, 'Begin').trigger('click')
    await flushPromises()
    runFrames(2000)
    await byText(w, 'Sound off').trigger('click')
    await flushPromises()
    expect(w.find('button[aria-pressed]').attributes('aria-pressed')).toBe('false')
    runFrames(1900)
    await flushPromises()
    expect(w.find('.phase').text()).toBe('Breathe in')
    runFrames(200)
    await flushPromises()
    expect(w.find('.phase').text()).toBe('Breathe out')
    await byText(w, 'Sound on').trigger('click')
    await flushPromises()
    expect(w.find('button[aria-pressed]').attributes('aria-pressed')).toBe('true')
    runFrames(100)
    await flushPromises()
    expect(w.find('.phase').text()).toBe('Breathe out')
    await byText(w, 'Stop').trigger('click')
    await flushPromises()
    expect(sound.state.playing).toBe(false)
    w.unmount()
  })
})

describe('Anchor haptics', () => {
  it('is off by default, and says so where the device cannot vibrate', async () => {
    const w = await mountAnchor()
    expect(w.text()).toMatch(/vibration is not supported/i)
    w.unmount()
  })

  it('pulses at each change of phase once turned on', async () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { ...navigator, vibrate })
    const w = await mountAnchor()
    const box = w.findAll('input[type="checkbox"]').find((i) => i.element.closest('label').textContent.match(/Vibrate as/))
    expect(box.element.checked).toBe(false)
    await box.setValue(true)
    await byText(w, 'Begin').trigger('click')
    expect(vibrate).toHaveBeenLastCalledWith([40])
    runFrames(0)
    runFrames(4100)
    expect(vibrate).toHaveBeenLastCalledWith([25, 90, 25])
    await byText(w, 'Stop').trigger('click')
    expect(vibrate).toHaveBeenLastCalledWith(0)
    w.unmount()
  })
})
