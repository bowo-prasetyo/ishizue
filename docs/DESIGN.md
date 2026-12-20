# Software Design Document: *Ishizue* (礎): A Pocket Anchor for Stillness Amid Chaos

| | |
|---|---|
| **Document version** | 1.1 (Clearer scope beside Engawa, safety-first home screen, honest platform limits, Tsugite contract; see [Appendix A](#appendix-a-changes-from-v10)) |
| **Status** | Concept / Phase 1 ready for implementation |
| **Companion projects** | [*Engawa*](https://github.com/bowo-prasetyo/engawa) (縁側) and [*Tsugite*](https://github.com/bowo-prasetyo/tsugite) (継手), part of the same open-source sanctuary suite |
| **License** | MPL-2.0 |
| **Target hosting** | GitHub Pages (static, client-only) |
| **Core stack** | Vue 3 (Composition API), Vue Router (hash mode), Vite, IndexedDB, Canvas/SVG, Web Audio API, Service Worker (PWA) |

---

## 1. Name & Philosophy

### 1.1 Why *Ishizue* (礎)?

In traditional Japanese wooden architecture, the ***ishizue*** is the heavy, dressed foundation stone set into the earth beneath a main timber pillar. It keeps the wood clear of ground moisture, and because the pillar rests on it rather than being sunk into the ground, the building can shift with the earth when it trembles instead of snapping.

The name bridges both pillars of the project's inspiration:

1. ***Ngeli ning ora keli*** **(drift with the current, but do not be swept away):** Javanese tradition associates this saying with Sunan Kalijaga's *tapa ngeli*, a meditation said to have been kept while drifting on a river. It describes the Wali Songo's quiet ideal of *sakinah*: not retreating from the world or shouting over its noise, but carrying a grounded composure through crowds, uncertainty and daily friction. As in Tsugite, this is described as tradition rather than as historical record.
2. **The foundation stone (*ishizue*):** heavy, silent and unhurried. When everything above ground is swaying, on a packed commuter train, before a difficult conversation or in a sudden wave of overwhelm, *Ishizue* offers a single point of contact with solid ground.

Together, the three sibling apps form one small architectural sanctuary:

* ***Engawa* (縁側):** the veranda, where you sit and breathe in unhurried evening stillness.
* ***Tsugite* (継手):** the joinery, where you gather and bind small everyday fragments into meaning.
* ***Ishizue* (礎):** the foundation stone, where you set your weight down and steady yourself in the middle of noise.

### 1.2 Inspiration vs. In-App Tone

* **Inspiration (README & documentation):** the Wali Songo's tradition of cultivating *sakinah* amid bustling marketplaces and social upheaval (*ngeli ning ora keli*, §1.1), paired with Japanese ideas of grounding: *ishizue*, *ma* (the pause between things) and *fudōshin* (the unmoved mind).
* **In-app content:** universal, warm, practical and non-religious. Visitors of any background can use *Ishizue* as an immediate, zero-friction grounding tool without feeling preached to or categorized.
* **Not a medical tool:** in-app text describes what an exercise *is* ("a longer out-breath", "count four on each side"), never what it does to the body. Words such as "down-regulation", "vagal tone" or "coherence" stay out of the interface. The About page says plainly that *Ishizue* is a self-guided aid, not treatment, and links to the support page (§4.1).

### 1.3 How *Ishizue* Differs from Engawa's Tea House

Engawa already breathes: its tea house's **Shared Hours** run a 4 s in / 2 s hold / 6 s out cycle aligned to the clock, so every visitor at the same hour breathes together without any connection between them. *Ishizue* does not repeat that room. The difference is deliberate:

| | Engawa tea house | *Ishizue* |
|---|---|---|
| **Moment** | Evening, chosen, unhurried | Acute: right now, often in public |
| **Rhythm** | One shared rhythm, set by the clock | Private rhythm, chosen by the visitor, starts on tap |
| **Arrival** | A place you go to | Already open; nothing to read before the first breath |
| **Sound** | Ambient soundscape | Silent by default; optional, minimal cues (§4.2) |

Code that fits both (breath-phase timing, procedural audio voices) is **copied from Engawa** and adapted, as Tsugite does. There is no shared package or monorepo for now.

### 1.4 Core Design Principles

* **Zero-latency, zero-weight arrival:** someone reaching for *Ishizue* may be on a swaying train or in sudden distress. The app shell must be small, load at once, and work fully offline **after the first visit**. No model downloads, accounts or onboarding walls.
* **Zero-server sovereignty:** no accounts, no cloud database, no analytics, no social feeds and no connections between visitors. Everything stays on the visitor's device.
* **One steady focus at a time:** every view presents a single clear anchor, large touch targets, generous whitespace and calm typography.
* **A good neighbor on a shared origin:** *Ishizue* shares the GitHub Pages origin with *Engawa* and *Tsugite* and strictly isolates its IndexedDB database, `localStorage` keys and Cache Storage (§2.2).
* **Unhurried & non-judgmental:** no streaks, no mood scores, no notifications and no gamification.
* **Safety & care first:** a calm, always-visible link to human support sits on the home screen (§4.1), backed by the same verified `support.json` as Engawa (§2.3).
* **Honest about the platform:** features that only work on some browsers (vibration, wake lock) are feature-detected and say so in the UI instead of failing silently (§4.2, §4.3).

---

## 2. System Architecture

Like *Engawa*, *Ishizue* is compiled by Vite into static files hosted on GitHub Pages. It uses no external APIs and no AI runtimes, and its policy never changes at runtime: `index.html` enforces `connect-src 'self'` at all times. The CSP plugin and PWA configuration are copied from Engawa's `vite.config.js`.

### 2.1 High-Level Architecture

```
+------------------------------------------------------------------------+
|                         Visitor's Web Browser                          |
|                                                                        |
|  index.html  (CSP: connect-src 'self', never relaxed)                  |
|  +------------------------------------------------------------------+  |
|  |            Vue 3 SPA + Vue Router (Hash Mode), Vite              |  |
|  |  [Anchor (Home)] | [Ground] | [Stones] | [Support] | [About]     |  |
|  +------------------------------------------------------------------+  |
|       |                  |                  |                 |        |
|       v                  v                  v                 v        |
|  +-----------+   +---------------+   +-------------+   +------------+  |
|  | IndexedDB |   | Canvas / SVG  |   | Web Audio   |   | Service    |  |
|  | "ishizue" |   | Focal stone   |   | breath clock|   | Worker     |  |
|  | database  |   | & breath ring |   | & cues      |   | (Offline)  |  |
|  +-----------+   +---------------+   +-------------+   +------------+  |
|                          |                                             |
|                          v                                             |
|        +----------------------------------------+                      |
|        | Vibration API, Screen Wake Lock API    | (optional, detected) |
|        +----------------------------------------+                      |
+------------------------------------------------------------------------+
```

### 2.2 Sharing an Origin with *Engawa* and *Tsugite*

GitHub Pages serves all three projects from `https://bowo-prasetyo.github.io` (at `/engawa/`, `/tsugite/` and `/ishizue/`). Browsers partition storage **by origin, not by path**, so the three apps share IndexedDB, `localStorage`, Cache Storage and the `navigator.storage.persist()` grant. *Ishizue* enforces strict namespace boundaries:

| Storage | *Ishizue* uses | Rule |
|---|---|---|
| IndexedDB | database named `ishizue` | Never open, upgrade or delete `engawa` or `tsugite`. |
| `localStorage` | keys prefixed `ishizue:` | Never call `localStorage.clear()`; clear by the `ishizue:` prefix only. |
| Cache Storage | caches prefixed `ishizue-` (PWA plugin `cacheId: "ishizue"`) | Never delete caches by enumerating `caches.keys()` without filtering by `ishizue-`. |
| Service Worker | scope `./` (i.e. `/ishizue/`) | Never register at the origin root. |
| HTTP | — | Never send `Clear-Site-Data`; it would wipe Engawa and Tsugite too. |

**"Clear all local data"** deletes only the `ishizue` database, `ishizue:` keys and `ishizue-` caches (keeping the app-shell precache, which holds no visitor data; see `docs/PHASE1.md` §5), and the confirmation text says so. The persistence request is origin-wide, which is harmless; the About page notes that it covers all three apps.

**Isolation tests, in all three repositories.** With three neighbors, each app's clear-all test must seed data for *both* of the others:

* `ishizue/tests/isolation.test.js` seeds Engawa-shaped and Tsugite-shaped data (databases, prefixed keys, prefixed caches), runs Ishizue's clear-all, and asserts both survive.
* Engawa's and Tsugite's isolation tests gain an `ishizue` database, `ishizue:` key and `ishizue-` cache in their seed data. These are small follow-up pull requests in those repositories, tracked as a Phase 1 exit criterion (§7).

### 2.3 One Source of Truth for `support.json`

Crisis resources must be correct, and each entry carries a `last_verified` date. Two hand-edited copies would drift. **Engawa's `public/data/support.json` is the source of truth**; *Ishizue* carries a byte-identical copy:

* `scripts/sync-support.js` copies the file from a local Engawa checkout (or a pinned commit of the Engawa repository) into `public/data/support.json`.
* `scripts/validate-data.js` checks the copy against the schema, and in CI (`validate.yml`) compares its hash with Engawa's file on the default branch, failing with a "run `npm run sync:support`" message when they differ.
* Corrections are made in Engawa first, then synced.

### 2.4 Language Pages and Search

Language is chosen in the browser, so without help a search engine would see only English at one address, and the Japanese and Indonesian *Ishizue* would never appear in results. Like its siblings (Engawa design §7.7), *Ishizue* gives **every language its own address**, all built from the one `index.html` by `scripts/locale-pages.js`, copied from Engawa:

| Address | Language | `<html>` |
|---|---|---|
| `/ishizue/` | English, also `x-default` | `lang="en"` |
| `/ishizue/ja/` | 日本語 | `lang="ja" data-locale="ja"` |
| `/ishizue/id/` | Bahasa Indonesia | `lang="id" data-locale="id"` |

* **Per page:** its own `<title>`, meta description and `<noscript>` text from the language's `meta.*` strings, a canonical link, `hreflang` links to the others and `x-default`, and Open Graph tags with `public/social-preview.png`. `sitemap.xml` lists the three pages with their alternates. Absolute URLs come from `homepage` in `package.json`, or `ISHIZUE_SITE_URL` for a fork; with neither, those tags and the sitemap are left out.
* **Which language shows:** a language page always shows its language, because that is what the search result or link promised, and visiting it does not change `ishizue:locale`. The root keeps the saved choice, then the browser's languages (§3.3). Choosing a language moves the address to that language's page with `history.replaceState`, keeping the hash route; Back and Forward follow the address.
* **Paths:** `src/i18n/pages.js` finds the app root from any page. Data files are fetched from the root, and the service worker is registered at the root with the root as its scope (§2.2), so all three pages work offline.
* **Text before the app starts:** not every crawler runs JavaScript, so each page also carries a short introduction inside `<div id="app">`: `meta.title` as the one `<h1>`, the About page's opening, "what Ishizue is, and is not" and privacy list, and the links below, in the page's language (`PRERENDER`). The app replaces it when it starts. It is plain HTML, with nothing for the security policy to block.
* **Links crawlers can follow:** the language switcher is a `<select>` and the views are hash routes, so neither gives a crawler a link. The introduction and the footer of every view (`SiteFooter.vue`, hidden in Pocket Mode with the header) carry plain links to each language's page (with `hreflang`) and to the sibling apps in the page's language. Below them is a link to Instruments, the page of all Bowo Prasetyo's apps, also in the page's language (`/projects/id/`, `/projects/ja/`, else `/projects/`), with no tracking or query parameters.
* **robots.txt:** crawlers read it only at the root of a host, so the sitemap is submitted directly, e.g. in Google Search Console.

---

## 3. Data Model (`ishizue` IndexedDB & `localStorage`)

*Ishizue*'s local state is intentionally minimal, so startup is instant and backup is trivial. Every record and export carries `schemaVersion`.

### 3.1 Personal Anchor Stones (`stones` store)

Short, steady sentences written by the visitor in calm moments (reminders of perspective, patience or grounding) to show on the Anchor screen when the world feels loud.

```json
{
  "schemaVersion": 1,
  "id": "stone-uuid",
  "createdAt": 1797142020000,
  "updatedAt": 1797142020000,
  "text": "The train is crowded and fast, but my breath does not have to rush with it.",
  "pinned": true,
  "locale": "en"
}
```

* At most one stone is `pinned`; pinning one unpins the others in the same transaction.
* With no pinned stone, the Anchor screen shows a curated line from `anchors.json` in the current locale, chosen once per visit (not rotating while the visitor breathes).

### 3.2 Transient Sensory Check-In (Ephemeral by Default)

Sensory grounding exercises run **in component memory only**, so visitors never feel pressured to "save" or perform. Nothing is written unless the visitor explicitly keeps a closing phrase as a new **Anchor Stone**.

### 3.3 Preferences (`localStorage` under `ishizue:*`)

| Key | Values | Default |
|---|---|---|
| `ishizue:locale` | `"en" \| "ja" \| "id"` | from the browser language, else `en`; a language page (§2.4) shows its own language without changing it |
| `ishizue:theme` | `"system" \| "washi" \| "sumi"` | `"system"` (follows `prefers-color-scheme`) |
| `ishizue:cadence` | `"extended-exhale" \| "box" \| "slow-wave"` | `"extended-exhale"` |
| `ishizue:duration` | `"30" \| "60" \| "open"` | `"60"` |
| `ishizue:audioPreset` | `"silent" \| "earth-drone" \| "soft-rain" \| "stone-pulse"` | `"silent"` |
| `ishizue:haptics` | `boolean` | `false` |
| `ishizue:announce` | `"off" \| "first-cycles" \| "every-phase"` | `"first-cycles"` |
| `ishizue:motion` | `"system" \| "reduced"` | `"system"` |
| `ishizue:volume` | `0`–`1` (Phase 2) | `0.6` |
| `ishizue:pocket` | `boolean` (Phase 3, Pocket Mode) | `false` |

Browsers cannot sense ambient light, so the theme never guesses at "dim environments"; it follows the system setting unless the visitor chooses.

### 3.4 Export Format & Schema Versioning

* Backups are `{ "app": "ishizue", "schemaVersion": N, "exportedAt": ms, "stones": [...] }`.
* Import accepts any version up to the current one and migrates it; a newer version is refused with a clear message instead of being half-imported. Duplicate ids are skipped, not overwritten.
* `DB_VERSION` upgrades in `storage.js` migrate stores forward; each migration has a test.
* The Tsugite fragment export (Phase 3) is a **separate** format, described in §4.3 and `docs/TSUGITE_CONTRACT.md`.

---

## 4. Incremental Feature Design

### 4.1 Phase 1: The Immediate Anchor (`/#/`): *Core Stillness*

* **Inspiration:** setting one's weight onto the foundation stone the moment turbulence begins.
* **Core experience:**
  * **Nothing to read first:** opening `/#/` shows a calm focal anchor (a heavy stone silhouette or steady horizon line), the pinned Anchor Stone (or a curated line), and one large **Begin** button. The first breath is one tap away.
  * **Paced breathing, 30 s / 60 s / open-ended:**

    | Cadence | Rhythm | Notes |
    |---|---|---|
    | `extended-exhale` (default) | in 4 s, out 6 s | No holds. The gentlest starting point in a hard moment. |
    | `box` | in 4, hold 4, out 4, hold 4 | Labeled "for steady focus". Holds can feel uncomfortable when anxious; the picker says "skip holds if they feel tight", and a tap during a hold ends it early. |
    | `slow-wave` | in 5.5 s, out 5.5 s | About five and a half breaths a minute. |

  * **Accurate timing:** phase changes are scheduled on the `AudioContext` clock when audio is running, and otherwise computed from `performance.now()` on each animation frame, never accumulated from `setInterval` ticks, so the rhythm does not drift when the browser throttles timers.
  * **Reduced motion & low glare:** with `prefers-reduced-motion` (or the manual setting), the expanding ring becomes a gentle opacity shift with clear phase labels (*In*, *Hold*, *Out*, *Rest*).
  * **Screen-reader announcements without fatigue:** a polite live region announces phases. By default (`first-cycles`) it announces every phase for the first three cycles, then only the start of each cycle, then the end of the session. Visitors can choose `every-phase` or `off`.
  * **Support always in reach:** a quiet but always-visible "Need a person?" link sits on the Anchor screen itself, not only in navigation, and opens `/#/support`. The link does not move, pulse or compete with the breathing anchor.
  * **Local ownership:** Personal Stones create/edit/pin/delete, versioned JSON export/import (§3.4), a `navigator.storage.persist()` request, and one-click "Clear all Ishizue data" (§2.2).

### 4.2 Phase 2: Sensory Grounding & Tactile Audio (`/#/ground`): *Contact With Solid Ground*

* **Inspiration:** returning attention from racing thoughts to weight, gravity and immediate surroundings.
* **Core experience:**
  * **3-2-1 tactile grounding flow:** one card at a time (*"Feel two points where your body touches the floor or seat"*, *"Notice one steady sound beneath the noise"*, *"Rest your eyes on one unmoving object"*), from `grounding-steps.json`. Nothing is stored unless the visitor keeps a closing line as a Personal Stone.
  * **Procedural Web Audio anchors (`audio.js`):** pure Web Audio synthesis, no audio files, adapted from Engawa's `audio.js`: a warm low earth drone, soft filtered rain, or a muted stone pulse on breath-phase changes, with 1.5 s fade-in/out envelopes.
    * **Silent by default.** Audio starts only on a tap, and the first time it is turned on a one-line hint suggests headphones in public places.
    * A volume control sits beside the toggle; the app never raises volume by itself.
  * **Optional haptic cadence (`haptics.js`):** `navigator.vibrate()` short pulses at phase changes, opt-in.
    * **Platform honesty:** the Vibration API is not available in Safari on iPhone and iPad, and browsers ignore it while the page is hidden or the screen is off. The setting is feature-detected; where it is missing, the toggle is replaced by a short note ("Vibration isn't supported in this browser") instead of a switch that does nothing. On Android, haptics work while the screen stays on (see Wake Lock, §4.3).

### 4.3 Phase 3: Pocket Mode & Suite Harmony: *Refinement*

* **Inspiration:** carrying *sakinah* through daily commutes and busy schedules: drifting with the crowd without being swept away.
* **Core experience:**
  * **Pocket Mode:** high-contrast, large-type mode for one-handed thumb use on crowded transit. It hides all secondary chrome so only the breath anchor, the audio toggle, the support link and a single steady sentence remain. All controls sit in the lower half of the screen, with touch targets of at least 48 × 48 CSS px.
  * **Keeping the screen awake:** Pocket Mode requests a **Screen Wake Lock** (`navigator.wakeLock`) while a session runs, where supported, and re-requests it when the page becomes visible again. Where it is unsupported, the UI says the screen may dim. Without a wake lock, a locked screen stops visuals and haptics; audio cues continue only while the browser keeps the `AudioContext` running.
  * **Export a stone to Tsugite:** visitors who also use *Tsugite* can export one or more Personal Stones as a Tsugite fragment file to weave into a later vignette or verse. The apps stay decoupled at runtime: this is a file, not a shared database read.
    * Format (`{ "app": "ishizue", "kind": "tsugite-fragments", "schemaVersion": 1, "fragments": [...] }`), each fragment with `kind: "line"`, the stone's `text`, `locale` and `createdAt`, and `source: { "type": "ishizue", "stoneId": "..." }`.
    * In Tsugite, `line` already means a verse stanza, which is never listed on its own, so Tsugite stores each stone as its own scrap kind, `ishizue`, as it does for Engawa's reflections (`engawa`). See [PHASE3.md](PHASE3.md) §4.
    * **This needs work in Tsugite too.** Tsugite's importer today accepts only Tsugite backups and Engawa exports, and its `source.type` values do not include `ishizue`. The contract is written in `docs/TSUGITE_CONTRACT.md` in this repository and mirrored in Tsugite, following the pattern of Engawa's `TSUGITE_CONTRACT.md` and `tsugite-contract.test.js`: a contract test here pins the exported shape, and Tsugite adds an importer branch and its own test.

---

## 5. Repository Structure

```text
ishizue/
├── index.html                    # strict CSP: connect-src 'self'
├── vite.config.js                # relative base, CSP plugin, PWA plugin (cacheId "ishizue"), from Engawa
├── package.json
├── docs/
│   ├── DESIGN.md                 # this document
│   └── TSUGITE_CONTRACT.md       # Phase 3: fragment export shape, mirrored in Tsugite
├── public/
│   ├── icon.svg, favicon.svg, favicon.ico, icon-*.png
│   └── data/
│       ├── anchors.json          # curated default grounding lines (en, ja, id)
│       ├── grounding-steps.json  # Phase 2 sensory grounding prompts (en, ja, id)
│       └── support.json          # synced copy of Engawa's file (§2.3); never edited here
├── src/
│   ├── main.js, App.vue, router.js
│   ├── styles/sanctuary.css      # shared palette & typography with Engawa & Tsugite
│   ├── assets/fonts/             # subsetted Shippori Mincho + OFL.txt
│   ├── i18n/                     # UI strings (en, ja, id); pages.js: language page addresses (§2.4)
│   ├── services/
│   │   ├── storage.js            # IndexedDB "ishizue" (stones store) & migrations
│   │   ├── settings.js           # localStorage, "ishizue:" prefix only
│   │   ├── clear.js              # prefix-only clear-all (§2.2)
│   │   ├── exporter.js           # versioned JSON export/import; Tsugite fragment export (Phase 3)
│   │   ├── breath.js             # cadences & drift-free phase timing
│   │   ├── audio.js              # Phase 2 procedural drones & pulses (adapted from Engawa)
│   │   ├── haptics.js            # Phase 2 feature-detected navigator.vibrate()
│   │   └── wakeLock.js           # Phase 3 feature-detected Screen Wake Lock
│   └── views/
│       ├── AnchorView.vue        # Home: breath anchor, stone, "Need a person?" link
│       ├── GroundView.vue        # Phase 2: single-card sensory grounding flow
│       ├── StonesView.vue        # Personal Anchor Stones manager & backup
│       ├── SupportView.vue       # Crisis & human support directory
│       └── AboutView.vue         # Philosophy, privacy, "not a medical tool", shared origin
├── tests/
│   ├── isolation.test.js         # clear-all leaves Engawa & Tsugite data intact
│   ├── exporter.test.js          # backup/import round trip, migrations, newer-version refusal
│   ├── breath.test.js            # cadence phases and timing without drift
│   ├── csp.test.js               # built index.html has connect-src 'self'; no non-relative URLs in workers
│   └── tsugite-contract.test.js  # Phase 3: exported fragment shape
├── scripts/
│   ├── sync-support.js           # copy support.json from Engawa (§2.3)
│   ├── locale-pages.js           # ./ja/, ./id/ pages, hreflang, sitemap, crawler intro (§2.4)
│   └── validate-data.js          # JSON schema, support.json parity, font-subset coverage
└── .github/workflows/
    ├── validate.yml
    └── deploy.yml
```

---

## 6. Privacy, Security & Solo-Maintainer Safety

* **Zero visitor connections:** like *Engawa* and *Tsugite*, *Ishizue* has no accounts, no public feeds, no analytics and no peer-to-peer communication.
* **Immutable strict CSP:** `connect-src 'self'` is set at build time and never loosened. Because *Ishizue* uses no AI models or external media, no third-party request ever occurs. Links to support services in `support.json` are ordinary navigations opened by the visitor, not requests made by the app. GitHub Pages sends no CSP header, so the service worker is held to same-origin URLs by review and by `csp.test.js`.
* **Good neighbor on a shared origin:** strictly scoped to the `ishizue` database, `ishizue:` keys and `ishizue-` caches, verified by isolation tests in all three repositories (§2.2).
* **Shared visual language:** the *washi* (`#F7F4EB`) and *sumi* (`#1A1B1E`) palette, subsetted *Shippori Mincho*, WCAG 2.2 AA contrast and `prefers-reduced-motion` support, so the three apps feel like rooms built by the same carpenter. Ishizue's own mark and moss accent are set out in [BRAND.md](BRAND.md).
* **Careful wording:** no health claims in the interface (§1.2); support resources are verified upstream in Engawa (§2.3).

---

## 7. Implementation Roadmap & Exit Criteria

1. **Phase 1: The Immediate Anchor.** Focal anchor view with the support link, three cadences with drift-free timing, curated anchors (`anchors.json`), Personal Stones in `ishizue` IndexedDB, versioned JSON export/import, synced `support.json`, `en`/`ja`/`id` localization, offline PWA.
   * *Exit criteria:* zero external network requests; works offline after the first load; `prefers-reduced-motion` and screen-reader announcements (all three `announce` modes) verified; `isolation.test.js` proves clearing *Ishizue* leaves *Engawa* and *Tsugite* data untouched; Engawa's and Tsugite's isolation tests seed `ishizue` data; `support.json` parity check passes in CI; the "Need a person?" link is reachable in one tap from the Anchor screen and by keyboard.
2. **Phase 2: Sensory Grounding & Tactile Audio.** Single-card 3-2-1 grounding flow (`grounding-steps.json`), procedural audio (`audio.js`), opt-in haptics (`haptics.js`).
   * *Exit criteria:* audio is off by default, starts only on a user gesture, fades in and out smoothly and stays in step with the breath; haptics are hidden with an explanation on browsers without the Vibration API (including Safari on iOS) and never throw.
3. **Phase 3: Pocket Mode & Suite Interoperability.** One-handed Pocket Mode with Screen Wake Lock, and the Tsugite fragment export.
   * *Exit criteria:* Pocket Mode passes mobile-viewport touch-target checks (≥ 48 × 48 CSS px, controls in the lower half); wake lock is released when a session ends; `docs/TSUGITE_CONTRACT.md` exists in both repositories, `tsugite-contract.test.js` passes here, and an exported stone imports cleanly into *Tsugite* as a scrap (`kind: "ishizue"`) with `source.type: "ishizue"`.

---

## Appendix A: Changes from v1.0

* **Clear scope beside Engawa (§1.3).** Engawa's tea house already offers shared, clock-synced breathing (4–2–6). *Ishizue* is defined as the private, on-demand, acute-moment counterpart; breath timing and audio are copied from Engawa rather than written again.
* **Inspiration made specific (§1.1, §1.2).** The general reference to *sakinah* now rests on *ngeli ning ora keli* and Sunan Kalijaga's *tapa ngeli*, described as tradition, as Tsugite does with *soko tatal*.
* **No health claims in the app (§1.2).** Phrases such as "rapid down-regulation" and "coherence" are removed from in-app copy; the About page states *Ishizue* is not a medical tool.
* **Cadence renamed and defaults made gentler (§3.3, §4.1).** `physiological` became `extended-exhale` (the 4–6 pattern is not the "physiological sigh"); it is the default, and box breathing explains that holds can be skipped.
* **Support link on the home screen (§4.1).** The link to human help moved from navigation only to the Anchor screen itself.
* **One source of truth for `support.json` (§2.3).** Engawa's file is canonical; a sync script and a CI parity check prevent drift.
* **Drift-free timing (§4.1).** Phases come from the audio clock or `performance.now()`, never from accumulated timer ticks, so throttled background timers do not change the rhythm.
* **Less tiring screen-reader announcements (§3.3, §4.1).** A new `ishizue:announce` setting; the default announces every phase only for the first cycles.
* **Honest platform limits (§1.4, §4.2, §4.3).** Vibration is unavailable on iOS Safari and while the screen is off; Pocket Mode uses Screen Wake Lock where supported and says so where not. Audio is silent by default and has a volume control.
* **Theme follows the system (§3.3).** v1.0's "sumi in dim environments" was dropped: browsers cannot sense ambient light.
* **"Offline from the first visit" corrected (§1.4, §7)** to "offline after the first visit".
* **Isolation tests in all three repositories (§2.2).** Each app's clear-all test seeds data for both neighbors; Engawa and Tsugite need small follow-up changes.
* **Tsugite contract (§3.4, §4.3).** The Phase 3 export is a separate, documented format with a contract test here and a matching importer change in Tsugite, which today accepts only Tsugite backups and Engawa exports.
* **Section references fixed.** v1.0 pointed to "§2.3" for shared-origin rules, which were in §2.2.
* **Repository structure updated (§5)** with `breath.js`, `clear.js`, `wakeLock.js`, `sync-support.js`, `csp.test.js`, `breath.test.js`, `tsugite-contract.test.js` and `docs/TSUGITE_CONTRACT.md`.
