// Choosing stones for Tsugite on the Stones page (design §4.3).
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../src/router.js'
import StonesView from '../src/views/StonesView.vue'
import { addStone, closeDb, deleteDatabase } from '../src/services/storage.js'
import { locale } from '../src/i18n/index.js'

let saved = []
const nativeClick = HTMLAnchorElement.prototype.click

async function mountStones() {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push('/stones')
  await router.isReady()
  const wrapper = mount(StonesView, { global: { plugins: [router] }, attachTo: document.body })
  await vi.waitFor(async () => {
    await flushPromises()
    expect(wrapper.find('.list').exists()).toBe(true)
  })
  return wrapper
}

beforeEach(async () => {
  localStorage.clear() // test setup only
  locale.value = 'en'
  await deleteDatabase()
  saved = []
  vi.stubGlobal('URL', Object.assign(Object.create(URL), {
    createObjectURL: (blob) => {
      saved.push(blob)
      return 'blob:test'
    },
    revokeObjectURL() {},
  }))
  HTMLAnchorElement.prototype.click = vi.fn(function () {
    saved.at(-1).name = this.download
  })
})
afterEach(async () => {
  HTMLAnchorElement.prototype.click = nativeClick
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  await closeDb()
})

describe('For Tsugite', () => {
  it('is hidden until there are stones', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    router.push('/stones')
    await router.isReady()
    const w = mount(StonesView, { global: { plugins: [router] } })
    await flushPromises()
    expect(w.find('#tsugite-title').exists()).toBe(false)
    w.unmount()
  })

  it('saves only the chosen stones, as Tsugite fragments', async () => {
    const first = await addStone({ text: 'My feet are on the floor.', locale: 'en', pinned: true }, 1000)
    await addStone({ text: 'Private: not for Tsugite.', locale: 'en' }, 2000)
    const third = await addStone({ text: '息はゆっくりでいい。', locale: 'ja' }, 3000)
    const w = await mountStones()

    const button = () => w.findAll('button').find((b) => b.text().endsWith('for Tsugite'))
    expect(button().text()).toBe('Save 0 for Tsugite')
    expect(button().attributes('disabled')).toBeDefined()

    const boxes = w.findAll('.tsugite input[type="checkbox"]')
    expect(boxes).toHaveLength(3)
    await w.find(`.tsugite input[value="${first.id}"]`).setValue(true)
    await w.find(`.tsugite input[value="${third.id}"]`).setValue(true)
    expect(button().text()).toBe('Save 2 for Tsugite')
    await button().trigger('click')
    await flushPromises()

    expect(saved).toHaveLength(1)
    expect(saved[0].name).toMatch(/^ishizue-for-tsugite-\d{4}-\d{2}-\d{2}\.json$/)
    const file = JSON.parse(await saved[0].text())
    expect(file).toMatchObject({ app: 'ishizue', kind: 'tsugite-fragments', schemaVersion: 1 })
    expect(file.fragments.map((f) => f.source.stoneId).sort()).toEqual([first.id, third.id].sort())
    expect(JSON.stringify(file)).not.toContain('Private')
    expect(w.find('[role="status"]').text()).toContain('2')
    w.unmount()
  })
})
