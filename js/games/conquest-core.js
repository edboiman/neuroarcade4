// Dominion: grand strategy on a 36-hex world. Pure, deterministic and serializable: no DOM, no Math.random after
// setup. All randomness during a game comes from the state's own seed `g.rs`, so a saved game resumes exactly.
//
// Rules (Risk-style conquest with Catan-inspired economy):
//  * Turn start: roll two dice. Every hex showing that number produces its resource for its owner (Grain, Timber
//    or Ore), unless the Bandit sits on it. A 7 produces nothing: anyone holding more than 9 resources loses half,
//    and the roller moves the Bandit onto an enemy hex and steals one resource from its owner.
//  * Draft: max(3, hexes / 3) troops, plus each whole continent's bonus, plus one per Camp you hold. Trade a set of
//    three war cards (three alike, one of each, or with a wild) for 4, 6, 8, 10, 12, 15, then +5 troops per set
//    (global count); +2 more on a pictured hex you own. With 5 or more cards you must trade first.
//  * Build any time on your turn: Fort (2 Ore, 1 Timber): the defender's highest die gets +1. Camp (2 Grain,
//    1 Timber): +1 troop each draft. Muster (1 of each): +3 troops now. Bank trade: 3 of one resource for 1 of
//    another. Forts and Camps pass to whoever captures the hex.
//  * Attack an adjacent enemy hex from one with at least two troops: up to three attacking dice against up to
//    two defending dice; highest pairs compare, ties go to the defender. Blitz repeats until the hex falls or the
//    attacker is down to one troop. Capturing moves at least as many troops as dice rolled.
//  * Fortify once per turn along a chain of your own hexes. A turn with a capture earns one war card.
//  * Win: Conquest = hold every hex. Dominance = end your turn holding DOMINANCE hexes. Eliminating a rival
//    takes their war cards.

// ---- map ----
// Pointy-top hexes in "odd-r" offset rows (odd rows shifted half a hex right). Letters are continents.
const GRID = ['.NNN.EE..', 'NNN.EEE..', '.WWCC.E..', 'WW.CCC.SS', '.WW.C.SSS', '..AA..SS.', '.AAA.....'];
export const CONTINENTS = {
  N: { name: 'Frostmarch', bonus: 3, color: '#a9d8ff' },
  E: { name: 'Jade Coast', bonus: 3, color: '#7fe3b0' },
  W: { name: 'Ironwood', bonus: 3, color: '#c7a56b' },
  C: { name: 'Heartland', bonus: 4, color: '#f1d27a' },
  S: { name: 'Sunreach', bonus: 4, color: '#ffab6e' },
  A: { name: 'Ashlands', bonus: 2, color: '#d98ba0' },
};
const NAMES = {
  N: ['Icepeak', 'Whitefang', 'Hollowmere', 'Northwatch', 'Glacier Gate', 'Snowhold'],
  E: ['Jade Harbor', 'Lotus Bay', 'Silkwind', 'Pearl Cape', 'Dragon Reach', 'Moonport'],
  W: ['Pinecrest', 'Ravenhold', 'Timberfall', 'Westmarch', 'Stonebridge', 'Mossgate'],
  C: ['Crownhold', 'Goldfield', 'Riverwatch', 'Highmarket', 'Kingsroad', 'Stoneheart'],
  S: ['Sunspire', 'Amber Dunes', 'Oasis', 'Saltflat', 'Mirage', 'Copper Rock', 'Sandgate'],
  A: ['Ashpeak', 'Cinderfall', 'Embervale', 'Smokehollow', 'Obsidian'],
};
export const HEXES = [];
{
  const used = {};
  GRID.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    used[ch] = (used[ch] || 0) + 1;
    HEXES.push({ id: HEXES.length, r, c, cont: ch, name: NAMES[ch][used[ch] - 1] });
  }));
}
export const N_HEX = HEXES.length; // 36
// Sea lanes: dashed links across water.
export const LANES = [[2, 3], [15, 21], [31, 35], [16, 33]];
const at = new Map(HEXES.map((x) => [x.r * 100 + x.c, x.id]));
export const ADJ = HEXES.map((x) => {
  const d = x.r % 2 === 0 ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]] : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
  const out = d.map(([a, b]) => at.get((x.r + a) * 100 + x.c + b)).filter((v) => v !== undefined);
  for (const [a, b] of LANES) { if (a === x.id) out.push(b); if (b === x.id) out.push(a); }
  return out.sort((p, q) => p - q);
});
export const adjacent = (a, b) => Number.isInteger(a) && Number.isInteger(b) && !!ADJ[a]?.includes(b);
export const CONT_HEXES = Object.fromEntries(Object.keys(CONTINENTS).map((k) => [k, HEXES.filter((x) => x.cont === k).map((x) => x.id)]));

// ---- economy ----
export const RES = ['grain', 'timber', 'ore'];
export const RES_NAME = { grain: 'Grain', timber: 'Timber', ore: 'Ore' };
export const COST = { fort: { ore: 2, timber: 1 }, camp: { grain: 2, timber: 1 }, muster: { grain: 1, timber: 1, ore: 1 } };
export const MUSTER_TROOPS = 3;
export const BANK_RATE = 3;
export const HAND_LIMIT = 9; // more than this when a 7 is rolled loses half
const TOKENS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
export const pips = (n) => (n >= 2 && n <= 12 && n !== 7 ? 6 - Math.abs(7 - n) : 0); // ways to roll n, out of 36

// ---- war cards ----
export const CARD_TYPES = ['infantry', 'cavalry', 'artillery'];
export const tradeValue = (k) => (k < 5 ? 4 + 2 * k : k === 5 ? 15 : 15 + 5 * (k - 5));
export const MUST_TRADE = 5;

export const FACTIONS = [
  { name: 'Azure League', short: 'You', color: '#5fb4ff' },
  { name: 'Crimson Pact', short: 'Crimson', color: '#ff6f7d' },
  { name: 'Amber Throne', short: 'Amber', color: '#f2c45e' },
  { name: 'Verdant Host', short: 'Verdant', color: '#5fe0a0' },
];
export const SKILLS = ['Recruit', 'Veteran', 'Warlord'];
export const MODES = { conquest: 'Conquest', dominance: 'Dominance' };
export const DOMINANCE = 24;
export const MAX_ROUNDS = 200; // safety: the leader wins if a game somehow runs this long

// ---- seeded RNG kept in the state ----
function rnd(g) {
  let t = (g.rs = (g.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const die = (g) => 1 + Math.floor(rnd(g) * 6);
function shuffle(g, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(g) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const note = (g, t) => { g.log.push(t); if (g.log.length > 60) g.log.splice(0, g.log.length - 60); };
export const fname = (p) => FACTIONS[p].short;

// ---- setup ----
export function create(opts = {}, rng = Math.random) {
  const players = opts.players === 4 ? 4 : 3;
  const skill = [0, 1, 2].includes(opts.skill) ? opts.skill : 1;
  const mode = opts.mode === 'dominance' ? 'dominance' : 'conquest';
  const g = {
    v: 1, mode, players, skill, rs: Math.floor(rng() * 4294967296) | 0, turn: 0, round: 1, phase: 'draft', reserve: 0,
    roll: null, produced: [], bandit: -1, pendingBandit: false, pending: null, captured: false, fortified: false, tradedThisTurn: false,
    tiles: [], hands: [], deck: [], trades: 0, res: [], alive: [], winner: null, log: [], placed: [],
  };
  const resources = shuffle(g, HEXES.map((_, i) => RES[i % 3]));
  const numbers = shuffle(g, [...TOKENS, ...TOKENS]);
  const owners = shuffle(g, HEXES.map((_, i) => i % players));
  g.tiles = HEXES.map((x, i) => ({ o: owners[i], t: 1, res: resources[i], num: numbers[i], fort: 0, camp: 0 }));
  // Each faction spreads its starting army: 1 per hex, the rest at random among its hexes.
  const start = players === 4 ? 22 : 26;
  for (let p = 0; p < players; p++) {
    const mine = g.tiles.map((t, i) => (t.o === p ? i : -1)).filter((i) => i >= 0);
    for (let k = mine.length; k < start; k++) g.tiles[mine[Math.floor(rnd(g) * mine.length)]].t++;
    g.hands.push([]);
    g.res.push({ grain: 1, timber: 1, ore: 1 });
    g.alive.push(true);
  }
  g.deck = shuffle(g, [...HEXES.map((x, i) => ({ type: CARD_TYPES[i % 3], hex: i })), { type: 'wild', hex: -1 }, { type: 'wild', hex: -1 }]);
  note(g, 'The war for the six continents begins.');
  begin(g, 0);
  return g;
}

// ---- queries ----
export const owned = (g, p) => g.tiles.reduce((n, t) => n + (t.o === p ? 1 : 0), 0);
export const ownsContinent = (g, p, k) => CONT_HEXES[k].every((i) => g.tiles[i].o === p);
export const continentsOf = (g, p) => Object.keys(CONTINENTS).filter((k) => ownsContinent(g, p, k));
export const camps = (g, p) => g.tiles.reduce((n, t) => n + (t.o === p && t.camp ? 1 : 0), 0);
export function income(g, p) {
  const n = owned(g, p);
  if (!n) return { base: 0, cont: 0, camps: 0, total: 0 };
  const base = Math.max(3, Math.floor(n / 3));
  const cont = continentsOf(g, p).reduce((a, k) => a + CONTINENTS[k].bonus, 0);
  const c = camps(g, p);
  return { base, cont, camps: c, total: base + cont + c };
}
export const resTotal = (r) => r.grain + r.timber + r.ore;
export const canAfford = (g, p, what) => Object.entries(COST[what]).every(([k, n]) => g.res[p][k] >= n);
export const isBorder = (g, i) => ADJ[i].some((j) => g.tiles[j].o !== g.tiles[i].o);
// Hexes reachable from `from` through a chain of the same owner's hexes (for fortifying).
export function reach(g, from) {
  const p = g.tiles[from]?.o;
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length) for (const j of ADJ[stack.pop()]) if (!seen.has(j) && g.tiles[j].o === p) { seen.add(j); stack.push(j); }
  seen.delete(from);
  return [...seen];
}
const active = (g, p) => g.winner === null && g.turn === p && !g.pendingBandit;
export const busy = (g) => !!g.pending || g.pendingBandit;

// ---- turn start: harvest, bandit, draft ----
function begin(g, p) {
  g.turn = p;
  g.phase = 'draft';
  g.captured = false;
  g.fortified = false;
  g.tradedThisTurn = false;
  g.pending = null;
  g.placed = [];
  const a = die(g), b = die(g);
  g.roll = [a, b];
  g.produced = [];
  const sum = a + b;
  if (sum === 7) {
    for (let q = 0; q < g.players; q++) {
      const r = g.res[q];
      let lose = resTotal(r) > HAND_LIMIT ? Math.floor(resTotal(r) / 2) : 0;
      if (lose) note(g, `${fname(q)} lost ${lose} resources to the Bandit's raid.`);
      while (lose-- > 0) {
        const have = RES.filter((k) => r[k] > 0);
        r[have[Math.floor(rnd(g) * have.length)]]--;
      }
    }
    g.pendingBandit = g.tiles.some((t) => t.o !== p);
    note(g, `${fname(p)} rolled 7: the Bandit moves.`);
  } else {
    g.tiles.forEach((t, i) => {
      if (t.num === sum && i !== g.bandit && g.alive[t.o]) {
        g.res[t.o][t.res] = Math.min(99, g.res[t.o][t.res] + 1);
        g.produced.push(i);
      }
    });
    note(g, `${fname(p)} rolled ${sum}${g.produced.length ? `: ${g.produced.length} ${g.produced.length === 1 ? 'hex' : 'hexes'} produced` : ''}.`);
  }
  g.reserve = income(g, p).total;
}

export function placeBandit(g, p, i) {
  if (g.winner !== null || g.turn !== p || !g.pendingBandit) return false;
  const t = g.tiles[i];
  if (!t || t.o === p || i === g.bandit) return false;
  g.bandit = i;
  g.pendingBandit = false;
  const victim = g.res[t.o];
  const have = RES.filter((k) => victim[k] > 0);
  let stolen = null;
  if (have.length) {
    stolen = have[Math.floor(rnd(g) * have.length)];
    victim[stolen]--;
    g.res[p][stolen]++;
  }
  note(g, `${fname(p)} sent the Bandit to ${HEXES[i].name}${stolen ? ` and stole 1 ${RES_NAME[stolen]} from ${fname(t.o)}` : ''}.`);
  return true;
}
// Hexes a player may send the Bandit to.
export const banditTargets = (g, p) => g.tiles.map((t, i) => (t.o !== p && i !== g.bandit ? i : -1)).filter((i) => i >= 0);

// ---- draft ----
export function reinforce(g, p, i, n = 1) {
  const t = g.tiles[i];
  if (!active(g, p) || busy(g) || g.phase !== 'draft' || !t || t.o !== p || !Number.isInteger(n) || n < 1 || n > g.reserve) return false;
  if (g.hands[p].length >= MUST_TRADE && findSet(g.hands[p])) return false; // must trade first
  t.t += n;
  g.reserve -= n;
  g.placed.push([i, n]);
  if (!g.reserve) g.phase = 'attack';
  return true;
}
// Takes back the last draft placement this turn (before any attack).
export function undoPlace(g, p) {
  if (!active(g, p) || busy(g) || !g.placed.length || g.phase === 'fortify') return false;
  const [i, n] = g.placed.pop();
  if (g.tiles[i].o !== p || g.tiles[i].t <= n) return false;
  g.tiles[i].t -= n;
  g.reserve += n;
  g.phase = 'draft';
  return true;
}

// ---- war cards ----
function validSet(cards) {
  if (cards.length !== 3) return false;
  const types = cards.map((c) => c.type);
  const wilds = types.filter((t) => t === 'wild').length;
  const rest = types.filter((t) => t !== 'wild');
  if (wilds) return true;
  return new Set(rest).size === 1 || new Set(rest).size === 3;
}
// Indices of the best set in a hand (favoring sets that picture your own hexes), or null.
export function findSet(hand, g = null, p = 0) {
  let best = null, bestScore = -1;
  for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) for (let c = b + 1; c < hand.length; c++) {
    const set = [hand[a], hand[b], hand[c]];
    if (!validSet(set)) continue;
    const score = (g ? set.filter((x) => x.hex >= 0 && g.tiles[x.hex].o === p).length : 0) * 2 - set.filter((x) => x.type === 'wild').length;
    if (score > bestScore) { best = [a, b, c]; bestScore = score; }
  }
  return best;
}
export function tradeCards(g, p, idx = null) {
  if (!active(g, p) || busy(g) || g.phase !== 'draft') return false;
  const hand = g.hands[p];
  const pick = idx ?? findSet(hand, g, p);
  if (!Array.isArray(pick) || pick.length !== 3 || new Set(pick).size !== 3 || !pick.every((k) => Number.isInteger(k) && hand[k])) return false;
  const set = pick.map((k) => hand[k]);
  if (!validSet(set)) return false;
  const troops = tradeValue(g.trades);
  g.trades++;
  g.reserve += troops;
  const bonus = set.find((c) => c.hex >= 0 && g.tiles[c.hex].o === p);
  if (bonus) g.tiles[bonus.hex].t += 2;
  for (const k of [...pick].sort((x, y) => y - x)) hand.splice(k, 1);
  g.deck.unshift(...set); // traded cards go to the bottom of the deck
  g.tradedThisTurn = true;
  note(g, `${fname(p)} traded war cards for ${troops} troops${bonus ? ` (+2 on ${HEXES[bonus.hex].name})` : ''}.`);
  return true;
}

// ---- building ----
export function build(g, p, what, i = -1) {
  if (!active(g, p) || busy(g) || !COST[what] || !canAfford(g, p, what)) return false;
  if (what === 'fort' || what === 'camp') {
    const t = g.tiles[i];
    if (!t || t.o !== p || t[what]) return false;
    t[what] = 1;
  }
  for (const [k, n] of Object.entries(COST[what])) g.res[p][k] -= n;
  if (what === 'muster') {
    g.reserve += MUSTER_TROOPS;
    if (g.phase !== 'draft') g.phase = 'draft';
  }
  note(g, `${fname(p)} built ${what === 'fort' ? 'a Fort' : what === 'camp' ? 'a Camp' : 'a Muster'}${i >= 0 ? ` at ${HEXES[i].name}` : ` (+${MUSTER_TROOPS} troops)`}.`);
  return true;
}
export function bankTrade(g, p, give, get) {
  if (!active(g, p) || busy(g) || !RES.includes(give) || !RES.includes(get) || give === get || g.res[p][give] < BANK_RATE) return false;
  g.res[p][give] -= BANK_RATE;
  g.res[p][get]++;
  return true;
}

// ---- combat ----
// One exchange of dice. `fort` raises the defender's highest die by one.
function exchange(att, def, fort, rollDie) {
  const a = Array.from({ length: att }, rollDie).sort((x, y) => y - x);
  const d = Array.from({ length: def }, rollDie).sort((x, y) => y - x);
  if (fort) d[0] += 1;
  let al = 0, dl = 0;
  for (let k = 0; k < Math.min(a.length, d.length); k++) (a[k] > d[k] ? dl++ : al++);
  return { a, d, al, dl };
}
export const attackDice = (troops) => Math.min(3, troops - 1);
export const defendDice = (troops) => Math.min(2, troops);
export function canAttack(g, p, a, b) {
  const x = g.tiles[a], y = g.tiles[b];
  return active(g, p) && !busy(g) && g.phase !== 'fortify' && !g.reserve && !!x && !!y && adjacent(a, b) && x.o === p && y.o !== p && x.t >= 2;
}
export const attackTargets = (g, p, a) => (g.tiles[a]?.o === p ? ADJ[a].filter((b) => canAttack(g, p, a, b)) : []);
export function assault(g, p, a, b) {
  if (!canAttack(g, p, a, b)) return false;
  const x = g.tiles[a], y = g.tiles[b];
  g.phase = 'attack';
  g.placed = []; // placements are final once fighting starts
  const dice = attackDice(x.t);
  const r = exchange(dice, defendDice(y.t), !!y.fort, () => die(g));
  x.t -= r.al;
  y.t -= r.dl;
  const out = { ...r, conquered: false, dice };
  note(g, `⚔ ${HEXES[a].name} → ${HEXES[b].name}: ${r.a.join('·')} vs ${r.d.join('·')}${y.fort ? ' (Fort)' : ''}. Lost ${r.al}, defeated ${r.dl}.`);
  if (y.t <= 0) capture(g, p, a, b, dice, out);
  return out;
}
function capture(g, p, a, b, dice, out) {
  const x = g.tiles[a], y = g.tiles[b];
  const loser = y.o;
  y.o = p;
  y.t = 0;
  g.captured = true;
  out.conquered = true;
  const min = Math.min(dice, x.t - 1), max = x.t - 1;
  g.pending = { from: a, to: b, min: Math.max(1, min), max: Math.max(1, max) };
  note(g, `${fname(p)} captured ${HEXES[b].name}${y.fort || y.camp ? ` with its ${[y.fort ? 'Fort' : '', y.camp ? 'Camp' : ''].filter(Boolean).join(' and ')}` : ''}.`);
  if (!g.tiles.some((t) => t.o === loser)) {
    g.alive[loser] = false;
    g.hands[p].push(...g.hands[loser]);
    g.hands[loser] = [];
    note(g, `${FACTIONS[loser].name} has been eliminated.`);
    // The game is over for you when your own faction falls.
    if (g.alive.filter(Boolean).length === 1 || loser === 0) g.winner = p;
  }
}
// Moves troops into a freshly captured hex. Required before any other action.
export function move(g, p, n) {
  const m = g.pending;
  if (g.turn !== p || !m || !Number.isInteger(n) || n < m.min || n > m.max) return false;
  g.tiles[m.from].t -= n;
  g.tiles[m.to].t += n;
  g.pending = null;
  return true;
}
// Attacks until the hex falls or the attacker is down to `stop` troops (at least 1).
export function blitz(g, p, a, b, stop = 1) {
  let last = null, rounds = 0;
  while (canAttack(g, p, a, b) && g.tiles[a].t > Math.max(1, stop) && rounds++ < 500) {
    last = assault(g, p, a, b);
    if (last.conquered) break;
  }
  return last ? { ...last, rounds } : false;
}

// Exact chance that a blitz from `att` troops captures a hex with `def` troops (attacker keeps one behind).
const tables = new Map();
function table(ad, dd, fort) {
  const key = ad * 100 + dd * 10 + (fort ? 1 : 0);
  if (tables.has(key)) return tables.get(key);
  const outcomes = new Map();
  const n = ad + dd;
  for (let code = 0; code < 6 ** n; code++) {
    let c = code;
    const faces = [];
    for (let k = 0; k < n; k++) { faces.push(1 + (c % 6)); c = Math.floor(c / 6); }
    const seq = faces.slice();
    const r = exchange(ad, dd, fort, () => seq.shift());
    const k2 = r.al * 10 + r.dl;
    outcomes.set(k2, (outcomes.get(k2) || 0) + 1);
  }
  const out = [...outcomes].map(([k, w]) => [Math.floor(k / 10), k % 10, w / 6 ** n]);
  tables.set(key, out);
  return out;
}
const oddsMemo = new Map();
export function captureOdds(att, def, fort = false) {
  att = Math.min(att, 80);
  def = Math.min(def, 80);
  const key = att * 1000 + def * 2 + (fort ? 1 : 0);
  if (oddsMemo.has(key)) return oddsMemo.get(key);
  let v;
  if (def <= 0) v = 1;
  else if (att <= 1) v = 0;
  else {
    v = 0;
    for (const [al, dl, pr] of table(attackDice(att), defendDice(def), fort)) v += pr * captureOdds(att - al, def - dl, fort);
  }
  oddsMemo.set(key, v);
  return v;
}

// ---- fortify and end of turn ----
export function fortify(g, p, a, b, n) {
  const x = g.tiles[a];
  if (!active(g, p) || busy(g) || g.fortified || g.reserve || !x || x.o !== p || !reach(g, a).includes(b) || !Number.isInteger(n) || n < 1 || n >= x.t) return false;
  x.t -= n;
  g.tiles[b].t += n;
  g.fortified = true;
  g.phase = 'fortify';
  g.placed = [];
  note(g, `${fname(p)} moved ${n} troops from ${HEXES[a].name} to ${HEXES[b].name}.`);
  return true;
}
export function canEnd(g, p) {
  return g.winner === null && g.turn === p && !busy(g) && !g.reserve;
}
export function endTurn(g, p) {
  if (!canEnd(g, p)) return false;
  if (g.captured && g.deck.length) {
    g.hands[p].push(g.deck.pop());
    note(g, `${fname(p)} earned a war card.`);
  }
  if (g.mode === 'dominance' && owned(g, p) >= DOMINANCE) {
    g.winner = p;
    note(g, `${FACTIONS[p].name} dominates the world with ${owned(g, p)} hexes.`);
    return true;
  }
  let q = p;
  do {
    q = (q + 1) % g.players;
    if (q === 0) g.round++;
  } while (!g.alive[q]);
  if (g.round > MAX_ROUNDS) {
    g.winner = [...Array(g.players).keys()].filter((k) => g.alive[k]).sort((x, y) => owned(g, y) - owned(g, x))[0];
    note(g, 'The age ends. The largest empire wins.');
    return true;
  }
  begin(g, q);
  return true;
}
export function forfeit(g) {
  if (g.winner !== null) return false;
  g.alive[0] = false;
  const rivals = [...Array(g.players).keys()].filter((k) => k && g.alive[k]).sort((x, y) => owned(g, y) - owned(g, x));
  g.winner = rivals[0] ?? 1;
  note(g, 'You withdrew from the war.');
  return true;
}

// ---- CPU ----
// One action at a time so the UI can show each move. Returns false once the CPU has ended its turn.
const SKILL = [
  { odds: 0.72, cont: 0.5, build: 0.5, careless: 0.25 },
  { odds: 0.6, cont: 1, build: 1, careless: 0.08 },
  { odds: 0.52, cont: 1.6, build: 1, careless: 0 },
];
function threat(g, i) {
  const p = g.tiles[i].o;
  return ADJ[i].reduce((m, j) => (g.tiles[j].o !== p ? Math.max(m, g.tiles[j].t) : m), 0);
}
// How much side p wants hex i (continent completion, breaking a rival continent, weakness).
function want(g, p, i, w) {
  const k = HEXES[i].cont;
  const ids = CONT_HEXES[k];
  const mine = ids.filter((j) => g.tiles[j].o === p).length;
  let v = 1 + (mine / ids.length) * 3 * w.cont + (mine === ids.length - 1 ? 4 * w.cont : 0);
  if (ownsContinent(g, g.tiles[i].o, k)) v += 3 * w.cont; // break their bonus
  if (owned(g, g.tiles[i].o) <= 2) v += 4; // finish a faction and take its cards
  return v + pips(g.tiles[i].num) * 0.2;
}
export function cpuStep(g) {
  const p = g.turn;
  if (g.winner !== null || p === 0) return false;
  const w = SKILL[g.skill];
  g.acts = (g.acts || 0) + 1;
  if (g.acts > 120) { g.pending && move(g, p, g.pending.max); g.reserve = 0; g.acts = 0; endTurn(g, p); return false; }
  if (g.pendingBandit) {
    // Block the richest enemy hex that touches us, or the best enemy hex overall.
    const opts = banditTargets(g, p).sort((a, b) => pips(g.tiles[b].num) + (isBorder(g, b) ? 1 : 0) - pips(g.tiles[a].num) - (isBorder(g, a) ? 1 : 0));
    placeBandit(g, p, opts[0]);
    return true;
  }
  if (g.pending) {
    // Push forward if the new hex faces enemies; keep a third behind if the old one still does.
    const m = g.pending;
    const front = ADJ[m.to].some((j) => g.tiles[j].o !== p);
    const back = ADJ[m.from].some((j) => j !== m.to && g.tiles[j].o !== p);
    move(g, p, !front ? m.min : back ? Math.max(m.min, m.max - Math.floor(m.max / 3)) : m.max);
    return true;
  }
  if (g.phase === 'draft' && findSet(g.hands[p]) && (g.hands[p].length >= 4 || g.reserve < 6)) {
    tradeCards(g, p);
    return true;
  }
  // Build: Forts on the most threatened border, Camps where safe-ish, otherwise Muster.
  if (rnd(g) < w.build) {
    const borders = g.tiles.map((t, i) => (t.o === p && isBorder(g, i) ? i : -1)).filter((i) => i >= 0);
    const fortAt = borders.filter((i) => !g.tiles[i].fort).sort((a, b) => threat(g, b) - threat(g, a))[0];
    if (fortAt !== undefined && canAfford(g, p, 'fort') && threat(g, fortAt) >= 3) return build(g, p, 'fort', fortAt), true;
    const campAt = g.tiles.map((t, i) => (t.o === p && !t.camp ? i : -1)).filter((i) => i >= 0).sort((a, b) => threat(g, a) - threat(g, b))[0];
    if (campAt !== undefined && canAfford(g, p, 'camp')) return build(g, p, 'camp', campAt), true;
    if (canAfford(g, p, 'muster')) return build(g, p, 'muster'), true;
    const r = g.res[p];
    const give = RES.find((k) => r[k] >= BANK_RATE + 1);
    const need = RES.filter((k) => k !== give).sort((a, b) => r[a] - r[b])[0];
    if (give && need) return bankTrade(g, p, give, need), true;
  }
  if (g.reserve > 0 && g.phase === 'draft') {
    // Stack on the border hex with the best attack or the worst threat.
    const borders = g.tiles.map((t, i) => (t.o === p && isBorder(g, i) ? i : -1)).filter((i) => i >= 0);
    const score = (i) => Math.max(...ADJ[i].filter((j) => g.tiles[j].o !== p).map((j) => want(g, p, j, w) * 2 - g.tiles[j].t * 0.5), 0) + threat(g, i) * 0.4 - g.tiles[i].t * 0.15;
    const best = borders.sort((a, b) => score(b) - score(a))[0] ?? g.tiles.findIndex((t) => t.o === p);
    const n = g.reserve > 4 && rnd(g) < 0.4 ? Math.ceil(g.reserve / 2) : g.reserve;
    reinforce(g, p, best, n);
    return true;
  }
  if (g.phase !== 'fortify') {
    let best = null;
    for (let a = 0; a < N_HEX; a++) {
      if (g.tiles[a].o !== p || g.tiles[a].t < 2) continue;
      for (const b of attackTargets(g, p, a)) {
        const odds = captureOdds(g.tiles[a].t, g.tiles[b].t, !!g.tiles[b].fort);
        if (odds < w.odds && !(rnd(g) < w.careless)) continue;
        const v = odds * want(g, p, b, w) - (1 - odds) * 1.5;
        if (!best || v > best.v) best = { a, b, v };
      }
    }
    if (best) {
      blitz(g, p, best.a, best.b, g.skill === 2 ? 2 : 1);
      return true;
    }
  }
  if (!g.fortified) {
    // Move the biggest idle interior stack toward the most threatened reachable border.
    const idle = g.tiles.map((t, i) => (t.o === p && !isBorder(g, i) && t.t > 1 ? i : -1)).filter((i) => i >= 0).sort((a, b) => g.tiles[b].t - g.tiles[a].t)[0];
    if (idle !== undefined) {
      const to = reach(g, idle).filter((i) => isBorder(g, i)).sort((a, b) => threat(g, b) - g.tiles[b].t * 0.3 - (threat(g, a) - g.tiles[a].t * 0.3))[0];
      if (to !== undefined && fortify(g, p, idle, to, g.tiles[idle].t - 1)) return true;
    }
  }
  g.acts = 0;
  endTurn(g, p);
  return false;
}

// ---- save / resume ----
const int = (x, min, max) => (Number.isInteger(x) && x >= min && x <= max ? x : null);
export function snapshot(g) {
  return JSON.parse(JSON.stringify({ ...g, log: g.log.slice(-30) }));
}
// Validates a saved game. Returns a playable state, or null if anything is malformed.
export function restore(raw) {
  try {
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
    const players = raw.players === 4 ? 4 : raw.players === 3 ? 3 : null;
    const skill = int(raw.skill, 0, 2), turn = int(raw.turn, 0, 3), round = int(raw.round, 1, MAX_ROUNDS + 1);
    const reserve = int(raw.reserve, 0, 9999), trades = int(raw.trades, 0, 999), bandit = int(raw.bandit, -1, N_HEX - 1);
    const rs = int(raw.rs, -2147483648, 2147483647);
    if (!players || [skill, turn, round, reserve, trades, bandit, rs].includes(null) || turn >= players) return null;
    if (!(raw.winner === null || int(raw.winner, 0, players - 1) !== null)) return null;
    if (!['conquest', 'dominance'].includes(raw.mode) || !['draft', 'attack', 'fortify'].includes(raw.phase)) return null;
    if (!Array.isArray(raw.tiles) || raw.tiles.length !== N_HEX) return null;
    const tiles = raw.tiles.map((t) => {
      const o = int(t?.o, 0, players - 1), troops = int(t?.t, 0, 9999), num = int(t?.num, 2, 12);
      if (o === null || troops === null || num === null || num === 7 || !RES.includes(t.res)) throw Error('tile');
      return { o, t: troops, res: t.res, num, fort: t.fort === 1 ? 1 : 0, camp: t.camp === 1 ? 1 : 0 };
    });
    const pending = raw.pending == null ? null : (() => {
      const m = raw.pending;
      const from = int(m.from, 0, N_HEX - 1), to = int(m.to, 0, N_HEX - 1), min = int(m.min, 1, 9999), max = int(m.max, 1, 9999);
      if ([from, to, min, max].includes(null) || min > max || !adjacent(from, to) || tiles[from].o !== turn || tiles[to].o !== turn) throw Error('pending');
      return { from, to, min, max };
    })();
    if (tiles.some((t, i) => t.t < 1 && !(pending && pending.to === i))) return null;
    const card = (c) => {
      if (!c || !(CARD_TYPES.includes(c.type) || c.type === 'wild')) throw Error('card');
      const hex = int(c.hex, -1, N_HEX - 1);
      if (hex === null) throw Error('card');
      return { type: c.type, hex };
    };
    const hands = Array.isArray(raw.hands) && raw.hands.length === players ? raw.hands.map((h) => (Array.isArray(h) && h.length <= 44 ? h.map(card) : null)) : null;
    if (!hands || hands.includes(null) || !Array.isArray(raw.deck) || raw.deck.length > 44) return null;
    const res = Array.isArray(raw.res) && raw.res.length === players ? raw.res.map((r) => {
      const o = {};
      for (const k of RES) { o[k] = int(r?.[k], 0, 99); if (o[k] === null) throw Error('res'); }
      return o;
    }) : null;
    const alive = Array.isArray(raw.alive) && raw.alive.length === players ? raw.alive.map((x) => x === true) : null;
    if (!res || !alive) return null;
    const placed = Array.isArray(raw.placed) ? raw.placed.filter((x) => Array.isArray(x) && int(x[0], 0, N_HEX - 1) !== null && int(x[1], 1, 9999) !== null).slice(-40) : [];
    const produced = Array.isArray(raw.produced) ? raw.produced.filter((i) => int(i, 0, N_HEX - 1) !== null) : [];
    const roll = Array.isArray(raw.roll) && raw.roll.length === 2 && raw.roll.every((d) => int(d, 1, 6) !== null) ? [...raw.roll] : null;
    const log = Array.isArray(raw.log) ? raw.log.filter((t) => typeof t === 'string').slice(-30).map((t) => t.slice(0, 200)) : [];
    return {
      v: 1, mode: raw.mode, players, skill, rs, turn, round, phase: raw.phase, reserve, roll, produced, bandit, pendingBandit: raw.pendingBandit === true,
      pending, captured: raw.captured === true, fortified: raw.fortified === true, tradedThisTurn: raw.tradedThisTurn === true,
      tiles, hands, deck: raw.deck.map(card), trades, res, alive, winner: raw.winner, log, placed,
    };
  } catch {
    return null;
  }
}
