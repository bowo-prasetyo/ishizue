import { ref, computed } from 'vue'
import en from './en.js'
import ja from './ja.js'
import id from './id.js'
import { readPreference, writePreference } from '../services/settings.js'

export const messages = { en, ja, id }
export const LOCALES = Object.keys(messages)

/** Pick the best supported locale from a list of BCP 47 tags. */
export function detectLocale(preferred = []) {
  for (const tag of preferred) {
    const base = String(tag).toLowerCase().split('-')[0]
    if (LOCALES.includes(base)) return base
  }
  return 'en'
}

function lookup(dict, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict)
}

/** Replace {name} placeholders with values from params. */
export function format(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

// The saved choice, then the browser's languages (design §3.3).
export const locale = ref(readPreference('locale') ?? detectLocale(globalThis.navigator?.languages ?? []))

export function setLocale(next) {
  if (!writePreference('locale', next)) return
  locale.value = next
  applyDocumentLang()
}

export function applyDocumentLang() {
  if (!globalThis.document) return
  document.documentElement.lang = locale.value
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'))
}

/** Translate a key, falling back to English, then to the key itself. */
export function t(key, params) {
  const value = lookup(messages[locale.value], key) ?? lookup(messages.en, key)
  if (typeof value === 'string') return format(value, params)
  return value ?? key
}

export function useI18n() {
  return { t, locale: computed(() => locale.value), setLocale, LOCALES, messages }
}
