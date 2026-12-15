// The 3-2-1 grounding flow's prompts, from /data/grounding-steps.json
// (design §4.2, docs/PHASE2.md §2). Nothing a visitor does in the flow is
// stored, unless they choose to keep a closing line as a stone.
import { loadData } from './data.js'

export function loadGrounding(fetcher) {
  return loadData('grounding-steps.json', fetcher)
}

/** Clamp a count of things noticed to 0..count. */
export function noticed(current, count) {
  return Math.min(count, Math.max(0, current))
}
