## 4.6 RC1 · Lantern Reef and Relic Conclave

Based on 4.5. Lantern Reef replaces the farm. Relicbound has 208 cards and a separate offline auto-battler. Orbit Cup shows a short launch line from the first attempt. Holiday Horde updates movement response, stride timing and crypt art. Tycoon Row adds illustrated deeds and a new Midnight Atlas skyline.

## 4.5 RC1 — November 30, 2026

Built from 4.4 RC1. Alderbrook Farm replaces Gloop Ranch. The farm saves crop deadlines, market inventory, irrigation and daily trivia rewards. Retired game IDs remain reserved.

Orbit Cup unlocks its optional trajectory guide after three misses per level. Retry controls retain the last settings. Relicbound adds twenty Wayfarers, pack-history sorting, mana labels and an in-duel ability reader. Holiday Horde adds faster manual fire, thumb-relative steering and a new Blood Moon sprite atlas. Tycoon Row adds Great Lakes, Mediterranean and Midnight Atlas boards and additional rival dialogue.

## 4.4.0-rc.1 · Illustrated arcade

The starting point is the supplied 4.3 candidate. All nine registry IDs and their order match the baseline. This package contains the runnable static app, sources, artwork and review evidence. See project/REVIEW_LOG.md for verification and outstanding phone checks.

# Current project state

**Current candidate (2026-11-29, Claude): 4.3.** Branch `feature/ranch-classic` (on top of 4.2 `9692c2a`). Code commit `90aa908`; see the latest CHANGE_LOG entry for the final HEAD and runtime. Not reviewed, not phone-tested, not deployed.

| Field | Status |
|---|---|
| Owner requests done | Block Fit made classic (Marathon/Timed) with unlockable themes; weekly rotation requirement removed; Echo Grid without flashing; offline verified; Gloop Ranch (mobile slime-ranching) added after online research |
| Automated | `npm run check` 132/132; audit pass; 60 offline files |
| Browser | Every game played offline after a cold restart; five repository scripts pass |
| Phone / Astra / deploy | NOT RUN / NOT RUN / not done |

### Next concrete actions
1. Design overhaul (owner priority): modern premium look for all nine games.
2. Astra review; owner phone acceptance with the RELEASE_NOTES checklists (4.2 and 4.3).
3. Gloop Ranch: playtest economy and controls on a phone; add sound and more kinds or zones.

---

**Current candidate (2026-11-29, Claude): 4.2 library revamp.** Branch `feature/library-revamp`; baseline = owner-supplied `neuro-arcade-4.1-retested.zip` committed as `328f140`; candidate commit and runtime version are in the latest CHANGE_LOG entry. Not reviewed by Astra, not phone-tested, not deployed.

| Field | Status |
|---|---|
| Scope (owner request) | Retire Lingo, Deep Delve and Classic Blocks; add a memory game (Echo Grid); deepen Dominion (Risk + Catan-inspired, QOL); make Orbit Cup a real brain teaser; expand Mind Vault; broaden Relicbound cards and opponents. **Design overhaul explicitly deferred to the next session** ("then we will come back to the graphics") |
| Automated | `npm run check`: 122/122 pass; audit pass; 57 offline files |
| Browser | All 8 games online and offline; scripted play of every changed game; all 5 existing Playwright scripts pass (two harness fixes, see CHANGE_LOG); zero console errors |
| Phone / installed PWA | **NOT RUN** |
| Astra review | **NOT RUN** (4.1 review findings F-001..F-010 were repaired in the baseline the owner supplied) |
| Owner decisions pending | D009 mirror key and D011 economy (from 4.1); confirm D017 choice of Block Fit over Classic Blocks; confirm D018 rotation; approve deployment |

### Next concrete actions
1. **Design overhaul (owner's top priority after this):** modern premium mobile look for every game. Research current top mobile games for references, build a shared design system (type scale, colour, depth, motion), then restyle the hub and each game. Remove the dead Lingo/Delve CSS then.
2. Astra review of this candidate; owner phone acceptance with the checklist in RELEASE_NOTES.
3. Human playtest Relicbound Act III, wanderers and economy; Dominion CPU strength at Warlord.

---

Current repair candidate (2026-11-29) — branch `fix/review-4.1`, runtime `90c9d5c006`, repair commit `5e48c93`. See the appended independent review and repair retest in REVIEW_LOG.md. The original candidate failed review. The repaired candidate awaits installed-phone and full browser update verification. The table below records the earlier candidate.

Previous implementation snapshot: 2026-11-29 (Claude implementation session: P0 hardening + Relicbound R1 with R2/R3/R4 slices).

| Field | Status |
|---|---|
| Baseline | `5a7ea762-neuro-arcade-v4-claude-astra-handoff.zip`, SHA-256 `ac1ea6a679ec5fc4c75f6fe4501c87437a85eec033192ab53bb803d48bccc858`; runtime `ef7691c7d2`, 55 offline files. No upstream Git commit was supplied, so Claude created local commit `526a429` (unmodified extract) as the baseline. |
| Candidate | Branch `feature/p0-r1-relicbound`; see the CHANGE_LOG entry for the final commit and runtime version (the version stamp changes whenever a runtime file changes, so it is recorded once at packaging). 61 offline files. |
| Milestone | P0.1–P0.3 (candidate evidence, phone NOT RUN) and R1 (complete candidate); R2, R3 and R4 partially delivered (see below). |
| Automated validation | PASS: `npm run check` → build, audit, **99/99 tests** (72 baseline + 4 offline-integrity + 1 contract + 22 Relicbound), Node v22.23.5. |
| Browser evidence | PASS in headless Chromium (Playwright, `chromium-1243`) at 390x844 and 360x640 on `http://localhost` (see CHANGE_LOG for each scenario). Not an installed PWA, not GitHub Pages, not a phone. |
| Physical phone / installed PWA | **NOT RUN** (no device in this environment). Owner's earlier phone error: not reproduced; two real update defects found and fixed (see findings below). |
| Independent Astra review | **NOT RUN** — awaiting review of this candidate. |
| Production deployment | Not performed. Owner approval required. |

## Scope delivered in this candidate
- **P0 offline/update:** worker verifies a build-time SHA-256 for every file before promoting a release (refuses half-propagated deploys); app shell reloads instead of mixing releases when another window activates an update; updates that finish installing before the page attaches listeners are now surfaced ("Restart" in Settings); fatal screen has "Reload app". `.gitattributes` pins LF line endings, and digests fold CRLF so a Windows checkout cannot block updates.
- **R1 combat depth:** data-driven effect/trigger engine (Arrival, Farewell, Dusk, Dawn, Spellbound, Rally), keywords Taunt/Charge/Rush/Ward/Drain/Venom, hero armor, Spellpower, hero powers, mulligan, deterministic seeded state with save/resume validation, rules text generated from data. Tactical CPU with five tiers (lethal search, trades, threat awareness, 2-ply beam), bounded compute and per-turn action cap.
- **R2 collection/campaign (partial):** 103 collectible cards (32 original unchanged + 71 new across six aspects), 6 tokens; earnable 5-card packs with duplicate protection and gold salvage; welcome packs; buy packs with gold; foil variants; Act II (six realms) with boss-exclusive legendary relics; replay rewards; four unlockable player hero powers; first-clear rewards guarded by duel IDs.
- **R3 presentation (partial):** rewritten touch-first board, card inspector, targeting highlights and readiness glow, hero power button, log drawer, damage/heal floaters and attack animations (respect Reduce motion), pack opening reveal, collection filters, deck tab with mana curve and auto-complete, procedural per-card SVG illustrations.
- **R4 (partial):** resumable duels (saved after every action; Save and leave; survives app kill), Act II campaign.

## Open findings for Astra / owner
- Candidate-found defects (fixed, need independent confirmation): mixed-release promotion in `sw.js`; missed update notice in `main.js` (V4); stale page lazy-loading newer modules. Details in CHANGE_LOG.
- **One-time upgrade note:** the V4 page code that runs during *this* upgrade can miss the update notice, so "Restart" may not appear. Fully closing the app (all windows) and reopening activates the new release; verified in Chromium. RELEASE_NOTES tells the owner.
- New storage key `neuroarcade.v1.save.relics_ext` (rollback mirror) is additive; pending owner approval (DECISIONS D009).
- Self-found Low cosmetic issue: a damage floater can linger ~1 s over the duel result screen (clear `.rb-fx` on view change). Not fixed in this candidate to keep evidence on one runtime.
- Balance is simulated, not playtested by people (numbers in CHANGE_LOG). Frost (realm 9) is relatively hard; Silver Keep/Sylva slightly harder than in V4 because rivals now use hero powers and better tactics.

## Next concrete actions
1. Astra: review the candidate using `project/ASTRA_REVIEW.md`; record findings in `REVIEW_LOG.md`.
2. Owner: installed-PWA phone acceptance (RELEASE_NOTES checklist), including the one-time "fully close and reopen" upgrade step.
3. Claude (after review): fix findings; then next Relicbound slice — playtest-driven balance, more archetype depth (toward 150 cards), deck slots, heroic realm challenges, richer illustrations.

## Update this section after every session
- Baseline commit/ZIP and runtime version: ZIP SHA-256 `ac1ea6a6…c858`, local commit `526a429`, runtime `ef7691c7d2`.
- Candidate commit/ZIP and runtime version: see CHANGE_LOG 2026-11-29 Claude entry (final packaging values).
- Active issue / scope: P0.1–P0.3, R1; partial R2–R4.
- Completed work: as listed above.
- Changed files: see CHANGE_LOG.
- Checks run: `npm run check` 99/99 PASS (Node v22.23.5); `node tools/relics-sim.mjs 40 2`; browser scripts in `tools/browser/` all PASS (Chromium headless).
- Browser/phone evidence: browser PASS (headless Chromium, localhost); phone NOT RUN.
- Open blockers and findings: independent review and phone acceptance outstanding; D009 owner approval.
- Next concrete action: Astra review.
- Review/deployment status: not reviewed; not deployed.
