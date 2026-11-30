# Verification and release gates

Record results for the exact candidate (commit or ZIP digest plus runtime version). Automated pass is necessary, not sufficient.

## Automated
- [ ] Run `npm run check` with Node 20+; record counts, failures, environment and runtime version. Commit generated sw.js/version.js if changed. CI must pass with no uncommitted build drift.
- [ ] Verify all nine game IDs, the retired IDs' kept history, the weekly rotation and lazy imports. New games must be registered, save-eligible and offline cached. Preserve all original modules/modes; inspect diffs for deleted content.
- [ ] Run and extend engine tests: legal transitions, invalid moves, deterministic seeds, AI termination, victory/loss, rewards, replay behavior and boundaries.
- [ ] Verify old/new save export/import, stable IDs, migration, malformed inputs and no reset on upgrade. Check collection rewards cannot double-credit for the same completed duel if persistence is changed.
- [ ] Verify full-release staging, missing assets, stale version, recovery, cached module graph and no mixed versions. Preserve CSP/no network policy. Do not weaken tests or audit to make a build pass.

## Browser preview (record browser and viewport)
- [ ] Fresh online load and Settings version/complete cache status; no fatal console errors or missing resources.
- [ ] Open all nine games; start, interact, pause/background, finish or exit, return to hub. Verify existing modes, weekly progress, export/import and mobile layout.
- [ ] Relicbound: card play, targeted spell, attack, end turn, CPU, deck edit, reward/collection persistence. Test win/loss, invalid targets and multiple stages.
- [ ] Dominion reinforcement/attack/fortify; Block Fit controls; Orbit Cup aiming and switches; Mind Vault and Echo Grid rounds; Holiday Horde both control modes and a seasonal/Blood Moon run; Cup launch and next level; memory match; Lingo lesson; Tycoon turns; Deep Delve navigation.
- [ ] Test portrait touch, small screen, orientation/background changes, reduced motion and repeated entry/exit (no runaway loops or listeners). Capture screenshots or logs if possible.

## Installed phone acceptance (owner/device tester)
- [ ] Back up current repo and export saves; do not clear site data or uninstall as routine repair. Use a safe test deployment for destructive scenarios.
- [ ] On the existing app origin, verify installed version and complete cache online, then airplane mode, fully close, relaunch, open Settings and each game, play and confirm progress persists.
- [ ] Upgrade from a known previous release while keeping saves and installed app. Close/reopen, verify new version and repeat offline checks. Record before/after collection, deck, unlocks and old-game progress.
- [ ] Test failed/interrupted update in controlled preview; prior complete release remains usable. Online recovery after simulated eviction; offline cannot restore evicted files. Confirm rollback strategy before production.
- [ ] Record phone model, OS/browser, origin category (preview/production), version and observed result; redact personal data. If unavailable, mark NOT RUN. If preview origin differs, do not claim production migration verified.

## Release gate
Astra must independently review the exact candidate; all critical/high findings resolved, other findings recorded and accepted by owner if deferred. Automated checks pass, device acceptance passes, release notes updated, backup/rollback ready, owner approves. A browser or device blocker means the release is unverified, not a pass. Only owner-authorized deployment; never auto-deploy a feature branch. Review must be refreshed for a changed candidate.
