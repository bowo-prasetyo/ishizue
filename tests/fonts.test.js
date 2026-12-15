import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { messages } from '../src/i18n/index.js'

const glyphs = JSON.parse(readFileSync('src/assets/fonts/glyphs.json', 'utf8'))
const available = new Set([...glyphs.covered, ...glyphs.missingFromFont])

function strings(node) {
  if (typeof node === 'string') return [node]
  return Object.values(node).flatMap(strings)
}

describe('self-hosted font subset', () => {
  it('covers every character in the UI strings, curated anchors, grounding steps and helpline names', () => {
    const anchors = JSON.parse(readFileSync('public/data/anchors.json', 'utf8'))
    const support = JSON.parse(readFileSync('public/data/support.json', 'utf8'))
    const grounding = JSON.parse(readFileSync('public/data/grounding-steps.json', 'utf8'))
    const text = [
      ...strings(messages),
      ...anchors.flatMap((a) => Object.values(a.text)),
      ...support.flatMap((s) => Object.values(s.name)),
      ...grounding.steps.flatMap((s) => [...Object.values(s.prompt), ...Object.values(s.hint)]),
      ...grounding.closings.flatMap((c) => Object.values(c.text)),
    ].join('')
    const missing = [...new Set(text)].filter((c) => !/\s/.test(c) && !available.has(c))
    expect(missing.join(''), 'Run `npm run fonts` to rebuild the font subset').toBe('')
  })

  it('ships the font license', () => {
    expect(readdirSync('src/assets/fonts')).toContain('OFL.txt')
  })
})
