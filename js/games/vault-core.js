// Mind Vault engines: four memory drills. Pure functions over plain state, seeded RNG passed in, no DOM.
//   pairs   Shifting Pairs: concentration with a timed preview; later levels swap two face-down tiles after misses
//   span    Sequence Span (Corsi blocks): repeat a lit-up path, forward or in reverse; length adapts
//   change  Spot the Change: study a grid, then find the one cell that changed
//   code    Vault Code: memorise a symbol sequence, then enter it from a palette with decoys
export const SYMBOLS = ['◆', '☀', '✦', '♜', '☾', '❋', '♞', '⬟', '♣', '✿', '◈', '♠', '♥', '✚', '⚑', '☂', '♪', '⌘'];
export const COLORS = ['#6cd7ff', '#ffc46a', '#cda2ff', '#8af2bc', '#e8e3ff', '#ff94ac', '#87b0ff', '#f1dc74', '#74e6d8', '#ef9dfa', '#bbeb8b', '#e2a47e', '#ff7a7a', '#9ef0ff', '#ffd1f4', '#c2ff8a', '#ffb067', '#b7a6ff'];
export const MODES = {
  pairs: { name: 'Shifting Pairs', text: 'Match pairs. From level 4, unseen tiles swap places after misses: watch them move.' },
  span: { name: 'Sequence Span', text: 'Tiles light up one by one. Tap the same path. Reverse mode asks for it backwards.' },
  change: { name: 'Spot the Change', text: 'Study the grid. When it returns, one cell has changed. Find it.' },
  code: { name: 'Vault Code', text: 'Remember the code as it flashes, then enter it from a palette with decoys.' },
};
const shuffle = (a, rng) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (n, from, rng) => shuffle([...from], rng).slice(0, n);

// ---------- Shifting Pairs ----------
// n pairs, grid columns, preview ms, swap after this many misses (0 = never)
export const PAIR_LEVELS = [
  { n: 6, cols: 4, preview: 2500, swapEvery: 0 },
  { n: 8, cols: 4, preview: 2200, swapEvery: 0 },
  { n: 10, cols: 5, preview: 2000, swapEvery: 0 },
  { n: 8, cols: 4, preview: 2000, swapEvery: 3 },
  { n: 10, cols: 5, preview: 1800, swapEvery: 3 },
  { n: 12, cols: 6, preview: 1600, swapEvery: 3 },
  { n: 12, cols: 6, preview: 1400, swapEvery: 2 },
  { n: 15, cols: 6, preview: 1400, swapEvery: 3 },
  { n: 15, cols: 6, preview: 1200, swapEvery: 2 },
  { n: 18, cols: 6, preview: 1000, swapEvery: 2 },
];
export function createPairs(level, rng = Math.random) {
  const L = PAIR_LEVELS[Math.max(0, Math.min(PAIR_LEVELS.length - 1, level))];
  const syms = pick(L.n, SYMBOLS.map((_, i) => i), rng);
  const tiles = shuffle(syms.flatMap((s) => [s, s]), rng);
  return { level, ...L, tiles, matched: tiles.map(() => false), open: [], moves: 0, misses: 0, sinceSwap: 0, swaps: 0, done: false, lastSwap: null };
}
// Flip tile i. Returns { kind: 'open' | 'match' | 'miss' | 'ignored', swap?: [a, b] }.
// A miss leaves both tiles shown until `hide` is called (the UI waits so the player can see them).
export function flip(s, i, rng = Math.random) {
  if (s.done || !Number.isInteger(i) || i < 0 || i >= s.tiles.length || s.matched[i] || s.open.includes(i) || s.open.length >= 2) return { kind: 'ignored' };
  s.open.push(i);
  if (s.open.length < 2) return { kind: 'open' };
  s.moves++;
  const [a, b] = s.open;
  if (s.tiles[a] === s.tiles[b]) {
    s.matched[a] = s.matched[b] = true;
    s.open = [];
    s.done = s.matched.every(Boolean);
    return { kind: 'match' };
  }
  s.misses++;
  s.sinceSwap++;
  let swap = null;
  if (s.swapEvery && s.sinceSwap >= s.swapEvery) {
    s.sinceSwap = 0;
    swap = swapTiles(s, rng);
  }
  return { kind: 'miss', swap };
}
export function hide(s) {
  s.open = [];
}
// Swap two face-down, unmatched tiles that are not currently open (only when it changes something).
function swapTiles(s, rng) {
  const free = s.tiles.map((_, i) => i).filter((i) => !s.matched[i] && !s.open.includes(i));
  for (let tries = 0; tries < 20 && free.length >= 2; tries++) {
    const [a, b] = pick(2, free, rng);
    if (s.tiles[a] === s.tiles[b]) continue;
    [s.tiles[a], s.tiles[b]] = [s.tiles[b], s.tiles[a]];
    s.swaps++;
    s.lastSwap = [a, b];
    return [a, b];
  }
  return null;
}
export const pairStars = (s) => (s.moves <= Math.ceil(s.n * 1.5) ? 3 : s.moves <= s.n * 2 ? 2 : 1);

// ---------- Sequence Span (Corsi) ----------
export const SPAN_CELLS = 16; // 4 x 4 board
export function spanSequence(len, rng = Math.random) {
  const out = [];
  while (out.length < len) {
    const c = Math.floor(rng() * SPAN_CELLS);
    if (c !== out[out.length - 1] && !out.slice(-3).includes(c)) out.push(c);
  }
  return out;
}
// Adaptive staircase: two passes at a length step it up; two misses at the same length end the run.
export function createSpan(reverse = false, start = 3) {
  return { reverse, len: start, best: 0, passStreak: 0, missAtLen: 0, trials: 0, over: false, history: [] };
}
export const spanTarget = (s, seq) => (s.reverse ? [...seq].reverse() : seq);
export function spanAnswer(s, seq, input) {
  const want = spanTarget(s, seq);
  const ok = input.length === want.length && input.every((v, i) => v === want[i]);
  s.trials++;
  s.history.push({ len: s.len, ok });
  if (ok) {
    s.best = Math.max(s.best, s.len);
    s.missAtLen = 0;
    if (++s.passStreak >= 2) { s.len = Math.min(12, s.len + 1); s.passStreak = 0; }
  } else {
    s.passStreak = 0;
    if (++s.missAtLen >= 2) s.over = true;
  }
  if (s.trials >= 24) s.over = true;
  return ok;
}
// Checks a partial input as the player taps (so a wrong tap ends the trial at once).
export const spanPrefixOk = (s, seq, input) => input.every((v, i) => v === spanTarget(s, seq)[i]);

// ---------- Spot the Change ----------
export const CHANGE_CELLS = 20; // 5 x 4
export const CHANGE_KINDS = ['swap', 'move', 'add', 'remove', 'recolor'];
export function createChange(n, rng = Math.random) {
  n = Math.max(3, Math.min(CHANGE_CELLS - 2, n));
  const cells = pick(n, [...Array(CHANGE_CELLS).keys()], rng);
  const before = Array(CHANGE_CELLS).fill(null);
  const syms = pick(n, SYMBOLS.map((_, i) => i), rng);
  cells.forEach((c, k) => (before[c] = { s: syms[k], c: syms[k] % COLORS.length }));
  const after = before.map((x) => (x ? { ...x } : null));
  const kind = CHANGE_KINDS[Math.floor(rng() * CHANGE_KINDS.length)];
  const filled = before.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  const empty = before.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
  const at = filled[Math.floor(rng() * filled.length)];
  let answer = [at];
  if (kind === 'swap') {
    const unused = SYMBOLS.map((_, i) => i).filter((s) => !syms.includes(s));
    after[at] = { s: unused[Math.floor(rng() * unused.length)], c: before[at].c };
  } else if (kind === 'recolor') {
    after[at] = { s: before[at].s, c: (before[at].c + 1 + Math.floor(rng() * (COLORS.length - 1))) % COLORS.length };
  } else if (kind === 'move') {
    const to = empty[Math.floor(rng() * empty.length)];
    after[to] = after[at];
    after[at] = null;
    answer = [at, to];
  } else if (kind === 'add') {
    const to = empty[Math.floor(rng() * empty.length)];
    const unused = SYMBOLS.map((_, i) => i).filter((s) => !syms.includes(s));
    const sym = unused[Math.floor(rng() * unused.length)];
    after[to] = { s: sym, c: sym % COLORS.length };
    answer = [to];
  } else {
    after[at] = null;
  }
  return { n, before, after, kind, answer, study: Math.max(1500, 4200 - n * 220) };
}
export const changeHit = (round, cell) => round.answer.includes(cell);

// ---------- Vault Code ----------
export function createCode(len, rng = Math.random) {
  const size = Math.min(SYMBOLS.length, Math.max(6, len + 4));
  const palette = pick(size, SYMBOLS.map((_, i) => i), rng);
  const code = Array.from({ length: len }, () => palette[Math.floor(rng() * palette.length)]);
  return { len, palette, code, flash: Math.max(450, 900 - len * 40) };
}
export const codeOk = (round, input) => input.length === round.code.length && input.every((v, i) => v === round.code[i]);
export const codePrefixOk = (round, input) => input.every((v, i) => v === round.code[i]);

// ---------- progress (packed into numeric preferences) ----------
export function packStars(list) {
  return list.reduce((a, v, i) => a + Math.max(0, Math.min(3, v | 0)) * 4 ** i, 0);
}
export function unpackStars(n, len) {
  return Array.from({ length: len }, (_, i) => Math.floor((n || 0) / 4 ** i) % 4);
}
