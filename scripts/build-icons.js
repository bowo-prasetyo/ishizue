#!/usr/bin/env node
// Renders the PNG app icons from public/icon.svg with the Chromium that
// Playwright provides (as Tsugite does). Run after changing the icon:
// npm run icons (needs `playwright` available; it is not a project dependency).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync(join(root, 'public/icon.svg'), 'utf8')
// Full-bleed variants: the platform applies its own mask, so the tile loses its
// corners and the mark shrinks to stay inside the safe zone (80% for maskable).
const fullBleed = (scale) =>
  svg
    .replace('rx="14"', 'rx="0"')
    .replace('transform="translate(6.4 6.4) scale(0.8)"', `transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})"`)

const targets = [
  ['favicon-32.png', 32, svg],
  ['apple-touch-icon.png', 180, fullBleed(0.72)],
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, fullBleed(0.62)],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, source] of targets) {
  await page.setViewportSize({ width: size, height: size })
  const sized = source.replace('<svg ', `<svg width="${size}" height="${size}" `)
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${sized}`)
  writeFileSync(join(root, 'public', name), await page.locator('svg').screenshot({ omitBackground: true }))
  console.log(`public/${name}`)
}
await browser.close()
