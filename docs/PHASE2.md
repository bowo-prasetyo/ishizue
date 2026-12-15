# Phase 2: Sensory Grounding & Tactile Audio

This page records how Phase 2 of [DESIGN.md](DESIGN.md) (§4.2, §7) is built: the decisions made while turning the design into code, and how each exit criterion is checked. Where this page and DESIGN.md differ, this page describes what ships.

## 1. Scope

| In Phase 2 | Later |
|---|---|
| 3-2-1 grounding flow at `/#/ground`, one card at a time | Pocket Mode and Screen Wake Lock (Phase 3) |
| Closing line kept as a stone, only if the visitor chooses | Export to Tsugite (Phase 3) |
| Three procedural sounds on the Anchor: earth drone, soft rain, stone pulse | |
| Volume, a Sound on/off toggle during a session, a one-time headphones hint | |
| Opt-in vibration at each turn of the breath, feature-detected | |
| Sessions keep time on the audio clock while sound plays | |

## 2. The grounding flow (`src/views/GroundView.vue`)

**Steps** come from `public/data/grounding-steps.json` and count down:

| id | Count | Prompt (en) |
|---|---|---|
| `feel-three` | 3 | Feel three places where something is holding you up. |
| `hear-two` | 2 | Find two steady sounds beneath the noise. |
| `see-one` | 1 | Rest your eyes on one thing that is not moving. |

Touch comes first because it works with eyes closed and on a moving train; sight comes last because a crowded carriage is the hardest place to look at.

**One card at a time.** Each card shows the count as a large numeral, the prompt, a short hint, and a row of empty dots with an **I noticed one** button. The dots are a way to stay with the prompt, not a test: **Next** works whether they are filled or not. When a card changes, focus moves to its prompt, so a screen reader reads it at once; the dots' count is also given in a polite live region. **Back** returns to the previous card with its dots as they were.

**The closing card.** "You are here." The visitor can choose one of four closing lines or write their own, then **Keep as a stone**. A kept line is pinned only if no stone is pinned yet, so a closing line never replaces words the visitor chose in a calm moment. **Start again** and **Breathe at the anchor** follow.

**Nothing is stored otherwise** (DESIGN.md §3.2). Counts, the card reached and the chosen line live in the component and are gone when the page changes. A test walks the whole flow and checks that no key and no stone were written.

**Data rules** (`scripts/validate-data.js`, run by `npm run check` and CI): steps have unique ids and counts from 1 to 5 that strictly go down; every prompt, hint and closing line exists in `en`, `ja` and `id`; prompts and closings are at most 140 characters, hints at most 200. As with anchors, the text describes what to notice, never what the body will feel.

"Need a person?" stays on every card.

## 3. Sound (`src/services/audio.js`, `src/composables/useSound.js`)

**Procedural, no files.** Like Engawa, every sound is synthesised with the Web Audio API, so nothing is downloaded and the app stays fully offline:

| Preset | Made of | With the breath |
|---|---|---|
| `silent` (default) | nothing: no `AudioContext` is even created | – |
| `earth-drone` | three low sine pairs (55, 82.4 and 110 Hz), each pair slightly detuned so it beats slowly, through a low-pass filter | swells to full on the in-breath and holds, falls to 45 % on the out-breath and rest |
| `soft-rain` | a few seconds of synthesised rain (filtered noise with sparse drops), looped with a crossfade so the seam is inaudible | a gentle swell, 70 % to 100 % |
| `stone-pulse` | silence, and one muted knock (a short sine with a pitch drop) at each turn | a higher knock to breathe in, a lower one to breathe out; holds are silent |

**Fades.** Sound fades in over 1.5 s when it starts, and out over 1.5 s when it stops, when a timed session ends (timed so the fade finishes with the last breath), or when it is turned off. After a fade out the context is suspended, so a silent app uses no audio hardware.

**Starts only from a tap.** The `AudioContext` is created and resumed inside **Begin**'s click handler (or **Sound on**), as browsers require. Choosing a preset makes no sound by itself.

**Mixes with other audio.** Where the browser supports the Audio Session API, Ishizue asks for the `ambient` type, so it plays under a podcast or music rather than stopping it.

**Volume** is a slider shown under the sound choice, saved as `ishizue:volume` (0–1, default 0.6). It is applied on a squared curve, which sounds more even to the ear than a straight line.

**The first time** a sound is chosen, one line suggests headphones in public places. It is not shown again (`ishizue:headphonesHintSeen`).

**During a session** a **Sound off / Sound on** toggle (`aria-pressed`) sits next to Stop. Turning sound off or on never moves the breath.

## 4. Two clocks, one breath

Phase 1 computed each phase from `performance.now()` on every animation frame. Phase 2 keeps that function, `phaseAt(cadence, elapsed)`, and changes only where `elapsed` comes from:

* **While sound plays, the session runs on the audio clock** (`AudioContext.currentTime`). The ring, the words and the sound share one timeline, so they cannot drift apart, and the audio clock keeps running when the browser throttles timers or the screen dims.
* **Otherwise, on the page clock**, as in Phase 1.
* **Switching clocks** (sound on or off mid-session) rebases the start time so elapsed time carries on without a jump.

**Scheduling ahead.** Sound is never triggered from an animation frame. Every 0.5 s a small scheduler asks the pure function `boundariesBetween(cadence, from, to, end)` for every phase that begins in the next 4 s, and cues each at its exact time on the audio clock (gain ramps for the drone and rain, knocks for the pulse). Because cues are placed seconds ahead, a late timer does not make a late sound.

**Ending a hold early** cancels everything cued after that moment and schedules again from the new position, so the next phase sounds at once.

## 5. Vibration (`src/services/haptics.js`)

* **Off by default**, under More settings: "Vibrate as each breath turns".
* **Patterns:** one 40 ms pulse to breathe in, two short pulses to breathe out, nothing during holds. Two different shapes mean the visitor can follow the breath with the phone in a pocket and eyes closed.
* **Feature-detected.** Where `navigator.vibrate` does not exist (Safari on iPhone and iPad, most desktops) the switch is not shown; a note says vibration is not supported in this browser.
* **Never throws.** Every call is wrapped, so a browser that refuses (for example without a recent tap) changes nothing else. Pulses are sent from the frame loop, which only runs while the page is visible, matching the platform rule that vibration only works then. Stopping a session cancels any pulse under way.

## 6. Preferences added

| Key | Values | Default |
|---|---|---|
| `ishizue:audioPreset` | `silent`, `earth-drone`, `soft-rain`, `stone-pulse` | `silent` |
| `ishizue:volume` | 0–1 | 0.6 |
| `ishizue:haptics` | `true`, `false` | `false` |
| `ishizue:headphonesHintSeen` | `true` | absent |

All carry the `ishizue:` prefix, so "Clear all Ishizue data" removes them and leaves Engawa and Tsugite alone.

## 7. Exit criteria and how they are checked

| Criterion (DESIGN.md §7) | Check |
|---|---|
| Audio is off by default | `tests/anchor-sound.test.js`: Begin with the default preset creates no `AudioContext`; manual Chromium run counted none before the first tap |
| Starts only on a user gesture | Context created inside the click handler; manual run with `--autoplay-policy=user-gesture-required` showed it `running` after Begin |
| Fades in and out smoothly (1.5 s) | `tests/audio.test.js` checks the gain ramps for start, stop and the end of a timed session, and that the context suspends after the fade |
| Stays in step with the breath | `tests/audio.test.js` (`boundariesBetween`, cue times, cancel after an ended hold); `tests/anchor-sound.test.js`: the phase follows the audio clock when the page clock stalls, and turning sound off and on causes no jump |
| Haptics hidden with an explanation where unsupported | `tests/anchor-sound.test.js`, `tests/haptics.test.js` |
| Haptics never throw | `tests/haptics.test.js`: missing, refused and throwing `vibrate` |
| Grounding stores nothing unless kept | `tests/ground-view.test.js` |
| Still no external requests, works offline | `tests/csp.test.js` unchanged; manual run recorded no request leaving the origin and no console errors |

## 8. Notes for testing on a phone

* Android Chrome: try each sound with the screen on and then locked. The sound keeps the rhythm while the screen is locked, for as long as Chrome keeps the page's audio running; the ring catches up exactly when the screen comes back.
* iPhone: the hardware silent switch mutes Web Audio in Safari; vibration is not offered there.
