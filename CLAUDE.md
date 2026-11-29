# Neuro Arcade: notes for working on this project

Offline-first PWA of ten games. Vanilla JavaScript ES modules, no dependencies, no build step beyond a
stamping script. Hosted on GitHub Pages at a subpath, installed to Android from Chrome.

## Commands (Node 20+)
- `node tools/build.mjs` stamps the content hash into `sw.js` and `js/version.js` and rewrites the offline file list. Run after any change.
- `node tools/audit.mjs` security rules: no network APIs, no innerHTML/eval, no external URLs, storage only in `js/store.js`, offline list complete.
- `npm test` engine, storage and simulated offline release tests (node:test).
- Browser checks: Playwright (Python) with Chromium at `/opt/pw-browsers`; serve the folder with any static server.

## Architecture
- `index.html` -> `js/main.js` (router, results screen) -> `js/hub.js` (swipe home screen). Games are listed in `js/registry.js`
  and loaded lazily. Each game exports `mount(root, ctx)` returning `{ destroy, pause, onBack }`.
- Each game is split into a pure engine (`*-core.js`, no DOM, seeded RNG from `rng.js`, fully tested) and a UI file.
- Art is drawn in code and cached: `survivor-art.js` (canvas), `dungeon-art.js` (canvas), `lingo-art.js` (SVG), `art.js` (hub cards).
- DOM is built only with `h()` / `s()` from `js/ui.js` (text via textContent). Styles only via `el.style.setProperty`. The CSP forbids inline scripts and styles.
- Saved data: `js/store.js` only, sanitized on load. Unknown game ids are dropped. Language progress lives in skills `cafe_<lang>` (box per word id, shared by all scenarios).

## Relicbound (game id `relics`)
- `cards-data.js` catalog and campaign (card IDs are permanent save keys; add, never rename), `cards-rules.js` engine, `cards-ai.js` CPU, `cards-profile.js` collection/packs/rewards/migrations, `cards-art.js` SVG art, `cards.js` UI, `cards-core.js` backward-compatible facade (keep V4 exports; `CARDS` = original 32, `ALL` = full catalog).
- Cards are data: add effects with existing `do`/`to` vocabulary; rules text is generated (`rulesText`). A new effect or trigger needs engine support, AI evaluation coverage and tests in `tools/relics-test.mjs`.
- Duel state is JSON with its own RNG (`g.rs`); never call Math.random during a duel. Validate saved duels with `restore()`.
- Saves: V4 fields keep meaning; Act II progress is `unlocked2`; profile mirrored to `relics_ext`. Rewards settle once per duel ID (`settleDuel`).
- Balance: `node tools/relics-sim.mjs [games] [playerTier]`. Browser checks: `tools/browser/`.

## Lingo scenarios (game id `cafe`)
- Data-driven: words in `cafe-data.js` (one bank, three languages), scenarios in `lingo-scenes.js` (word lists, request patterns with English meanings, station names, phrases, look).
- Every request pattern takes its object with an indefinite article, so the stored forms (`one`, `pl`) work in all of them. Add a scenario by adding data; the engine never branches on scenario ids.
- The café keeps the progress key `shifts_<lang>`; other scenarios use `shifts_<lang>_<scene>`.

## Holiday Horde input invariants
- `survivor-input.js` owns pointer state. One listener set on the canvas; blur, visibility change, pause, level-up and run end call `releaseAll`.
- Manual mode: left half = movement stick, right half = hold to fire toward the finger (aim recomputed every step from the latest finger position).
- The UI advances the engine in fixed 1/60 s substeps; fire cooldown carries its remainder, so cadence does not depend on frame rate.
- Milestone rewards: every 5 levels (`MILESTONE_EVERY`), tracked in `milestonesHit` so each fires once; the engine does not step while a choice is pending.


## Release guardrails
See AGENTS.md for the preservation contract. Relicbound is the flagship. Do not remove or rename an existing ID, or erase storage during an update. Before deployment, run `npm run check` and perform the phone acceptance checklist in RELEASE_NOTES.md.

## Start each coding session here
Read `AGENTS.md` in full. Then open `project/START_HERE.md` for the two-agent workflow and ready-to-use prompt, `project/STATE.md` for the active milestone, and `project/ROADMAP.md` for acceptance criteria. Heavy implementation is your role; independent review belongs to Astra. End with the exact changed-file list, baseline/candidate identifiers, actual test output summary, limitations and handoff in the tracker. Do not push a production deployment. If a session ends mid-feature, record the last known working point and unfinished tasks rather than declaring completion. See `project/QUALITY_GATE.md` for manual and automated release gates.
