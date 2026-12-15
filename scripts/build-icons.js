#!/usr/bin/env node
// Renders Ishizue's raster brand assets with the Chromium that Playwright
// provides (as Tsugite does), from the SVG sources described in docs/BRAND.md §5:
//   public/icon.svg           -> the install icons (192, 512, maskable, Apple touch)
//   public/favicon.svg        -> favicon-32.png and favicon.ico (16, 32, 48)
//   docs/brand/social-preview.svg -> public/social-preview.png
// Run after changing any of them: npm run icons
// (needs `playwright` available; it is not a project dependency).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const icon = readFileSync(join(root, 'public/icon.svg'), 'utf8')
const favicon = readFileSync(join(root, 'public/favicon.svg'), 'utf8')
// Full-bleed variants: the platform applies its own mask, so the tile loses its
// corners and the mark shrinks to stay inside the safe zone (80% for maskable).
const fullBleed = (scale) =>
  icon
    .replace('rx="14"', 'rx="0"')
    .replace('transform="translate(6.4 6.4) scale(0.8)"', `transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})"`)

const browser = await chromium.launch()
const page = await browser.newPage()

async function render(source, size) {
  await page.setViewportSize({ width: size, height: size })
  const sized = source.replace('<svg ', `<svg width="${size}" height="${size}" `)
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${sized}`)
  return page.locator('svg').screenshot({ omitBackground: true })
}

const targets = [
  ['favicon-32.png', 32, favicon],
  ['apple-touch-icon.png', 180, fullBleed(0.72)],
  ['icon-192.png', 192, icon],
  ['icon-512.png', 512, icon],
  ['icon-maskable-512.png', 512, fullBleed(0.62)],
]
for (const [name, size, source] of targets) {
  writeFileSync(join(root, 'public', name), await render(source, size))
  console.log(`public/${name}`)
}

// favicon.ico for tools that read nothing else: PNG-compressed entries,
// which every browser since Windows Vista's era understands.
const sizes = [16, 32, 48]
const images = []
for (const size of sizes) images.push(await render(favicon, size))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i
  header.writeUInt8(size, entry)
  header.writeUInt8(size, entry + 1)
  header.writeUInt16LE(1, entry + 4) // colour planes
  header.writeUInt16LE(32, entry + 6) // bits per pixel
  header.writeUInt32LE(images[i].length, entry + 8)
  header.writeUInt32LE(offset, entry + 12)
  offset += images[i].length
})
writeFileSync(join(root, 'public/favicon.ico'), Buffer.concat([header, ...images]))
console.log('public/favicon.ico')

// The preview uses the self-hosted Shippori Mincho subset, so its Japanese
// renders the same on any machine. Run `npm run fonts` first if strings changed.
const font = (weight) =>
  `@font-face{font-family:'Shippori Mincho';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(
    join(root, `src/assets/fonts/shippori-mincho-${weight}.woff2`),
  ).toString('base64')}) format('woff2')}`
const preview = readFileSync(join(root, 'docs/brand/social-preview.svg'), 'utf8').replace('<svg ', '<svg width="1280" height="640" ')
await page.setViewportSize({ width: 1280, height: 640 })
await page.setContent(`<style>${font(400)}${font(600)}html,body{margin:0}</style>${preview}`)
await page.evaluate(() => document.fonts.ready)
writeFileSync(join(root, 'public/social-preview.png'), await page.locator('svg').screenshot())
console.log('public/social-preview.png')
await browser.close()
