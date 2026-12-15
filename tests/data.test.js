import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { checkUpstream, validateAnchors, validateSupport } from '../scripts/validate-data.js'
import { pickAnchor } from '../src/services/anchors.js'
import { verifiedFor } from '../src/services/support.js'
import { localized } from '../src/services/data.js'

const raw = (name) => readFileSync(`public/data/${name}`, 'utf8')
const read = (name) => JSON.parse(raw(name))

describe('data files', () => {
  it('accepts the shipped anchors and support resources', () => {
    expect(validateAnchors(read('anchors.json'))).toEqual([])
    expect(validateSupport(read('support.json')).errors).toEqual([])
  })

  it('requires every language, unique ids and short lines in anchors.json', () => {
    const errors = validateAnchors([
      { id: 'a', text: { en: 'x', ja: 'y' } },
      { id: 'a', text: { en: 'x', ja: 'y', id: 'z' } },
      { id: 'long', text: { en: 'x'.repeat(141), ja: 'y', id: 'z' }, note: 'no' },
    ])
    const text = errors.join('\n')
    expect(text).toMatch(/text\.id is required/)
    expect(text).toMatch(/duplicate id/)
    expect(text).toMatch(/longer than 140/)
    expect(text).toMatch(/"note" is not allowed/)
  })

  it('shows only verified helplines, plus international ones in every region', () => {
    const lines = [
      { id: 'a', country: 'JP', verified: true },
      { id: 'b', country: 'ID', verified: false },
      { id: 'c', country: 'INTL', verified: true },
    ]
    expect(verifiedFor(lines, 'JP').map((l) => l.id)).toEqual(['a', 'c'])
    expect(verifiedFor(lines, 'ID').map((l) => l.id)).toEqual(['c'])
  })

  it('picks one curated anchor and localizes with an English fallback', () => {
    const anchors = read('anchors.json')
    expect(pickAnchor(anchors, () => 0)).toBe(anchors[0])
    expect(pickAnchor(anchors, () => 0.9999)).toBe(anchors.at(-1))
    expect(pickAnchor([], () => 0)).toBeNull()
    expect(localized({ en: 'Hi', ja: 'やあ' }, 'ja')).toEqual({ text: 'やあ', lang: 'ja' })
    expect(localized({ en: 'Hi' }, 'id')).toEqual({ text: 'Hi', lang: 'en' })
  })

  it('compares support.json with Engawa’s copy byte for byte', async () => {
    const local = raw('support.json')
    const serve = (body) => async () => ({ ok: true, text: async () => body })
    expect(await checkUpstream(local, serve(local))).toEqual([])
    expect((await checkUpstream(local, serve(`${local}\n`)))[0]).toMatch(/npm run sync:support/)
    expect((await checkUpstream(local, async () => ({ ok: false, status: 404 })))[0]).toMatch(/404/)
  })
})
