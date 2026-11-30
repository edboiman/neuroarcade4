# Browser checks (developer only; not shipped)

Python Playwright + Chromium. Each script starts its own `python3 -m http.server` on 127.0.0.1.
The harness uses `bypass_csp` only so Playwright can evaluate expressions; the app's CSP is unchanged.
These are headless desktop-Chromium checks at phone-sized viewports, not installed-PWA or physical-device tests.

| Script | What it checks | Example |
|---|---|---|
| `p0_smoke.py` | Fresh install, Settings version/offline status, all nine games open and return to hub, then the same after an offline cold relaunch | `python3 tools/browser/p0_smoke.py "$PWD" 8123 /tmp/out` |
| `relic_e2e.py` | Relicbound through the UI only: welcome packs, collection, deck auto-complete, realm, mulligan, a full duel, save-and-leave, reload and resume, single reward credit | `python3 tools/browser/relic_e2e.py "$PWD" 8124 /tmp/out` |
| `relic_edges.py` | Reload during the rival turn, back gesture menu, concede, Finish session into the results screen, 360x640 layout | `python3 tools/browser/relic_edges.py "$PWD" 8134` |
| `upgrade_test.py` | Same-origin upgrade from a baseline checkout to this checkout with existing saves, offline cold start, a refused half-propagated deployment, then a further update | `git worktree add /tmp/base <baseline>; python3 tools/browser/upgrade_test.py /tmp/base "$PWD" 8127 /tmp/out` |
| `update_restart.py` | With the app open, a newly deployed release is announced (toast), Settings shows Update ready, and Restart lands on the new version | `python3 tools/browser/update_restart.py "$PWD" 8160` |
