// Curated grounding lines from /data/anchors.json, shown on the Anchor screen
// when no Personal Stone is pinned (design §3.1, §4.1).
import { loadData } from './data.js'

export function loadAnchors(fetcher) {
  return loadData('anchors.json', fetcher)
}

/**
 * One line for this visit. It is chosen once when the page opens and does not
 * rotate while the visitor breathes (design §3.1).
 */
export function pickAnchor(anchors, random = Math.random) {
  if (!Array.isArray(anchors) || anchors.length === 0) return null
  return anchors[Math.floor(random() * anchors.length) % anchors.length]
}
