## 4.6 RC1 · Lantern Reef and Relic Conclave

Based on 4.5. Lantern Reef replaces the farm. Relicbound has 208 cards and a separate offline auto-battler. Orbit Cup shows a short launch line from the first attempt. Holiday Horde updates movement response, stride timing and crypt art. Tycoon Row adds illustrated deeds and a new Midnight Atlas skyline.

## 4.5 RC1 — November 30, 2026

Validation: 127 automated tests passed. In Chromium at 360 × 640, a duel opened with labeled mana. Event Horizon, Mirror Maze, Gravity Lens and Singularity each passed three consecutive misses, guide toggle, adjustment and successful relaunch through the game UI. Installed phone upgrade and live GitHub deployment are pending.

Built from 4.4 RC1. Alderbrook Farm replaces Gloop Ranch. The farm saves crop deadlines, market inventory, irrigation and daily trivia rewards. Retired game IDs remain reserved.

Orbit Cup unlocks its optional trajectory guide after three misses per level. Retry controls retain the last settings. Relicbound adds twenty Wayfarers, pack-history sorting, mana labels and an in-duel ability reader. Holiday Horde adds faster manual fire, thumb-relative steering and a new Blood Moon sprite atlas. Tycoon Row adds Great Lakes, Mediterranean and Midnight Atlas boards and additional rival dialogue.

## 4.4.0-rc.1 review · runtime ce39253036

The 4.3 input ZIP has SHA-256 f989cb957295ee0fac779feddc16bcad5eb1fbb1a4e0083245a223e31a0957b1. Baseline passed 132 tests. Registry, card catalog, campaign rules and stable save keys were preserved. The ranch restoration fix rejects inherited object keys when validating saved entities. Its regression test adds one case.

| Check | Evidence |
|---|---|
| Build and runtime audit | 89 offline files, 5,563,674 bytes before transport compression. Audit includes the generated worker as the 90th shipped file. |
| Rule and persistence suite | See tools/browser/evidence/check.txt for individual checks, including reward credit, old saves, AI, cold cache, mismatched deployments and cache repair. |
| Desktop CPU benchmark | Two seeds per opponent across 30 opponents for each of three decks. 13,849 decisions, mean 0.29 ms, max 47.3 ms. This small simulation exercises rules and CPU cost, and does not establish game balance or phone performance. |
| Browser review | Fourteen views at 360 × 640, including the library, card collection, deck, duel, each other game, Settings and Progress. Compared against the supplied 4.3 build. |
| Follow-up | The first deck screenshot put six hero powers above the cards. The revised editor collapses these into an accessible disclosure and shows portraits beside deck entries. A syntax error introduced during this pass was corrected and the deck and duel reopened. |
| Browser timing and offline limits | The embedded browser delivered animation callbacks about once per second in the deck and duel probe and had no active service-worker controller. Its timing cannot predict handset frame rates. Offline verification here covers the automated worker suite. |
| Release status | Candidate for phone acceptance. Physical-device touch, long-session frame pacing, installed-PWA upgrade and cold airplane-mode launch still require verification. A screen capture records entry into a game and does not establish that every game was played to completion. |

To stage the app, extract the ZIP and serve the directory containing index.html over HTTPS. Localhost also supports preview. Use the same origin and path for an existing install. The generated sw.js and js/version.js must be deployed with the matching runtime files. Use npm run check after edits. Current screenshots and automated output are under tools/browser/evidence.

# Independent review history (append-only)

## Baseline status — 2026-11-29
Astra has not reviewed this package. No review verdict or production approval exists. Actual phone verification remains outstanding. The packaging agent's automated test results are implementation evidence, not independent review.

## Template for each review
- Reviewer / date:
- Baseline commit or ZIP digest:
- Candidate commit or ZIP digest / runtime version:
- Scope and files inspected:
- Commands run / evidence / test environment:
- Browser / device checks (or NOT RUN):
- Findings (use IDs and severity per ASTRA_REVIEW.md):
- Unverified claims and remaining risks:
- Verdict: APPROVE FOR OWNER TEST / CHANGES REQUIRED / BLOCKED
- Fix commit and re-review result (append when available):
- Owner acceptance / release decision (owner only):

## 2026-11-29 · Independent review of Neuro Arcade 4.1

**Verdict — CHANGES REQUIRED.** Two open Critical findings allow a collection or earned progress to be overwritten. A fresh-install window can also miss a later worker replacement. Return this revision to Claude for fixes before owner acceptance.

| Reviewed input | Identity |
|---|---|
| V4 baseline from the supplied Git bundle | `526a429f342ac6c2781f0816ee3655ef145b5fdc` · runtime `ef7691c7d2` |
| 4.1 candidate from the same bundle | `99acace337dff09369b34397559a1be737c2a740` · runtime `3ee7ecdbf2` |
| Candidate ZIP SHA-256 | `e76c32711e3cdbaac372791d48db6226692735effdbb3e4be2b12771d10f8525` |

The extracted ZIP matched the candidate checkout file for file. The ZIP, patch and bundle hashes matched the handoff. The patch passed `git apply --check` against V4. This comparison uses the local baseline in the bundle. The production repository and installed phone version were unavailable.

### Open findings by severity

All findings below are open against `99acace`. No resolution commit or owner deferral has been recorded. Paths and lines refer to the candidate unless marked V4. Use disposable profiles for the reproductions.

**F-001 · Critical · A stale window overwrites a newer collection or duel.** `js/games/cards.js:39`, `js/games/cards.js:66`, `js/store.js:213`. Open Relicbound in two windows before either changes the collection. Open a pack in A, then edit the deck in B and relaunch. In a two-store reproduction sharing one storage backend, B reset the opened count from one to zero and replaced the new collection with its old snapshot. Both keys received the stale write. The same write path handles duel settlement, and incrementing a tab-local revision cannot detect a conflict. Serialize profile mutations against the latest durable revision or enforce one active writer with safe takeover. Test two windows opening packs, editing decks and pausing an old duel after the other window wins. Assert the final state after a fresh load.

**F-002 · Critical · A malformed backup silently replaces a valid collection.** `js/store.js:236`, `js/games/cards-profile.js:35`. Starting from 400 gold, export a backup, replace only `saves.relics` with an empty array, and import. The actual import function returned success and persisted a starter profile with zero gold. Both copies of the previous collection are overwritten. The envelope also accepts truthy non-record values for `data`. Validate the backup structure before changing any record. Preserve support for valid V4 saves and genuinely absent legacy card data. Test malformed and unsupported records by comparing all original keys byte for byte after rejection. This permissive import pattern was already present in V4 and still fails the candidate preservation gate.

**F-003 · High · Backup restore can report success after storage rejects the collection.** `js/store.js:205`, `js/store.js:241`, `js/store.js:244`. In a storage fixture, allow writes to the main settings record and reject writes to game keys, as can happen near quota. Import a 400-gold profile over a zero-gold profile. Import returned success, the in-memory balance was 400 and the persistence warning flag was false. A fresh store loaded zero. Stage and validate the operation, handle each durable write, and recover the prior coherent state on partial failure. Test failure at each write, inspect the displayed outcome, then reopen. Also surface failure to maintain the rollback mirror during ordinary play at `cards.js:70`.

**F-004 · High · First-install windows can still mix releases.** `js/main.js:225`, `js/main.js:39`. Open A on a fresh origin and leave it open after the worker claims it. Install the following release and choose Restart in B. Navigate A to a previously unopened game. A captures the initial false value of `hadController` forever. Running the candidate registration handler against this event sequence left `staleShell` false after both the first claim and the replacement. The next lazy import may therefore fetch new code into the old shell. Track controller identity across events, including the first claim. Add a two-window browser test that keeps the original document alive and verifies the actual shell and loaded game versions after navigation.

**F-005 · High · V4 Erase is undone by the rollback mirror.** `js/games/cards-profile.js:77`, V4 `js/store.js:241`. Save 400 gold in 4.1, roll back, use V4's Erase, then reopen 4.1. Running the actual V4 reset followed by a cold candidate read restored all 400 gold from the orphaned mirror. This violates an explicit erase and can bring back the previous player's collection. Define when mirror-only recovery is authorized. Honor a V4 reset when both the V4 main record and game record are absent, or require explicit recovery when the intent is ambiguous. Test rollback/erase/re-upgrade separately from ordinary rollback.

**F-006 · High · Rollback discards Astral cards from the active deck.** `js/games/cards-profile.js:83`, V4 `js/games/cards-core.js:37`. Put one owned Astral card into a valid 20-card deck, replacing one starter card. Let V4 read the profile and save an unrelated change, such as crafting. In the V4-to-candidate round trip, ownership survived but the deck returned with 19 cards, preventing a battle. The intact mirrored deck is available. Compare the V4 deck with the V4 projection of the mirrored deck. Restore the full deck when that projection is unchanged, and define how deliberate V4 deck edits are reconciled. Test both cases, including card order.

**F-007 · Medium · Concede on the realm page opens an invisible confirmation.** `js/games/cards.js:131`, `js/games/cards.js:143`, `js/games/cards.js:354`. Save and leave a duel, open a realm, then select **Concede it**. The mounted UI produced zero visible dialogs. Back consumed the hidden overlay and left the realm on screen. The duel menu provides a working alternative. Render the confirmation in the realm view or share a dialog host across views. Test confirm, cancel and Back from both entry points, including a single loss credit.

**F-008 · Medium · Selecting a card replaces its scroll container.** `js/games/cards.js:395`, `js/games/cards.js:542`, `js/games/cards.js:552`, `js/ui.js:48`. With a crowded hand on a narrow screen, scroll right and select the last card. The selection handler rebuilds the whole table, including the hand and both board rows. The old scroll containers and focused card are discarded. The collection inspector similarly rebuilds the full filtered grid at `cards.js:194`. Preserve scroll and focus across updates, or update the affected nodes in place. Assert horizontal offsets and focus after selecting, targeting and cancelling at 360×640 with a full hand and boards. The node replacement is confirmed in code. Finger feel and frame times require a device.

**F-009 · Medium · The lethal-search damage bound excludes guaranteed draw lines.** `js/games/cards-ai.js:67`, `js/games/cards-ai.js:101`. Give the acting side 10 mana, no board, Tempest Scholar as its only hand card and Solar Spear as its only deck card. Set the opposing hero to 5 HP and zero armor. With 5,000 nodes available, `findLethal` returned null. Playing Scholar and then the drawn Spear at the hero won immediately in the same fixture. The pruning bound counts damage in hand and on board. Make the bound conservative for draws or explicitly leave uncertain draw outcomes to the heuristic. Test this known last-card case without giving the CPU privileged knowledge of shuffled cards. The general move chooser can still find a win after the search misses one.

**F-010 · Medium · Browser checks print failed outcomes without failing the run.** `tools/browser/p0_smoke.py:44`, `tools/browser/relic_e2e.py:106`, `tools/browser/update_restart.py:37`. Inspect the smoke loop for a rendered fatal screen. It records the flag, attempts recovery and prints JSON without asserting all ten games succeeded. The duel script prints the post-reload balance without asserting equality. Restart prints the observed and expected versions. A completed command can therefore hide a regression. Keep diagnostic output, add failing assertions for each promised outcome, and make the small-screen screenshot path at `tools/browser/relic_edges.py:19` configurable. Verify each script fails against a deliberately incorrect expected result.

### Independent verification

| Check | Result and scope |
|---|---|
| Baseline and candidate `npm run check`, Node v24.22.3 | V4 passed 72/72 with 55 offline files. Candidate passed 99/99 with 61 offline files. Both audits passed. Candidate rebuilt without generated-file drift. |
| Game preservation | No files deleted in the diff. All ten IDs and their launch targets remain. The other nine games' modules, shared falling-block engine, seasonal content, weekly rotation and manifest match V4. The original engine suite remains intact. |
| Offline worker | Independently ran the subpath worker simulations for install, complete staging, stale assets, CRLF, missing files, eviction and same-version refill. The digest check at `sw.js:167` rejects stale bytes before promotion. F-004 concerns an already-open page after activation. |
| Relicbound | The candidate tests exercised the original 32 cards, expanded catalog, legal actions, keywords, triggers, deterministic resume, tier separation, packs, campaign gates and single-profile reward settlement. Confirmed 103 collectibles, six tokens, twelve rivals and five CPU tiers in source. Independent storage, AI and mounted-UI probes produced F-001–F-007 and F-009. |
| Browser preview | Opened the candidate hub in desktop Chrome with the shipped CSP, saw all ten launcher options, selected all ten routes and confirmed the rendered Relicbound campaign showed 12 realms, 103 cards, a 20-card deck and two welcome packs. A second pass waited for controls, confirmed all ten distinct game screens and returned to the hub from each. This covers launch and exit. In-game touch acceptance remains pending. Settings displayed version 3ee7ecdbf2 and “Offline: not set up yet” on the preview origin. The preview did not establish an offline-ready install. |
| Browser suite and device evidence | Attempted all five supplied Playwright scripts. The local Chromium launcher lacked its browser executable and the browser download was denied. The separate live preview supplied the checks above. Claude's offline cold relaunch, same-origin browser upgrade, full tap-through victory and small-screen results remain implementation evidence. Installed Android, physical touch, real-device performance, live GitHub Pages and iOS were not independently verified. |

### Game design and presentation

The 40-seed simulation reproduced Claude's win rates across all 1,440 duels. All completed. On this host, 93,117 measured steps averaged 0.08 ms and peaked at 55 ms. These measurements cover engine decisions and exclude rendering, synchronous saves, input latency and mobile throttling.

| Tactician stand-in | Realm 5 | Realm 6 | Realm 7 | Realm 9 | Realm 11 | Realm 12 |
|---|---:|---:|---:|---:|---:|---:|
| Starter deck | 50% | 8% | 65% | 18% | 0% | 10% |
| Mid-collection deck | 43% | 45% | 85% | 20% | 18% | 35% |
| Late-collection deck | 60% | 63% | 98% | 45% | 53% | 33% |

The sixth realm is the clearest early progression bottleneck. The mid-collection simulator grants every common and rare before auto-building the deck (`tools/relics-sim.mjs:12`). It does not establish what a player can afford upon reaching Nyx. Before tuning D011, simulate a fresh profile spending only earned packs and gold, and record attempts and deck choices at the Act I finale. A human playtest should establish whether losses teach a counterstrategy or encourage repeated farming.

Rendered representative card illustrations from all six aspects. The aspect colors and silhouettes read clearly at card size. All 103 collectibles map to defined artwork, with 45 reused motifs. Ember Fox and Shadow Lynx, for example, have similar angular faces. Inspect full hands on the target phone for quick identification. At `css/relics.css:133` board names use 0.5rem and truncate. The inspector is particularly important there. Richer art, additional deck slots and a larger future catalog are documented roadmap items. The short-lived result-screen floater is Claude's reported cosmetic issue and was not independently reproduced.

### Release disposition

Claude should first fix durable save ownership, import failure handling, rollback and worker replacement, then supply a new candidate with regressions for the failing cases. Re-review that exact build. Installed-phone acceptance still requires a same-origin upgrade with a disposable representative save, airplane-mode cold launch, representative gameplay in all ten titles and before/after progress comparison. D009 and the economy values in D011 remain owner decisions. Owner acceptance and production deployment are pending.

## Repair and retest · 2026-11-29

Implementation follow-up to the review above. Fix commit `5e48c93`, based on `99acace`, runtime `90c9d5c006`. The developer performed these retests. A fresh independent release review and installed-device acceptance are pending.

| Findings | Repair and evidence |
|---|---|
| F-001 | The router acquires a browser Web Lock before mounting Relicbound and releases it on exit. Settings restore and erase use the same lock. Successful saves are read back from durable storage across mounts. In Chrome, a second browsing context was denied the lock during a duel and acquired it after exit. Browsers without Web Locks display a message and prevent collection edits. Close old-version windows during upgrade because older code does not acquire this lock. |
| F-002, F-003 | Import validates the envelope and card record before writing. It publishes the new in-memory state after all writes succeed. A failed write triggers recovery of previously written records. Tests rejected invalid shapes and versions and injected failure independently at each of the three writes. Every original key matched byte for byte and the reopened balance and settings matched. Ordinary mirror-write failures now have a separate warning. Abrupt process termination during a multi-key restore was not tested. |
| F-004 | The shell tracks successive controller identities, ignores the initial claim and reloads before routing after replacement. A regression ran the shipped registration and router with simulated worker events. Full two-window browser upgrade remains pending. |
| F-005, F-006 | An orphaned mirror cannot resurrect an erased save. An unchanged V4 projection restores the complete mirrored deck in original order. A deliberate V4 edit wins, including a shortened deck. Regression tests cover all three cases. |
| F-007, F-008 | The realm displays its confirmation, and the game preserves the scroll offsets and card focus across rerenders. Browser retest on a 360×640 frame verified Back retained the duel, confirm recorded one loss, and the selected ninth card retained focus and the exact 439-pixel horizontal offset. Cancel retained the offset. Physical touch, full board targeting and orientation changes remain device checks. |
| F-009 | The CPU finds the winning final-card draw and does not use an unknown drawn card for a simulated follow-up. The targeted test played the returned line to victory and rejected the equivalent uncertain line. The 40-seed simulation completed all 1,440 duels across the twelve realms and three decks. |
| F-010 | The browser scripts assert route outcomes, offline readiness, migration, durable reward state and worker version. The screenshot paths and smoke filenames were repaired. All five scripts compiled. All five launch attempts stopped before their assertions because the Playwright Chromium executable was unavailable. Their full positive and negative end-to-end paths remain unverified. |

**Verdict — BLOCKED for production.** The reproduced save failures passed targeted retesting. The worker and offline suite passed in simulation. The managed Chrome checks above ran under the shipped content policy. A real offline cold launch, the full same-origin update sequence, and physical-phone acceptance are still outstanding. No production deployment was made.

Final `npm run check` on Node v24.22.3 passed 104/104 tests with no skips. The build listed 61 offline assets and the audit passed for 62 shipped files. Rebuilding left the generated files unchanged.
