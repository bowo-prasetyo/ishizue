#!/usr/bin/env node
// Validates the data in public/data (design §2.3, docs/PHASE1.md §4).
//   npm run validate:data       anchors.json, grounding-steps.json and support.json
//   npm run validate:upstream   also checks that support.json still matches
//                               Engawa's, which is the source of truth
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const LANGUAGES = ['en', 'ja', 'id']
export const SUPPORT_MAX_AGE_DAYS = 183
export const ANCHOR_MAX_LENGTH = 140
export const ENGAWA_SUPPORT_URL = 'https://raw.githubusercontent.com/bowo-prasetyo/engawa/main/public/data/support.json'

const isNonEmpty = (v) => typeof v === 'string' && v.trim().length > 0
const isHttpsUrl = (v) => {
  try {
    return new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

function checkIds(items, file, errors) {
  const seen = new Set()
  items.forEach((item, i) => {
    if (!isNonEmpty(item?.id) || !/^[a-z0-9-]+$/.test(item.id)) errors.push(`${file}[${i}]: id must be lowercase letters, digits and dashes`)
    else if (seen.has(item.id)) errors.push(`${file}[${i}]: duplicate id "${item.id}"`)
    else seen.add(item.id)
  })
}

export function validateAnchors(anchors) {
  const errors = []
  if (!Array.isArray(anchors) || anchors.length === 0) return ['anchors.json: must be a non-empty array']
  checkIds(anchors, 'anchors.json', errors)
  anchors.forEach((a, i) => {
    for (const key of Object.keys(a ?? {})) {
      if (!['id', 'text'].includes(key)) errors.push(`anchors.json[${i}] (${a.id}): "${key}" is not allowed`)
    }
    for (const lang of LANGUAGES) {
      const text = a?.text?.[lang]
      if (!isNonEmpty(text)) errors.push(`anchors.json[${i}] (${a?.id}): text.${lang} is required`)
      else if (text.length > ANCHOR_MAX_LENGTH) errors.push(`anchors.json[${i}] (${a.id}): text.${lang} is longer than ${ANCHOR_MAX_LENGTH} characters`)
    }
  })
  return errors
}

export const GROUNDING_TEXT_MAX = 200

const localizedRequired = (field, where, max, errors) => {
  for (const lang of LANGUAGES) {
    const text = field?.[lang]
    if (!isNonEmpty(text)) errors.push(`${where}.${lang} is required`)
    else if (text.length > max) errors.push(`${where}.${lang} is longer than ${max} characters`)
  }
}

/** grounding-steps.json: the 3-2-1 flow, counting down, and closing lines (docs/PHASE2.md §2). */
export function validateGrounding(data) {
  const errors = []
  const file = 'grounding-steps.json'
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [`${file}: must be an object with steps and closings`]
  const { steps, closings } = data
  if (!Array.isArray(steps) || steps.length === 0) errors.push(`${file}: steps must be a non-empty array`)
  else {
    checkIds(steps, `${file} steps`, errors)
    steps.forEach((step, i) => {
      const where = `${file} steps[${i}] (${step?.id})`
      if (!Number.isInteger(step?.count) || step.count < 1 || step.count > 5) errors.push(`${where}: count must be a whole number from 1 to 5`)
      else if (i > 0 && step.count >= steps[i - 1].count) errors.push(`${where}: counts must go down, as in 3-2-1`)
      localizedRequired(step?.prompt, `${where}: prompt`, ANCHOR_MAX_LENGTH, errors)
      localizedRequired(step?.hint, `${where}: hint`, GROUNDING_TEXT_MAX, errors)
    })
  }
  if (!Array.isArray(closings) || closings.length === 0) errors.push(`${file}: closings must be a non-empty array`)
  else {
    checkIds(closings, `${file} closings`, errors)
    closings.forEach((c, i) => localizedRequired(c?.text, `${file} closings[${i}] (${c?.id}): text`, ANCHOR_MAX_LENGTH, errors))
  }
  return errors
}

// Copied from Engawa's scripts/validate-data.js, so a file Engawa accepts is
// accepted here too. Change it there first.
export function validateSupport(entries, today = new Date()) {
  const errors = []
  const warnings = []
  if (!Array.isArray(entries)) return { errors: ['support.json: must be an array'], warnings }
  checkIds(entries, 'support.json', errors)
  entries.forEach((e, i) => {
    const where = `support.json[${i}] (${e.id})`
    if (!/^([A-Z]{2}|INTL)$/.test(e.country ?? '')) errors.push(`${where}: country must be an ISO 3166 code or INTL`)
    if (!Array.isArray(e.languages) || e.languages.length === 0) errors.push(`${where}: languages is required`)
    if (!isNonEmpty(e.name?.en)) errors.push(`${where}: name.en is required`)
    if (typeof e.verified !== 'boolean') errors.push(`${where}: verified must be true or false`)
    if (e.contact?.web != null && !isHttpsUrl(e.contact.web)) errors.push(`${where}: contact.web must be an https URL`)
    if (e.contact?.dial != null && !/^\+?\d{2,15}$/.test(e.contact.dial)) errors.push(`${where}: contact.dial must be digits only (optionally starting with +), e.g. "0120279338"`)
    const phones = e.contact?.phones ?? []
    if (!Array.isArray(phones)) errors.push(`${where}: contact.phones must be an array`)
    else phones.forEach((n, j) => {
      if (!isNonEmpty(n?.phone)) errors.push(`${where}: contact.phones[${j}].phone is required`)
      if (!/^\+?\d{2,15}$/.test(n?.dial ?? '')) errors.push(`${where}: contact.phones[${j}].dial must be digits only (optionally starting with +)`)
      if (!isNonEmpty(n?.label?.en)) errors.push(`${where}: contact.phones[${j}].label.en is required`)
      if (n?.hours != null && !isNonEmpty(n.hours?.en)) errors.push(`${where}: contact.phones[${j}].hours must be an object with at least an "en" text`)
    })
    if (e.hours != null && !isNonEmpty(e.hours?.en)) errors.push(`${where}: hours must be an object with at least an "en" text`)
    if (e.verified !== true) {
      warnings.push(`${where}: not verified yet, so it is hidden in the app`)
      return
    }
    // Verified entries are shown to people who may be in crisis: hold them to a high bar.
    if (!isNonEmpty(e.contact?.phone) && !e.contact?.phones?.length && !isNonEmpty(e.contact?.web)) errors.push(`${where}: a verified entry needs a phone number or website`)
    if (isNonEmpty(e.contact?.phone) && !isNonEmpty(e.contact?.dial)) errors.push(`${where}: a verified phone number needs contact.dial (the digits to call)`)
    if (!isHttpsUrl(e.source)) errors.push(`${where}: a verified entry needs an https source URL`)
    if (!isIsoDate(e.last_verified)) {
      errors.push(`${where}: a verified entry needs last_verified (YYYY-MM-DD)`)
    } else {
      const ageDays = (today - new Date(e.last_verified)) / 86_400_000
      if (ageDays > SUPPORT_MAX_AGE_DAYS) errors.push(`${where}: last verified ${Math.floor(ageDays)} days ago; re-check it (limit ${SUPPORT_MAX_AGE_DAYS})`)
      if (ageDays < -1) errors.push(`${where}: last_verified is in the future`)
    }
  })
  return { errors, warnings }
}

export const sha256 = (text) => createHash('sha256').update(text).digest('hex')

/** Compare our copy of support.json with Engawa's (design §2.3). */
export async function checkUpstream(local, fetcher = globalThis.fetch) {
  const response = await fetcher(ENGAWA_SUPPORT_URL)
  if (!response.ok) return [`could not fetch Engawa's support.json (${response.status})`]
  const upstream = await response.text()
  if (sha256(upstream) === sha256(local)) return []
  return ["public/data/support.json differs from Engawa's, which is the source of truth. Run `npm run sync:support` and commit the result."]
}

async function main() {
  const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data')
  const raw = (name) => readFileSync(join(dataDir, name), 'utf8')
  const errors = [...validateAnchors(JSON.parse(raw('anchors.json'))), ...validateGrounding(JSON.parse(raw('grounding-steps.json')))]
  const support = validateSupport(JSON.parse(raw('support.json')))
  errors.push(...support.errors)
  for (const w of support.warnings) console.warn(`warning: ${w}`)
  if (process.argv.includes('--check-upstream')) errors.push(...(await checkUpstream(raw('support.json'))))
  if (errors.length) {
    for (const e of errors) console.error(`error: ${e}`)
    process.exit(1)
  }
  console.log('Data files are valid.')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
