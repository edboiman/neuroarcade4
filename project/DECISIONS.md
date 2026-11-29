# Decision log

| ID | Status / source | Decision | Rationale |
|---|---|---|---|
| D001 | Owner requirement | Claude codes heavyweight features; Astra independently reviews | Separate implementation and review |
| D002 | Owner requirement | Preserve and expand existing game library; prioritize collectible card game | Prior updates lost games; user wants lasting progression |
| D003 | Owner requirement | Hearthstone-style battles, Pokémon TCG-inspired collection, CPU opponents with progressively harder challenges | User explicitly prefers Hearthstone battle method |
| D004 | Baseline contract | Offline-first local PWA, no required network/accounts, preserve saves and origin | Prior offline failures and existing private app design |
| D005 | Proposed / packaging decision | Keep developer records under project/ outside offline precache | Prevent documentation edits from changing phone runtime version |
| D006 | Proposed / packaging decision | P0 stability before large flagship expansions; feature branches and independent release gate | Reduce regression risk |
| D007 | Proposed roadmap | Gradual 150–250 original card catalog and expanded campaign | Long-term target; exact size, art direction and mechanics subject to owner feedback |
| D008 | 2026-11-29, Claude, implemented in candidate, pending owner review | Keep V4 `unlocked` as the Act I clear count (0–6) and store Act II progress in a new `unlocked2` | A single counter would change V4's meaning and break the existing test that clamps to six; a V4 build reading a new save sees exactly the progress it understands. Alternative (one 0–12 counter) rejected |
| D009 | 2026-11-29, Claude, implemented in candidate, **needs owner approval** | Mirror the Relicbound profile to a new additive key `neuroarcade.v1.save.relics_ext`; `mergeSaves` restores new fields if a V4 build rewrote the main key during a rollback | Contract asks for rollback compatibility where possible. No existing key renamed or removed; Erase deletes both. Alternative (accept loss of new cards on rollback) rejected |
| D010 | 2026-11-29, Claude, implemented | `cards-core.js` keeps `CARDS` as the original 32-card set (V4 API and test); the full catalog is `ALL` | Avoids weakening the existing `CARDS.length === 32` check; the stronger new test pins every V4 card's stats |
| D011 | 2026-11-29, Claude, proposed values | One currency (gold): extra copies from packs convert to gold (10/25/60/150), packs cost 100 gold, crafting prices unchanged, 2 welcome packs, first clear +1 pack (Act II +2), every 3rd win +1 pack | Pokémon-style pack excitement without paywalls, grinding gates or a second currency; values need playtesting |
| D012 | 2026-11-29, Claude, implemented | Card rules text is generated from effect data (`rulesText`) | Text and behaviour cannot drift; enables 100+ cards safely |
| D013 | 2026-11-29, Claude, implemented | Worker verifies a per-file SHA-256 (CRLF folded for text) before promoting or refilling a release; `.gitattributes` pins LF | Closes the half-propagated-deploy mixing gap found in P0 without network APIs or new dependencies |
| D014 | 2026-11-29, Claude, implemented | Original names for mechanics: Arrival, Farewell, Dusk, Dawn, Spellbound, Rally, Ward, Drain, Venom (plus generic Taunt, Charge, Rush) | Hearthstone-style rules without copying its trademarked wording or IP |
| D015 | 2026-11-29, Claude, implemented, owner may tune | Act I rival names, HP, rewards and decks unchanged; difficulty now comes from AI tiers and rival hero powers (none for Iris) | Roadmap: difficulty through decision quality and synergy, not just HP. Act I is harder than V4 for starter decks (sim: Nyx ~8% with the starter, ~45% with a mid collection) |
| D016 | 2026-11-29, Claude, implemented | Duels are saved after every action and resumed from validated state; rewards settle once per duel ID | Phones kill backgrounded PWAs; R4 asks for deterministic resume; QUALITY_GATE asks for no double credit |

Append new decisions with date, proposer, status, alternatives, rationale, impact and owner approval if required. Do not turn a proposed mechanic or agent opinion into an owner-approved requirement. Mark superseded decisions rather than deleting them.
