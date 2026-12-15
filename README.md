# Ishizue 礎

*A pocket anchor for stillness amid chaos.*

<img src="docs/brand/lockup.svg" alt="Ishizue 礎: a timber pillar resting on a moss-covered foundation stone, the current parting around it" width="265" height="64" />

The *ishizue* is the foundation stone set beneath a pillar in a Japanese wooden house. When the earth shakes, the building sways on the stone instead of breaking. Ishizue is a small stone like that: open it on a crowded train, before a hard conversation or in a sudden wave of too much, and the first breath is one tap away.

* **Paced breathing:** a longer out-breath (4 · 6, the default), box (4 · 4 · 4 · 4) or slow wave (5.5 · 5.5), for 30 seconds, a minute or as long as you like.
* **Your own steady words:** write short sentences while things are calm; the one you pin waits on the Anchor screen.
* **Support in one tap:** "Need a person?" is on every screen, with verified helplines for Japan, Indonesia and beyond.
* **Private:** no accounts, no analytics, no tracking. Everything stays in your browser and works offline after the first visit.
* English, 日本語 and Bahasa Indonesia; light and dark; reduced motion; screen-reader cues that do not tire.

Ishizue is a self-guided aid, not a medical or crisis service.

## A sanctuary of three rooms

Ishizue is the third sibling of [Engawa](https://github.com/bowo-prasetyo/engawa) (縁側, the veranda, for unhurried evening rest) and [Tsugite](https://github.com/bowo-prasetyo/tsugite) (継手, the joinery, for binding everyday fragments into something whole). All three draw on the Wali Songo's quiet tradition and on Japanese architecture. Ishizue's inspiration is the Javanese saying *ngeli ning ora keli*, "drift with the current, but do not be swept away", which tradition links to Sunan Kalijaga's *tapa ngeli*. The three apps share a web address but never each other's data.

## Documents

* [Design document](docs/DESIGN.md): architecture, data model and phased plan
* [Phase 1](docs/PHASE1.md): the Anchor, Personal Stones and support, and how each exit criterion is checked
* [Phase 2](docs/PHASE2.md): the grounding flow, procedural sound and vibration
* [Phase 3](docs/PHASE3.md): Pocket Mode, keeping the screen awake, and stones for Tsugite
* [Tsugite contract](docs/TSUGITE_CONTRACT.md): the file Ishizue gives Tsugite
* [Brand identity](docs/BRAND.md): the mark, colour, type and icons, and why

## Development

```bash
npm install
npm run dev
```

```bash
npm run check
```

`npm run check` validates the data files, runs the tests and builds. Helplines are maintained in Engawa; `npm run sync:support` copies them here and `npm run validate:upstream` checks the copy. See [docs/PHASE1.md §8](docs/PHASE1.md#8-commands) for the other scripts.

## License

[MPL-2.0](LICENSE). Shippori Mincho is used under the [SIL Open Font License](src/assets/fonts/OFL.txt).
