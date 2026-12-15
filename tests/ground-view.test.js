// The 3-2-1 grounding flow (design §4.2, docs/PHASE2.md §2): one card at a
// time, focus on each new prompt, and nothing stored unless a line is kept.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../src/router.js'
import GroundView from '../src/views/GroundView.vue'
import { addStone, closeDb, deleteDatabase, listStones } from '../src/services/storage.js'
import { locale } from '../src/i18n/index.js'
import grounding from '../public/data/grounding-steps.json'

async function mountGround() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/ground')
  await router.isReady()
  const wrapper = mount(GroundView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

const click = async (w, text) => {
  const button = w.findAll('button').find((b) => b.text() === text)
  if (!button) throw new Error(`no button "${text}" in: ${w.text()}`)
  await button.trigger('click')
  await flushPromises()
}

beforeEach(async () => {
  localStorage.clear() // test setup only
  locale.value = 'en'
  await deleteDatabase()
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => grounding }))
})
afterEach(async () => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  await closeDb()
})

describe('Ground', () => {
  it('counts down from three, one card at a time, with focus on each prompt', async () => {
    const w = await mountGround()
    expect(w.find('h1').text()).toBe('Ground')
    expect(w.find('a[href="#/support"], a[href="/support"]').exists()).toBe(true)
    await click(w, 'Begin')
    const [three, two, one] = grounding.steps
    expect(w.find('.count').text()).toBe('3')
    expect(w.find('h2').text()).toBe(three.prompt.en)
    expect(document.activeElement).toBe(w.find('h2').element)
    expect(w.text()).toContain('1 of 3')

    for (let i = 0; i < 4; i++) await click(w, 'I noticed one')
    expect(w.findAll('.dot.on')).toHaveLength(3)
    expect(w.findAll('button').find((b) => b.text() === 'I noticed one').attributes('disabled')).toBeDefined()

    await click(w, 'Next')
    expect(w.find('h2').text()).toBe(two.prompt.en)
    expect(w.findAll('.dot')).toHaveLength(2)
    await click(w, 'Back')
    expect(w.findAll('.dot.on')).toHaveLength(3) // remembered while the flow lasts
    await click(w, 'Next')
    await click(w, 'Next')
    expect(w.find('h2').text()).toBe(one.prompt.en)
    await click(w, 'Finish')
    expect(document.activeElement).toBe(w.find('h1').element)
    expect(w.find('textarea').element.value).toBe(grounding.closings[0].text.en)
    w.unmount()
  })

  it('stores nothing unless a closing line is kept', async () => {
    const w = await mountGround()
    await click(w, 'Begin')
    await click(w, 'I noticed one')
    for (const label of ['Next', 'Next', 'Finish']) await click(w, label)
    expect(Object.keys(localStorage)).toEqual([])
    expect(await listStones()).toEqual([])
    w.unmount()
  })

  it('keeps a chosen or written line as a stone, pinned only if none is', async () => {
    const w = await mountGround()
    await click(w, 'Begin')
    for (const label of ['Next', 'Next', 'Finish']) await click(w, label)
    await w.findAll('input[name="closing"]')[1].setValue()
    expect(w.find('textarea').element.value).toBe(grounding.closings[1].text.en)
    await click(w, 'Keep as a stone')
    await vi.waitFor(() => expect(w.find('[role="status"]').exists()).toBe(true))
    let stones = await listStones()
    expect(stones).toHaveLength(1)
    expect(stones[0]).toMatchObject({ text: grounding.closings[1].text.en, pinned: true })

    await click(w, 'Start again')
    for (const label of ['Next', 'Next', 'Finish']) await click(w, label)
    await w.find('textarea').setValue('  My own words.  ')
    expect(w.findAll('input[name="closing"]').some((r) => r.element.checked)).toBe(false)
    await click(w, 'Keep as a stone')
    await vi.waitFor(() => expect(w.find('[role="status"]').exists()).toBe(true))
    stones = await listStones()
    expect(stones).toHaveLength(2)
    expect(stones.find((s) => s.text === 'My own words.').pinned).toBe(false)
    w.unmount()
  })

  it('shows the closing lines in the chosen language', async () => {
    locale.value = 'id'
    await addStone({ text: 'Pinned already', locale: 'en', pinned: true })
    const w = await mountGround()
    await click(w, 'Mulai')
    expect(w.find('h2').text()).toBe(grounding.steps[0].prompt.id)
    w.unmount()
  })

  it('says so, and points back to the Anchor, if the prompts cannot load', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500 }))
    const w = await mountGround()
    expect(w.find('a[href="#/"], a[href="/"]').exists()).toBe(true)
    expect(w.find('button').exists()).toBe(false)
    w.unmount()
  })
})
