// Static data files in public/data, always from the app root, so they load
// from /ishizue/ on GitHub Pages, from / in development, and from the language
// pages one folder down (./ja/, ./id/, design §2.4).
import { dataUrl } from '../i18n/pages.js'

export { dataUrl }

export async function loadData(name, fetcher = globalThis.fetch) {
  const response = await fetcher(dataUrl(name))
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`)
  return response.json()
}

/** A localized text field, falling back to English. Returns { text, lang }. */
export function localized(field, locale) {
  if (typeof field === 'string') return { text: field, lang: 'en' }
  if (field?.[locale]) return { text: field[locale], lang: locale }
  return { text: field?.en ?? '', lang: 'en' }
}
