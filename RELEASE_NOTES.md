## 4.6 RC2 · Living reef, design fixes, update reliability

Built from 4.6 RC1 (release ebc7720c22 → 5af5210c66). No game, ID, storage key or save field was added, renamed or removed.

- **Lantern Reef tank rebuilt** (`js/games/reef-tank.js`, new). The old tank slid CSS sprites left and right, rebuilt every fish on each button press and once a minute (restarting the motion), and froze completely when the phone had animations reduced. The tank is now a canvas simulation: fish steer and wander in species-specific depth bands, neon tetras school, corys forage on the sand, firefish hover and dart, shy species hide in plants, bodies turn and tilt, tails undulate. Jellies pulse, drift to their own depths and trail tentacles. Food sinks and fish chase and eat it. Also bubbles, light rays, surface shimmer, drifting motes and swaying foreground plants. Fish are about a third of their former size and juveniles grow visibly. Tap the water to feed, or tap a fish to see its name. Reduce motion slows the tank instead of freezing it. Saves are unchanged (`reef-core.js` untouched).
- **Reef panel redesign:** segmented tabs, species cards with portraits, locked species shown as silhouettes with their unlock hint, illustrated habitat cards, layout and neglect settings as two-way toggles.
- **Design fixes:** option chips in Dominion, Echo Grid, Tycoon Row and Relicbound used 1.4rem emoji-sized type, so labels overflowed ("Dominance", "Mediterranean"). Text chips now use UI type. Holiday Horde's emoji pickers keep the large size. Tycoon Row's board atlas is a three-column row. The board centre had beige boxes over dark map art from three conflicting style passes; it is now one dark glass panel. Property names wrap onto two lines instead of being cut off. Block Fit's background art contained block-like shapes that looked like settled pieces; it is dimmed to a faint texture.
- **Offline update fix:** a fully verified new release used to wait until Settings → Restart was pressed or every window closed. An installed Android app that is only backgrounded never closes, so it could stay on an old release indefinitely, which looked like a stale-cache glitch. The waiting release now applies automatically at launch and when you return to the home screen after 15 s or more in the background. It never applies during a game. The service worker also caches its release check, so each asset request is one cache lookup instead of two plus a text read.
- **Validation (Chromium):**
  - Results: `npm run check` passed 130 of 130 tests (one new reef sprite test). `upgrade_test.py` passed from 4.6 RC1, with saves migrated and preserved. `update_restart.py` passed. `p0_smoke.py` opened all nine games online and after a cold offline relaunch.
  - New scenario: an update waits and the app reloads. This build lands on the new release, and RC1 stayed on the old one.
  - CSP and motion: a strict-CSP playthrough of all nine games logged zero console errors. With OS reduced motion on, the tank still animates.
  - Not run: physical-phone acceptance.

## 4.6 RC1 · Lantern Reef and Relic Conclave

Based on 4.5. Lantern Reef replaces the farm. Relicbound has 208 cards and a separate offline auto-battler. Orbit Cup shows a short launch line from the first attempt. Holiday Horde updates movement response, stride timing and crypt art. Tycoon Row adds illustrated deeds and a new Midnight Atlas skyline.

## 4.5 RC1 — November 30, 2026

Validation: 127 automated tests passed. In Chromium at 360 × 640, a duel opened with labeled mana. Event Horizon, Mirror Maze, Gravity Lens and Singularity each passed three consecutive misses, guide toggle, adjustment and successful relaunch through the game UI. Installed phone upgrade and live GitHub deployment are pending.

Built from 4.4 RC1. Alderbrook Farm replaces Gloop Ranch. The farm saves crop deadlines, market inventory, irrigation and daily trivia rewards. Retired game IDs remain reserved.

Orbit Cup unlocks its optional trajectory guide after three misses per level. Retry controls retain the last settings. Relicbound adds twenty Wayfarers, pack-history sorting, mana labels and an in-duel ability reader. Holiday Horde adds faster manual fire, thumb-relative steering and a new Blood Moon sprite atlas. Tycoon Row adds Great Lakes, Mediterranean and Midnight Atlas boards and additional rival dialogue.

## 4.4.0-rc.1 · Illustrated arcade

The starting point is the supplied 4.3 candidate. All nine registry IDs and their order match the baseline. This package contains the runnable static app, sources, artwork and review evidence. See project/REVIEW_LOG.md for verification and outstanding phone checks.

# Neuro Arcade — release notes

## Candidate 4.3: Gloop Ranch, simpler Block Fit, no weekly rotation, calmer Echo Grid (NOT YET APPROVED)
Status: branch `feature/ranch-classic` on top of the 4.2 candidate. Astra review: **not run**. Phone acceptance: **not run**. Do not deploy without owner approval. 60 offline files.

### What changes for you
- **New: Gloop Ranch.** A slime-ranching game built for phones, seen from above. You:
  - vacuum up gloops in the wild and shoot them into Pens on your ranch;
  - feed them fruit, vegetables or hens grown in Gardens and Coops;
  - sell the gems they make at the Exchange, where prices drift daily and drop if you flood one kind.

  Gloops that eat another kind's gem become hybrids that give double; a hybrid that eats a third kind turns into Murk, which water from the well dissolves. There are four areas (ranch, Sunny Meadow, Ember Dunes, Crystal Grotto), six gloop kinds, building upgrades and a shop.
  - **Controls:** a joystick appears wherever your left thumb lands; hold Vac and tap Shoot with the right; tank slots sit along the bottom.
  - **Direction:** a goal track at the top shows what to do next.
  - **Modes:** Ranch, Casual (no Murk) and Rush (five days, fixed prices).
  - **Saving:** automatic.
- **Block Fit is now classic falling blocks.** Endless Marathon, or a three-minute Timed run. No rule twists. Ten colour themes unlock as you clear rows, clear four at once, reach levels and set scores.
- **No more weekly rotation.** No required games, no reminders, no new-week screen. The home screen shows sessions this week and your streak of days played.
- **Echo Grid no longer flashes.** One marker glides to each new square and stays visible; a small number shows each new beat. Feedback is quiet text.
- **Offline:** every game was played after cutting the network and restarting the app (browser test).

### Phone acceptance checklist additions (owner)
- [ ] Gloop Ranch: walk to the Meadow, vacuum three Pips, come back, build a Pen, shoot them in, feed them, sell gems. Check the joystick and Vac and Shoot buttons feel right with two thumbs. Leave and reopen: the ranch is as you left it.
- [ ] Block Fit: play Marathon and Timed, choose a theme, check a theme unlocks after clearing 40 rows.
- [ ] Echo Grid: confirm nothing flashes.
- [ ] Home screen: no rotation bar or reminders.
- [ ] Airplane mode: fully close, reopen, play every game for a minute.

### Verification performed for this candidate
- `npm run check`: **132/132 pass**, audit pass.
- New tests: Gloop Ranch (8), Block Fit modes and themes (2), day streak (1).
- Chromium (Playwright) at 390x844:
  - Installed online, then the network was cut and the app restarted.
  - Every game was played offline: Gloop Ranch (joystick, Vac, travel, save), Block Fit Timed, Echo Grid (no flashing cells), a Relicbound duel turn, a Dominion turn, an Orbit Cup solve, Mind Vault, Holiday Horde and Tycoon Row.
  - A backup export worked offline.
  - Zero network requests and zero console errors.
- All five repository browser scripts pass, including the upgrade from the real 4.0 build.
- These are browser checks, **not** phone checks.

### Known limitations
- Gloop Ranch art is simple code-drawn shapes, with no sound.
- Gloop Ranch balance is untested by people.
- The design overhaul is still the next milestone.

## Candidate 4.2 — library revamp: three games retired, Echo Grid added, Dominion, Orbit Cup and Mind Vault rebuilt, Relicbound expanded (NOT YET APPROVED)
Status: implementation candidate on branch `feature/library-revamp`, built on the owner-supplied 4.1 retested build. Independent Astra review: **not run**. Installed-phone acceptance: **not run**. Do not deploy until both pass and the owner approves. Settings shows the runtime version and 57 offline files.

### What changes for you
- **Retired at your request: Lingo, Deep Delve and Classic Blocks.** They no longer appear on the home screen. Their play history, language progress and settings stay in your saved data and backups; nothing is erased. Block Fit is now the only falling-block game.
- **New: Echo Grid** (replaces Deep Delve as the memory game). Adaptive n-back working-memory training: a square flashes each beat and you tap when it matches N beats ago. Single, Dual (position + colour) and Triple (+ shape) modes, three paces. N rises at 85% and falls below 65%, and your level is remembered per mode.
- **Dominion rebuilt as grand strategy.** A 36-hex world with six continents and sea lanes against two or three CPU empires (Recruit, Veteran or Warlord), with Conquest or Dominance victory.
  - Risk-style: up to three attacking dice against two, war cards traded for growing troop bonuses, fortifying along a chain of your own hexes.
  - Catan-inspired: each turn's dice roll pays Grain, Timber or Ore from numbered hexes. A 7 brings the Bandit, which halves big hoards and lets you block and rob an enemy hex. Build Forts (defender +1), Camps (+1 troop a turn) or Musters (+3 troops), or trade 3:1 with the bank.
  - Quality of life: exact capture odds before you attack, Blitz, a move-in stepper, Undo for troop placement, a battle log, rival speed, and automatic save and resume.
- **Orbit Cup rebuilt as a brain teaser.** 24 levels in three sectors: gravity wells, repulsors, bumpers, hazards, portals, collectable stars and switches you set before a fixed launch. The flight preview shrinks each sector; Dark Orbit is zero-gravity and blind, so you picture the path. Drag-to-aim slingshot or fine sliders, three-star ratings, saved progress. Every level is proven solvable.
- **Mind Vault expanded to four drills:** Shifting Pairs (10 levels; from level 4 hidden tiles visibly swap after misses), Sequence Span forward and reverse, Spot the Change (replaced, moved, added, removed or recoloured symbols) and Vault Code (sequence recall with decoys). Each adapts and saves your bests.
- **Relicbound broadened.**
  - 160 cards: 57 new in the Tidal set, including a seventh aspect, **Tide** (Freeze, return-to-hand and extra cards).
  - New keywords: **Stealth** and **Twinstrike**. New effects: **Freeze**, **Silence**, **Return** and card generation, spread across every aspect.
  - **Act III, the Drowned Stars:** six harder realms after Act II, each guarding an exclusive legendary.
  - **Twelve wandering rivals** with two-aspect decks, open after two realm clears. Your first win against each gives a pack.
  - **Heroic** replays of any cleared realm or beaten rival: the rival plays one tier sharper with 6 more health, for double gold.
  - Two new hero powers (Chill, Shroud), plus six new rival powers.
  - Auto-complete now always builds a deck with a solid core of minions.
- **Weekly rotation:** Block Fit, Echo Grid, Mind Vault, Orbit Cup and Dominion. Weeks you completed under the old rotation still count toward your streak.

### Upgrading
Back up first (Settings → Export). Deploy the whole repository. As with 4.1, the 4.0 page code that is running during the update may not show "Restart". If Settings still shows the old version after a minute online, fully close the app, wait a few seconds and reopen it. All Relicbound progress carries over (verified in the browser from the real 4.0 build: 3/6 realms → 3/18 realms, same cards, gold and wins).

### Phone acceptance checklist additions (owner)
- [ ] After upgrading: the home screen lists eight games; Lingo, Deep Delve and Classic Blocks are gone; Progress still shows your old sessions; Export still includes them.
- [ ] Dominion: start a campaign, place troops (+1/+5/All, Undo), attack with Blitz and move in, build something, end the turn and watch the rivals; leave and Resume.
- [ ] Orbit Cup: solve level 1 by dragging back from the ball; try a switch level (tap the dashed ring); confirm stars are saved after reopening.
- [ ] Mind Vault: one round of each drill; Echo Grid: one Single and one Dual round; check the buttons are easy to hit while watching the grid.
- [ ] Relicbound: open a pack and look for Tide cards; after two clears, fight a wandering rival; replay a cleared realm on Heroic.
- [ ] Airplane mode: fully close, relaunch, open every game.

### Verification performed for this candidate
- `npm run check`: build, security audit (no network APIs, no injected HTML), **122/122 tests pass**. Retired-engine tests (Lingo, Deep Delve) were removed with their engines; every old check of a kept game has a successor that tests the same property on the new engine. New tests cover: Tidal mechanics, Act III, wanderers, Heroic and saves (11); Dominion (10); Orbit Cup (4); Mind Vault (4); Echo Grid (2); retired-history and streak preservation (2).
- Headless Chromium (Playwright), 390×844 phone viewport, localhost:
  - All eight games open and return to the hub, online and after an offline cold restart.
  - Scripted play: a full Dominion turn with capture, CPU reply and resume; an Orbit Cup level solved through the real controls, plus a switch level; all four Mind Vault drills; a complete Echo Grid round; Relicbound Act III, wandering rival and Heroic duel screens.
  - The existing scripts pass: Relicbound end to end, edge cases, the Restart update path, and the same-origin upgrade from the real 4.0 build, including a refused half-uploaded deploy and a later completed one.
  - Zero console errors.
  - These are browser checks, **not** installed-PWA or phone checks.
- Balance is from seeded CPU-vs-CPU simulation, not human play. Act III win rates for a mid-collection deck range from 25% to 75%.

### Known limitations
- Visual design is unchanged in style. The new screens reuse the existing look; the full design overhaul is the next milestone.
- Old Lingo and Deep Delve style rules remain unused in the stylesheet until that design pass.
- Dominion's map is drawn with simple hexes and icons, and its CPU has no diplomacy or personalities.
- Orbit Cup's later sectors are deliberately hard (blind shots).
- Echo Grid uses no audio stream (no speech, to stay offline-safe).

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
