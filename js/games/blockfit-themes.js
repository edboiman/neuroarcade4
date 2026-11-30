// Block Fit colour themes, unlocked by beating metrics. Pure data and checks, no DOM.
// Piece colours are listed in COLOR_INDEX order: I, O, T, S, Z, J, L. `well` is the board gradient.
export const THEMES = [
  { id: 'classic', name: 'Classic', colors: ['#38e1ff', '#ffd23f', '#b388ff', '#5af78e', '#ff5d73', '#5b8cff', '#ff9f43'], well: ['#0d1220', '#151b2e'], need: null },
  { id: 'pastel', name: 'Pastel', colors: ['#9fe7f5', '#fbe7a1', '#d7c4fa', '#b9f0c7', '#f9b8c4', '#b4c8fb', '#fbd0a8'], well: ['#1b1d2b', '#262838'], need: { stat: 'lines', n: 40, text: 'Clear 40 rows in total' } },
  { id: 'ocean', name: 'Ocean', colors: ['#5ce1e6', '#7fd1ae', '#4fa3d1', '#3ddc97', '#2a9df4', '#1c6dd0', '#a0e7e5'], well: ['#04162a', '#0a2a44'], need: { stat: 'quads', n: 1, text: 'Clear four rows at once' } },
  { id: 'neon', name: 'Neon', colors: ['#00f0ff', '#f9f871', '#ff4dff', '#39ff14', '#ff3366', '#7a5cff', '#ff9e00'], well: ['#050008', '#12001f'], need: { stat: 'level', n: 5, text: 'Reach level 5' } },
  { id: 'sunset', name: 'Sunset', colors: ['#ffb38a', '#ffd56b', '#f28dbe', '#ffcf9f', '#ff6f61', '#b56576', '#f8a055'], well: ['#2a1426', '#3c1c2e'], need: { stat: 'best', n: 10000, text: 'Score 10,000 in one game' } },
  { id: 'forest', name: 'Forest', colors: ['#9bd770', '#e8d36b', '#7bb662', '#c5e384', '#d96c4f', '#4f7942', '#c49a6c'], well: ['#0e1a10', '#16261a'], need: { stat: 'lines', n: 200, text: 'Clear 200 rows in total' } },
  { id: 'candy', name: 'Candy', colors: ['#7ad7f0', '#fff176', '#f48fb1', '#a5d6a7', '#ff8a80', '#ce93d8', '#ffcc80'], well: ['#26162a', '#331d38'], need: { stat: 'timed', n: 5000, text: 'Score 5,000 in Timed mode' } },
  { id: 'ink', name: 'Ink', colors: ['#f5f5f5', '#d9d9d9', '#bdbdbd', '#a3a3a3', '#8c8c8c', '#e8e8e8', '#cfcfcf'], well: ['#0a0a0a', '#161616'], need: { stat: 'quads', n: 20, text: 'Clear four rows at once 20 times' } },
  { id: 'aurora', name: 'Aurora', colors: ['#64ffda', '#c6ff00', '#b388ff', '#69f0ae', '#ff80ab', '#40c4ff', '#ffd180'], well: ['#020c1b', '#0b1d3a'], need: { stat: 'level', n: 10, text: 'Reach level 10' } },
  { id: 'gold', name: 'Gold', colors: ['#fff1b8', '#ffd700', '#f5c542', '#e6b422', '#d4a017', '#c9a227', '#ffe680'], well: ['#1a1405', '#2a200a'], need: { stat: 'best', n: 50000, text: 'Score 50,000 in one game' } },
];
// Lifetime stats kept in preferences (numbers only).
export const STAT_KEYS = { lines: 'tl', quads: 'tq', level: 'bl', best: 'bs', timed: 'bt' };
export const isUnlocked = (theme, stats) => !theme.need || (stats[theme.need.stat] || 0) >= theme.need.n;
export const unlockedThemes = (stats) => THEMES.filter((t) => isUnlocked(t, stats));
// Folds one finished game into lifetime stats and returns the themes this game unlocked.
export function recordGame(stats, game) {
  const before = new Set(unlockedThemes(stats).map((t) => t.id));
  const next = {
    lines: (stats.lines || 0) + (game.lines || 0),
    quads: (stats.quads || 0) + (game.quads || 0),
    level: Math.max(stats.level || 0, game.level || 0),
    best: Math.max(stats.best || 0, game.score || 0),
    timed: Math.max(stats.timed || 0, game.mode === 'timed' ? game.score || 0 : 0),
  };
  return { stats: next, unlocked: unlockedThemes(next).filter((t) => !before.has(t.id)) };
}
