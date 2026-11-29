# Neuro Arcade — developer handoff

**Owner workflow:** Claude builds; Astra independently reviews; the owner approves releases. This is the entire V4 source tree, not a patch or a replacement project. Start from this baseline, or reconcile it with the owner's repository before editing if the repository has newer changes. Do not overwrite newer work blindly.

## 1. Setup and baseline
Extract the ZIP into a new working folder. If using an existing Git repository, save/commit the current working tree and make a separate branch before integrating. Do not commit a nested ZIP, private save exports, credentials or personal data. Keep the production URL unchanged. Use Node 20 or newer. No dependency installation is required.

Run `npm run check` before coding. Record the actual output and commit ID in STATE.md. If a repository is not yet initialized, establish a baseline commit first. For preview testing, run `python3 -m http.server 8000` from the root and open localhost on the same machine; use HTTPS for a phone preview. A different origin or path may have separate storage/cache behavior and is not proof of a production update.

## 2. Files of record
- `../AGENTS.md`: mandatory cross-agent rules.
- `../CLAUDE.md`: coding conventions and architecture.
- `STATE.md`: current milestone, next action, blockers and latest verification.
- `ROADMAP.md`: staged development backlog; only owner-approved scope is binding.
- `GAME_CONTRACT.md`: protected game IDs, feature inventory and save expectations.
- `QUALITY_GATE.md`: repeatable checks and release gate.
- `CHANGE_LOG.md`: chronological implementation handoffs; append, don't erase.
- `DECISIONS.md`: durable choices, including proposed versus owner-approved.
- `ASTRA_REVIEW.md`: independent review instructions, evidence and prompt.
- `REVIEW_LOG.md`: review history and finding disposition.
- `../RELEASE_NOTES.md`: actual shipped/candidate changes and user installation steps.

## 3. Give Claude this prompt

> Read AGENTS.md, CLAUDE.md and all project/ tracking documents. Treat Neuro Arcade as an existing product, not a rewrite. Run the baseline checks, inspect actual code and preserve all ten existing games, their modes, saves and offline compatibility. Implement the next scoped milestone in ROADMAP.md, starting with P0 unless the owner directs otherwise. Relicbound is the flagship: original Hearthstone-style combat with a Pokémon-like card collection and CPU campaign. Deliver a working, tested vertical slice with mobile usability, not placeholders. Add meaningful regression tests. Update STATE, CHANGE_LOG, DECISIONS as needed and release notes if preparing a candidate. Provide the baseline and candidate commit/diff, test evidence and known limitations for Astra. Do not delete prior features, deploy, or mark your own work independently approved. If the phone test is unavailable, mark it NOT RUN.

## 4. Handoff to Astra
Send the exact candidate checkout or ZIP, the baseline checkout/commit (or previous ZIP), and the project tracking files. A diff is strongly preferred. Use the prompt in ASTRA_REVIEW.md. Keep implementation and review separate; review findings must be written to REVIEW_LOG.md or returned to the owner for inclusion. If a new commit changes the candidate, the old review is stale until rechecked. Claude addresses findings on the feature branch. The owner authorizes the final merge and GitHub Pages update only after independent review and phone verification.

## 5. Keep continuity across sessions
At the start of every session read STATE.md; at the end record what changed, what actually passed, what remains, and the exact next step. Do not recreate the roadmap from scratch. Never erase review findings; mark them resolved and reference the fix. If Claude or Astra lacks Git access, transfer a full candidate ZIP plus the change log and baseline, not an isolated patch.
