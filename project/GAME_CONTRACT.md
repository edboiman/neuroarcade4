# Protected game and app inventory

This is the minimum preserved baseline, not a ceiling. Additive improvements are encouraged. The two earlier archives had only five games; the other five below are V4 implementations, not recovered historical code. Do not replace games with demos or placeholders.

| Stable ID | Game | Features to preserve | Main module |
|---|---|---|---|
| relics | Relicbound | 32 original card IDs (stats unchanged), 71 Astral + 57 Tidal card IDs, 9 token IDs, 20-card starter deck, hero HP, increasing mana, board combat, Taunt/Charge/Rush/Ward/Drain/Venom/Stealth/Twinstrike, Freeze/Silence/Return/card generation, triggers, armor, spells, fatigue, hero powers, mulligan, eighteen campaign realms in three acts, twelve wandering rivals, Heroic replays, rewards, gold, packs, crafting, collection and deck editing, resumable duels | cards.js / cards-core.js (facade) / cards-data.js / cards-rules.js / cards-ai.js / cards-profile.js / cards-art.js |
| ranch | Gloop Ranch | Four zones (ranch, Meadow, Dunes, Grotto), six gloop kinds, vac/shoot tank with slots, pens/gardens/coops and upgrades, drifting and saturating market, hybrids and Murk, guided goals, Ranch/Casual/Rush modes, save/resume | ranch.js / ranch-core.js |
| conquest | Dominion | 36-hex world, six continents with bonuses, 2-3 CPU empires at three skills, Conquest/Dominance victory, harvest with number tokens and Bandit, Forts/Camps/Muster/bank, war cards, dice combat with odds and Blitz, path fortify, undo, save/resume | conquest.js / conquest-core.js |
| blockfit | Block Fit | Classic falling blocks: Marathon and Timed modes, ghost/hold/next, ten unlockable colour themes, lifetime stats (legacy training/classic engine modes kept for tests) | blockfit.js / blockfit-core.js |
| survivor | Holiday Horde | Six seasonal themes, Blood Moon, four/eight-minute runs, manual/automatic aiming, gems, levels, milestone choices, companions, barriers, chain lightning | survivor.js / survivor-core.js / survivor-input.js |
| cup | Orbit Cup | 24 solvable physics teasers in three sectors, gravity wells/repulsors, bumpers, voids, portals, switches, stars, shrinking preview, star ratings and saved progress | cup.js / orbit-core.js / orbit-levels.js |
| memory | Mind Vault | Shifting Pairs (10 levels), Sequence Span forward/reverse, Spot the Change, Vault Code, saved bests | memory.js / vault-core.js |
| echo | Echo Grid | Adaptive n-back, Single/Dual/Triple, three paces, saved level per mode, non-flashing gliding marker | echo.js / echo-core.js |
| estate | Tycoon Row | 40-square property board, three CPU opponents, deeds, auctions, buildings | estate.js / estate-core.js |

Retired by the owner on 2026-11-29 (DECISIONS D017): `cafe` (Lingo), `dungeon` (Deep Delve), `classic` (Classic Blocks). Their history stays in storage and backups; the IDs are never reused. Their code remains in Git history (commit 328f140) if the owner wants one back.

All modules are under `js/games/`. `js/registry.js` is the launcher registry, `js/weekly.js` owns game, rotation and retired IDs. Since 4.3 there is no weekly rotation requirement or reminder (owner); the rotation helpers remain only for history and tests.

## Save and deployment invariants
`neuroarcade.v1` and `neuroarcade.v1.save.<gameID>` are existing keys. Candidate 4.1 adds `neuroarcade.v1.save.relics_ext`; 4.2 adds `neuroarcade.v1.save.conquest`; 4.3 adds `neuroarcade.v1.save.ranch` (Dominion game in progress) and Relicbound profile fields `unlocked3`, `wildMask`, `wild`, `heroics` (rollback mirror of the Relicbound profile; pending owner approval, DECISIONS D009). Relicbound's `unlocked` keeps its V4 meaning (Act I clears 0–6); Act II progress is `unlocked2`. Card IDs listed in `cards-data.js` are permanent. Preserve old IDs, card ownership, gold, deck, stage unlocks, wins, settings, skills, sessions and check-ins. Explicit migrations must handle older backups, malformed data, and forward/rollback compatibility where possible. If a change cannot be reversible without loss, escalate before implementing. Do not clear local storage to fix offline caching. Preserve existing origin, manifest scope, start URL and relative paths. Document any owner-approved exceptions.

## Required experience
All games launch from hub and exit safely; touch input works without page scrolling interfering with play. App can reopen offline after a verified complete install; settings and backup/import remain usable. Assets are local and legally usable. No account, network, ads, tracking, payment or mandatory multiplayer dependencies. Developer documents live under project/ and are not runtime assets.
