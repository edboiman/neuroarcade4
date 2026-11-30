# Neuro Arcade — standing project instructions

The app is a private, mobile-first, offline arcade, served from one static web origin. Relicbound is the primary project. The existing library is a preservation contract, not a set of interchangeable prototypes.

## Non-negotiable release requirements
- Keep the registered game IDs and modules: relics, ranch, blockfit, survivor, estate, conquest, cup, memory, echo. On 2026-11-29 the owner explicitly retired cafe (Lingo), dungeon (Deep Delve) and classic (Classic Blocks) (DECISIONS D017): they are no longer listed, but their sessions, skills, preferences and save keys stay in storage and backups (`RETIRED_IDS` in js/weekly.js) and their IDs must never be reused. Only the owner can retire a game; add new games without removing or overwriting old ones. Never silently rename a game ID, storage key, app origin or manifest scope. Do not reset users' data during an update.
- Preserve offline play: all runtime files including generated `js/version.js` must be in the release list. No CDN, external fonts, analytics, APIs or third-party network dependency. Download a complete release and validate it before activation; never mix old and new release assets. Keep the app at the existing URL. Cache eviction is possible and must not be misrepresented as a guaranteed offline installation.
- Keep `neuroarcade.v1` and `neuroarcade.v1.save.relics` compatible. Add migrations rather than destructive resets. Backup and import must preserve the card collection, deck, gold, campaign unlocks, wins, sessions, preferences and existing learning progress. A backup predating the card game must not erase its collection.
- Each update must pass `npm run check` and the real-device online → offline → upgrade acceptance checklist. Record changed files, game additions, test results and known limitations in RELEASE_NOTES.md. Do not call a new release finished if any previous game or offline test fails.

## Flagship direction
Relicbound is an original single-player collectible card campaign. Hearthstone-style combat (hero HP, growing mana, minion boards, summoning sickness, one attack per turn, targeted spells, Taunt, Charge); collecting rare cards and building competitive decks should feel like a Pokémon TCG collection journey. No copied IP or artwork, monetization, network accounts or required multiplayer. Future priorities: stronger tactical CPU, substantially larger card pool, unique illustrations, richer campaigns, deck editing polish, rewards and optional resumable duels. New additions must not break existing decks or collection IDs.

## Other games
- Dominion: territory conquest against CPUs. Future map improvements, continent geography, troop transfer and richer rules should be additive.
- Block Fit is the single falling-block game (owner decision 4.2). Since 4.3 it plays as classic falling blocks (Marathon and Timed) with unlockable colour themes; keep it simple.
- Gloop Ranch (`ranch`): mobile slime-ranching sim (owner request 4.3). Keep it original (no Slime Rancher names or art), touch-first, offline and saved after play.
- No weekly rotation requirement or reminders (owner 4.3). Do not reintroduce schedules or nags.
- Avoid flashing stimuli (owner 4.3, Echo Grid): prefer steady or smoothly moving visuals.
- Holiday Horde: preserve original seasonal skins; improve Blood Moon action mode, enemy variety, weapon evolutions, boss design, stage art and progression without removing features.
- Orbit Cup, Mind Vault and Echo Grid: brain teasers aimed at neuroplasticity (owner direction 4.2). Prefer real mental work (simulation, working memory, adaptive difficulty) over dexterity. Add new brain puzzles as new IDs.
- Tycoon Row: preserve all working content.
- Design: the owner wants a modern, premium phone-app look across every game; a dedicated design pass is the next milestone.

## Developer workflow
Vanilla ES modules; no dependencies. Core engines separate from UI. Security audit forbids page network APIs and raw HTML injection. Run Node 20+ `npm run check` from the repository root after every change. Test on the actual installed PWA before deploying to the main phone app. Use a separate branch or preview environment for risky releases, but remember that a different origin does not share existing saves. Keep prior deployment commits available for rollback.

## Claude implementation / Astra review protocol
- Read `project/START_HERE.md`, `project/STATE.md`, `project/ROADMAP.md`, `project/GAME_CONTRACT.md`, and `project/QUALITY_GATE.md` before editing. The user's explicit requirements and preservation contract override proposed roadmap details.
- Claude owns implementation on a feature branch. Select one coherent milestone or issue, document the baseline commit and scope, preserve all existing content, add regression tests and update tracking before handoff. Do not deploy, merge to production, or claim independent review yourself.
- Astra independently reviews the exact candidate commit/ZIP using `project/ASTRA_REVIEW.md`, including diffs, tests, save compatibility, offline update lifecycle, and actual game UX evidence. Record findings and a verdict in `project/REVIEW_LOG.md`. Claude fixes issues; Astra rechecks the new commit. Only the owner authorizes merge/deployment.
- Maintain `project/STATE.md` (current status), `project/CHANGE_LOG.md` (append-only history), `project/DECISIONS.md` (decision history), and `project/REVIEW_LOG.md` (independent review). Update `RELEASE_NOTES.md` for a release candidate. Record test commands/results and distinguish simulated, browser, and physical-phone evidence. Never invent approval, screenshots, test results or commit hashes.
- `project/` is reserved for developer-only Markdown and is excluded from the offline runtime manifest. Never put game assets or modules there. Do not include tokens, personal saves or secrets in tracking files (they may be publicly visible in GitHub Pages). Documentation-only changes must not change the runtime cache version.
- A failing or weakened test, removed game/mode, lost save, partial deployment, unresolved severe finding, or failed phone acceptance blocks release. Add new regression tests rather than deleting previous checks. The automated preservation contract is a floor, not proof of complete gameplay.
