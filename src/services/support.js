// Crisis and support resources from /data/support.json, a synced copy of
// Engawa's file (design §2.3). Only entries a maintainer has checked against
// an official source (verified: true) are ever shown.
import { loadData } from './data.js'

export const REGIONS = ['ALL', 'JP', 'ID']

export function loadSupport(fetcher) {
  return loadData('support.json', fetcher)
}

/** Verified entries for a region; international entries are always included. */
export function verifiedFor(resources, region) {
  return resources.filter(
    (r) => r.verified === true && (region === 'ALL' || r.country === region || r.country === 'INTL'),
  )
}
