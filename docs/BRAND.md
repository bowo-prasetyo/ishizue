# Ishizue Brand Identity

How Ishizue looks, and why. This complements [DESIGN.md §6](DESIGN.md) ("Shared visual language") and the brand guides of its siblings, [Engawa](https://github.com/bowo-prasetyo/engawa/blob/main/docs/BRAND.md) and [Tsugite](https://github.com/bowo-prasetyo/tsugite/blob/main/docs/BRAND.md).

<p>
  <img src="brand/lockup.svg" alt="Ishizue 礎: the mark beside the wordmark" width="265" height="64" />
  &nbsp;
  <img src="../public/icon.svg" alt="The Ishizue icon tile" width="64" height="64" />
</p>

## 1. What the brand has to say

Ishizue is the stone you set your weight on when everything above ground is swaying: a crowded train, the minute before a hard conversation, a sudden wave of too much. Engawa is the veranda to **rest**, Tsugite the bench to **gather and bind**; Ishizue is the foundation to **stand**. Its identity has three jobs:

* **Be the house's third room.** Same paper and ink, same Mincho type, same pace and the same rules as Engawa and Tsugite: no counts, no badges, nothing that pulls people back. Side by side, the three icons read as one family: a light timber structure on a dark tile, with one colour that is the room's own (Engawa's lantern amber, Tsugite's kintsugi gold, Ishizue's moss).
* **Be still at a glance.** Ishizue is opened in a hurry, often by someone already overwhelmed. The mark is heavy at the bottom, symmetrical in weight, and has nothing that looks like motion, alerts or progress. It should calm before it is understood.
* **Say *ngeli ning ora keli*.** "Drift with the current, but do not be swept away": the Javanese saying tradition links to Sunan Kalijaga's *tapa ngeli* (DESIGN.md §1.1). The world keeps moving around the stone; the stone stays.

And the rules all three apps keep:

* **Universal, and nobody else's symbol.** Japanese architecture and a Javanese saying, but no religious or national emblem: no circles or discs (nothing that reads as a rising sun or a flag), no gates, no crosses (the pillar never meets a horizontal beam), no script used as an emblem. The mark is a piece of a building.
* **Honest.** Nothing suggests other people, activity or a cure. The stone does not glow or pulse.

## 2. The mark

<p>
  <img src="brand/mark.svg" alt="The Ishizue mark, for light grounds" width="96" height="96" />
  &nbsp;
  <img src="brand/mark-reversed.svg" alt="The Ishizue mark, for dark grounds" width="96" height="96" style="background:#1a1b1e" />
</p>

A timber pillar resting on a moss-covered foundation stone, with the current parting on either side of it.

| Element | What it is | What it stands for |
|---|---|---|
| The pillar | A *hashira* (柱), a house's main post | The visitor, upright, carrying the day's weight |
| The stone | The *ishizue* (礎) itself: a broad natural stone (*jinenseki*) with a dressed, flat top where the pillar stands | Solid ground, one point of contact that does not move |
| The gap between them | The pillar **rests** on the stone; it is not sunk into the earth | The traditional reason the house survives a quake: it may sway, and it does not snap. Steadiness is not rigidity |
| The moss | The stone is drawn entirely in moss: *koke* (苔) only grows on a stone left undisturbed for years | Quiet, earned stillness; and the garden's moss from Engawa, now carrying weight |
| The parted line beneath | The current, broken where the stone sits | *Ngeli ning ora keli*: the water passes, the stone stays |

The stone is deliberately the largest shape. The app is named after the foundation, not the building, and a mark heavy at the base looks settled even at a glance.

### Construction

Drawn on a 64-unit grid. The sources are `public/icon.svg` (the tile), `public/favicon.svg` (the small-size tile), `docs/brand/mark.svg` and `mark-reversed.svg`, [`BrandMark.vue`](../src/components/BrandMark.vue) for the app header and the focal stone in [`AnchorView.vue`](../src/views/AnchorView.vue); all use the same numbers.

* Pillar: 16 × 29 at (24, 4), corner radius 1.
* Stone: `M21 35 H43 L51 38.5 L56 47 L53 54 H11 L7.5 46.5 L12.5 38.5 Z`. The flat top (22 units) is wider than the pillar, as a dressed seat is; the facets below are slightly uneven, as a natural stone is.
* Gap between pillar and stone: 2 units, always open, so the ground shows through.
* Current: `M2 59 H21 M43 59 H62`, 3 units wide with round caps. The break (21 to 43) matches the stone's flat top.
* Only straight edges: no circles or curves anywhere but the line caps.

### Using the mark

* **Clear space:** at least the pillar's width (16 units) on every side.
* **Smallest size:** 24 px for the full mark. From 16 to 23 px use the small-size tile (`public/favicon.svg`), which leaves out the current and draws the pillar and stone 12 % larger.
* **Colours:** on light grounds, pillar and current in ink (Sumi or the text colour) and the stone in Koke; on dark grounds, pillar and current in Kinari and the stone in night Koke `#A3B585`. The stone is always moss. Never recolour it, close the gap, add a beam across the pillar, mirror, rotate, outline or add shadows.
* **With the name:** 礎 (Shippori Mincho SemiBold) then *Ishizue* (Regular, muted, tracked 0.08 em) to the right, as in the app header and `docs/brand/lockup.svg`. In Japanese the Latin name may be left out.

## 3. Colour

<img src="brand/palette.svg" alt="The palette: Washi, Kinari, Sumi, Koke, night Koke, Koke-fuka and Ishi" width="784" height="96" />

**Shared with Engawa and Tsugite:** the grounds and supporting colours, so the three apps are one house.

| Name | Hex | Role |
|---|---|---|
| **Washi** 和紙, paper | `#F7F4EB` | Day ground |
| **Kinari** 生成, unbleached cloth | `#ECE6D6` | Day raised surfaces; night text; pillar and current on dark grounds |
| **Sumi** 墨, ink | `#1A1B1E` | Night ground; pillar and current on light grounds |
| **Bengara** 弁柄, red ochre | `#8A3324` (night `#E59A8A`) | Warnings and destructive actions only |

**Ishizue's own:** the stone and what grows on it.

| Name | Hex | Role |
|---|---|---|
| **Koke** 苔, moss | `#56683A` | Day accent: links, primary buttons, focus ring, form controls, the breathing ring; the stone in the mark on light grounds |
| **Koke, night** | `#A3B585` | Night accent; the stone in the icon and on dark grounds |
| **Koke-fuka** 深苔, deep moss | `#2F3C26` | The icon tile; the installed app's title bar; the social preview's ground |
| **Ishi** 石, stone grey | `#8A8576` (night `#6E6A5F`) | The focal stone on the Anchor screen (a graphic, never text) |

**Why moss.** Engawa's room colour is the lantern, Tsugite's is indigo cloth and gold; both are made by hand. Moss is the one colour in the house that nobody makes: it only arrives on a stone that has stayed put for a long time. That is the feeling Ishizue offers. Koke is also already in the house: Engawa uses it for the garden beyond its veranda, and Tsugite for notices. Ishizue takes the same hex as its accent, so the three apps share one moss, and Ishizue is simply the room where it grows thickest. The moss is muted and grey-yellow, so it never reads as the "go" or "success" green of other interfaces.

**Proportions.** Mostly ground, then text, then a little moss. The breathing ring is the largest moss on any screen, and it is translucent (`--accent-soft`). Koke-fuka appears only in the icon, the installed title bar and the social card, never inside the app, where the grounds stay Washi and Sumi like the siblings'.

### Contrast (WCAG 2.2)

| Pair | Ratio |
|---|---|
| Text `#2B2A27` on Washi | 13.05 |
| Muted `#5F5B52` on Washi / Kinari | 6.15 / 5.43 |
| Koke on Washi / surface `#FBF9F3` / Kinari | 5.56 / 5.80 / 4.90 |
| Washi on a Koke button | 5.56 |
| Bengara on Washi | 7.40 |
| Kinari on Sumi | 13.82 |
| Muted `#B5AD9C` on Sumi | 7.73 |
| Night Koke on Sumi / soft `#24262A` / raised `#2D3035` | 7.79 / 6.86 / 5.99 |
| Sumi on a night-Koke button | 7.79 |
| Kinari / night Koke on Koke-fuka (icon, social card) | 9.39 / 5.29 |
| Ishi on Washi; night Ishi on Sumi (graphics, which need 3 : 1) | 3.35 / 3.19 |

All text pairs meet AA; the night accent meets AAA. Night Koke on Washi (2.0 : 1) is too faint, which is why the mark's stone turns to day Koke on light grounds.

### In code

Named tokens at the top of [`src/styles/sanctuary.css`](../src/styles/sanctuary.css) (`--washi`, `--kinari`, `--sumi`, `--koke`, `--koke-night`, `--koke-fuka`, `--ishi` …); components use only the role tokens, which switch with the theme:

| Role token | Day (`washi`) | Night (`sumi`) |
|---|---|---|
| `--bg` | Washi | Sumi |
| `--text` | `#2B2A27` | Kinari |
| `--accent` | Koke | night Koke |
| `--accent-soft` | Koke at 14 % | night Koke at 14 % |
| `--stone` | Ishi | night Ishi |
| `--selection` | Koke at 24 % | night Koke at 28 % |
| `--danger` | Bengara | `#E59A8A` |

Form controls inherit `accent-color: var(--accent)`, so checkboxes and sliders wear moss instead of the browser's blue. The browser's `theme-color` follows the theme (Washi by day, Sumi by night); the installed app's is Koke-fuka.

## 4. Typography

Shared with Engawa and Tsugite: **Shippori Mincho** (self-hosted subset, SIL OFL 1.1) for the wordmark, headings, the steady line on the Anchor screen and the breath phases; the **system sans** for body text and everything the visitor writes; line height 1.8.

## 5. Icons, favicon and social preview

`npm run icons` renders every PNG and `favicon.ico` from the SVG sources (needs Playwright's Chromium); `npm run lockup` redraws the lockups with the type as outlines (needs `pip install fonttools brotli`).

| File | Use |
|---|---|
| `public/icon.svg` | Scalable app icon: the full mark on a rounded Koke-fuka tile. Green stays distinct beside Engawa's ink-black and Tsugite's indigo tiles. |
| `public/favicon.svg` | The browser tab: the small-size tile, pillar and stone only, drawn larger. |
| `public/favicon.ico`, `favicon-32.png` | 16, 32 and 48 px for browsers and tools that read nothing else. |
| `public/apple-touch-icon.png` | 180 px, full bleed (iOS rounds it). |
| `public/icon-192.png`, `icon-512.png` | Install icons. |
| `public/icon-maskable-512.png` | Android adaptive icon; the mark inside the 80 % safe zone. |
| `docs/brand/mark.svg`, `mark-reversed.svg` | The mark alone, for light and dark grounds. |
| `docs/brand/lockup.svg`, `lockup-reversed.svg` | Mark and wordmark, type as outlines. |
| `docs/brand/palette.svg` | The swatches above. |
| `public/social-preview.png` (from `docs/brand/social-preview.svg`) | The repository's social preview, 1280 × 640. Not precached by the service worker. |

<img src="../public/social-preview.png" alt="Ishizue's social preview: the mark, 礎 Ishizue, and the tagline in English, Japanese and Indonesian on deep moss" width="640" height="320" />

**The social preview** is set on Koke-fuka: Engawa's card is the night, Tsugite's the day, Ishizue's the ground under the garden. It shows the mark (current included), 礎 Ishizue, the subtitle of the page title in English, Japanese and Indonesian (from `src/i18n`), a still moss horizon, and four plain facts, one naming both siblings. Everything sits inside the central 1200 × 628, so crops to 1.91 : 1 lose only ground. GitHub has no API for the repository's social preview: a maintainer uploads `public/social-preview.png` under **Settings → General → Social preview**.

## 6. Voice, briefly

Short, plain and in the present: "Breathe in", "Need a person?", "The ground is still beneath you." Invitations, never instructions with exclamation marks; no counts or streaks; no claims about what an exercise does to the body (DESIGN.md §1.2).
