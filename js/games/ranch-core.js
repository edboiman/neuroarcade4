// Gloop Ranch engine: a top-down, mobile-first creature-ranching sim. Pure and deterministic (fixed steps, seeded RNG
// kept in the state as `s.rs`), serializable, no DOM. Original creatures and names.
//
// Loop: vacuum gloops (and food) into a 4-slot tank, shoot gloops into Pens on the ranch, feed them fruit, vegetables
// or hens, collect the gems they produce and sell gems at the Exchange, whose prices drift daily and sag when you sell
// a lot of one kind. A gloop that eats another kind's gem becomes a hybrid (two gems per meal, both diets). A hybrid
// that eats a third kind's gem becomes Murk, which eats other gloops; well water dissolves it. Casual mode has no Murk;
// Rush mode is five days at fixed prices for the highest earnings.

export const TILE = 32;
export const DT = 1 / 30;
export const DAY_LEN = 240; // seconds of play per in-game day
export const RUSH_DAYS = 5;
export const MAX_GLOOPS = 70, MAX_ITEMS = 140, MAX_MURK = 12;

export const GLOOPS = {
  pip: { name: 'Pip', color: '#ff9ccf', diet: 'any', fav: 'sunberry', gem: 6, speed: 34, zone: 'meadow' },
  moss: { name: 'Moss', color: '#7ed957', diet: 'veg', fav: 'rootcap', gem: 12, speed: 30, zone: 'meadow' },
  pebble: { name: 'Pebble', color: '#c2b8a3', diet: 'fruit', fav: 'moonplum', gem: 16, speed: 48, zone: 'dunes' },
  ember: { name: 'Ember', color: '#ff8a3d', diet: 'meat', fav: 'hen', gem: 22, speed: 40, zone: 'dunes', jumper: true },
  frost: { name: 'Frost', color: '#a8e8ff', diet: 'meat', fav: 'hen', gem: 30, speed: 32, zone: 'grotto' },
  glint: { name: 'Glint', color: '#5ef0d6', diet: 'fruit', fav: 'moonplum', gem: 42, speed: 56, zone: 'grotto', shy: true },
};
export const KINDS = Object.keys(GLOOPS);
export const FOODS = {
  sunberry: { name: 'Sunberry', type: 'fruit', color: '#ffcf3d' },
  moonplum: { name: 'Moonplum', type: 'fruit', color: '#a78bfa' },
  rootcap: { name: 'Rootcap', type: 'veg', color: '#ff9f5a' },
  leafkale: { name: 'Leafkale', type: 'veg', color: '#56c271' },
  hen: { name: 'Hen', type: 'meat', color: '#f4efe6' },
};
export const eats = (diet, food) => diet === 'any' || FOODS[food]?.type === diet;

// ---- maps ----
// Ranch plots (5x5 tiles), structures and gates. Wild zones have obstacles, food sources and gloop populations.
const P = (tx, ty) => ({ x: tx * TILE, y: ty * TILE, w: 5 * TILE, h: 5 * TILE });
export const ZONES = {
  ranch: {
    name: 'Your Ranch', w: 26 * TILE, h: 20 * TILE, ground: '#2f6a3a', ground2: '#367a42', spawn: { x: 20 * TILE, y: 10 * TILE },
    plots: [P(2, 2), P(8, 2), P(14, 2), P(2, 12), P(8, 12), P(14, 12)],
    exchange: { x: 22 * TILE, y: 4 * TILE, r: 30 },
    shop: { x: 22 * TILE, y: 10 * TILE, r: 26 },
    well: { x: 22 * TILE, y: 16 * TILE, r: 22 },
    obstacles: [],
    gates: [
      { to: 'meadow', x: 25 * TILE, y: 8 * TILE, w: TILE, h: 4 * TILE, arrive: { x: 2 * TILE, y: 12 * TILE } },
      { to: 'dunes', x: 9 * TILE, y: 19 * TILE, w: 4 * TILE, h: TILE, arrive: { x: 14 * TILE, y: 2 * TILE } },
      { to: 'grotto', x: 9 * TILE, y: 0, w: 4 * TILE, h: TILE, arrive: { x: 14 * TILE, y: 21 * TILE } },
    ],
  },
  meadow: {
    name: 'Sunny Meadow', w: 30 * TILE, h: 24 * TILE, ground: '#4a8a3a', ground2: '#559a44', spawn: { x: 2 * TILE, y: 12 * TILE },
    obstacles: [[8, 5, 1.2], [14, 9, 1.4], [22, 6, 1.1], [6, 17, 1.3], [17, 18, 1.2], [25, 15, 1.5], [12, 14, 0.9]].map(([x, y, r]) => ({ x: x * TILE, y: y * TILE, r: r * TILE, kind: 'tree' })),
    sources: [[10, 4, 'sunberry'], [20, 10, 'sunberry'], [5, 20, 'rootcap'], [24, 19, 'rootcap'], [16, 3, 'leafkale'], [27, 8, 'sunberry']].map(([x, y, f]) => ({ x: x * TILE, y: y * TILE, food: f })),
    pop: { pip: 9, moss: 6 },
    gates: [{ to: 'ranch', x: 0, y: 10 * TILE, w: TILE, h: 4 * TILE, arrive: { x: 23 * TILE, y: 10 * TILE } }],
  },
  dunes: {
    name: 'Ember Dunes', w: 30 * TILE, h: 24 * TILE, ground: '#b9824a', ground2: '#c58e55', spawn: { x: 14 * TILE, y: 2 * TILE },
    obstacles: [[6, 6, 1.4], [20, 5, 1.2], [9, 15, 1.6], [23, 14, 1.3], [15, 20, 1.1], [26, 20, 1.2]].map(([x, y, r]) => ({ x: x * TILE, y: y * TILE, r: r * TILE, kind: 'rock' })),
    sources: [[4, 10, 'moonplum'], [18, 11, 'hen'], [26, 9, 'moonplum'], [12, 21, 'hen'], [22, 22, 'leafkale']].map(([x, y, f]) => ({ x: x * TILE, y: y * TILE, food: f })),
    pop: { pebble: 7, ember: 5, pip: 3 },
    gates: [{ to: 'ranch', x: 12 * TILE, y: 0, w: 4 * TILE, h: TILE, arrive: { x: 11 * TILE, y: 18 * TILE } }],
  },
  grotto: {
    name: 'Crystal Grotto', w: 30 * TILE, h: 24 * TILE, ground: '#2b3a6b', ground2: '#334579', spawn: { x: 14 * TILE, y: 21 * TILE },
    obstacles: [[7, 6, 1.3], [15, 8, 1.1], [23, 5, 1.5], [5, 15, 1.2], [19, 15, 1.4], [26, 12, 1.0]].map(([x, y, r]) => ({ x: x * TILE, y: y * TILE, r: r * TILE, kind: 'crystal' })),
    sources: [[11, 4, 'moonplum'], [21, 11, 'hen'], [4, 9, 'moonplum'], [25, 18, 'hen'], [12, 17, 'rootcap']].map(([x, y, f]) => ({ x: x * TILE, y: y * TILE, food: f })),
    pop: { glint: 5, frost: 6, moss: 3 },
    gates: [{ to: 'ranch', x: 12 * TILE, y: 23 * TILE, w: 4 * TILE, h: TILE, arrive: { x: 11 * TILE, y: 2 * TILE } }],
  },
};
export const UNLOCK = { meadow: 0, dunes: 1200, grotto: 3500 };

// ---- buildings and upgrades ----
export const BUILD = {
  pen: { name: 'Pen', cost: 250, text: 'Keeps gloops in. Shoot gloops and their food inside.' },
  garden: { name: 'Garden', cost: 200, text: 'Shoot in a fruit or vegetable to plant it; it keeps producing.' },
  coop: { name: 'Coop', cost: 300, text: 'Raises hens, food for meat-eating gloops.' },
};
export const PLOT_UP = {
  pen: [{ id: 'walls', name: 'High walls', cost: 250, text: 'Ember gloops can no longer hop out.' }, { id: 'collector', name: 'Gem collector', cost: 400, text: 'Gathers gems in the pen for you to collect in one tap.' }, { id: 'feeder', name: 'Auto-feeder', cost: 450, text: 'Holds up to 20 food and feeds hungry gloops in the pen.' }],
  garden: [{ id: 'sprinkler', name: 'Sprinkler', cost: 300, text: 'Crops grow almost twice as fast.' }],
  coop: [{ id: 'nest', name: 'Nest boxes', cost: 300, text: 'More hens, raised faster.' }],
};
export const SHOP = [
  { id: 'slots5', name: 'Tank: 5 slots', cost: 600, need: null },
  { id: 'slots6', name: 'Tank: 6 slots', cost: 1500, need: 'slots5' },
  { id: 'cap20', name: 'Tank: 20 per slot', cost: 500, need: null },
  { id: 'cap30', name: 'Tank: 30 per slot', cost: 1400, need: 'cap20' },
  { id: 'boots', name: 'Trail boots (+20% speed)', cost: 700, need: null },
  { id: 'vac', name: 'Long nozzle (+30% vac reach)', cost: 800, need: null },
];

// ---- goals: a guided path for players who are new to this kind of game ----
export const GOALS = [
  { id: 'catch3', text: 'Go right to the Meadow and vacuum up 3 Pip gloops', test: (s) => s.stats.caughtPip >= 3, reward: 50 },
  { id: 'pen', text: 'Back on the ranch, build a Pen on an empty plot', test: (s) => s.plots.some((p) => p.type === 'pen'), reward: 50 },
  { id: 'penned', text: 'Shoot a gloop into your Pen', test: (s) => s.zones.ranch.gloops.some((g) => g.pen >= 0), reward: 40 },
  { id: 'feed', text: 'Bring food from the Meadow and feed a gloop', test: (s) => s.stats.fed >= 1, reward: 60 },
  { id: 'sell10', text: 'Sell 10 gems at the Exchange', test: (s) => s.stats.sold >= 10, reward: 100 },
  { id: 'garden', text: 'Build a Garden and shoot a crop into it', test: (s) => s.plots.some((p) => p.type === 'garden' && p.crop), reward: 100 },
  { id: 'hybrid', text: 'Let a gloop eat another kind’s gem to make a hybrid', test: (s) => s.stats.hybrids >= 1, reward: 150 },
  { id: 'earn1k', text: 'Earn 1,000 coins in total', test: (s) => s.stats.earned >= 1000, reward: 150 },
  { id: 'dunes', text: 'Open the Ember Dunes (south gate)', test: (s) => s.unlocked.dunes, reward: 200 },
  { id: 'ember', text: 'Catch an Ember gloop. Pens need High walls for them', test: (s) => s.stats.caughtEmber >= 1, reward: 150 },
  { id: 'coop', text: 'Build a Coop to raise hens', test: (s) => s.plots.some((p) => p.type === 'coop'), reward: 150 },
  { id: 'grotto', text: 'Open the Crystal Grotto (north gate)', test: (s) => s.unlocked.grotto, reward: 400 },
  { id: 'glint', text: 'Sell a Glint gem', test: (s) => (s.stats.soldBy.glint || 0) >= 1, reward: 300 },
  { id: 'earn10k', text: 'Earn 10,000 coins in total', test: (s) => s.stats.earned >= 10000, reward: 1000 },
];

// ---- RNG and helpers ----
function rnd(s) {
  let t = (s.rs = (s.rs + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const note = (s, t) => { s.log.push({ day: s.day, t }); if (s.log.length > 30) s.log.shift(); };
export const inRect = (p, r, m = 0) => p.x >= r.x + m && p.x <= r.x + r.w - m && p.y >= r.y + m && p.y <= r.y + r.h - m;
export const gloopName = (g) => (g.murk ? 'Murk' : g.k2 ? `${GLOOPS[g.k].name}-${GLOOPS[g.k2].name}` : GLOOPS[g.k].name);
export const itemName = (it) => (it.t === 'gem' ? `${GLOOPS[it.sub].name} gem` : it.t === 'gloop' ? `${GLOOPS[it.sub].name} gloop` : it.t === 'water' ? 'Water' : FOODS[it.sub].name);

// ---- setup ----
export function create(opts = {}, rng = Math.random) {
  const mode = ['ranch', 'casual', 'rush'].includes(opts.mode) ? opts.mode : 'ranch';
  const s = {
    v: 1, mode, rs: Math.floor(rng() * 4294967296) | 0, t: 0, day: 1, zone: 'ranch', coins: mode === 'rush' ? 400 : 250, over: false,
    player: { x: ZONES.ranch.spawn.x, y: ZONES.ranch.spawn.y, fx: 1, fy: 0, mx: 0, my: 0, vac: false, shootCd: 0, waterCd: 0 },
    tank: Array.from({ length: 4 }, () => null), sel: 0, cap: 10, up: {},
    zones: Object.fromEntries(Object.keys(ZONES).map((z) => [z, { gloops: [], items: [], stocked: 0, src: (ZONES[z].sources || []).map(() => 0) }])),
    plots: ZONES.ranch.plots.map(() => ({ type: null, up: {}, crop: null, timer: 0, stash: {}, feed: [] })),
    unlocked: { meadow: true, dunes: false, grotto: false },
    market: { price: {}, sat: Object.fromEntries(KINDS.map((k) => [k, 0])) },
    stats: { caughtPip: 0, caughtEmber: 0, caught: 0, fed: 0, sold: 0, hybrids: 0, murk: 0, earned: 0, soldBy: {} },
    goal: 0, nextId: 1, log: [], events: [],
  };
  reprice(s);
  stock(s, 'meadow');
  note(s, 'Welcome to your ranch. Follow the goal at the top to get started.');
  return s;
}

// ---- market ----
// Daily drift: each kind ±30% around its base, the whole market ±10%; selling a lot saturates a kind (down to half
// price) and saturation halves each day. Rush mode uses fixed base prices.
function reprice(s) {
  const all = 0.9 + rnd(s) * 0.2;
  for (const k of KINDS) s.market.price[k] = s.mode === 'rush' ? GLOOPS[k].gem : Math.max(1, Math.round(GLOOPS[k].gem * all * (0.7 + rnd(s) * 0.6)));
}
export const priceOf = (s, k) => (s.mode === 'rush' ? GLOOPS[k].gem : Math.max(1, Math.round(s.market.price[k] * (1 - 0.5 * Math.min(1, s.market.sat[k])))));
export function sellGem(s, k) {
  const p = priceOf(s, k);
  s.coins += p;
  s.stats.earned += p;
  s.stats.sold++;
  s.stats.soldBy[k] = (s.stats.soldBy[k] || 0) + 1;
  if (s.mode !== 'rush') s.market.sat[k] = Math.min(1, s.market.sat[k] + 1 / 60);
  return p;
}

// ---- spawning ----
function addGloop(s, zone, k, x, y, extra = {}) {
  const Z = s.zones[zone];
  if (Z.gloops.length >= MAX_GLOOPS) return null;
  const g = { id: s.nextId++, k, k2: null, murk: false, x, y, vx: 0, vy: 0, hunger: rnd(s) * 0.6, hop: rnd(s) * 2, pen: -1, digest: 0, meal: null, ...extra };
  Z.gloops.push(g);
  return g;
}
function addItem(s, zone, t, sub, x, y, vx = 0, vy = 0) {
  const Z = s.zones[zone];
  if (Z.items.length >= MAX_ITEMS) { const old = Z.items.findIndex((i) => i.t === 'food' && !i.held); if (old >= 0) Z.items.splice(old, 1); else return null; }
  const it = { id: s.nextId++, t, sub, x, y, vx, vy, age: 0 };
  Z.items.push(it);
  return it;
}
// Top wild populations up to their targets (on first visit and every new day).
function stock(s, zone) {
  const z = ZONES[zone];
  if (!z.pop) return;
  const Z = s.zones[zone];
  for (const [k, n] of Object.entries(z.pop)) {
    let have = Z.gloops.filter((g) => g.k === k && !g.murk).length;
    for (let tries = 0; have < n && tries < 50; tries++) {
      const x = TILE * 3 + rnd(s) * (z.w - TILE * 6), y = TILE * 3 + rnd(s) * (z.h - TILE * 6);
      if (z.obstacles.some((o) => dist2(o, { x, y }) < (o.r + 20) ** 2) || dist2({ x, y }, z.spawn) < (TILE * 5) ** 2) continue;
      addGloop(s, zone, k, x, y);
      have++;
    }
  }
  Z.stocked = s.day;
}

// ---- player actions (called by the UI every step with the stick and buttons) ----
export const slots = (s) => (s.up.slots6 ? 6 : s.up.slots5 ? 5 : 4);
export const capacity = (s) => (s.up.cap30 ? 30 : s.up.cap20 ? 20 : 10);
export const speed = (s) => (s.up.boots ? 168 : 140);
export const vacRange = (s) => (s.up.vac ? 117 : 90);
export function control(s, mx, my, vac) {
  const len = Math.hypot(mx, my);
  s.player.mx = len > 1 ? mx / len : mx;
  s.player.my = len > 1 ? my / len : my;
  if (len > 0.2) { s.player.fx = mx / len; s.player.fy = my / len; }
  s.player.vac = !!vac;
}
function tankAdd(s, t, sub) {
  const cap = capacity(s);
  let i = s.tank.findIndex((x) => x && x.t === t && x.sub === sub && x.n < cap);
  if (i < 0) i = s.tank.findIndex((x) => !x);
  if (i < 0) return false;
  if (!s.tank[i]) s.tank[i] = { t, sub, n: 0 };
  s.tank[i].n++;
  return true;
}
export function select(s, i) {
  if (Number.isInteger(i) && i >= 0 && i < slots(s)) s.sel = i;
}
// Shoot one unit of the selected slot forward.
export function shoot(s) {
  const slot = s.tank[s.sel];
  if (!slot || s.player.shootCd > 0) return false;
  const p = s.player;
  const x = p.x + p.fx * 22, y = p.y + p.fy * 22;
  const sp = 300;
  if (slot.t === 'gloop') {
    const g = addGloop(s, s.zone, slot.sub, x, y, { vx: p.fx * sp, vy: p.fy * sp, hunger: 0.5 });
    if (!g) return false;
  } else if (!addItem(s, s.zone, slot.t, slot.sub, x, y, p.fx * sp, p.fy * sp)) return false;
  if (--slot.n <= 0) s.tank[s.sel] = null;
  p.shootCd = 0.16;
  return true;
}
// Drop everything in the selected slot (QOL for clearing the tank).
export function dump(s) {
  let n = 0;
  while (s.tank[s.sel] && n < 40) { s.player.shootCd = 0; if (!shoot(s)) break; n++; }
  return n;
}
export const near = (s, o, r) => dist2(s.player, o) <= (r + 30) ** 2;
// Sell every gem in the tank (when standing at the Exchange).
export function sellAll(s) {
  if (s.zone !== 'ranch' || !near(s, ZONES.ranch.exchange, ZONES.ranch.exchange.r)) return 0;
  let total = 0;
  s.tank.forEach((x, i) => { if (x && x.t === 'gem') { for (let k = 0; k < x.n; k++) total += sellGem(s, x.sub); s.tank[i] = null; } });
  if (total) note(s, `Sold gems for ${total} coins.`);
  return total;
}
export function plotAt(s) {
  if (s.zone !== 'ranch') return -1;
  return ZONES.ranch.plots.findIndex((r) => inRect(s.player, r, -10));
}
export function build(s, i, type) {
  const p = s.plots[i];
  if (!p || p.type || !BUILD[type] || s.coins < BUILD[type].cost) return false;
  s.coins -= BUILD[type].cost;
  Object.assign(p, { type, up: {}, crop: null, timer: 0, stash: {}, feed: [] });
  note(s, `Built a ${BUILD[type].name}.`);
  return true;
}
export function upgradePlot(s, i, id) {
  const p = s.plots[i];
  const u = p && PLOT_UP[p.type]?.find((x) => x.id === id);
  if (!u || p.up[id] || s.coins < u.cost) return false;
  s.coins -= u.cost;
  p.up[id] = 1;
  return true;
}
// Clearing a plot refunds half its build cost; penned gloops are released, a collector stash is lost.
export function demolish(s, i) {
  const p = s.plots[i];
  if (!p || !p.type) return false;
  s.coins += Math.floor(BUILD[p.type].cost / 2);
  for (const g of s.zones.ranch.gloops) if (g.pen === i) g.pen = -1;
  Object.assign(p, { type: null, up: {}, crop: null, timer: 0, stash: {}, feed: [] });
  return true;
}
export function collect(s, i) {
  const p = s.plots[i];
  if (!p || p.type !== 'pen') return 0;
  let n = 0;
  for (const k of Object.keys(p.stash)) while (p.stash[k] > 0 && tankAdd(s, 'gem', k)) { p.stash[k]--; n++; }
  for (const k of Object.keys(p.stash)) if (!p.stash[k]) delete p.stash[k];
  return n;
}
export function buy(s, id) {
  const it = SHOP.find((x) => x.id === id);
  if (!it || s.up[id] || (it.need && !s.up[it.need]) || s.coins < it.cost) return false;
  s.coins -= it.cost;
  s.up[id] = 1;
  while (s.tank.length < slots(s)) s.tank.push(null);
  return true;
}
export function unlockZone(s, z) {
  if (s.unlocked[z] || UNLOCK[z] == null || s.coins < UNLOCK[z] || (s.mode === 'rush' && z === 'grotto')) return false;
  s.coins -= UNLOCK[z];
  s.unlocked[z] = true;
  note(s, `${ZONES[z].name} is open.`);
  return true;
}
export function gateAt(s) {
  return (ZONES[s.zone].gates || []).find((g) => inRect(s.player, { x: g.x - 24, y: g.y - 24, w: g.w + 48, h: g.h + 48 })) || null;
}
export function travel(s, gate) {
  if (!gate || !s.unlocked[gate.to] && gate.to !== 'ranch') return false;
  s.zone = gate.to;
  s.player.x = gate.arrive.x;
  s.player.y = gate.arrive.y;
  if (gate.to !== 'ranch' && s.zones[gate.to].stocked < s.day) stock(s, gate.to);
  return true;
}

// ---- simulation ----
function move(s, zone, o, r) {
  const z = ZONES[zone];
  o.x = clamp(o.x + o.vx * DT, r, z.w - r);
  o.y = clamp(o.y + o.vy * DT, r, z.h - r);
  for (const ob of z.obstacles) {
    const d2 = dist2(o, ob), min = ob.r + r;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 1;
      o.x = ob.x + ((o.x - ob.x) / d) * min;
      o.y = ob.y + ((o.y - ob.y) / d) * min;
    }
  }
}
function vacuum(s, zone) {
  const p = s.player, Z = s.zones[zone];
  const R = vacRange(s), cos = Math.cos((40 * Math.PI) / 180);
  const inCone = (o) => {
    const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
    return d < R && (d < 18 || (dx * p.fx + dy * p.fy) / d > cos) ? d : -1;
  };
  const pull = (o, d) => {
    const nx = p.x + p.fx * 14 - o.x, ny = p.y + p.fy * 14 - o.y, n = Math.hypot(nx, ny) || 1;
    o.vx = (nx / n) * 240;
    o.vy = (ny / n) * 240;
    return d < 20;
  };
  for (let i = Z.items.length - 1; i >= 0; i--) {
    const it = Z.items[i], d = inCone(it);
    if (d >= 0 && pull(it, d) && tankAdd(s, it.t, it.sub)) Z.items.splice(i, 1);
  }
  for (let i = Z.gloops.length - 1; i >= 0; i--) {
    const g = Z.gloops[i];
    if (g.murk || g.k2) continue; // Murk resists the vac; hybrids are too big for the tank
    const d = inCone(g);
    if (d >= 0 && pull(g, d) && tankAdd(s, 'gloop', g.k)) {
      Z.gloops.splice(i, 1);
      s.stats.caught++;
      if (g.k === 'pip') s.stats.caughtPip++;
      if (g.k === 'ember') s.stats.caughtEmber++;
    }
  }
  // the ranch well gives water
  if (zone === 'ranch' && p.waterCd <= 0 && inCone(ZONES.ranch.well) >= 0 && tankAdd(s, 'water', 'water')) p.waterCd = 0.35;
}
// Gloop needs and behaviour.
function think(s, zone, g) {
  const Z = s.zones[zone];
  const K = GLOOPS[g.k];
  if (g.murk) {
    let best = null, bd = 220 * 220;
    for (const o of Z.gloops) if (!o.murk) { const d = dist2(g, o); if (d < bd) { bd = d; best = o; } }
    if (best) {
      const d = Math.sqrt(bd) || 1;
      g.vx = ((best.x - g.x) / d) * 46; g.vy = ((best.y - g.y) / d) * 46;
      if (d < 22) {
        Z.gloops.splice(Z.gloops.indexOf(best), 1);
        if (Z.gloops.filter((x) => x.murk).length < MAX_MURK && rnd(s) < 0.5) addGloop(s, zone, best.k, best.x, best.y, { murk: true });
        note(s, `Murk swallowed a ${gloopName(best)}! Shoot well water at it.`);
      }
    }
    return;
  }
  g.hunger = Math.min(2, g.hunger + DT / 80);
  if (g.digest > 0) {
    g.digest -= DT;
    if (g.digest <= 0) produce(s, zone, g);
    return;
  }
  // pen auto-feeder
  if (g.pen >= 0 && zone === 'ranch' && g.hunger >= 1) {
    const pl = s.plots[g.pen];
    const fi = pl.up.feeder ? pl.feed.findIndex((f) => eats(K.diet, f) || (g.k2 && eats(GLOOPS[g.k2].diet, f))) : -1;
    if (fi >= 0) { const f = pl.feed.splice(fi, 1)[0]; return eat(s, g, f); }
  }
  if (g.hunger >= 1) {
    const canEat = (it) => it.t === 'food' && (eats(K.diet, it.sub) || (g.k2 && eats(GLOOPS[g.k2].diet, it.sub)));
    const gemOk = (it) => it.t === 'gem' && it.sub !== g.k && it.sub !== g.k2 && !(g.k2 && s.mode === 'casual');
    let target = null, td = 150 * 150;
    for (const it of Z.items) if (canEat(it)) { const d = dist2(g, it); if (d < td) { td = d; target = it; } }
    if (!target) for (const it of Z.items) if (gemOk(it)) { const d = dist2(g, it); if (d < 90 * 90 && d < td) { td = d; target = it; } }
    if (target) {
      const d = Math.sqrt(td) || 1;
      g.vx = ((target.x - g.x) / d) * K.speed * 1.4; g.vy = ((target.y - g.y) / d) * K.speed * 1.4;
      if (d < 16) {
        Z.items.splice(Z.items.indexOf(target), 1);
        if (target.t === 'food') return eat(s, g, target.sub);
        return swallowGem(s, zone, g, target.sub);
      }
      return;
    }
  }
  // wander in small hops; shy gloops keep away from the player
  g.hop -= DT;
  if (K.shy && zone === s.zone && dist2(g, s.player) < 110 * 110) {
    const d = Math.sqrt(dist2(g, s.player)) || 1;
    g.vx = ((g.x - s.player.x) / d) * K.speed * 1.6; g.vy = ((g.y - s.player.y) / d) * K.speed * 1.6;
  } else if (g.hop <= 0) {
    const a = rnd(s) * Math.PI * 2;
    g.vx = Math.cos(a) * K.speed; g.vy = Math.sin(a) * K.speed;
    g.hop = 1.2 + rnd(s) * 2;
  }
}
function eat(s, g, food) {
  g.hunger = 0;
  g.meal = food;
  g.digest = 2;
  s.stats.fed++;
}
function produce(s, zone, g) {
  const kinds = g.k2 ? [g.k, g.k2] : [g.k];
  const fav = kinds.find((k) => GLOOPS[k].fav === g.meal); // the favourite's owner gives a bonus gem
  const out = [...kinds, ...(fav ? [fav] : [])];
  for (const k of out) {
    const a = rnd(s) * Math.PI * 2;
    if (g.pen >= 0 && zone === 'ranch' && s.plots[g.pen].up.collector) s.plots[g.pen].stash[k] = (s.plots[g.pen].stash[k] || 0) + 1;
    else addItem(s, zone, 'gem', k, g.x + Math.cos(a) * 14, g.y + Math.sin(a) * 14, Math.cos(a) * 60, Math.sin(a) * 60);
  }
  g.meal = null;
}
function swallowGem(s, zone, g, k) {
  g.hunger = 0;
  if (!g.k2) {
    g.k2 = k;
    s.stats.hybrids++;
    note(s, `A ${GLOOPS[g.k].name} ate a ${GLOOPS[k].name} gem and became a hybrid!`);
  } else if (s.mode !== 'casual') {
    g.murk = true;
    s.stats.murk++;
    note(s, 'A hybrid ate a third kind of gem and turned into Murk!');
  }
}
function keepInPen(s, g) {
  if (g.pen < 0) return;
  const r = ZONES.ranch.plots[g.pen], pl = s.plots[g.pen];
  if (!pl || pl.type !== 'pen') { g.pen = -1; return; }
  const m = 14;
  const out = g.x < r.x + m || g.x > r.x + r.w - m || g.y < r.y + m || g.y > r.y + r.h - m;
  if (!out) return;
  if (GLOOPS[g.k].jumper && !pl.up.walls && rnd(s) < 0.02) {
    g.pen = -1; // hopped the wall
    note(s, `A ${gloopName(g)} hopped out of its pen. High walls stop that.`);
    return;
  }
  g.x = clamp(g.x, r.x + m, r.x + r.w - m);
  g.y = clamp(g.y, r.y + m, r.y + r.h - m);
  g.vx *= -0.5; g.vy *= -0.5;
}
function farm(s) {
  ZONES.ranch.plots.forEach((r, i) => {
    const p = s.plots[i];
    const Z = s.zones.ranch;
    const inside = (it) => inRect(it, r);
    if (p.type === 'garden' && p.crop) {
      p.timer += DT;
      const every = p.up.sprinkler ? 17 : 30;
      if (p.timer >= every) {
        p.timer = 0;
        if (Z.items.filter((it) => it.t === 'food' && inside(it)).length < 6) addItem(s, 'ranch', 'food', p.crop, r.x + 20 + rnd(s) * (r.w - 40), r.y + 20 + rnd(s) * (r.h - 40));
      }
    }
    if (p.type === 'coop') {
      p.timer += DT;
      const every = p.up.nest ? 20 : 34, max = p.up.nest ? 8 : 5;
      if (p.timer >= every) {
        p.timer = 0;
        if (Z.items.filter((it) => it.sub === 'hen' && inside(it)).length < max) addItem(s, 'ranch', 'food', 'hen', r.x + 20 + rnd(s) * (r.w - 40), r.y + 20 + rnd(s) * (r.h - 40));
      }
    }
  });
}
function wildFood(s, zone) {
  const z = ZONES[zone], Z = s.zones[zone];
  (z.sources || []).forEach((src, i) => {
    Z.src[i] += DT;
    if (Z.src[i] < 22) return;
    Z.src[i] = 0;
    if (Z.items.filter((it) => it.t === 'food' && dist2(it, src) < 60 * 60).length < 2) {
      const a = rnd(s) * Math.PI * 2;
      addItem(s, zone, 'food', src.food, src.x + Math.cos(a) * 30, src.y + Math.sin(a) * 30);
    }
  });
}
function items(s, zone) {
  const Z = s.zones[zone];
  for (let i = Z.items.length - 1; i >= 0; i--) {
    const it = Z.items[i];
    it.age += DT;
    if (it.sub === 'hen' && Math.hypot(it.vx, it.vy) < 5 && rnd(s) < 0.02) { const a = rnd(s) * 6.28; it.vx = Math.cos(a) * 30; it.vy = Math.sin(a) * 30; }
    move(s, zone, it, 6);
    it.vx *= 0.88; it.vy *= 0.88;
    if (zone === 'ranch') {
      // gems shot into the Exchange are sold; crops shot into an empty garden are planted; food in a pen with a feeder is stored
      if (it.t === 'gem' && dist2(it, ZONES.ranch.exchange) < ZONES.ranch.exchange.r ** 2) { sellGem(s, it.sub); Z.items.splice(i, 1); continue; }
      const pi = ZONES.ranch.plots.findIndex((r) => inRect(it, r));
      const pl = pi >= 0 ? s.plots[pi] : null;
      if (pl?.type === 'garden' && !pl.crop && it.t === 'food' && FOODS[it.sub].type !== 'meat' && Math.hypot(it.vx, it.vy) < 40) { pl.crop = it.sub; pl.timer = 0; Z.items.splice(i, 1); note(s, `Planted ${FOODS[it.sub].name}.`); continue; }
      if (pl?.type === 'pen' && pl.up.feeder && it.t === 'food' && pl.feed.length < 20 && Math.hypot(it.vx, it.vy) < 40) { pl.feed.push(it.sub); Z.items.splice(i, 1); continue; }
    }
    if (it.t === 'water') {
      const m = Z.gloops.findIndex((g) => g.murk && dist2(g, it) < 24 * 24);
      if (m >= 0) { Z.gloops.splice(m, 1); Z.items.splice(i, 1); note(s, 'Water dissolved the Murk.'); continue; }
      if (it.age > 3) { Z.items.splice(i, 1); continue; }
    }
    // wild food and gems rot away eventually so the world never fills up
    if (zone !== 'ranch' && it.age > DAY_LEN * 1.5) Z.items.splice(i, 1);
  }
}
function gloops(s, zone) {
  const Z = s.zones[zone];
  for (const g of [...Z.gloops]) {
    if (!Z.gloops.includes(g)) continue;
    think(s, zone, g);
    move(s, zone, g, 11);
    g.vx *= 0.92; g.vy *= 0.92;
    if (zone === 'ranch') {
      if (g.pen < 0 && !g.murk && Math.hypot(g.vx, g.vy) < 60) {
        const pi = ZONES.ranch.plots.findIndex((r, i) => s.plots[i].type === 'pen' && inRect(g, r, 12));
        if (pi >= 0) g.pen = pi;
      }
      keepInPen(s, g);
    }
  }
}
export function step(s) {
  if (s.over) return;
  const p = s.player;
  s.t += DT;
  p.shootCd = Math.max(0, p.shootCd - DT);
  p.waterCd = Math.max(0, p.waterCd - DT);
  const sp = speed(s);
  p.vx = p.mx * sp; p.vy = p.my * sp;
  move(s, s.zone, p, 12);
  if (p.vac) vacuum(s, s.zone);
  // the ranch always runs; the zone you are in runs too
  farm(s);
  for (const z of new Set(['ranch', s.zone])) { gloops(s, z); items(s, z); if (z !== 'ranch') wildFood(s, z); }
  // goals
  while (s.goal < GOALS.length && GOALS[s.goal].test(s)) {
    const G = GOALS[s.goal];
    s.coins += G.reward;
    s.events.push({ type: 'goal', text: G.text, reward: G.reward });
    s.goal++;
  }
  // a new day
  const day = 1 + Math.floor(s.t / DAY_LEN);
  if (day !== s.day) {
    s.day = day;
    if (s.mode === 'rush' && s.day > RUSH_DAYS) { s.over = true; s.day = RUSH_DAYS; return; }
    for (const k of KINDS) s.market.sat[k] *= 0.5;
    reprice(s);
    s.events.push({ type: 'day', day });
  }
}
export const timeOfDay = (s) => (s.t % DAY_LEN) / DAY_LEN; // 0 = dawn
// Evening darkens from 0.70 to 0.85 of the day, then lightens toward dawn, so every day starts bright.
export const night = (s) => { const f = timeOfDay(s); return f < 0.7 ? 0 : f < 0.85 ? (f - 0.7) / 0.15 : (1 - f) / 0.15; };

// ---- save / resume ----
const r1 = (v) => Math.round(v * 10) / 10;
export function snapshot(s) {
  const zones = {};
  for (const [z, Z] of Object.entries(s.zones)) {
    zones[z] = { stocked: Z.stocked, src: Z.src.map(r1), gloops: Z.gloops.map((g) => ({ ...g, x: r1(g.x), y: r1(g.y), vx: 0, vy: 0, hunger: r1(g.hunger), hop: r1(g.hop), digest: r1(g.digest) })), items: Z.items.map((it) => ({ ...it, x: r1(it.x), y: r1(it.y), vx: 0, vy: 0, age: r1(it.age) })) };
  }
  return JSON.parse(JSON.stringify({ ...s, zones, events: [], player: { ...s.player, mx: 0, my: 0, vac: false, vx: 0, vy: 0 } }));
}
const num = (x, min, max) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : null);
// Validates a saved ranch; returns a playable state or null.
export function restore(raw) {
  try {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !['ranch', 'casual', 'rush'].includes(raw.mode) || !Object.hasOwn(ZONES, raw.zone)) return null;
    const s = create({ mode: raw.mode }, () => 0.5);
    const n = (k, min, max) => { const v = num(raw[k], min, max); if (v === null) throw Error(k); return v; };
    s.rs = n('rs', -2147483648, 2147483647) | 0;
    s.t = n('t', 0, 1e8); s.day = n('day', 1, 1e6) | 0; s.coins = Math.floor(n('coins', 0, 1e9)); s.zone = raw.zone; s.over = raw.over === true;
    s.goal = n('goal', 0, GOALS.length) | 0; s.nextId = n('nextId', 1, 1e9) | 0;
    s.up = Object.fromEntries(SHOP.filter((x) => raw.up?.[x.id] === 1).map((x) => [x.id, 1]));
    for (const z of ['dunes', 'grotto']) s.unlocked[z] = raw.unlocked?.[z] === true;
    s.tank = Array.from({ length: slots(s) }, (_, i) => {
      const x = raw.tank?.[i];
      if (!x) return null;
      const ok = (x.t === 'gem' || x.t === 'gloop') ? Object.hasOwn(GLOOPS, x.sub) : x.t === 'food' ? Object.hasOwn(FOODS, x.sub) : x.t === 'water' && x.sub === 'water';
      const cnt = num(x.n, 1, capacity(s));
      if (!ok || cnt === null) throw Error('tank');
      return { t: x.t, sub: x.sub, n: cnt | 0 };
    });
    s.sel = Math.min(slots(s) - 1, Math.max(0, num(raw.sel, 0, 9) | 0));
    for (const k of KINDS) {
      s.market.price[k] = num(raw.market?.price?.[k], 1, 999) ?? GLOOPS[k].gem;
      s.market.sat[k] = num(raw.market?.sat?.[k], 0, 1) ?? 0;
    }
    for (const k of Object.keys(s.stats)) {
      if (k === 'soldBy') { for (const g of KINDS) { const v = num(raw.stats?.soldBy?.[g], 0, 1e9); if (v) s.stats.soldBy[g] = v | 0; } }
      else s.stats[k] = num(raw.stats?.[k], 0, 1e12) ?? 0;
    }
    s.plots = ZONES.ranch.plots.map((_, i) => {
      const p = raw.plots?.[i] || {};
      const type = Object.hasOwn(BUILD, p.type) ? p.type : null;
      const up = type ? Object.fromEntries((PLOT_UP[type] || []).filter((u) => p.up?.[u.id] === 1).map((u) => [u.id, 1])) : {};
      const stash = {};
      for (const k of KINDS) { const v = num(p.stash?.[k], 0, 9999); if (v) stash[k] = v | 0; }
      const feed = Array.isArray(p.feed) ? p.feed.slice(0, 20).filter((f) => Object.hasOwn(FOODS, f)) : [];
      return { type, up, crop: type === 'garden' && Object.hasOwn(FOODS, p.crop) && FOODS[p.crop].type !== 'meat' ? p.crop : null, timer: num(p.timer, 0, 999) ?? 0, stash, feed };
    });
    const pl = raw.player || {};
    const Zr = ZONES[s.zone];
    s.player.x = num(pl.x, 0, Zr.w) ?? Zr.spawn.x; s.player.y = num(pl.y, 0, Zr.h) ?? Zr.spawn.y;
    const f = Math.hypot(num(pl.fx, -1, 1) ?? 1, num(pl.fy, -1, 1) ?? 0) || 1;
    s.player.fx = (num(pl.fx, -1, 1) ?? 1) / f; s.player.fy = (num(pl.fy, -1, 1) ?? 0) / f;
    for (const z of Object.keys(ZONES)) {
      const R = raw.zones?.[z];
      if (!R || !Array.isArray(R.gloops) || !Array.isArray(R.items) || R.gloops.length > MAX_GLOOPS || R.items.length > MAX_ITEMS) throw Error('zone');
      const W = ZONES[z];
      s.zones[z] = {
        stocked: num(R.stocked, 0, 1e6) ?? 0,
        src: (W.sources || []).map((_, i) => num(R.src?.[i], 0, 999) ?? 0),
        gloops: R.gloops.map((g) => {
          if (!Object.hasOwn(GLOOPS, g?.k) || (g.k2 != null && !Object.hasOwn(GLOOPS, g.k2))) throw Error('gloop');
          const pen = z === 'ranch' ? (num(g.pen, -1, 5) | 0) : -1;
          return { id: num(g.id, 1, 1e9) | 0, k: g.k, k2: g.k2 ?? null, murk: g.murk === true, x: num(g.x, 0, W.w) ?? W.w / 2, y: num(g.y, 0, W.h) ?? W.h / 2, vx: 0, vy: 0,
            hunger: num(g.hunger, 0, 2) ?? 0, hop: num(g.hop, 0, 9) ?? 0, pen: pen >= 0 && s.plots[pen].type === 'pen' ? pen : -1, digest: num(g.digest, 0, 9) ?? 0, meal: Object.hasOwn(FOODS, g.meal) ? g.meal : null };
        }),
        items: R.items.map((it) => {
          const ok = it && ((it.t === 'gem' && Object.hasOwn(GLOOPS, it.sub)) || (it.t === 'food' && Object.hasOwn(FOODS, it.sub)) || (it.t === 'water' && it.sub === 'water'));
          if (!ok) throw Error('item');
          return { id: num(it.id, 1, 1e9) | 0, t: it.t, sub: it.sub, x: num(it.x, 0, W.w) ?? 10, y: num(it.y, 0, W.h) ?? 10, vx: 0, vy: 0, age: num(it.age, 0, 1e6) ?? 0 };
        }),
      };
    }
    s.log = Array.isArray(raw.log) ? raw.log.filter((l) => l && typeof l.t === 'string').slice(-30).map((l) => ({ day: num(l.day, 0, 1e6) | 0, t: l.t.slice(0, 160) })) : [];
    return s;
  } catch {
    return null;
  }
}
