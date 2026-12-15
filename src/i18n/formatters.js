/** Locale-aware formatting helpers shared by views. */
export function formatLocalizedDate(iso, locale) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(iso ?? '')
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date)
}

export function formatLanguageList(codes, locale) {
  if (!Array.isArray(codes) || codes.length === 0) return ''
  const displayNames = new Intl.DisplayNames([locale], { type: 'language' })
  const names = codes.map((code) => displayNames.of(code) ?? code)
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(names)
}
