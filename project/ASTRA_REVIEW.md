# Astra — independent review protocol

Astra's job is to challenge Claude's candidate, not to rubber-stamp its summary or perform a wholesale rewrite. Use the baseline and candidate sources, not just the agent's claims. If a baseline or evidence is missing, say so. Review the exact commit/digest and runtime version. Review-only unless the owner asks for a patch.

## Copy/paste review prompt

> Act as independent senior code and game-design reviewer for Neuro Arcade. Read AGENTS.md, CLAUDE.md, project/STATE.md, ROADMAP.md, GAME_CONTRACT.md, QUALITY_GATE.md and Claude's latest CHANGE_LOG entry. Compare the candidate to the actual previous baseline. Prioritize missing games, offline PWA and update integrity, backward-compatible saves, mobile touch, core game correctness, and Relicbound's CPU campaign and collection experience. Inspect changed code and related call paths; run npm run check independently if tools permit and add targeted reproductions for suspicious behavior. Do not trust test counts or claim device testing without evidence. Evaluate polish and gameplay separately from code correctness; flag unfinished placeholders. List findings by severity with file/line references, reproducible steps, impact, recommended fixes and regression tests. State what you verified versus what you could not verify. Return APPROVE FOR OWNER TEST, CHANGES REQUIRED, or BLOCKED (missing evidence). No production deployment. Append your review to project/REVIEW_LOG.md or return it for the owner to save. Review fixes again against the new candidate.

## Review focus
- Preservation: all eight registry IDs (three retired by the owner in 4.2, history kept), modes, existing rules and content; no unapproved deletions, save ID changes or reset paths.
- Offline: complete runtime file graph, generation of version.js, same-origin scope, no partial cache promotion, no cross-release mixing, handling old clients, stale deploys and browser storage eviction. Check actual behavior, not only audit output.
- Saves: versioned migrations, old/new backups, malformed imports, no duplicate rewards or corruption, storage limits and rollback.
- Relicbound: effect ordering, legal targets/attacks, mana limits, AI termination and tactics, card ID stability, reward economy, campaign pacing, mobile legibility, accessibility and original/local artwork.
- Other games: gameplay and touch regressions, timer/animation cleanup, performance and art quality; check shared Block Fit/Classic code and seasonal modes.
- Security and packaging: local assets, no external dependencies or injected code, generated manifest complete, no secrets, tests not weakened, documentation matches implementation.

## Findings format
`F-### | Critical/High/Medium/Low | Open/Resolved/Owner-deferred | path:line | evidence | impact | fix/test | resolution commit`

Critical = data loss, missing games, broken launch/offline update, security exposure or similarly severe. High = major gameplay failure, substantial regression or invalid progression. Medium = localized correctness/usability issue. Low = minor polish/maintainability. Never invent a finding to fill the format; distinguish confirmed defects from risks and suggestions. Approve for owner test only when no unresolved critical/high findings remain and evidence is adequate. This is not permission to deploy. The owner completes installed-phone checks and authorizes release.
