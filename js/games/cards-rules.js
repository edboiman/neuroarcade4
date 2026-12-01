// Relicbound duel rules. Pure, deterministic and serializable: no DOM, no Math.random after setup.
// All randomness during a duel comes from the duel's own seeded state `g.rs`, so a saved duel resumes exactly.
//
// Rules order (documented for review):
//  * Playing a card: pay mana -> (minion) place on board -> Rally triggers of other friendly minions -> Arrival
//    (spell) resolve effects -> process deaths -> Spellbound triggers -> process deaths.
//  * Attacking: both minions deal damage at once (defender's attack is read before damage) -> process deaths.
//  * Death processing: every minion at 0 health (or destroyed) leaves the board together, then Farewell effects
//    fire in play order (lowest uid first). Repeats until nothing else dies (bounded).
//  * End of turn: Dusk triggers -> deaths. Start of turn: +1 mana crystal (max 10), refill, minions ready,
//    Dawn triggers -> deaths -> draw. Empty deck draws deal growing fatigue damage.
//  * Ward absorbs one instance of damage. Venom destroys a minion it damages in combat. Drain heals its hero by
//    combat damage dealt. Armor absorbs hero damage first. Spellpower adds to damage dealt by your spells.
//  * Stealth (4.2): enemy attacks and targeted effects skip the minion until it attacks; random and area effects
//    still hit it. Twinstrike: a second attack per turn. Freeze: the minion skips its owner's next attack window
//    and thaws at the end of that owner's turn. Silence removes keywords, Spellpower and every trigger. Return
//    (bounce) removes the minion without a Farewell and puts its card back in the owner's hand (tokens vanish).
import { ORIGIN, ASTRAL, TIDAL, WAYFARERS, CONCLAVE, TOKENS, BOSSES, POWERS, KEYWORDS } from './cards-data.js';

export const ALL = [...ORIGIN, ...ASTRAL, ...TIDAL, ...WAYFARERS,...CONCLAVE]; // every collectible card
export const CATALOG = Object.assign(Object.create(null), Object.fromEntries([...ALL, ...TOKENS].map((c) => [c.id, c])));
export const HAND_MAX = 10;
export const BOARD_MAX = 7;
export const MANA_MAX = 10;
export const PLAYER_HP = 30;
export const HEROIC_HP = 6;
const LOG_MAX = 40;
const DEATH_LOOPS = 60;

const def = (id) => CATALOG[id];
const kwList = (u) => u.kw ?? def(u.id)?.kw ?? [];
export const hasKw = (u, k) => kwList(u).includes(k);
const ownKw = (u) => (u.kw ??= [...(def(u.id)?.kw || [])]);
const maxHpOf = (u) => u.maxHp ?? Math.max(u.hp, def(u.id)?.hp ?? u.hp);
export const alive = (u) => u.hp > 0 && !u.dead && !u.gone;
// A minion's trigger, unless it was silenced.
export const trig = (u, k) => (u.mute ? null : def(u.id)?.on?.[k]) || null;
const hidden = (u) => hasKw(u, 'stealth');
const who = (i) => (i === 0 ? 'You' : 'Rival');

// ---- seeded RNG stored in the duel (mulberry32 step) ----
export function rnd(g) {
  const a = (g.rs = (g.rs + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pickOne = (g, arr) => arr[Math.floor(rnd(g) * arr.length)];
function shuffleIn(g, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(g) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function note(g, t) {
  if (!g.log) return;
  g.log.push(t);
  if (g.log.length > LOG_MAX) g.log.shift();
}
// UI animation cues. Not saved; AI clones run with ev = null.
function cue(g, e) {
  if (!g.ev) return;
  g.ev.push(e);
  if (g.ev.length > 80) g.ev.shift();
}

const side = (deck, hp, power) => ({ deck: [...deck], hand: [], board: [], hp, maxHp: hp, armor: 0, mana: 0, maxMana: 0, fatigue: 0, power: power || null, powerUsed: false, acts: 0 });

export function validDeckIds(deck) {
  return Array.isArray(deck) && deck.length === 20 && deck.every((id) => def(id) && !def(id).token);
}

// Creates a duel. `rng` is only used once, to seed the duel. opts.power = player's hero power id.
export function battle(deck, stage = 0, rng = Math.random, opts = {}) {
  if (!validDeckIds(deck)) throw Error('Invalid deck');
  const boss = BOSSES[stage];
  if (!boss) throw Error('Invalid stage');
  const power = opts.power && POWERS[opts.power] && !POWERS[opts.power].rival ? opts.power : null;
  // Heroic: the rival plays one tier sharper with 6 more health (replays and wandering rivals only).
  const heroic = opts.heroic === true;
  const g = {
    v: 2, stage, sides: [side(deck, PLAYER_HP, power), side(boss.deck, boss.hp + (heroic ? HEROIC_HP : 0), boss.power)],
    turn: 0, round: 0, next: 1, winner: null, log: [], rs: Math.floor(rng() * 4294967296) | 0, mull: true, ev: [],
  };
  if (heroic) { g.heroic = true; g.tier = Math.min(4, boss.ai + 1); }
  for (const p of g.sides) shuffleIn(g, p.deck);
  for (const s of [0, 1]) for (let k = 0; k < 3; k++) draw(g, s);
  // Stronger rivals send back expensive opening cards once.
  if (boss.ai >= 2) {
    const p = g.sides[1];
    const back = p.hand.map((id, i) => [id, i]).filter(([id]) => def(id).cost >= 5).map(([, i]) => i);
    redraw(g, 1, back);
  }
  begin(g, 0);
  return g;
}

function redraw(g, i, indices) {
  const p = g.sides[i];
  const idx = [...new Set(indices)].filter((x) => Number.isInteger(x) && x >= 0 && x < p.hand.length).sort((a, b) => b - a);
  if (!idx.length) return 0;
  const out = idx.map((x) => p.hand.splice(x, 1)[0]);
  p.deck.push(...out);
  shuffleIn(g, p.deck);
  for (let k = 0; k < out.length; k++) {
    const id = p.deck.pop();
    p.hand.push(id);
  }
  return out.length;
}

// Opening hand swap: allowed once, before the player's first action.
export function mulligan(g, indices) {
  if (!g.mull || g.turn !== 0 || g.round !== 1 || g.winner !== null) return false;
  g.mull = false;
  const n = redraw(g, 0, indices || []);
  if (n) note(g, `You replaced ${n} card${n === 1 ? '' : 's'}.`);
  return true;
}

// ---- damage, healing, deaths ----
function heroHurt(g, s, n) {
  if (n <= 0) return 0;
  const p = g.sides[s];
  let left = n;
  if (p.armor > 0) {
    const a = Math.min(p.armor, left);
    p.armor -= a;
    left -= a;
  }
  p.hp -= left;
  cue(g, { t: 'dmg', id: 'h' + s, n });
  if (p.hp <= 0 && g.winner === null) g.winner = 1 - s;
  return n;
}
function unitHurt(g, u, n, combatSrc) {
  if (n <= 0 || !alive(u)) return 0;
  if (hasKw(u, 'ward')) {
    const k = ownKw(u);
    k.splice(k.indexOf('ward'), 1);
    cue(g, { t: 'ward', id: u.uid });
    return 0;
  }
  u.hp -= n;
  cue(g, { t: 'dmg', id: u.uid, n });
  if (combatSrc && hasKw(combatSrc, 'venom')) u.dead = true;
  return n;
}
function heroHeal(g, s, n) {
  const p = g.sides[s];
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + n);
  if (p.hp > before) cue(g, { t: 'heal', id: 'h' + s, n: p.hp - before });
}
function unitHeal(g, u, n) {
  const before = u.hp;
  u.hp = Math.min(maxHpOf(u), u.hp + n);
  if (u.hp > before) cue(g, { t: 'heal', id: u.uid, n: u.hp - before });
}

function checkWinner(g) {
  const [a, b] = g.sides;
  if (g.winner === null && (a.hp <= 0 || b.hp <= 0)) g.winner = a.hp <= 0 ? 1 : 0;
}

export function processDeaths(g) {
  for (let loop = 0; loop < DEATH_LOOPS; loop++) {
    const dead = [];
    for (const s of [0, 1]) for (const u of g.sides[s].board) if (!alive(u)) dead.push({ s, u });
    if (!dead.length) break;
    dead.sort((a, b) => a.u.uid - b.u.uid);
    for (const s of [0, 1]) g.sides[s].board = g.sides[s].board.filter(alive);
    for (const { s, u } of dead) {
      cue(g, { t: 'die', id: u.uid });
      const fw = trig(u, 'death');
      if (fw && g.winner === null) {
        note(g, `${def(u.id).name}'s Farewell.`);
        resolve(g, s, fw, { source: null });
      }
    }
  }
  checkWinner(g);
}

// ---- drawing and summoning ----
export function draw(g, s) {
  const p = g.sides[s];
  if (!p.deck.length) {
    p.fatigue++;
    note(g, `${who(s)} took ${p.fatigue} fatigue damage.`);
    heroHurt(g, s, p.fatigue);
    return null;
  }
  const id = p.deck.pop();
  if (p.hand.length < HAND_MAX) {
    p.hand.push(id);
    cue(g, { t: 'draw', s });
  } else note(g, `${who(s)} had a full hand; ${def(id).name} burned.`);
  return id;
}

function summonUnit(g, i, id) {
  const p = g.sides[i];
  const c = def(id);
  if (!c || c.type !== 'unit' || p.board.length >= BOARD_MAX) return null;
  const u = { id, uid: g.next++, atk: c.atk, hp: c.hp, maxHp: c.hp, kw: [...c.kw], ready: c.kw.includes('charge') || c.kw.includes('rush'), sick: true };
  p.board.push(u);
  cue(g, { t: 'summon', id: u.uid, s: i });
  for (const o of [...p.board]) {
    const rally = trig(o, 'ally');
    if (o !== u && rally && alive(o) && g.winner === null) resolve(g, i, rally, { source: o });
  }
  return u;
}

// ---- targeting ----
// Target ids: 'hero' = the opposing hero, 'me' = your own hero, numbers = minion uids.
export function targetsFor(g, i, spec, sourceUid = null) {
  const e = g.sides[1 - i].board.filter((u) => alive(u) && !hidden(u));
  const p = g.sides[i].board.filter((u) => alive(u) && u.uid !== sourceUid);
  switch (spec) {
    case 'foe': return ['hero', ...e.map((u) => u.uid)];
    case 'foeMinion': return e.map((u) => u.uid);
    case 'myMinion': return p.map((u) => u.uid);
    case 'anyMinion': return [...p, ...e].map((u) => u.uid);
    case 'any': return ['hero', 'me', ...p.map((u) => u.uid), ...e.map((u) => u.uid)];
    default: return [];
  }
}
// V4 API: legal spell targets, or (attack=true) legal attack targets ignoring the attacker's Rush limit.
export function targets(g, i, attack = false) {
  if (!attack) return targetsFor(g, i, 'foe');
  const e = g.sides[1 - i];
  const open = e.board.filter((u) => alive(u) && !hidden(u));
  const guards = open.filter((u) => hasKw(u, 'taunt'));
  return guards.length ? guards.map((u) => u.uid) : ['hero', ...open.map((u) => u.uid)];
}
export const canAttack = (u) => !!u && alive(u) && !!u.ready && u.atk > 0;
export function attackTargets(g, i, uid) {
  const u = g.sides[i].board.find((v) => v.uid === uid);
  if (!canAttack(u)) return [];
  const list = targets(g, i, true);
  return u.sick && !hasKw(u, 'charge') ? list.filter((t) => t !== 'hero') : list;
}

function locate(g, id) {
  for (const s of [0, 1]) {
    const u = g.sides[s].board.find((v) => v.uid === id);
    if (u) return { s, u };
  }
  return null;
}
export const spellpower = (g, i) => g.sides[i].board.reduce((a, u) => a + (alive(u) && !u.mute ? def(u.id).sp || 0 : 0), 0);

// Resolve a selector to concrete targets: [{hero:s}] or [{s,u}]
function select(g, i, to, ctx) {
  const mine = g.sides[i].board, theirs = g.sides[1 - i].board;
  const units = (arr, s) => arr.filter(alive).map((u) => ({ s, u }));
  switch (to) {
    case 'target': {
      const t = ctx.target;
      if (t === 'hero') return [{ hero: 1 - i }];
      if (t === 'me') return [{ hero: i }];
      const f = t == null ? null : locate(g, t);
      return f && alive(f.u) ? [f] : [];
    }
    case 'self': return ctx.source && alive(ctx.source) ? [{ s: i, u: ctx.source }] : [];
    case 'hero': return [{ hero: i }];
    case 'foeHero': return [{ hero: 1 - i }];
    case 'foeMinions': return units(theirs, 1 - i);
    case 'myMinions': return units(mine, i);
    case 'otherMyMinions': return units(mine, i).filter((x) => x.u !== ctx.source);
    case 'allMinions': return [...units(mine, i), ...units(theirs, 1 - i)];
    case 'foes': return [{ hero: 1 - i }, ...units(theirs, 1 - i)];
    case 'randomFoe': { const all = [{ hero: 1 - i }, ...units(theirs, 1 - i)]; return [pickOne(g, all)]; }
    case 'randomFoeMinion': { const all = units(theirs, 1 - i); return all.length ? [pickOne(g, all)] : []; }
    case 'randomMyMinion': { const all = units(mine, i).filter((x) => x.u !== ctx.source); return all.length ? [pickOne(g, all)] : []; }
    default: return [];
  }
}

function applyOne(g, i, e, ctx) {
  const p = g.sides[i];
  switch (e.do) {
    case 'damage': {
      const n = e.n + (ctx.spell ? spellpower(g, i) : 0);
      for (const t of select(g, i, e.to, ctx)) {
        if (t.hero != null) heroHurt(g, t.hero, n);
        else unitHurt(g, t.u, n, null);
      }
      break;
    }
    case 'heal':
      for (const t of select(g, i, e.to, ctx)) (t.hero != null ? heroHeal(g, t.hero, e.n) : unitHeal(g, t.u, e.n));
      break;
    case 'draw':
      for (let k = 0; k < e.n && g.winner === null; k++) draw(g, i);
      break;
    case 'summon':
      for (let k = 0; k < e.n; k++) summonUnit(g, i, e.card);
      break;
    case 'buff':
      for (const t of select(g, i, e.to, ctx)) {
        if (!t.u) continue;
        const mh = maxHpOf(t.u);
        t.u.atk = Math.max(0, t.u.atk + (e.atk || 0));
        t.u.hp += e.hp || 0;
        t.u.maxHp = mh + (e.hp || 0);
        cue(g, { t: 'buff', id: t.u.uid });
      }
      break;
    case 'armor':
      p.armor = Math.min(99, p.armor + e.n);
      cue(g, { t: 'armor', id: 'h' + i, n: e.n });
      break;
    case 'destroy':
      for (const t of select(g, i, e.to, ctx)) if (t.u) t.u.dead = true;
      break;
    case 'grant':
      for (const t of select(g, i, e.to, ctx)) if (t.u && KEYWORDS[e.kw] && !hasKw(t.u, e.kw)) ownKw(t.u).push(e.kw);
      break;
    case 'ramp':
      p.maxMana = Math.min(MANA_MAX, p.maxMana + e.n);
      break;
    case 'freeze':
      for (const t of select(g, i, e.to, ctx)) if (t.u) { t.u.frozen = true; t.u.ready = false; cue(g, { t: 'freeze', id: t.u.uid }); }
      break;
    case 'silence':
      for (const t of select(g, i, e.to, ctx)) if (t.u) { t.u.mute = true; t.u.kw = []; cue(g, { t: 'silence', id: t.u.uid }); }
      break;
    case 'bounce':
      for (const t of select(g, i, e.to, ctx)) if (t.u) returnToHand(g, t.s, t.u);
      break;
    case 'gain':
      if (def(e.card) && !def(e.card).token) for (let k = 0; k < (e.n || 1); k++) {
        if (p.hand.length < HAND_MAX) { p.hand.push(e.card); cue(g, { t: 'draw', s: i }); }
      }
      break;
    default:
      break;
  }
}
function returnToHand(g, s, u) {
  const p = g.sides[s];
  const c = def(u.id);
  u.gone = true;
  p.board = p.board.filter((v) => v !== u);
  cue(g, { t: 'bounce', id: u.uid });
  if (c.token) note(g, `${c.name} faded away.`);
  else if (p.hand.length < HAND_MAX) p.hand.push(u.id);
  else note(g, `${who(s)} had a full hand; ${c.name} burned.`);
}
function resolve(g, i, fx, ctx) {
  for (const e of fx || []) for (let k = 0; k < (e.times || 1) && g.winner === null; k++) applyOne(g, i, e, ctx);
}

// ---- turn structure ----
function begin(g, i) {
  g.turn = i;
  if (i === 0) g.round++;
  const p = g.sides[i];
  p.maxMana = Math.min(MANA_MAX, p.maxMana + 1);
  p.mana = p.maxMana;
  p.powerUsed = false;
  p.acts = 0;
  for (const u of p.board) {
    u.ready = !u.frozen;
    u.sick = false;
    u.swung = false;
  }
  for (const u of [...p.board]) {
    const dawn = trig(u, 'dawn');
    if (dawn && alive(u) && g.winner === null) resolve(g, i, dawn, { source: u });
  }
  processDeaths(g);
  if (g.winner === null) draw(g, i);
  checkWinner(g);
}

export function endTurn(g, i) {
  if (g.turn !== i || g.winner !== null) return false;
  g.mull = false;
  const p = g.sides[i];
  for (const u of [...p.board]) {
    const dusk = trig(u, 'dusk');
    if (dusk && alive(u) && g.winner === null) resolve(g, i, dusk, { source: u });
  }
  processDeaths(g);
  for (const u of p.board) u.frozen = false; // thaw after the turn the freeze cost them
  if (g.winner === null) begin(g, 1 - i);
  return true;
}

// Can the card at hand[index] be played now, and which targets does it need?
export function playInfo(g, i, index) {
  const p = g.sides[i];
  const c = def(p.hand[index]);
  if (!c || g.winner !== null || g.turn !== i) return { ok: false };
  if (p.mana < c.cost) return { ok: false, why: 'Not enough mana' };
  if (c.type === 'unit' && p.board.length >= BOARD_MAX) return { ok: false, why: 'Your board is full' };
  const list = c.target ? targetsFor(g, i, c.target) : [];
  if (c.type === 'spell' && c.target && !list.length) return { ok: false, why: 'No legal target' };
  return { ok: true, targets: list, needsTarget: list.length > 0 };
}

export function play(g, i, index, target) {
  const info = playInfo(g, i, index);
  if (!info.ok) return false;
  if (info.needsTarget && !info.targets.includes(target)) return false;
  const p = g.sides[i];
  const id = p.hand[index];
  const c = def(id);
  const tgt = info.needsTarget ? target : null;
  g.mull = false;
  p.hand.splice(index, 1);
  p.mana -= c.cost;
  p.acts++;
  note(g, `${who(i)} played ${c.name}.`);
  cue(g, { t: 'play', s: i, card: id, target: tgt });
  if (c.type === 'unit') {
    const u = summonUnit(g, i, id);
    if (u && c.on.play && g.winner === null) resolve(g, i, c.on.play, { source: u, target: tgt });
    processDeaths(g);
  } else {
    resolve(g, i, c.on.play, { source: null, target: tgt, spell: true });
    processDeaths(g);
    for (const u of [...p.board]) {
      const sb = trig(u, 'cast');
      if (sb && alive(u) && g.winner === null) resolve(g, i, sb, { source: u });
    }
    processDeaths(g);
  }
  return true;
}

export function attack(g, i, uid, target) {
  if (g.winner !== null || g.turn !== i) return false;
  if (!attackTargets(g, i, uid).includes(target)) return false;
  const u = g.sides[i].board.find((v) => v.uid === uid);
  if (hasKw(u, 'twin') && !u.swung) u.swung = true;
  else u.ready = false;
  if (hidden(u)) ownKw(u).splice(ownKw(u).indexOf('stealth'), 1);
  g.mull = false;
  g.sides[i].acts++;
  cue(g, { t: 'attack', id: uid, target: target === 'hero' ? 'h' + (1 - i) : target });
  if (target === 'hero') {
    const dealt = heroHurt(g, 1 - i, u.atk);
    if (hasKw(u, 'drain')) heroHeal(g, i, dealt);
    note(g, `${def(u.id).name} hit the ${i === 0 ? 'rival' : 'your'} hero for ${u.atk}.`);
  } else {
    const v = g.sides[1 - i].board.find((x) => x.uid === target);
    const a = u.atk, b = v.atk;
    const toV = unitHurt(g, v, a, u);
    const toU = unitHurt(g, u, b, v);
    if (toV && hasKw(u, 'drain')) heroHeal(g, i, toV);
    if (toU && hasKw(v, 'drain')) heroHeal(g, 1 - i, toU);
    note(g, `${def(u.id).name} fought ${def(v.id).name}.`);
  }
  processDeaths(g);
  return true;
}

export function powerInfo(g, i) {
  const p = g.sides[i];
  const pw = POWERS[p.power];
  if (!pw || g.winner !== null || g.turn !== i) return { ok: false };
  if (p.powerUsed) return { ok: false, why: 'Already used this turn' };
  if (p.mana < pw.cost) return { ok: false, why: 'Not enough mana' };
  if (pw.fx.some((e) => e.do === 'summon') && p.board.length >= BOARD_MAX) return { ok: false, why: 'Your board is full' };
  const list = pw.target ? targetsFor(g, i, pw.target) : [];
  if (pw.target && !list.length) return { ok: false, why: 'No legal target' };
  return { ok: true, targets: list, needsTarget: !!pw.target };
}
export function heroPower(g, i, target) {
  const info = powerInfo(g, i);
  if (!info.ok || (info.needsTarget && !info.targets.includes(target))) return false;
  const p = g.sides[i];
  const pw = POWERS[p.power];
  p.mana -= pw.cost;
  p.powerUsed = true;
  p.acts++;
  g.mull = false;
  note(g, `${who(i)} used ${pw.name}.`);
  cue(g, { t: 'power', s: i, target: info.needsTarget ? target : null });
  resolve(g, i, pw.fx, { source: null, target: info.needsTarget ? target : null });
  processDeaths(g);
  return true;
}

// Concede: the side gives up.
export function forfeit(g, i) {
  if (g.winner !== null) return false;
  g.winner = 1 - i;
  note(g, `${who(i)} conceded.`);
  return true;
}

// ---- actions as data (used by the CPU and tests) ----
export function legalActions(g, i) {
  const out = [];
  if (g.winner !== null || g.turn !== i) return out;
  const p = g.sides[i];
  const seen = new Set();
  p.hand.forEach((id, index) => {
    if (seen.has(id)) return; // identical copies give identical actions
    seen.add(id);
    const info = playInfo(g, i, index);
    if (!info.ok) return;
    if (info.needsTarget) for (const t of info.targets) out.push({ k: 'play', index, target: t });
    else out.push({ k: 'play', index, target: null });
  });
  for (const u of p.board) for (const t of attackTargets(g, i, u.uid)) out.push({ k: 'attack', uid: u.uid, target: t });
  const pw = powerInfo(g, i);
  if (pw.ok) {
    if (pw.needsTarget) for (const t of pw.targets) out.push({ k: 'power', target: t });
    else out.push({ k: 'power', target: null });
  }
  out.push({ k: 'end' });
  return out;
}
export function applyAction(g, i, a) {
  switch (a.k) {
    case 'play': return play(g, i, a.index, a.target);
    case 'attack': return attack(g, i, a.uid, a.target);
    case 'power': return heroPower(g, i, a.target);
    case 'end': return endTurn(g, i);
    default: return false;
  }
}

// Fast structural copy for look-ahead. Clones never record log text or animation cues.
export function clone(g) {
  return {
    ...g, log: null, ev: null,
    sides: g.sides.map((p) => ({ ...p, deck: p.deck.slice(), hand: p.hand.slice(), board: p.board.map((u) => ({ ...u, kw: u.kw ? u.kw.slice() : u.kw })) })),
  };
}

// ---- save / resume ----
export function snapshot(g) {
  const c = clone(g);
  c.log = (g.log || []).slice(-LOG_MAX);
  delete c.ev;
  return JSON.parse(JSON.stringify(c));
}

const int = (x, min, max) => (Number.isInteger(x) && x >= min && x <= max ? x : null);
const flag = (x) => x === true;
// Validates a saved duel. Returns a playable duel, or null if anything is malformed.
export function restore(raw) {
  try {
    if (!raw || typeof raw !== 'object' || raw.v !== 2) return null;
    const stage = int(raw.stage, 0, BOSSES.length - 1);
    const turn = int(raw.turn, 0, 1);
    const round = int(raw.round, 1, 9999);
    const next = int(raw.next, 1, 1e9);
    const rs = int(raw.rs, -2147483648, 2147483647);
    if (stage === null || turn === null || round === null || next === null || rs === null) return null;
    if (!(raw.winner === null || raw.winner === 0 || raw.winner === 1)) return null;
    if (!Array.isArray(raw.sides) || raw.sides.length !== 2) return null;
    const uids = new Set();
    const sides = raw.sides.map((p, s) => {
      if (!p || typeof p !== 'object') throw Error('side');
      const ids = (a, max) => {
        if (!Array.isArray(a) || a.length > max || !a.every((id) => typeof id === 'string' && def(id) && !def(id).token)) throw Error('ids');
        return [...a];
      };
      const board = Array.isArray(p.board) && p.board.length <= BOARD_MAX ? p.board.map((u) => {
        const c = def(u?.id);
        const uid = int(u?.uid, 1, next - 1);
        if (!c || c.type !== 'unit' || uid === null || uids.has(uid)) throw Error('unit');
        uids.add(uid);
        const atk = int(u.atk, 0, 999), hp = int(u.hp, 1, 999), maxHp = int(u.maxHp ?? c.hp, 1, 999);
        if (atk === null || hp === null || maxHp === null) throw Error('stats');
        const kw = Array.isArray(u.kw) ? u.kw.filter((k) => typeof k === 'string' && KEYWORDS[k]) : [...c.kw];
        const unit = { id: u.id, uid, atk, hp, maxHp: Math.max(maxHp, hp), kw: [...new Set(kw)], ready: u.ready === true, sick: u.sick === true };
        for (const k of ['frozen', 'swung', 'mute']) if (flag(u[k])) unit[k] = true;
        if (unit.frozen) unit.ready = false;
        if (unit.mute) unit.kw = [];
        return unit;
      }) : null;
      if (!board) throw Error('board');
      const nums = {};
      for (const [k, min, max] of [['hp', -999, 999], ['maxHp', 1, 999], ['armor', 0, 99], ['mana', 0, MANA_MAX], ['maxMana', 0, MANA_MAX], ['fatigue', 0, 999], ['acts', 0, 9999]]) {
        const v = int(p[k] ?? (k === 'acts' ? 0 : k === 'armor' ? 0 : undefined), min, max);
        if (v === null) throw Error(k);
        nums[k] = v;
      }
      const power = p.power == null ? null : POWERS[p.power] ? p.power : null;
      if (s === 0 && power && POWERS[power].rival) throw Error('power');
      return { deck: ids(p.deck, 60), hand: ids(p.hand, HAND_MAX), board, ...nums, power, powerUsed: p.powerUsed === true };
    });
    const log = Array.isArray(raw.log) ? raw.log.filter((t) => typeof t === 'string').slice(-LOG_MAX).map((t) => t.slice(0, 160)) : [];
    const g = { v: 2, stage, sides, turn, round, next, winner: raw.winner, log, rs, mull: raw.mull === true && round === 1 && turn === 0, ev: [] };
    if (raw.heroic === true) { g.heroic = true; g.tier = Math.min(4, BOSSES[stage].ai + 1); }
    return g;
  } catch {
    return null;
  }
}

// ---- rules text, generated from effect data so text and behavior cannot drift ----
const NUM = ['zero', 'a', 'two', 'three', 'four', 'five', 'six', 'seven'];
const plural = (n, word) => (n === 1 ? word : word + 's');
const TO = {
  target: { foe: 'an enemy', foeMinion: 'an enemy minion', myMinion: 'a friendly minion', anyMinion: 'a minion', any: 'a character' },
  hero: 'your hero', foeHero: 'the enemy hero', foeMinions: 'all enemy minions', myMinions: 'your minions', otherMyMinions: 'your other minions',
  allMinions: 'all minions', foes: 'all enemies', randomFoe: 'a random enemy', randomFoeMinion: 'a random enemy minion', randomMyMinion: 'a random other friendly minion',
};
const MANY = new Set(['foeMinions', 'myMinions', 'otherMyMinions', 'allMinions', 'foes']);
const article = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
function phrase(e, targetSpec, again) {
  const where = e.to === 'target' ? (again ? 'it' : TO.target[targetSpec] || 'a target') : TO[e.to];
  const times = e.times > 1 ? ` ${e.times === 2 ? 'twice' : NUM[e.times] ? NUM[e.times] + ' times' : e.times + ' times'}` : '';
  switch (e.do) {
    case 'damage': return `Deal ${e.n} damage to ${where}${times}`;
    case 'heal': return `Restore ${e.n} health to ${where}`;
    case 'draw': return e.n === 1 ? 'Draw a card' : `Draw ${e.n} cards`;
    case 'summon': {
      const c = CATALOG[e.card];
      const kw = c.kw.length ? ' with ' + c.kw.map((k) => KEYWORDS[k].name).join(' and ') : '';
      return `Summon ${NUM[e.n] || e.n} ${c.atk}/${c.hp} ${e.n === 1 ? c.name : c.plural || c.name + 's'}${kw}`;
    }
    case 'buff': {
      const amt = `+${e.atk || 0}/+${e.hp || 0}`;
      return e.to === 'self' ? `Gain ${amt}` : `Give ${where} ${amt}`;
    }
    case 'armor': return `Gain ${e.n} armor`;
    case 'destroy': return `Destroy ${where}`;
    case 'grant': return `Give ${where} ${KEYWORDS[e.kw].name}`;
    case 'ramp': return e.n === 1 ? 'Gain an empty mana crystal' : `Gain ${e.n} empty mana crystals`;
    case 'freeze': return `Freeze ${where}`;
    case 'silence': return `Silence ${where}`;
    case 'bounce': return `Return ${where} to ${MANY.has(e.to) ? 'their owners’ hands' : e.to === 'target' && targetSpec === 'myMinion' ? 'your hand' : 'its owner’s hand'}`;
    case 'gain': {
      const c = CATALOG[e.card];
      return (e.n || 1) === 1 ? `Add ${article(c.name)} to your hand` : `Add ${NUM[e.n] || e.n} ${c.name}s to your hand`;
    }
    default: return '';
  }
}
// A second effect on the same chosen target says "it" (e.g. "Give a friendly minion Ward. Give it +1/+1.").
export const effectText = (fx, targetSpec) => (fx || []).map((e, i) => phrase(e, targetSpec, i > 0 && e.to === 'target' && fx.slice(0, i).some((x) => x.to === 'target'))).filter(Boolean).join('. ') + ((fx || []).length ? '.' : '');
export function rulesText(c) {
  const parts = [];
  if (c.kw?.length) parts.push(c.kw.map((k) => KEYWORDS[k].name).join('. ') + '.');
  if (c.sp) parts.push(`Spellpower +${c.sp}.`);
  if (c.type === 'spell') parts.push(effectText(c.on.play, c.target));
  else {
    const label = { play: 'Arrival', death: 'Farewell', dusk: 'Dusk', dawn: 'Dawn', cast: 'Spellbound', ally: 'Rally' };
    for (const k of ['play', 'ally', 'cast', 'dawn', 'dusk', 'death']) if (c.on?.[k]) parts.push(`${label[k]}: ${effectText(c.on[k], c.target)}`);
  }
  return parts.join(' ').trim();
}
export const powerText = (pw) => effectText(pw.fx, pw.target);
