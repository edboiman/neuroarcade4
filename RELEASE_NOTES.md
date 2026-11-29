# Neuro Arcade — release notes

## Candidate 4.1 — Relicbound expansion and offline update hardening (NOT YET APPROVED)
Status: implementation candidate on branch `feature/p0-r1-relicbound`. Independent Astra review: **not run**. Installed-phone acceptance: **not run**. Do not deploy until both pass and the owner approves. Runtime version and file count are shown in Settings (61 offline files).

### What changes for you
- **Relicbound becomes a full collectible campaign.** 103 cards across six aspects (Ember, Frost, Grove, Storm, Radiant, Umbral), all 32 original cards unchanged. New keywords (Rush, Ward, Drain, Venom) and triggers (Arrival, Farewell, Dusk, Dawn, Spellbound, Rally), hero armor, Spellpower and hero powers. Opening-hand mulligan.
- **Smarter rivals.** Five tactical levels from Novice to Sovereign: they look for lethal, make trades, protect themselves and plan two moves ahead. The six original realms keep their rivals, health, decks and relic rewards but now use hero powers and better tactics.
- **Act II, the Shattered Sky.** Six new realms after the original six, each guarding an exclusive legendary relic that never appears in packs.
- **Relic packs.** Five cards per pack with duplicate protection (you get cards you can still use first; true extras become gold) and occasional radiant foils. You start with two welcome packs; first clears and every third win add packs; packs can also be bought with gold. No purchases or internet.
- **Duels resume.** Every move is saved. Use Save and leave, or simply close the app, and continue later from the campaign screen.
- **New board and collection screens.** Tap a card to read it, then Play; glowing minions can attack; targets are highlighted; damage numbers and attack animations (turned off by Reduce motion). Collection filters, a deck tab with a mana curve, hero power choice and Auto-complete, and a pack-opening reveal.
- **Safer updates.** The offline worker now checks every file against a fingerprint recorded at build time and refuses a half-uploaded release; a newly downloaded update now reliably shows "Restart" in Settings; an open window can no longer mix two releases.

### Upgrading from 4.0 (one-time note)
Follow the 4.0 deployment steps below (back up first; never clear site data). Because the 4.0 page code is what runs while 4.1 downloads, Settings may **not** show "Restart" this one time. If Settings still shows the old version after the update has had time to download, **fully close the app** (swipe it away and close any browser tabs with it), wait a few seconds, and open it again while online. Settings should then show the new version and "Offline: ready (61 files saved…)". Later updates show "Restart" normally.

Your existing Relicbound progress carries over: realms cleared, cards, deck, gold and wins. You receive two welcome packs. All other games' scores, skills, sessions, check-ins and settings are untouched.

### Phone acceptance checklist additions (owner)
- [ ] Before upgrading: export a backup; note Relicbound realms, gold, wins and deck size.
- [ ] After upgrading: Settings shows the 4.1 version and 61 files; Relicbound shows the same realms/gold/wins/deck plus 2 packs; other games' progress present.
- [ ] Open both welcome packs; inspect a card; Auto-complete or edit the deck; start a duel; mulligan; play a card, a targeted spell, an attack, the hero power; end turn; watch the rival act.
- [ ] Mid-duel: swipe the app away, reopen, resume — same round, same hand. Try the phone's back gesture (leave menu appears).
- [ ] Win a realm: reward shown once; reopen the app; gold/packs did not increase again.
- [ ] Airplane mode: fully close, relaunch, open Settings, every game, and a Relicbound duel.
- [ ] Turn on Reduce motion: no floating numbers or pulsing animations.
- [ ] Export a backup and confirm the file mentions the Relicbound collection.

### Rollback
Roll back the whole repository to the 4.0 commit (never only `sw.js`). 4.0 reads the new save: Act I progress, gold, wins and the 32 original cards remain. 4.0 ignores newer cards, packs, Act II and an unfinished duel. If 4.0 later saves Relicbound, those newer fields are dropped from the main save key, but a mirror copy (`neuroarcade.v1.save.relics_ext`) is left untouched and is merged back automatically when 4.1 is installed again. Export a backup before rolling back.

### Verification performed for this candidate
- `npm run check` (Node v22.23.5): build, security audit, **99/99 tests pass** (72 existing tests unchanged, plus offline-integrity, contract and 22 Relicbound tests).
- Headless Chromium (Playwright) on localhost at phone-sized viewports: all ten games open and return to the hub online and offline; Relicbound played start to finish through the UI; resume after reload; upgrade from the actual 4.0 build with existing saves; refused half-uploaded deployment with the installed release still working offline; a further update delivered. These are browser checks, **not** installed-PWA or phone checks.
- Balance is from seeded simulations with a CPU standing in for the player; it has not been playtested by a person.

### Known limitations
Card art is original procedural SVG, not painted illustration. One deck slot. Balance values are initial; the Frost realm (09) is comparatively hard and Act I rivals are tougher than in 4.0. Re-importing an old 4.0 backup grants the welcome packs again. Progress screen records a Relicbound session only through "Finish session".

---

## Restoration release 4.0

## What was found
Both supplied ZIPs contain the same five games and the same game modules. Version 3 changes only offline/update-related code compared with the fixed ZIP. No earlier Risk, collectible card, ball-and-cup or standalone matching game source appears in either ZIP. Those games have been implemented anew; they are not a recovery of missing historical source. Original games and their IDs remain intact.

The old build excluded js/version.js from precache even though Settings imports it. This is a concrete offline failure for the Settings screen; it is not proof of the exact cause of every reported phone error. The old worker could also fall back to other cache versions, potentially mixing releases. This release includes all runtime files in a versioned manifest, validates the release version and JS/CSS MIME types, stages downloads separately, and does not mix cache versions. It keeps one prior new-format release and leaves legacy caches alone. Browser-managed storage can still be evicted and must be downloaded again online. The app cannot recreate missing offline files without internet.

## Included games
| Game | Scope |
|---|---|
| Relicbound | 32 original cards, 20-card deck, four rarities, six CPU realms, permanent collection, first-clear card rewards, gold and crafting. Hero HP, mana, minions, targeted spells, Taunt, Charge, fatigue. |
| Dominion | 24-region original grid map, two CPU opponents, reinforcement, region bonuses, dice battles, fortification. A compact Risk-inspired game, not a full reproduction of Risk's rules or world map. |
| Classic Blocks | Endless falling-block mode, no time limit or twists. Existing Block Fit remains unchanged by default. |
| Orbit Cup | Eight tested-solvable projectile levels with adjustable angle/power and barriers. |
| Mind Vault | Symbol matching, 6/8/12 pairs. |
| Holiday Horde | New Blood Moon hunter, skeletal enemies, bats, armored opponents, boss, crypt props and an eight-minute run with additional waves and bosses. All six original holiday themes and their four-minute runs remain. |
| Block Fit, Lingo, Tycoon Row, Deep Delve | Preserved original games. |

The home carousel features Relicbound first and has a direct game selector. Existing five-game weekly rotation remains the requirement so old streaks are not reset. All ten games can record sessions. New card collection and deck data are stored under the existing app storage namespace and included in Settings backup. A backup made before this release will not erase the new collection when imported.

## Deployment — preserve your current phone data
1. Save a copy of the current repository/commit. If the existing app can open Settings, export a JSON backup. Do not choose Erase all progress or clear browser/site storage.
2. Extract the entire ZIP into the existing GitHub Pages repository root, preserving hidden `.nojekyll` and `.github` files, subdirectories, icons and fonts. Do not replace only sw.js or upload the ZIP itself. Keep the same repository URL and Pages source. If modifying files, run `npm run check` with Node 20+ before committing.
3. Commit all release files together and confirm GitHub Pages has finished deploying. Keep your phone online. Open the original app URL in your browser. Close every other open app/browser window for that URL. Reload. If Settings offers Restart for an update, use it; then reopen online. If the old offline recovery screen persists, close the installed app and any tabs again and reopen the original URL online to allow the browser to activate its updated worker. Do not clear site data as a first troubleshooting step.
4. In Settings, check that the version matches `js/version.js` in this ZIP and the status says Offline: ready (55 files saved). A running worker alone is not proof of a complete offline installation. If the version is old, the update has not activated yet. If the server returns missing resources, repair the full deployment before trying again.
5. Test on the phone: open every game once online, start a Relicbound duel, test card selection, attack, end-turn, and collection editing; then exit to hub. Turn airplane mode on, fully close and relaunch the installed app, open Settings and all ten games. Play a short duel or another puzzle and check that progress survives a close/reopen. After your next release, repeat the test without reinstalling or clearing data.
6. If the update is not working, roll back the complete repository to the previous known working commit (not just the worker) and open online. Existing local storage is separate from worker caches, but browser/uninstall behavior varies. Export backups regularly. If data was erased previously, this ZIP cannot recover it from the phone.

## Verification and limits
- Automated game and storage tests, added game-engine tests, and simulated service-worker tests are included. `npm run check` is the reproducible validation command.
- Actual browser navigation to a local test server was blocked by the development environment's browser administrator policy. A physical Android/iOS PWA installation, visual rendering, touch controls and GitHub Pages upgrade have not been verified here. Do the acceptance checklist before relying on offline operation.
- Relicbound is a playable first campaign, not a full-scale Hearthstone replacement. Original procedural emblem artwork rather than unique painted card illustrations. Difficulty and balance are initial and need playtesting. Collection, deck and wins persist; unfinished duels are not resumed. Dominion matches and unfinished cup/memory sessions are not resumed. Blood Moon visuals and eight-minute survival balance need real-device playtesting.

## Developer handoff packaging (2026-11-29)
This package adds project tracking and a Claude implementation / Astra independent review protocol, plus two automated regression guards. No runtime game files were changed. Developer-only project/ files are excluded from precaching. `npm run check` passed 72/72 tests on Node 22.16.0; audit passed; 55 offline assets and runtime version `ef7691c7d2` remain unchanged. Physical phone validation and Astra review are not performed. Start with `project/START_HERE.md`.

## 4.1 repair candidate · 2026-11-29

Runtime `90c9d5c006`. All ten existing games remain. Relicbound now allows one collection-editing window at a time. Exit the game in that window to play in another. Close windows running older versions when upgrading. Damaged card backups are rejected and a storage failure during restore is reported. The V4 round trip preserves deck order and honors an explicit erase. This revision also corrects the first-install update check, realm concession, focus and scrolling in the hand, and a missed winning CPU draw.

The repair retest in project/REVIEW_LOG.md records the browser and simulation evidence. The installed-phone upgrade and offline acceptance checklist still applies.
