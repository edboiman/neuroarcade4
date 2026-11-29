# Implementation history (append-only)

## 2026-11-29 — V4 restoration baseline
Source: `neuro-arcade-v4-restoration.zip`, runtime `ef7691c7d2`. Earlier archives had five identical game modules. Added Relicbound, Dominion, Classic Blocks, Orbit Cup, Mind Vault; retained original five; upgraded Holiday Horde with Blood Moon. Reworked offline release caching and save compatibility. Original report: 70 automated tests passed; browser/phone not verified. See root RELEASE_NOTES.md for details.

## 2026-11-29 — developer handoff package
Scope: documentation and regression guard only, no gameplay change. Extended AGENTS.md, CLAUDE.md, README.md; added project/ tracking files; updated tools/files.mjs to exclude developer docs; added tools/contract-test.mjs and included it in package.json. No production deployment or independent review. Validation: `npm run check` on Node 22.16.0 passed (72/72 tests, 0 failures); audit passed, 55 offline files, runtime version `ef7691c7d2` unchanged. No real browser or phone test performed.

## 2026-11-29 — Claude: P0 offline/update hardening + Relicbound R1 (with R2/R3/R4 slices)
- **Agent / branch:** Claude (implementation). Branch `feature/p0-r1-relicbound`. Not reviewed, not deployed.
- **Baseline:** `5a7ea762-neuro-arcade-v4-claude-astra-handoff.zip` SHA-256 `ac1ea6a679ec5fc4c75f6fe4501c87437a85eec033192ab53bb803d48bccc858`, extracted unmodified as local commit `526a429`; runtime `ef7691c7d2`, 55 offline files. Baseline `npm run check`: 72/72 PASS (Node v22.23.5); baseline browser smoke: all ten games open online and offline.
- **Candidate:** tip of `feature/p0-r1-relicbound` (last runtime code commit `fde7604`; later commits are documentation and developer tools only). Runtime version `3ee7ecdbf2`, 61 offline files. The exact candidate commit hash and ZIP digest are given in the handoff message, because a commit cannot contain its own hash.
- **Scope (owner request):** verify the project, address P0, then prioritize Relicbound (Hearthstone-style combat, Pokémon-TCG-style collecting, increasingly hard CPU rivals). Preserve all games, saves and offline play; no deployment.

### P0 findings and fixes
1. **Mixed-release promotion (fixed).** `sw.js` validated only `js/version.js` content, so during a CDN propagation window it could stage a new `version.js` with stale copies of other modules and promote them as one release. Now `tools/build.mjs` records a SHA-256 for every offline file in `sw.js` (`DIGESTS` block) and the worker refuses to promote or refill from any file whose bytes differ. Text assets are digested with CRLF folded to LF (`tools/files.mjs normalizeBytes`, mirrored in `sw.js norm`), and `.gitattributes` pins LF. Regression tests in `tools/offline-test.mjs` fail on the V4 worker and pass on the candidate.
2. **Missed update notice (fixed for future updates).** V4 `main.js` only listened for `updatefound` after `register()` resolved, so an update the browser had already started installing during navigation was never announced and Settings never showed "Restart". Reproduced in Chromium with the V4 build. `registerSW` now tracks an already-installing or waiting worker and `updateReady()` is computed live. Because the V4 page code runs during this particular upgrade, the owner may need to fully close and reopen the app once (documented in RELEASE_NOTES).
3. **Stale page could mix releases (fixed).** If another window activated an update, an open page would lazy-load modules from the new release into its old module graph. The shell now reloads on the next navigation after a controller change (first install excluded).
4. **No recovery from a failed screen (fixed).** The fatal screen gained "Reload app".
The owner's earlier phone error was not reproduced here; findings 1–2 are plausible contributors but this is not proven.

### Relicbound changes
- Split into `cards-data.js` (catalog, keywords, triggers, hero powers, campaign), `cards-rules.js` (engine, targeting, save/resume validation, generated rules text), `cards-ai.js` (CPU), `cards-profile.js` (collection, packs, rewards, migrations), `cards-art.js` (procedural SVG art), `cards.js` (UI) and `cards-core.js` (backward-compatible facade). New stylesheet `css/relics.css` (linked from `index.html`).
- Engine: effects `damage/heal/draw/summon/buff/armor/destroy/grant/ramp` with selectors; triggers Arrival, Farewell (chained death processing, uid order, bounded), Dusk, Dawn, Spellbound, Rally; keywords Taunt, Charge, Rush, Ward, Drain, Venom; armor; Spellpower; hero powers; mulligan; concede; hand/board/mana limits and fatigue unchanged. All randomness after setup comes from `g.rs` in the duel state, so duels are deterministic and resume exactly.
- CPU: tiers Novice → Sovereign; bounded lethal DFS with an optimistic damage bound; evaluation with trades, card advantage, mana and threat terms; two-step beam look-ahead for tiers 2–4; per-turn action cap 40; look-ahead perturbs the RNG so it cannot peek at real random outcomes.
- Content: 103 collectible cards (32 V4 cards unchanged in ID, order, stats and legacy fields; 71 new across Ember, Frost, Grove, Storm, Radiant, Umbral), 6 tokens, 10 hero powers (4 player, 6 rival), Act I bosses keep names/HP/rewards/decks but gain AI tiers and (except Iris) hero powers; Act II adds six realms with exclusive legendary relics.
- Progression: packs (5 cards: 3 common slots, 1 rare+, 1 wild; duplicate protection; extra copies → gold; ~1/12 foil), 2 welcome packs on migration, first clear +1 pack (Act II +2), every 3rd win +1 pack, buy packs for 100 gold, crafting unchanged (Act II relics craftable after their clear), hero powers unlock at 2/3/5 clears.
- Saves: V4 fields keep meaning; Act II progress is a separate `unlocked2`; new fields additive (`v, rev, unlocked2, losses, packs, opened, seed, foil, seen, power, duelSeq, claimed, duel`). The profile is mirrored to `neuroarcade.v1.save.relics_ext`; `mergeSaves` restores new progress after a V4 build rewrites the main key during a rollback. A duel ID is recorded before rewards (`settleDuel`), so a reward cannot be credited twice. `store.js` exports the merged profile, writes both keys on import and erases both on reset.
- UI: campaign with realm detail (AI tier, hero power, rewards), resume banner, deck tab (curve, hero power picker, auto-complete), collection filters by ownership/aspect/rarity/type with NEW and foil markers, inspector with craft/deck controls, pack opening reveal, duel board with targeting highlights, readiness glow, inspector strip, log, floaters and animations (Reduce motion respected), mulligan sheet, Save and leave / Concede, rival speed option.

### Files changed (vs baseline)
Added: `.gitattributes`, `css/relics.css`, `js/games/cards-ai.js`, `js/games/cards-art.js`, `js/games/cards-data.js`, `js/games/cards-profile.js`, `js/games/cards-rules.js`, `tools/relics-test.mjs`, `tools/relics-sim.mjs`, `tools/browser/*` (4 Playwright scripts + README).
Modified: `index.html` (stylesheet link), `js/games/cards-core.js`, `js/games/cards.js`, `js/main.js`, `js/registry.js` (Relicbound blurb), `js/store.js`, `js/version.js` (generated), `sw.js`, `tools/build.mjs`, `tools/files.mjs`, `tools/offline-test.mjs` (crypto passed to the VM; 4 tests added), `tools/contract-test.mjs` (1 test added), `package.json` (test list, version 4.1.0), docs (`README.md`, `RELEASE_NOTES.md`, `CLAUDE.md`, `project/*`).
No game, mode, registry ID, storage key or existing test was removed. No existing test assertion was changed.

### Tests and evidence (actual runs in this session)
- `npm run check`: build OK, audit OK (62 shipped files), **99/99 tests PASS**, Node v22.23.5.
- New offline tests: digest coverage; half-propagated deploy refused (3 files); stale file cannot refill an evicted file; CRLF-served text still validates. The two half-propagation tests FAIL on the V4 worker (verified in a clean baseline worktree).
- New Relicbound tests (22): V4 card table unchanged; catalog integrity; keywords; triggers and ordering; spellpower and hero power; mulligan; deterministic resume; hostile restore; lethal search incl. Taunt; defensive play; all tiers terminate on all realms; tier separation (Sovereign ≥70% vs Novice); seeded balance guard; decision time; V4 migration; rollback against verbatim V4 `profile()`; rewards and Act II gating; exactly-once settlement; packs; sanitizer/autoFill; backup export/import/erase.
- Balance simulation `node tools/relics-sim.mjs 40 2` (reference player = Tactician CPU; win% by realm 1–12): starter 100/90/60/63/50/8/65/23/18/13/0/10; mid-collection 100/85/75/95/43/45/85/53/20/33/18/35; late-collection 98/100/95/98/60/63/98/63/45/50/53/33. CPU decision avg 0.06 ms, worst 23 ms (desktop Node).
- Browser (headless Chromium `chromium-1243`, Playwright, localhost, 390x844 and 360x640, CSP bypassed only for the harness):
  - `tools/browser/p0_smoke.py`: all ten games open and return to hub online and after an offline cold relaunch; Settings "Offline: ready (61 files)"; 0 console errors.
  - `tools/browser/relic_e2e.py`: welcome packs opened and revealed, collection/inspector, deck auto-complete, realm, mulligan, a full duel won through taps only, Save and leave → page reload → resumed at the same round, reward credited once (unchanged after reload), mirror in sync; 0 console errors.
  - `tools/browser/relic_edges.py`: reload during the rival turn resumes and hands back the turn; back gesture opens the leave menu; concede counts a loss and clears the duel; Finish session reaches the app results screen and records the session; 0 console errors.
  - `tools/browser/upgrade_test.py` (from a clean V4 worktree, final run on runtime `3ee7ecdbf2`): V4 `ef7691c7d2` installed (55 files) with seeded V4 saves (Relicbound 3 realms/400 gold/5 wins/custom deck, a Lingo skill, sessions) → candidate deployed on the same origin → update downloaded; the V4 page did not show Restart (finding 2) → full close and reopen activated `3ee7ecdbf2` (61 files); main record (sessions, skills, settings) unchanged; Relicbound save migrated (`v` 2, 3 realms, 400 gold, 5 wins, same deck and cards, +2 packs, mirror written); offline cold start OK; half-propagated next deploy refused (no waiting worker) and `3ee7ecdbf2` still worked offline (Mind Vault opened); completing the deploy delivered `2884df0333` with Relicbound progress intact; 0 console errors.
  - `tools/browser/update_restart.py` (final run): with the candidate open, a new release was announced by toast, Settings showed "Update ready", Restart landed on `2884df0333` with 61 files; 0 errors.
  - Final runs of `p0_smoke.py`, `relic_e2e.py` and `relic_edges.py` were on runtime `3ee7ecdbf2`.
- Physical phone / installed PWA / GitHub Pages: **NOT RUN.**

### Known limitations / open items
- Balance is simulated only; human playtesting needed. Realm 9 (Frost) is relatively hard; Act I rivals are tougher than in V4.
- CPU look-ahead knows its own deck order for draws (it does not read the player's hand); it does not model the opponent's next turn beyond a threat heuristic.
- Art is procedural SVG (original), not painted illustrations. One deck slot. No positional minion placement, Freeze, Stealth or Discover.
- Importing an old V4 backup again grants the two welcome packs again (single-player, minor).
- During a rollback to V4, a V4 export will not contain new data (the mirror key still holds it locally).
- "Back to campaign" does not record a Progress session; "Finish session" does (same as V4 behaviour of recording only through the results screen).

### Next action / reviewer handoff
Astra: review per `ASTRA_REVIEW.md` against the baseline ZIP; reproduce with `npm run check`, `node tools/relics-sim.mjs`, and `tools/browser/*.py`. Owner: phone acceptance and approval of D009 before any deployment.

## Template for next entry
- Date / issue / agent:
- Baseline and candidate commit or ZIP digest / runtime version:
- User-requested scope and decisions:
- Implemented changes and exact affected files:
- Added/changed assets and storage migration details:
- Actual tests and manual checks, evidence, omissions:
- Known limitations / open findings:
- Next action / reviewer handoff:

## 2026-11-29 · Review repairs on fix/review-4.1

Candidate `99acace` → repair `5e48c93`, runtime `90c9d5c006`. No games added or removed. Runtime changes cover js/store.js, js/settings.js, js/main.js, js/games/cards.js, js/games/cards-profile.js, js/games/cards-ai.js, css/relics.css and generated sw.js/js/version.js. Tests changed in tools/test.mjs, tools/offline-test.mjs, tools/relics-test.mjs, tools/storage-fixture.mjs and the five tools/browser Python checks. The new review, current state and release notes describe the evidence and outstanding release gates.
