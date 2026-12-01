## 4.4.0-rc.1 · Illustrated arcade

The starting point is the supplied 4.3 candidate. All nine registry IDs and their order match the baseline. This package contains the runnable static app, sources, artwork and review evidence. See project/REVIEW_LOG.md for verification and outstanding phone checks.

# Neuro Arcade

Nine games in one installable, offline-first app. No accounts, no ads, no servers, no tracking.

| Game | What it exercises |
| --- | --- |
| Relicbound | Main game: a collectible card campaign with Hearthstone-style duels. 208 cards in seven aspects (Stealth, Twinstrike, Freeze, Silence and more), earnable relic packs, eighteen campaign rivals across three acts plus twelve wandering rivals, Heroic replays, hero powers, crafting, a permanent collection and duels that resume after the app closes |
| Lantern Reef | Twelve species across freshwater, saltwater and jellyfish exhibits, with offline growth and optional neglect |
| Dominion | Grand strategy on a 36-hex world of six continents against two or three CPU empires: Risk-style dice, war cards and fortifying, with Catan-style resource harvests, a Bandit, Forts, Camps and Musters. Odds preview, Blitz, undo and save/resume |
| Mind Vault | Memory gym: Shifting Pairs (10 levels), Sequence Span forward and reverse, Spot the Change and Vault Code, all adaptive |
| Echo Grid | Adaptive n-back working-memory training in Single, Dual and Triple modes. A marker glides between squares; nothing flashes |
| Orbit Cup | 24 physics brain teasers: gravity wells, repulsors, bumpers, portals, switches and stars. Later sectors hide the flight path, so you picture it |
| Block Fit | Classic falling blocks with ghost, hold and next: endless Marathon or a three-minute Timed run, with ten colour themes unlocked by milestones |
| Holiday Horde | A survivor-style action game with an eight-minute Blood Moon mode and six four-minute holiday themes. Auto-aim or hold-to-aim touch controls, upgrade paths, and a milestone reward every five levels (companion, chain lightning, blasts, barrier and more). Divided attention, quick decisions |
| Tycoon Row | An original property-trading game on a full 40-square board against three chatty rivals. Planning, probability sense, risk |

Retired in 4.2 at the owner's request: Lingo, Deep Delve and Classic Blocks. Their play history, language progress and settings stay in your saved data and backups.

## Put it on your phone

1. Create a GitHub repository and upload everything in this folder (keep the folder structure, including `.nojekyll` and `.github`).
2. In the repository go to **Settings > Pages**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, and save.
3. After a minute your app is at `https://<your-username>.github.io/<repo-name>/`.
4. Open that address in Chrome on your Android phone, open the menu and choose **Install app** (or **Add to Home screen**).
5. Open the app once while online so it can store itself. Test it: switch on airplane mode and open it from the home screen.

## Play your way

There is no weekly schedule. Play any game whenever you like; the home screen shows sessions this week and a streak of days played, and Progress shows each game's scores week over week. (The weekly rotation and its reminders were removed in 4.3; your old history is kept.)

## Progress and check-in

The Progress screen shows each game's weekly average, best and level, with the change from last week. The 90-second Check-in (reaction time and digit span) gives you a game-independent measure to compare over months. Settings has battery saver, sound, vibration, reduced motion, and export, import and erase of your data.

## Updating

After you change any file, run `node tools/build.mjs` and commit the result. It stamps a new version so phones pick up the update; the app shows a *Restart* button when one is ready.

Checks (Node 20 or newer, no dependencies): `npm run check` builds the release, runs the security audit and runs the game, storage and simulated service-worker tests. See RELEASE_NOTES.md for the safe migration procedure and limitations.

## Honest note on the evidence

Brain training reliably gets you better at the practised tasks. Transfer to everyday thinking is modest and debated. The best support is for learning demanding new skills, varied practice, and spatial navigation. Lingo has the clearest learning mechanism (spaced repetition of real vocabulary). Block Fit and Deep Delve exercise planning and spatial memory. Holiday Horde and Tycoon Row are included mostly because they are fun to keep coming back to; they are not clinically validated. This is mental exercise, not a medical treatment, which is why the Check-in exists.

## Battery

Frame rate is capped (30 fps in battery saver, the default), drawing stops when the app is hidden, canvases are capped in resolution, the interface is OLED-black, audio is released when idle, and the screen is never kept awake.

## AI-assisted development
Use `AGENTS.md` and `CLAUDE.md` as standing instructions. Start at `project/START_HERE.md`; the `project/` directory contains the roadmap, preservation contract, status, change history, decision log, acceptance gates and independent Astra review template. Keep that directory in the repository; it is deliberately excluded from the runtime offline cache.
