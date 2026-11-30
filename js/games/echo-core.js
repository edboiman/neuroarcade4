// Echo Grid: adaptive n-back working-memory training. Pure, seeded, no DOM.
// Each trial shows one square on a 3 x 3 grid, with a colour (and a shape in Triple mode). The player signals,
// for every stream, whether this trial matches the one N trials earlier. N rises after a strong round and falls
// after a weak one, keeping the task near the edge of the player's ability.
export const STREAMS = { pos: 'Position', color: 'Colour', shape: 'Shape' };
export const MODES = {
  single: { name: 'Single', streams: ['pos'], text: 'Track where the square appears.' },
  dual: { name: 'Dual', streams: ['pos', 'color'], text: 'Track position and colour at once.' },
  triple: { name: 'Triple', streams: ['pos', 'color', 'shape'], text: 'Position, colour and shape together.' },
};
export const VALUES = { pos: 9, color: 6, shape: 6 };
export const PALETTE = ['#5ef0d6', '#ff7a90', '#ffd166', '#7b6bff', '#6fb7ff', '#f49cff'];
export const SHAPES = ['●', '■', '▲', '◆', '★', '✚'];
export const TARGET_RATE = 0.3;
export const UP = 0.85, DOWN = 0.65; // accuracy thresholds for changing N
export const MAX_N = 9;
export const trialsFor = (n) => 20 + n;

// Builds a round: per stream, a value sequence with exactly round(TARGET_RATE * scored) planted N-back matches
// and no accidental ones.
export function createRound(mode, n, rng = Math.random) {
  const streams = MODES[mode]?.streams || MODES.dual.streams;
  n = Math.max(1, Math.min(MAX_N, n | 0));
  const len = trialsFor(n);
  const scored = len - n;
  const k = Math.round(TARGET_RATE * scored);
  const seqs = {}, targets = {};
  for (const st of streams) {
    const idx = [...Array(scored).keys()].map((i) => i + n);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const hit = new Set(idx.slice(0, k));
    const seq = [];
    for (let i = 0; i < len; i++) {
      if (i >= n && hit.has(i)) seq.push(seq[i - n]);
      else {
        let v;
        do v = Math.floor(rng() * VALUES[st]); while (i >= n && v === seq[i - n]);
        seq.push(v);
      }
    }
    seqs[st] = seq;
    targets[st] = seq.map((v, i) => i >= n && v === seq[i - n]);
  }
  return { mode, n, len, streams, seqs, targets, presses: Object.fromEntries(streams.map((st) => [st, Array(len).fill(false)])) };
}
export const isTarget = (r, st, i) => !!r.targets[st]?.[i];
// Register a press for stream `st` during trial i (once per trial; presses before trial N are ignored).
export function press(r, st, i) {
  if (!r.presses[st] || i < r.n || i >= r.len || r.presses[st][i]) return false;
  r.presses[st][i] = true;
  return true;
}
export function score(r) {
  const out = {};
  for (const st of r.streams) {
    let hits = 0, misses = 0, fa = 0, cr = 0;
    for (let i = r.n; i < r.len; i++) {
      const t = r.targets[st][i], p = r.presses[st][i];
      if (t && p) hits++; else if (t) misses++; else if (p) fa++; else cr++;
    }
    out[st] = { hits, misses, fa, cr, acc: (hits + cr) / (r.len - r.n) };
  }
  const acc = Math.min(...Object.values(out).map((x) => x.acc));
  const next = acc >= UP ? Math.min(MAX_N, r.n + 1) : acc < DOWN ? Math.max(1, r.n - 1) : r.n;
  return { streams: out, acc, next, points: Math.round(acc * 100 * r.n * r.streams.length) };
}
