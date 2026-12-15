#!/usr/bin/env node
// Copies support.json from Engawa, the source of truth (design §2.3).
// Corrections to helplines are made in Engawa first, then synced here.
//
//   npm run sync:support                      from Engawa's main branch
//   npm run sync:support -- --from ../engawa  from a local Engawa checkout
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { ENGAWA_SUPPORT_URL, validateSupport } from './validate-data.js'

const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'support.json')
const fromIndex = process.argv.indexOf('--from')

let text
if (fromIndex > 0) {
  text = readFileSync(join(process.argv[fromIndex + 1], 'public', 'data', 'support.json'), 'utf8')
} else {
  const response = await fetch(ENGAWA_SUPPORT_URL)
  if (!response.ok) {
    console.error(`Could not fetch ${ENGAWA_SUPPORT_URL} (${response.status})`)
    process.exit(1)
  }
  text = await response.text()
}

const { errors } = validateSupport(JSON.parse(text))
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`)
  console.error("Engawa's support.json does not pass validation; fix it there first.")
  process.exit(1)
}
const before = readFileSync(target, 'utf8')
writeFileSync(target, text)
console.log(before === text ? 'support.json is already up to date.' : 'support.json updated from Engawa. Run `npm run fonts` if helpline names changed.')
