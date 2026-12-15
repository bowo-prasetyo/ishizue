# Phase 1: The Immediate Anchor

This page records how Phase 1 of [DESIGN.md](DESIGN.md) (§4.1, §7) is built: the decisions made while turning the design into code, and how each exit criterion is checked. Where this page and DESIGN.md differ, this page describes what ships.

## 1. Scope

| In Phase 1 | Later |
|---|---|
| Anchor screen: pinned stone or curated line, focal stone, breathing ring, Begin | Sensory grounding flow (`/#/ground`, Phase 2) |
| Three cadences, three lengths, drift-free timing | Procedural audio and haptics (Phase 2) |
| Screen-reader announcements (`off`, `first-cycles`, `every-phase`) and reduced motion | Pocket Mode and Screen Wake Lock (Phase 3) |
| Personal Stones: write, pin, edit, delete | Export to Tsugite and `docs/TSUGITE_CONTRACT.md` (Phase 3) |
| Versioned JSON backup and import; clear all Ishizue data | |
| "Need a person?" on the Anchor screen and in the header; support page | |
| `en`, `ja`, `id`; washi and sumi themes; offline PWA | |

## 2. The Anchor screen (`src/views/AnchorView.vue`)

**Order on screen,** top to bottom: the steady line, the focal stone in its ring, the phase word, **Begin**, then the rhythm and length choices, a closed "More settings" section, and the "Need a person?" link. Nothing needs to be read or chosen before the first breath: Begin uses the saved (or default) rhythm and length.

**The steady line.** The pinned stone if there is one; otherwise one line from `public/data/anchors.json`, chosen once when the screen opens and never rotated during a session. Each is labelled ("Your stone" or "A steady line") so a visitor knows which words are theirs.

**Cadences** (`src/services/breath.js`):

| Value | Phases | Cycle |
|---|---|---|
| `extended-exhale` (default) | in 4 s, out 6 s | 10 s |
| `box` | in 4, hold 4, out 4, rest 4 | 16 s |
| `slow-wave` | in 5.5 s, out 5.5 s | 11 s |

**Lengths.** 30 seconds, 1 minute (default) or no end. A timed session is rounded **up** to whole cycles so it never stops halfway through a breath: box breathing for 30 s runs 32 s, slow wave for 1 minute runs 66 s.

**Drift-free timing.** `phaseAt(cadence, elapsed)` is a pure function of elapsed time. On each animation frame the view reads `performance.now()`, subtracts the start, and asks where that moment falls. Nothing is counted from timer ticks, so a hidden tab, a locked screen or a slow phone resumes in exactly the right place. Phase 2 will swap the clock for the `AudioContext` clock when sound plays; the function does not change.

**Holds.** In box breathing the hint under the rhythm choice says the holds can be skipped. During a hold or rest, an **End this hold** button appears, and tapping the circle does the same. Ending a hold adds its remaining time to a "skipped" offset, so the next phase starts at once and the rhythm stays whole.

**The ring.** Its scale and depth of colour follow how full the breath is (eased, 0 → 1). With `prefers-reduced-motion`, or the manual **Reduce motion** setting, it keeps its size and only its colour deepens; the phase word carries the rhythm.

**Announcements.** One polite live region. On Begin it says "Breathing with you. Breathe in." After that:

* `first-cycles` (default): every phase for the first three breaths, then only "Breathe in" at the start of each breath;
* `every-phase`: every phase;
* `off`: nothing is announced, not even the start and end; the phase word is still shown.

The region is cleared before each announcement so the same words ("Breathe in") are read again.

**Ending.** "That is all. Stay as long as you like." (or "Stopped." after Stop), and **Again**. The screen does not move on by itself.

**Support.** The "Need a person?" link sits below the controls in the same place in every state, and is also in the header on every page. It never moves, pulses or changes colour.

**Arrival.** The first view appears without the page fade, so nothing waits on an animation; later navigations fade gently.

## 3. Personal Stones (`src/views/StonesView.vue`, `src/services/storage.js`)

* Up to **280 characters**, trimmed; empty or longer text is refused with a message.
* The first stone is pinned automatically; later ones are pinned when "Show it on the Anchor screen" is ticked (the default). Pinning one unpins the others in the same transaction, so at most one is ever pinned.
* Deleting asks once, inline. There are no pop-up dialogs.
* Saving the first stone asks the browser for persistent storage. The grant is origin-wide, which the About page says.

**Backup files** (`src/services/exporter.js`):

```json
{ "app": "ishizue", "schemaVersion": 1, "exportedAt": 1797142020000, "stones": [ … ] }
```

Import accepts version 1 and migrates older versions step by step (there are none yet); a newer version, another app's file or anything that is not JSON is refused with a reason. Stones whose id is already present are skipped, not overwritten; an imported pin is kept only when nothing is pinned yet. The result is reported as "2 added, 1 already here, 0 could not be read."

## 4. Data files and `support.json`

* `public/data/anchors.json`: twelve curated lines, each in `en`, `ja` and `id`, at most 140 characters, with only `id` and `text` fields. Written to describe what to notice or do, never what the body will feel.
* `public/data/support.json`: a byte-identical copy of Engawa's. `npm run sync:support` copies it (from Engawa's `main`, or `-- --from ../engawa`); `npm run validate:upstream` fails if the copy differs from Engawa's, and CI runs it on every pull request and deploy. The schema check is Engawa's, copied, so a file Engawa accepts is accepted here.
* The support page says so plainly if the list cannot load, rather than showing an empty page.

## 5. Shared origin and clearing

Everything in DESIGN.md §2.2 holds. One refinement: **"Clear all Ishizue data" keeps the app-shell precache** (`ishizue-precache-…`). It holds only Ishizue's own files, no visitor data, and deleting it would break offline use until the next release. Any other `ishizue-` cache is deleted. After clearing, the page does not reopen the database, so no empty `ishizue` database is left behind.

## 6. Look

* Palette and type are shared with Engawa and Tsugite. Ishizue's accent is **moss** (*koke* 苔, `#56683A` by day, `#A3B585` by night), the colour that grows on an old foundation stone; Engawa's is soga brown and Tsugite's indigo. Both pass WCAG AA on every ground (5.6 : 1 on washi, 7.8 : 1 on sumi).
* **The mark:** a timber pillar resting on a moss-covered foundation stone, the current parting on either side. Straight edges only, no circles. The app icon puts it on a Koke-fuka tile (`#2F3C26`). The full identity, with its rules and contrast table, is in [BRAND.md](BRAND.md); `npm run icons` renders the PNGs and `favicon.ico`.
* Every control in the main area is at least 48 CSS px tall.
* Shippori Mincho is subset to the characters of the UI strings, anchors and helpline names (`npm run fonts`); a test fails if a character is missing.

## 7. Exit criteria and how they are checked

| Criterion (DESIGN.md §7) | Check |
|---|---|
| Zero external network requests | `tests/csp.test.js` (CSP is `connect-src 'self'`; no cross-origin fetch, socket or beacon in `src/`); manual browser run recorded no request leaving the origin |
| Works offline after the first load | Service worker scope `./`, everything precached; manual run: offline reload shows the Anchor and the support list |
| Reduced motion and announcements | `tests/anchor-view.test.js`, `tests/breath.test.js`; manual run with `prefers-reduced-motion` showed no ring transform |
| Clearing Ishizue leaves Engawa and Tsugite untouched | `tests/isolation.test.js` seeds both neighbours' databases, keys and caches |
| `support.json` parity | `npm run validate:upstream` in CI |
| "Need a person?" one tap from the Anchor screen | `tests/anchor-view.test.js` |
| Engawa's and Tsugite's isolation tests seed `ishizue` data | **Open:** small follow-up pull requests in those repositories |

## 8. Commands

```bash
npm install
npm run dev               # local development
npm run check             # data, tests and build
npm run validate:upstream # also compare support.json with Engawa's
npm run sync:support      # copy support.json from Engawa
npm run fonts             # rebuild the font subset (pip install fonttools brotli)
npm run icons             # re-render PNG icons (needs Playwright)
```
