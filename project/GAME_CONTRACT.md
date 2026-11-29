# Protected game and app inventory

This is the minimum preserved baseline, not a ceiling. Additive improvements are encouraged. The two earlier archives had only five games; the other five below are V4 implementations, not recovered historical code. Do not replace games with demos or placeholders.

| Stable ID | Game | Features to preserve | Main module |
|---|---|---|---|
| relics | Relicbound | 32 original card IDs (stats unchanged) plus 71 Astral card IDs and 6 token IDs (candidate 4.1), 20-card starter deck, hero HP, increasing mana, board combat, Taunt/Charge/Rush/Ward/Drain/Venom, triggers, armor, spells, fatigue, hero powers, mulligan, twelve CPU realms (six original + Act II), rewards, gold, packs, crafting, collection and deck editing, resumable duels | cards.js / cards-core.js (facade) / cards-data.js / cards-rules.js / cards-ai.js / cards-profile.js / cards-art.js |
| conquest | Dominion | 24 regions, two CPU factions, reinforcements, dice combat, region bonuses, fortification | conquest.js / conquest-core.js |
| classic | Classic Blocks | Endless conventional falling blocks, no timed rule twists; independent game ID | blockfit.js / blockfit-core.js |
| blockfit | Block Fit | Existing timed training rules, twists, session records | blockfit.js / blockfit-core.js |
| survivor | Holiday Horde | Six seasonal themes, Blood Moon, four/eight-minute runs, manual/automatic aiming, gems, levels, milestone choices, companions, barriers, chain lightning | survivor.js / survivor-core.js / survivor-input.js |
| cup | Orbit Cup | Angle/power adjustment, eight solvable levels, barriers, scoring | cup.js / brain-core.js |
| memory | Mind Vault | Matching puzzles, 6/8/12 pairs, move counts | memory.js / brain-core.js |
| cafe | Lingo | Three languages, six scenarios, lessons, spaced repetition and skill progress | cafe.js / cafe-core.js |
| estate | Tycoon Row | 40-square property board, three CPU opponents, deeds, auctions, buildings | estate.js / estate-core.js |
| dungeon | Deep Delve | Study floors, hidden hazards, memory navigation, monster battles | dungeon.js / dungeon-core.js |

All modules are under `js/games/`. Both falling-block modes intentionally share code. `js/registry.js` is the launcher registry, `js/weekly.js` owns game/rotation IDs. Keep the five original rotation games and their historical streak behavior.

## Save and deployment invariants
`neuroarcade.v1` and `neuroarcade.v1.save.<gameID>` are existing keys. Candidate 4.1 adds `neuroarcade.v1.save.relics_ext` (rollback mirror of the Relicbound profile; pending owner approval, DECISIONS D009). Relicbound's `unlocked` keeps its V4 meaning (Act I clears 0–6); Act II progress is `unlocked2`. Card IDs listed in `cards-data.js` are permanent. Preserve old IDs, card ownership, gold, deck, stage unlocks, wins, settings, skills, sessions and check-ins. Explicit migrations must handle older backups, malformed data, and forward/rollback compatibility where possible. If a change cannot be reversible without loss, escalate before implementing. Do not clear local storage to fix offline caching. Preserve existing origin, manifest scope, start URL and relative paths. Document any owner-approved exceptions.

## Required experience
All games launch from hub and exit safely; touch input works without page scrolling interfering with play. App can reopen offline after a verified complete install; settings and backup/import remain usable. Assets are local and legally usable. No account, network, ads, tracking, payment or mandatory multiplayer dependencies. Developer documents live under project/ and are not runtime assets.
