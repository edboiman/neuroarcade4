// Relicbound CPU. Chooses one legal action at a time so the UI can show each move.
// Every decision is bounded (node budgets and a per-turn action cap), so a turn always terminates.
//
// Tiers (BOSSES[stage].ai):
//  0 Novice     - noisy one-step evaluation, sometimes plays a random legal card, no lethal search.
//  1 Trained    - one-step evaluation with light noise, short lethal search.
//  2 Tactician  - two-step look-ahead on the best few lines, lethal search, threat awareness.
//  3 Master     - wider look-ahead and deeper lethal search.
//  4 Sovereign  - widest look-ahead, deepest lethal search, values tempo and survival more highly.
import { BOSSES, POWERS } from './cards-data.js';
import { CATALOG, legalActions, applyAction, clone, hasKw, alive, rnd, spellpower, trig } from './cards-rules.js';

export const TIERS = [
  { name: 'Novice', noise: 6, random: 0.2, lethal: 0, beam: 0, threat: 0, tempo: 0.6 },
  { name: 'Trained', noise: 2, random: 0.04, lethal: 400, beam: 0, threat: 0.5, tempo: 0.9 },
  { name: 'Tactician', noise: 0.5, random: 0, lethal: 1500, beam: 4, threat: 1, tempo: 1 },
  { name: 'Master', noise: 0, random: 0, lethal: 3000, beam: 6, threat: 1, tempo: 1 },
  { name: 'Sovereign', noise: 0, random: 0, lethal: 5000, beam: 8, threat: 1.3, tempo: 1.1 },
];
export const MAX_ACTIONS_PER_TURN = 40;
const WIN = 1e6;

function unitValue(u) {
  const c = CATALOG[u.id];
  const hp = Math.max(0, u.hp);
  let v = 1 + u.atk * 1.1 + hp * 0.9;
  if (hasKw(u, 'taunt')) v += 1 + hp * 0.25;
  if (hasKw(u, 'ward')) v += 1 + u.atk * 0.6;
  if (hasKw(u, 'drain')) v += u.atk * 0.5;
  if (hasKw(u, 'venom')) v += 2.5;
  if (hasKw(u, 'stealth')) v += 1 + u.atk * 0.4;
  if (hasKw(u, 'twin')) v += u.atk * 0.8;
  if (u.frozen) v -= u.atk * 0.6;
  if (c.sp && !u.mute) v += 1.5 * c.sp;
  if (trig(u, 'dusk') || trig(u, 'dawn') || trig(u, 'cast') || trig(u, 'ally')) v += 2;
  if (trig(u, 'death')) v += 1.5;
  return v;
}
const heroValue = (hp, armor) => {
  const e = hp + armor;
  return e <= 0 ? -500 : 8 * Math.sqrt(e) + e * 0.2;
};
const boardAtk = (board) => board.reduce((a, u) => a + (alive(u) ? Math.max(0, u.atk) : 0), 0);
const hasGuard = (board) => board.some((u) => alive(u) && hasKw(u, 'taunt') && !hasKw(u, 'stealth'));

// Static evaluation from side i's point of view.
export function evaluate(g, i, w = TIERS[2]) {
  if (g.winner === i) return WIN;
  if (g.winner === 1 - i) return -WIN;
  const me = g.sides[i], foe = g.sides[1 - i];
  let s = heroValue(me.hp, me.armor) - heroValue(foe.hp, foe.armor);
  for (const u of me.board) if (alive(u)) s += unitValue(u) * w.tempo;
  for (const u of foe.board) if (alive(u)) s -= unitValue(u) * 1.05;
  s += (Math.min(me.hand.length, 8) - Math.min(foe.hand.length, 8)) * 1.5;
  s += (me.maxMana - foe.maxMana) * 1.6;
  if (w.threat) {
    const myEff = me.hp + me.armor, foeEff = foe.hp + foe.armor;
    const foeAtk = boardAtk(foe.board);
    if (foeAtk >= myEff) s -= (hasGuard(me.board) ? 15 : 60) * w.threat;
    else if (foeAtk >= myEff * 0.6) s -= 6 * w.threat;
    if (!hasGuard(foe.board) && boardAtk(me.board) >= foeEff) s += 25 * w.threat;
  }
  return s;
}

// Optimistic upper bound on damage side i could still deal to the enemy hero this turn (for pruning).
// It may overestimate (that only costs search time) but must never underestimate.
const dmgTo = new Set(['target', 'foeHero', 'foes', 'randomFoe']);
const fxDamage = (fx, bonus = 0) => (fx || []).reduce((a, e) => a + (e.do === 'damage' && dmgTo.has(e.to) ? (e.n + bonus) * (e.times || 1) : 0), 0);
function damageBound(g, i) {
  const me = g.sides[i];
  const draws = (effects) => effects?.some((effect) => effect.do === 'draw');
  // The last card's identity follows from the deck list and the cards already seen.
  if (me.deck.length === 1 && (me.hand.some((id) => CATALOG[id].cost <= me.mana && draws(CATALOG[id].on.play))
      || (!me.powerUsed && me.mana >= POWERS[me.power]?.cost && draws(POWERS[me.power].fx)))) return Infinity;
  let dmg = 0;
  const sp = spellpower(g, i) + 2; // minions played this turn may add spellpower
  const ready = me.board.filter((u) => alive(u) && u.ready).length + me.hand.length;
  let spells = 0;
  for (const id of me.hand) {
    const c = CATALOG[id];
    if (c.cost > me.mana) continue;
    if (c.type === 'spell') spells++;
    if (c.type === 'unit' && (c.kw.includes('charge') || c.kw.includes('rush'))) dmg += c.atk * (c.kw.includes('twin') ? 2 : 1);
    dmg += fxDamage(c.on.play, c.type === 'spell' ? sp : 0) + fxDamage(c.on.death) + fxDamage(c.on.dusk);
    // Cards added to the hand can be played this turn as well: count them generously.
    for (const e of [...(c.on.play || []), ...(c.on.cast || [])]) if (e.do === 'gain') dmg += 6 * (e.n || 1);
    for (const e of c.on.play || []) if (e.do === 'buff' && (e.atk || 0) > 0) dmg += e.atk * Math.max(1, e.to === 'target' || e.to === 'self' ? 1 : ready);
  }
  for (const u of me.board) {
    if (!alive(u)) continue;
    const c = CATALOG[u.id];
    if (u.ready) dmg += Math.max(0, u.atk) * (hasKw(u, 'twin') && !u.swung ? 2 : 1);
    if (u.mute) continue;
    dmg += fxDamage(c.on.death) + fxDamage(c.on.dusk) + fxDamage(c.on.cast) * spells + (c.on.cast?.some((e) => e.do === 'buff') ? spells : 0);
    if (c.on.cast?.some((e) => e.do === 'gain')) dmg += 6 * spells;
  }
  return dmg + 3; // hero power (at most 2 damage) plus a margin
}
const hasDusk = (g, i) => g.sides[i].board.some((u) => alive(u) && trig(u, 'dusk'));

// Depth-first search for a sequence that wins this turn. Returns the actions or null.
export function findLethal(g, i, budget) {
  if (!budget) return null;
  let nodes = 0;
  const order = (a) => (a.target === 'hero' ? 0 : a.k === 'attack' ? 1 : 2);
  function dfs(s, depth) {
    if (s.winner === i) return [];
    if (s.winner !== null || depth >= 12 || nodes > budget) return null;
    const f = s.sides[1 - i];
    if (damageBound(s, i) < f.hp + f.armor) return null;
    const acts = legalActions(s, i).filter((a) => a.k !== 'end').sort((a, b) => order(a) - order(b));
    if (hasDusk(s, i)) acts.push({ k: 'end' }); // Dusk damage can finish the turn
    for (const a of acts) {
      if (++nodes > budget) return null;
      const c = after(s, i, a);
      if (!c) continue;
      if (a.k === 'end') { if (c.winner === i) return [a]; continue; }
      const r = dfs(c, depth + 1);
      if (r) return [a, ...r];
    }
    return null;
  }
  return dfs(g, 0);
}

function after(g, i, a) {
  const c = clone(g);
  c.rs ^= 0x5bd1e995;
  if (!applyAction(c, i, a)) return null;
  // Search may use a guaranteed final draw. Keep unknown draws out of simulated
  // follow-up moves until the actual CPU has drawn and observed those cards.
  const before = g.sides[i];
  if (before.deck.length > 1 && c.sides[i].deck.length < before.deck.length) {
    c.sides[i].hand.splice(before.hand.length - (a.k === 'play' ? 1 : 0));
  }
  return c;
}

// Pick the next action for side i at a given tier.
export function chooseAction(g, i, tierIndex = 2) {
  const w = TIERS[Math.max(0, Math.min(TIERS.length - 1, tierIndex | 0))];
  const acts = legalActions(g, i);
  if (!acts.length) return null;
  if (acts.length === 1 || g.sides[i].acts >= MAX_ACTIONS_PER_TURN) return { k: 'end' };
  if (w.lethal) {
    const seq = findLethal(g, i, w.lethal);
    if (seq && seq.length) return seq[0];
  }
  if (w.random && rnd(g) < w.random) {
    const plays = acts.filter((a) => a.k === 'play');
    if (plays.length) return plays[Math.floor(rnd(g) * plays.length)];
  }
  const base = evaluate(g, i, w);
  let scored = [];
  for (const a of acts) {
    if (a.k === 'end') continue;
    const c = after(g, i, a);
    if (c) scored.push({ a, s: evaluate(c, i, w), c });
  }
  if (w.beam && scored.length) {
    scored.sort((x, y) => y.s - x.s);
    for (const x of scored.slice(0, w.beam)) {
      if (x.c.winner !== null) continue;
      let best = x.s;
      for (const b of legalActions(x.c, i)) {
        if (b.k === 'end') continue;
        const c2 = after(x.c, i, b);
        if (c2) best = Math.max(best, evaluate(c2, i, w));
      }
      // A good follow-up raises this line, but the immediate result still counts most.
      x.s = x.s * 0.4 + best * 0.6;
    }
  }
  if (w.noise) for (const x of scored) x.s += (rnd(g) - 0.5) * w.noise;
  scored.sort((x, y) => y.s - x.s);
  const top = scored[0];
  if (!top || top.s <= base + 0.05) return { k: 'end' };
  return top.a;
}

export function tierFor(stage, g) {
  if (g && Number.isInteger(g.tier) && g.stage === stage) return Math.max(0, Math.min(TIERS.length - 1, g.tier));
  return BOSSES[stage]?.ai ?? 0;
}

// V4 API: performs one CPU action for side 1. Returns false when the CPU ends its turn (or cannot act).
export function cpuStep(g, stage) {
  if (g.turn !== 1 || g.winner !== null) return false;
  const st = Number.isInteger(stage) ? stage : g.stage;
  const a = chooseAction(g, 1, tierFor(st, g));
  if (!a || a.k === 'end') {
    applyAction(g, 1, { k: 'end' });
    return false;
  }
  if (!applyAction(g, 1, a)) {
    applyAction(g, 1, { k: 'end' }); // defensive: never loop on an illegal choice
    return false;
  }
  return true;
}
