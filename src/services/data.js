// Static data files in public/data, resolved against the app's own address so
// they load from /ishizue/ on GitHub Pages and from / in development.
export function dataUrl(name, doc = globalThis.document) {
  return new URL(`data/${name}`, doc.baseURI).href
}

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
