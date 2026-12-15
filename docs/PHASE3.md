# Phase 3: Pocket Mode & Suite Harmony

This page records how Phase 3 of [DESIGN.md](DESIGN.md) (§4.3, §7) is built: the decisions made while turning the design into code, and how each exit criterion is checked. Where this page and DESIGN.md differ, this page describes what ships.

## 1. Scope

| In Phase 3 | Also in this phase |
|---|---|
| Pocket Mode on the Anchor | Stopping vibration only when Ishizue started it (no console error before the first tap) |
| Screen Wake Lock during a Pocket Mode session | |
| Export chosen stones as a file for Tsugite | |
| `docs/TSUGITE_CONTRACT.md` and its contract test | |
| Tsugite's importer for that file (in the Tsugite repository) | |

## 2. Pocket Mode (`src/views/AnchorView.vue`)

**For one hand on a crowded train.** Pocket Mode is a way of showing the Anchor, not a separate page. It is turned on with the **Pocket Mode** button at the top of the Anchor's options and remembered (`ishizue:pocket`), so a visitor who uses it on the way to work finds it ready the next morning.

**What stays,** top to bottom:

1. The steady line (the pinned stone or a curated line), in large serif type.
2. The focal stone in its ring, centred in the space left, with the phase word beneath it.
3. **Begin** (or **Again**), full width. While a session runs: **End this hold** in box breathing, **Sound on/off** when a sound is chosen, and **Stop**, each full width.
4. The rhythm and length in words ("Longer out-breath · 1 minute"), so it is clear what Begin will do without opening any settings.
5. **Need a person?** and **Leave Pocket Mode**, side by side.

**What goes:** the header with its navigation, language and theme menus; the offline and update notices; and the rhythm, length, sound and settings choices. Begin uses the saved choices. The header is only hidden on the Anchor; every other page looks as usual.

**High contrast, large type.** Inside Pocket Mode, muted text takes the full text colour, button borders are 2 px in the text colour, the ring's border is 3 px, and the base size goes up to 18 px. The phase word is 32 px. Both themes keep their palettes; contrast goes up within them.

**Lower half, at least 48 × 48 CSS px.** The bottom controls are 56 px tall and span the width. A long stone would push them down, so the steady line steps down a size as it grows (over 70 characters, then over 140), and on short screens (640 px tall or less) the ring and spacing shrink. Measured in Chromium with a 167-character pinned stone:

| Screen | Top of the first control | Half the screen | Every control ≥ 48 px and on screen |
|---|---|---|---|
| Pixel 7 (412 × 839) | 659 | 420 | yes |
| 360 × 640 | 465 | 320 | yes |
| iPhone SE (320 × 568) | 393 | 284 | yes |

**Focus.** Entering or leaving Pocket Mode scrolls to the top and puts focus on Begin, so a keyboard or screen-reader user is not left on a button that has disappeared.

## 3. Keeping the screen awake (`src/services/wakeLock.js`)

* **Only in Pocket Mode, only while a session runs.** The lock is requested in **Begin**'s click handler, and released when the session ends (on its own or with **Stop**), when Pocket Mode is left, and when the Anchor is left mid-session. Outside Pocket Mode the screen behaves as the visitor's phone decides.
* **Asked for again when the page comes back.** Browsers drop a wake lock whenever the page is hidden; while one is wanted, Ishizue asks again on `visibilitychange`.
* **A lock that arrives late is let go.** If a session ends while the request is still pending, the lock is released as soon as it is granted.
* **Honest where it is missing.** Without the Screen Wake Lock API, Pocket Mode says under Begin: "This browser cannot keep the screen on. It may dim during a session; a tap wakes it." A refused request (battery saver, for example) fails quietly.

What a lock cannot do is unchanged from DESIGN.md §4.3: if the visitor locks the phone, visuals and vibration stop; sound carries on for as long as the browser keeps it playing, and the ring catches up exactly when the screen returns (PHASE2.md §4).

## 4. Stones for Tsugite

**In Ishizue** (*Your stones*, **For Tsugite**): every stone is listed with a tick box, none ticked. **Save N for Tsugite** writes `ishizue-for-tsugite-YYYY-MM-DD.json` with only the ticked stones. A line underneath says where it goes: Tsugite's *Settings → Import a backup*. The section appears only when there are stones.

**The file** is described in [TSUGITE_CONTRACT.md](TSUGITE_CONTRACT.md). It holds each stone's words, language and the day it was written, as a `line` with `source: { type: "ishizue", stoneId }`. Whether a stone is pinned is not sent.

**In Tsugite** ([its ISHIZUE_BRIDGE.md](https://github.com/bowo-prasetyo/tsugite/blob/main/docs/ISHIZUE_BRIDGE.md)): *Import a backup* recognises the file and brings every stone in, once each (`ishizue-<stoneId>`), reporting "Stones from Ishizue: 1 new, 0 already here, 0 skipped." An Ishizue **backup** is refused with a message pointing to **For Tsugite**, since it holds every stone and is meant for Ishizue itself.

**One change from DESIGN.md:** the design said a stone would import into Tsugite "as a `line` fragment". In Tsugite, `line` already means a stanza of a linked verse: it is not listed as a scrap and is deleted with its verse, so a stone stored that way would be imported and then never seen. Tsugite stores each stone as its own scrap kind, `ishizue`, just as it stores Engawa's reflections as `engawa`. The file itself still calls each entry a `line`, because that is what a stone is. DESIGN.md §4.3 and §7 now say so.

**Keeping the two in step.** Both repositories hold the same example file, `tests/fixtures/ishizue-for-tsugite.json`. Here, `tests/tsugite-contract.test.js` checks that the exporter writes exactly that file; in Tsugite, `tests/ishizue-bridge.test.js` reads it. A change on one side that the other has not made fails a test.

## 5. Vibration: a fix from Phase 2

Leaving the Anchor called `navigator.vibrate(0)` to stop any pulse, even when nothing had vibrated. Chrome logs that as a console error before the visitor's first tap. `stopHaptics()` now only cancels vibration Ishizue started.

## 6. Preferences added

| Key | Values | Default |
|---|---|---|
| `ishizue:pocket` | `true`, `false` | `false` |

## 7. Exit criteria and how they are checked

| Criterion (DESIGN.md §7) | Check |
|---|---|
| Pocket Mode passes mobile-viewport touch-target checks (≥ 48 × 48 CSS px, controls in the lower half) | Chromium on three phone sizes with a long pinned stone, idle and running (table in §2); `tests/pocket.test.js` for what is shown and hidden |
| Wake lock is released when a session ends | `tests/pocket.test.js` (Stop, a timed session ending, leaving the page, never outside Pocket Mode); `tests/wake-lock.test.js` (re-request on return, late lock released, refusal, unsupported); Chromium run released the lock on Stop |
| `docs/TSUGITE_CONTRACT.md` exists in both repositories | Here as [TSUGITE_CONTRACT.md](TSUGITE_CONTRACT.md); in Tsugite as `docs/ISHIZUE_BRIDGE.md`, its side of the same contract, following the Engawa pattern (Engawa's `TSUGITE_CONTRACT.md`, Tsugite's `ENGAWA_BRIDGE.md`) |
| `tsugite-contract.test.js` passes here | `npm run check` |
| An exported stone imports cleanly into Tsugite with `source.type: "ishizue"` | Tsugite's `tests/ishizue-bridge.test.js`; end to end in Chromium: a stone saved from a built Ishizue imported into a built Tsugite as a scrap tagged *From Ishizue*, and a second import reported it as already there |
| Still no external requests, no console errors | Every Chromium run above |

## 8. Notes for testing on a phone

* Android Chrome: turn on Pocket Mode, Begin, and leave the phone on the table: the screen should stay on until the session ends, then dim as usual.
* Try Pocket Mode one-handed, with the thumb of the hand holding the phone.
* Safari on iPhone supports Screen Wake Lock from iOS 16.4; older versions show the "may dim" note. Worth checking whether it holds when Ishizue is opened from the home screen, too.
