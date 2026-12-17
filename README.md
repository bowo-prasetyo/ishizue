# Ishizue 礎

*A pocket anchor for stillness amid chaos.*

<img src="docs/brand/lockup.svg" alt="Ishizue 礎: a timber pillar resting on a moss-covered foundation stone, the current parting around it" width="265" height="64" />

The *ishizue* is the foundation stone set beneath a pillar in a Japanese wooden house. When the earth shakes, the building sways on the stone instead of breaking. Ishizue is a small stone like that: open it on a crowded train, before a hard conversation or in a sudden wave of too much, and the first breath is one tap away.

**Open it:** [bowo-prasetyo.github.io/ishizue](https://bowo-prasetyo.github.io/ishizue/), in English, [日本語](https://bowo-prasetyo.github.io/ishizue/ja/) or [Bahasa Indonesia](https://bowo-prasetyo.github.io/ishizue/id/). It works offline after the first visit and can be installed to a phone's home screen.

Ishizue is a self-guided aid, not a medical or crisis service. "Need a person?" is on every screen.

**Status:** Phases 1–3 of the [design](docs/DESIGN.md) are live: the Anchor, sensory grounding with sound and vibration, Pocket Mode, and stones for Tsugite.

## What it does

**The Anchor.** One screen, one Begin button: nothing to read or choose first.

* **Paced breathing:** a longer out-breath (4 · 6, the default), box (4 · 4 · 4 · 4, holds can be ended with a tap) or slow wave (5.5 · 5.5), for 30 seconds, a minute or as long as you like. Timing comes from the clock, not from timers, so it never drifts.
* **Your own steady words:** write short sentences while things are calm. The one you pin waits on the Anchor; otherwise a curated line does.
* **Pocket Mode:** for one hand on a crowded train. Large type, strong contrast, every control in the lower half of the screen, and the screen kept awake during a session where the browser allows it.

**Ground** (`/#/ground`). A 3-2-1 exercise, one card at a time: feel three places where something holds you up, find two steady sounds, rest your eyes on one thing that is not moving. Nothing is saved unless you keep a closing line as a stone.

**Sound and touch,** both off until you choose them:

* **Sound:** a low earth drone, soft rain or a quiet knock at each turn of the breath, generated in the browser (no audio files). It starts only when you tap, fades in and out, and asks to play under music or podcasts rather than stop them, where the browser allows.
* **Vibration:** one pulse to breathe in, two to breathe out, on phones that support it (Android). Where a browser cannot vibrate, Ishizue says so instead of showing a switch that does nothing.

**Support.** Verified helplines for Japan, Indonesia and beyond, one tap from every screen. The list is shared with Engawa and checked there.

**For Tsugite.** Choose stones and save them as a file; Tsugite brings them in as scraps to weave into a vignette or a fable.

**Everywhere:** English, 日本語 and Bahasa Indonesia, each with its own address; a washi (light) and sumi (dark) theme that follows your device; reduced motion; screen-reader announcements that do not tire.

## Private by design

* No accounts, no analytics, no tracking, no requests to any other site. A strict Content Security Policy (`connect-src 'self'`) is set at build time.
* Your stones and settings stay in this browser, on this device. **Your stones** has a backup file and a way to bring it back, and **Clear all Ishizue data** removes everything Ishizue keeps.
* The grounding exercise and breathing sessions are never recorded.

## A sanctuary of five rooms

Ishizue is the third of five sibling apps, with [Engawa](https://github.com/bowo-prasetyo/engawa) (縁側, the veranda, for unhurried evening rest), [Tsugite](https://github.com/bowo-prasetyo/tsugite) (継手, the joinery, for binding everyday fragments into something whole), [Tsumugi](https://github.com/bowo-prasetyo/tsumugi) (紡ぎ, the spun thread, for a quiet question paired with a small kindness) and [Shikii](https://github.com/bowo-prasetyo/shikii) (敷居, the threshold, for noticing before stepping into shared spaces). All five draw on the Wali Songo's quiet tradition and on Japanese architecture. Ishizue's inspiration is the Javanese saying *ngeli ning ora keli*, "drift with the current, but do not be swept away", which tradition links to Sunan Kalijaga's *tapa ngeli*.

The five apps are served from `bowo-prasetyo.github.io`, so they share the browser's storage. Ishizue only ever uses the IndexedDB database `ishizue`, `localStorage` keys starting with `ishizue:` and caches starting with `ishizue-`. Never clear storage wholesale: `tests/isolation.test.js` checks that clearing Ishizue leaves the other four apps' data intact. Ishizue never reads its siblings' data, and Tsugite never reads Ishizue's: stones travel only in a file the visitor saves and brings in ([docs/TSUGITE_CONTRACT.md](docs/TSUGITE_CONTRACT.md)).

## Documents

* [Design document](docs/DESIGN.md): purpose, architecture, data model and the phased plan
* [Phase 1](docs/PHASE1.md): the Anchor, Personal Stones and support
* [Phase 2](docs/PHASE2.md): the grounding flow, procedural sound and vibration
* [Phase 3](docs/PHASE3.md): Pocket Mode, keeping the screen awake, and stones for Tsugite
* [Tsugite contract](docs/TSUGITE_CONTRACT.md): the file Ishizue gives Tsugite
* [Brand identity](docs/BRAND.md): the mark, colour, type and icons, and why

Each phase page records the decisions made while building it and how each exit criterion is checked.

## Development

Requires Node.js 22.

```bash
npm install
npm run dev      # local server with hot reload
npm run check    # data validation, tests and production build
```

Other scripts:

| Script | What it does |
|---|---|
| `npm run validate:upstream` | Also checks that `public/data/support.json` matches Engawa's (CI runs it) |
| `npm run sync:support` | Copies `support.json` from Engawa, which maintains the helplines |
| `npm run fonts` | Rebuilds the Shippori Mincho subset after UI strings or data change (needs Python with `fonttools` and `brotli`); a test fails if a character is missing |
| `npm run icons` | Re-renders the PNG icons and `favicon.ico` (uses Playwright) |
| `npm run lockup` | Rebuilds the logo lockup in `docs/brand/` |

Pushing to `main` runs the checks and deploys to GitHub Pages.

### Where things are

```text
public/data/      anchors.json, grounding-steps.json, support.json (from Engawa)
src/views/        Anchor, Ground, Stones, Support, About
src/services/     breath timing, storage, backup and Tsugite export, audio,
                  haptics, wake lock, prefix-only clearing
src/i18n/         en, ja, id
scripts/          data validation, support sync, font subset, icons
tests/            unit and component tests (Vitest, jsdom)
```

## Contributing

Much of Ishizue is plain JSON:

* **Steady lines** (`public/data/anchors.json`) and **grounding prompts** (`public/data/grounding-steps.json`), each in English, Japanese and Indonesian. Lines describe what to notice or do, never what the body will feel, and make no health claims. `npm run validate:data` checks lengths, languages and ids.
* **Helplines** are maintained in [Engawa](https://github.com/bowo-prasetyo/engawa); changes go there first.
* **Translations** live in `src/i18n/`; `tests/i18n.test.js` checks that every language has every string.

After changing any text, run `npm run fonts` so the Japanese typeface covers it.

## License

[MPL-2.0](LICENSE). Shippori Mincho is used under the [SIL Open Font License](src/assets/fonts/OFL.txt).
