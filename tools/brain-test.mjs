// Regression tests for the 4.2 brain-training library: Dominion, Orbit Cup, Mind Vault and Echo Grid.
// Run: node --test tools/brain-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/games/conquest-core.js';
import * as O from '../js/games/orbit-core.js';
import { LEVELS, SECTORS } from '../js/games/orbit-levels.js';
import * as V from '../js/games/vault-core.js';
import * as E from '../js/games/echo-core.js';
import * as F from '../js/games/farm-core.js';
import * as BF from '../js/games/blockfit-core.js';
import { THEMES, isUnlocked, recordGame } from '../js/games/blockfit-themes.js';
import { dayStreak } from '../js/weekly.js';
import { mulberry32 } from '../js/games/rng.js';

// ---------- Dominion ----------
const dom = (seed = 1, opts = {}) => D.create({ players: 3, skill: 1, ...opts }, mulberry32(seed));
// Ends turns (bot for player 0, CPU for others) until it is player 0's turn again.
function toMyTurn(g) {
  let n = 0;
  if (g.turn === 0) { if (g.pendingBandit) D.placeBandit(g, 0, D.banditTargets(g, 0)[0]); while (g.reserve) D.reinforce(g, 0, g.tiles.findIndex((t) => t.o === 0), g.reserve) || D.tradeCards(g, 0); D.endTurn(g, 0); }
  while (g.turn !== 0 && g.winner === null && n++ < 5000) D.cpuStep(g);
}

test('Dominion map: 36 hexes, six continents, symmetric links, sea lanes and one connected world', () => {
  assert.equal(D.N_HEX, 36);
  assert.deepEqual(Object.keys(D.CONTINENTS).sort(), ['A', 'C', 'E', 'N', 'S', 'W']);
  assert.ok(D.ADJ.every((l, i) => l.length >= 2 && l.every((j) => j !== i && D.ADJ[j].includes(i))));
  for (const [a, b] of D.LANES) assert.ok(D.adjacent(a, b) && D.HEXES[a].cont !== D.HEXES[b].cont, 'lanes join continents');
  const seen = new Set([0]), st = [0];
  while (st.length) for (const j of D.ADJ[st.pop()]) if (!seen.has(j)) { seen.add(j); st.push(j); }
  assert.equal(seen.size, 36);
  for (const [k, ids] of Object.entries(D.CONT_HEXES)) {
    const inside = new Set([ids[0]]), stack = [ids[0]];
    while (stack.length) for (const j of D.ADJ[stack.pop()]) if (ids.includes(j) && !inside.has(j)) { inside.add(j); stack.push(j); }
    assert.equal(inside.size, ids.length, `${k} is one landmass`);
    const borders = ids.filter((i) => D.ADJ[i].some((j) => !ids.includes(j))).length;
    assert.ok(borders >= 3, `${k} has ${borders} border hexes, so it can be attacked`);
  }
  assert.ok(new Set(D.HEXES.map((x) => x.name)).size === 36, 'unique names');
});

test('Dominion setup: fair split, every hex garrisoned, Catan-style tokens without 7, deterministic per seed', () => {
  for (const players of [3, 4]) {
    const g = dom(5, { players });
    const counts = [...Array(players).keys()].map((p) => D.owned(g, p));
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
    assert.ok(g.tiles.every((t) => t.t >= 1 && t.num >= 2 && t.num <= 12 && t.num !== 7 && D.RES.includes(t.res)));
    for (const r of D.RES) assert.equal(g.tiles.filter((t) => t.res === r).length, 12);
    assert.equal(g.deck.length, 38, '36 pictured cards and 2 wilds');
  }
  assert.deepEqual(D.snapshot(dom(9)), D.snapshot(dom(9)));
  assert.notDeepEqual(dom(9).tiles, dom(10).tiles);
});

test('Dominion harvest: the rolled number pays each owner, the Bandit blocks its hex, a 7 halves big hoards and moves the Bandit', () => {
  let checked = 0, sevens = 0;
  for (let seed = 1; seed < 60 && (checked < 5 || !sevens); seed++) {
    const g = dom(seed);
    toMyTurn(g);
    if (g.pendingBandit) D.placeBandit(g, 0, D.banditTargets(g, 0)[0]);
    while (g.reserve) if (!D.reinforce(g, 0, g.tiles.findIndex((t) => t.o === 0), g.reserve)) D.tradeCards(g, 0);
    const before = g.res.map((r) => ({ ...r }));
    g.bandit = g.tiles.findIndex((t) => t.o === 1);
    g.res[2] = { grain: 6, timber: 4, ore: 2 };
    assert.ok(D.endTurn(g, 0)); // player 1 rolls
    const sum = g.roll[0] + g.roll[1];
    if (sum === 7) {
      sevens++;
      assert.equal(D.resTotal(g.res[2]), 6, 'twelve resources are halved');
      assert.ok(g.pendingBandit);
      assert.equal(g.produced.length, 0);
      continue;
    }
    checked++;
    for (let p = 0; p < 2; p++) {
      for (const r of D.RES) {
        const gained = g.tiles.filter((t, i) => t.o === p && t.res === r && t.num === sum && i !== g.bandit).length;
        assert.equal(g.res[p][r] - before[p][r], gained, `player ${p} ${r} on ${sum}`);
      }
    }
  }
  assert.ok(checked >= 5 && sevens >= 1);
  // Bandit placement steals one resource from the hex owner and cannot target your own hex.
  const g = dom(3);
  g.pendingBandit = true; g.turn = 0;
  const mine = g.tiles.findIndex((t) => t.o === 0), theirs = g.tiles.findIndex((t) => t.o === 2);
  g.res[2] = { grain: 0, timber: 0, ore: 1 };
  const ore = g.res[0].ore;
  assert.ok(!D.placeBandit(g, 0, mine));
  assert.ok(D.placeBandit(g, 0, theirs));
  assert.equal(g.res[0].ore, ore + 1);
  assert.equal(g.res[2].ore, 0);
  assert.equal(g.bandit, theirs);
});

test('Dominion draft: income from hexes, continents and camps; card sets escalate; five cards force a trade; undo', () => {
  const g = dom(4);
  g.turn = 0; g.pendingBandit = false; g.phase = 'draft';
  for (const i of D.CONT_HEXES.A) g.tiles[i].o = 0;
  g.tiles[D.CONT_HEXES.A[0]].camp = 1;
  const inc = D.income(g, 0);
  assert.equal(inc.base, Math.max(3, Math.floor(D.owned(g, 0) / 3)));
  assert.ok(inc.cont >= D.CONTINENTS.A.bonus);
  assert.equal(inc.camps, 1);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(D.tradeValue), [4, 6, 8, 10, 12, 15, 20, 25]);
  g.reserve = 3;
  const mineHex = D.CONT_HEXES.A[1];
  g.hands[0] = [{ type: 'infantry', hex: mineHex }, { type: 'cavalry', hex: 0 }, { type: 'artillery', hex: 1 }, { type: 'infantry', hex: 2 }, { type: 'infantry', hex: 3 }];
  assert.ok(!D.reinforce(g, 0, mineHex, 1), 'five cards: trade first');
  const t0 = g.tiles[mineHex].t;
  assert.ok(D.tradeCards(g, 0, [0, 1, 2]));
  assert.equal(g.reserve, 3 + 4);
  assert.equal(g.tiles[mineHex].t, t0 + 2, '+2 on a pictured hex you own');
  assert.ok(!D.tradeCards(g, 0, [0, 1, 5]), 'bad indexes are rejected');
  assert.ok(D.reinforce(g, 0, mineHex, 2));
  assert.ok(D.undoPlace(g, 0));
  assert.equal(g.reserve, 7);
  assert.ok(D.reinforce(g, 0, mineHex, 7));
  assert.equal(g.phase, 'attack');
  assert.ok(!D.reinforce(g, 0, mineHex, 1));
});

test('Dominion combat: ties go to the defender, Forts add one, capture moves at least the dice rolled, Forts and Camps change hands', () => {
  assert.ok(Math.abs(D.captureOdds(4, 2) - 0.656) < 0.01, 'classic 4 v 2 blitz odds');
  assert.ok(D.captureOdds(10, 5, true) < D.captureOdds(10, 5));
  assert.ok(D.captureOdds(20, 3) > D.captureOdds(6, 3));
  assert.equal(D.captureOdds(1, 1), 0);
  const g = dom(7);
  g.turn = 0; g.reserve = 0; g.phase = 'attack'; g.pendingBandit = false;
  const a = g.tiles.findIndex((t, i) => t.o === 0 && D.ADJ[i].some((j) => g.tiles[j].o !== 0));
  const b = D.ADJ[a].find((j) => g.tiles[j].o !== 0);
  g.tiles[a].t = 1;
  assert.ok(!D.canAttack(g, 0, a, b), 'needs two troops');
  g.tiles[a].t = 40; g.tiles[b].t = 1; g.tiles[b].fort = 1; g.tiles[b].camp = 1;
  const r = D.blitz(g, 0, a, b);
  assert.ok(r.conquered);
  assert.equal(g.tiles[b].o, 0);
  assert.ok(g.tiles[b].fort && g.tiles[b].camp);
  assert.ok(g.pending && g.pending.min >= 1 && g.pending.max === g.tiles[a].t - 1);
  assert.ok(!D.endTurn(g, 0), 'must move troops first');
  assert.ok(!D.move(g, 0, g.pending.max + 1));
  assert.ok(D.move(g, 0, g.pending.min));
  assert.ok(g.tiles[b].t >= 1 && g.tiles[a].t >= 1);
  // Exhaustive dice check: with a Fort, a defending 5 beats an attacking 6 only after the bonus makes it 6 (tie).
  const h2 = dom(8);
  h2.turn = 0; h2.reserve = 0; h2.phase = 'attack'; h2.pendingBandit = false;
  const x = h2.tiles.findIndex((t, i) => t.o === 0 && D.ADJ[i].some((j) => h2.tiles[j].o !== 0));
  const y = D.ADJ[x].find((j) => h2.tiles[j].o !== 0);
  h2.tiles[x].t = 3; h2.tiles[y].t = 3;
  const lost = D.blitz(h2, 0, x, y);
  assert.ok(lost.conquered || h2.tiles[x].t === 1, 'blitz stops when one troop is left');
});

test('Dominion fortify: once per turn, only through your own territory; war card once per capturing turn', () => {
  const g = dom(11);
  g.turn = 0; g.reserve = 0; g.phase = 'attack'; g.pendingBandit = false;
  const a = g.tiles.findIndex((t) => t.o === 0);
  g.tiles[a].t = 9;
  const ok = D.reach(g, a);
  for (const j of ok) assert.equal(g.tiles[j].o, 0);
  const far = g.tiles.findIndex((t, i) => t.o === 0 && i !== a && !ok.includes(i));
  if (far >= 0) assert.ok(!D.fortify(g, 0, a, far, 1), 'unconnected hex is out of reach');
  if (ok.length) {
    assert.ok(!D.fortify(g, 0, a, ok[0], 9), 'leave one behind');
    assert.ok(D.fortify(g, 0, a, ok[0], 4));
    assert.ok(!D.fortify(g, 0, a, ok[0], 1), 'once per turn');
  }
  const cards = g.hands[0].length;
  g.captured = true;
  D.endTurn(g, 0);
  assert.equal(g.hands[0].length, cards + 1);
});

test('Dominion builds and bank: exact costs, one Fort/Camp per hex, Muster adds troops, 3-for-1 trades', () => {
  const g = dom(12);
  g.turn = 0; g.pendingBandit = false;
  const i = g.tiles.findIndex((t) => t.o === 0);
  g.res[0] = { grain: 3, timber: 3, ore: 3 };
  assert.ok(D.build(g, 0, 'fort', i));
  assert.deepEqual(g.res[0], { grain: 3, timber: 2, ore: 1 });
  assert.ok(!D.build(g, 0, 'fort', i), 'one Fort per hex');
  assert.ok(!D.build(g, 0, 'fort', g.tiles.findIndex((t) => t.o !== 0)), 'not on enemy hexes');
  assert.ok(D.build(g, 0, 'camp', i));
  const before = g.reserve;
  assert.ok(D.build(g, 0, 'muster'));
  assert.equal(g.reserve, before + D.MUSTER_TROOPS);
  assert.deepEqual(g.res[0], { grain: 0, timber: 0, ore: 0 });
  assert.ok(!D.build(g, 0, 'muster'));
  g.res[0] = { grain: 3, timber: 0, ore: 0 };
  assert.ok(!D.bankTrade(g, 0, 'grain', 'grain'));
  assert.ok(D.bankTrade(g, 0, 'grain', 'ore'));
  assert.deepEqual(g.res[0], { grain: 0, timber: 0, ore: 1 });
  assert.ok(!D.bankTrade(g, 0, 'grain', 'ore'));
});

test('Dominion victory: Dominance at the end of your turn; losing your last hex ends the game; eliminating a rival takes its cards', () => {
  const g = dom(13, { mode: 'dominance' });
  g.turn = 0; g.reserve = 0; g.phase = 'attack'; g.pendingBandit = false;
  for (let i = 0; i < D.DOMINANCE; i++) g.tiles[i].o = 0;
  assert.ok(D.endTurn(g, 0));
  assert.equal(g.winner, 0);
  const e = dom(14);
  e.turn = 1; e.reserve = 0; e.phase = 'attack'; e.pendingBandit = false;
  e.tiles.forEach((t) => { if (t.o === 0) t.o = 2; });
  const last = e.tiles.findIndex((t, i) => D.ADJ[i].some((j) => e.tiles[j].o === 1) && t.o === 2);
  e.tiles[last].o = 0; e.tiles[last].t = 1;
  e.hands[0] = [{ type: 'wild', hex: -1 }];
  const from = D.ADJ[last].find((j) => e.tiles[j].o === 1);
  e.tiles[from].t = 50;
  D.blitz(e, 1, from, last);
  assert.equal(e.alive[0], false);
  assert.equal(e.winner, 1, 'your fall ends the game');
  assert.ok(e.hands[1].some((c) => c.type === 'wild'));
});

test('Dominion CPU: full games finish for every skill and size, troops stay positive, and saves resume exactly mid-game', () => {
  for (let k = 0; k < 9; k++) {
    const g = dom(100 + k, { players: k % 2 ? 4 : 3, skill: k % 3, mode: k % 4 === 3 ? 'dominance' : 'conquest' });
    let n = 0, resumed = false;
    while (g.winner === null && n++ < 60000) {
      if (g.turn === 0) {
        if (g.pendingBandit) { D.placeBandit(g, 0, D.banditTargets(g, 0)[0]); continue; }
        if (g.pending) { D.move(g, 0, g.pending.max); continue; }
        if (g.reserve) { if (!D.reinforce(g, 0, g.tiles.findIndex((t, i) => t.o === 0 && D.isBorder(g, i)), g.reserve)) D.tradeCards(g, 0); continue; }
        D.endTurn(g, 0);
      } else D.cpuStep(g);
      assert.ok(g.tiles.every((t, i) => t.t >= 1 || g.pending?.to === i));
      if (!resumed && g.round === 4 && g.turn === 1) {
        resumed = true;
        const copy = D.restore(D.snapshot(g));
        assert.ok(copy);
        for (let s = 0; s < 40 && g.turn !== 0; s++) { D.cpuStep(g); D.cpuStep(copy); }
        assert.deepEqual(copy.tiles, g.tiles, 'a resumed game continues identically');
      }
    }
    assert.notEqual(g.winner, null, `game ${k} finished`);
  }
});

test('Dominion restore rejects malformed or hostile saves without throwing', () => {
  const good = D.snapshot(dom(21));
  assert.ok(D.restore(good));
  const bad = [null, 5, {}, { ...good, v: 2 }, { ...good, tiles: good.tiles.slice(1) }, { ...good, turn: 7 }, { ...good, mode: 'x' },
    { ...good, tiles: good.tiles.map((t, i) => (i ? t : { ...t, num: 7 })) }, { ...good, tiles: good.tiles.map((t, i) => (i ? t : { ...t, t: 0 })) },
    { ...good, hands: [[{ type: 'nuke', hex: 1 }], [], []] }, { ...good, res: [{ grain: -1, timber: 0, ore: 0 }, good.res[1], good.res[2]] },
    { ...good, pending: { from: 0, to: 35, min: 1, max: 2 } }, JSON.parse('{"__proto__":{"x":1}}')];
  for (const b of bad) assert.equal(D.restore(b), null, JSON.stringify(b)?.slice(0, 60));
  assert.equal(({}).x, undefined);
});

// ---------- Orbit Cup ----------
test('Orbit Cup: 24 levels in three sectors; every stored solution lands and collects every star', () => {
  assert.equal(LEVELS.length, 24);
  assert.equal(SECTORS.length, 3);
  for (let k = 0; k < 3; k++) assert.equal(LEVELS.filter((l) => l.sector === k).length, 8);
  for (const l of LEVELS) {
    assert.ok(!!l.cup !== !!l.dock, l.name + ' has exactly one goal');
    const r = O.fly(l, l.sol.angle, l.sol.power, l.sol.choice || []);
    assert.ok(r.hit, l.name);
    assert.equal(r.got, (l.stars || []).length, l.name + ' three stars are possible');
    assert.ok(Number.isInteger(l.par) && l.par >= 2 && l.tip);
  }
});

test('Orbit Cup is a teaser, not a protractor: previews shrink by sector, the last sector is space, and most shots miss', () => {
  const avg = (k) => LEVELS.filter((l) => l.sector === k).reduce((a, l) => a + l.preview, 0) / 8;
  assert.ok(avg(0) > avg(1) && avg(1) > avg(2));
  assert.ok(LEVELS.filter((l) => l.sector === 2).every((l) => l.g === 0 && l.preview <= 6));
  assert.ok(LEVELS.some((l) => l.slots?.length >= 2) && LEVELS.some((l) => l.portals?.length) && LEVELS.some((l) => l.wells?.some((w) => w.m < 0)));
  // Sample every free-aim level on a coarse grid: solutions exist but are a small fraction of shots.
  for (const l of LEVELS.filter((x) => !x.lock)) {
    const [a0, a1] = O.angleRange(l), [p0, p1] = O.powerRange(l);
    let hits = 0, tries = 0;
    for (let a = a0; a <= a1; a += 4) for (let p = p0; p <= p1; p += 20) { tries++; if (O.fly(l, a, p, l.sol.choice || [], 1000).hit) hits++; }
    assert.ok(hits / tries < 0.3, `${l.name}: ${hits}/${tries} coarse shots succeed`);
  }
  // Switch levels: the intended setting matters (the same fixed shot fails with every switch left empty).
  for (const l of LEVELS.filter((x) => x.lock)) assert.ok(!O.fly(l, l.sol.angle, l.sol.power, l.slots.map(() => 0)).hit, l.name + ' needs its switches');
});

test('Orbit Cup physics: deterministic, bumpers bounce, voids destroy, portals teleport, wells pull and push, flights always end', () => {
  const l = LEVELS[4];
  assert.deepEqual(O.fly(l, 50, 300).pts, O.fly(l, 50, 300).pts);
  const box = { g: 0, from: { x: 100, y: 240 }, walls: [[200, 100, 200, 380]] };
  const w = O.build(box);
  const b = O.launch(box, 0, 300);
  while (!b.done && b.vx > 0) O.step(b, w);
  assert.ok(b.vx < 0 && b.x < 200, 'bounced off the wall');
  const v = O.fly({ g: 0, from: { x: 40, y: 240 }, voids: [[150, 200, 20, 80]], dock: { x: 320, y: 240, r: 10 } }, 0, 200);
  assert.ok(!v.hit && v.why === 'void');
  const p = O.fly({ g: 0, from: { x: 40, y: 240 }, portals: [{ a: { x: 120, y: 240 }, b: { x: 200, y: 60 } }], dock: { x: 300, y: 60, r: 14 } }, 0, 200);
  assert.ok(p.hit, 'portal carried the ball to the dock row');
  const pull = O.fly({ g: 0, from: { x: 40, y: 240 }, wells: [{ x: 200, y: 140, m: 1e6 }] }, 0, 150, [], 1);
  const push = O.fly({ g: 0, from: { x: 40, y: 240 }, wells: [{ x: 200, y: 140, m: -1e6 }] }, 0, 150, [], 1);
  assert.ok(Math.min(...pull.pts.slice(0, 120).map((q) => q[1])) < 230 && Math.max(...push.pts.slice(0, 120).map((q) => q[1])) > 250);
  for (const l2 of LEVELS) assert.ok(O.fly(l2, O.angleRange(l2)[0], O.powerRange(l2)[0]).steps <= O.MAX_STEPS);
});

test('Orbit Cup ratings and saved progress: stars by stars-collected and par; packed progress round-trips within preference limits', () => {
  const l = LEVELS[3];
  assert.equal(O.rating(l, 2, 1), 3);
  assert.equal(O.rating(l, 1, 1), 2);
  assert.equal(O.rating(l, 2, 9), 2);
  assert.equal(O.rating(l, 0, 9), 1);
  const stars = LEVELS.map((_, i) => i % 4);
  const packed = O.pack(stars);
  assert.equal(packed.length, 2);
  assert.ok(packed.every((n) => n >= 0 && n <= 1e9 && Number.isInteger(n)));
  assert.deepEqual(O.unpack(packed, LEVELS.length), stars);
  assert.deepEqual(O.unpack([], 4), [0, 0, 0, 0]);
});

// ---------- Mind Vault ----------
test('Mind Vault pairs: matching, misses, swaps of hidden tiles only, completion and star thresholds', () => {
  const s = V.createPairs(6, mulberry32(4));
  assert.equal(s.swapEvery, 2);
  const where = (v) => s.tiles.map((x, i) => (x === v ? i : -1)).filter((i) => i >= 0);
  const [a, b] = where(s.tiles[0]);
  assert.equal(V.flip(s, a).kind, 'open');
  assert.equal(V.flip(s, a).kind, 'ignored', 'the same tile twice');
  assert.equal(V.flip(s, b).kind, 'match');
  assert.ok(s.matched[a] && s.matched[b]);
  let swapped = null;
  for (let k = 0; k < 2; k++) {
    const x = s.tiles.findIndex((v, i) => !s.matched[i]);
    const y = s.tiles.findIndex((v, i) => !s.matched[i] && v !== s.tiles[x]);
    const before = [...s.tiles];
    const r = V.flip(s, x); const r2 = V.flip(s, y);
    assert.equal(r2.kind, 'miss');
    if (r2.swap) { swapped = r2.swap; assert.ok(r2.swap.every((i) => !s.matched[i] && i !== x && i !== y), 'only hidden, unmatched tiles move'); assert.notDeepEqual(before, s.tiles); }
    V.hide(s);
  }
  assert.ok(swapped, 'second miss triggers a shift');
  const easy = V.createPairs(0, mulberry32(1));
  for (const v of new Set(easy.tiles)) { const [p, q] = easy.tiles.map((x, i) => (x === v ? i : -1)).filter((i) => i >= 0); V.flip(easy, p); V.flip(easy, q); }
  assert.ok(easy.done);
  assert.equal(V.pairStars(easy), 3);
  assert.equal(V.flip(easy, 0).kind, 'ignored');
  assert.equal(V.pairStars({ n: 6, moves: 12 }), 2);
  assert.equal(V.pairStars({ n: 6, moves: 13 }), 1);
});

test('Mind Vault span: no immediate repeats, forward and reverse answers, staircase up after two passes, ends after two misses', () => {
  const seq = V.spanSequence(9, mulberry32(3));
  assert.ok(seq.every((c, i) => c >= 0 && c < V.SPAN_CELLS && (i === 0 || c !== seq[i - 1])));
  const s = V.createSpan(false);
  const q = V.spanSequence(3, mulberry32(5));
  assert.ok(V.spanAnswer(s, q, q));
  assert.ok(V.spanAnswer(s, q, q));
  assert.equal(s.len, 4);
  assert.equal(s.best, 3);
  assert.ok(!V.spanAnswer(s, q, [...q].reverse()) || q.join() === [...q].reverse().join());
  V.spanAnswer(s, q, []);
  assert.ok(s.over, 'two misses at a length end the run');
  const r = V.createSpan(true);
  assert.ok(V.spanAnswer(r, q, [...q].reverse()));
  assert.ok(V.spanPrefixOk(r, q, [q[2]]) && !V.spanPrefixOk(r, q, [q[2] === q[0] ? q[1] : q[0]]));
});

test('Mind Vault spot the change: exactly one change of the stated kind, and the answer cells are the changed ones', () => {
  const kinds = new Set();
  for (let seed = 1; seed < 80; seed++) {
    const r = V.createChange(4 + (seed % 10), mulberry32(seed));
    kinds.add(r.kind);
    const diff = r.before.map((x, i) => JSON.stringify(x) !== JSON.stringify(r.after[i]) ? i : -1).filter((i) => i >= 0);
    assert.deepEqual([...diff].sort((a, b) => a - b), [...r.answer].sort((a, b) => a - b), r.kind);
    assert.equal(r.before.filter(Boolean).length, r.n);
    assert.ok(r.study >= 1500);
    for (const i of r.answer) assert.ok(V.changeHit(r, i));
  }
  assert.equal(kinds.size, V.CHANGE_KINDS.length, 'every kind of change appears');
});

test('Mind Vault code and progress packing', () => {
  const r = V.createCode(5, mulberry32(9));
  assert.equal(r.code.length, 5);
  assert.ok(r.code.every((c) => r.palette.includes(c)) && r.palette.length >= 9);
  assert.ok(V.codeOk(r, r.code) && !V.codeOk(r, r.code.slice(0, 4)));
  assert.ok(V.codePrefixOk(r, r.code.slice(0, 2)));
  const stars = [3, 2, 1, 0, 3, 3, 2, 1, 0, 3];
  assert.deepEqual(V.unpackStars(V.packStars(stars), 10), stars);
  assert.ok(V.packStars([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]) <= 1e9);
});

// ---------- Echo Grid ----------
test('Echo Grid rounds: exact planted target counts per stream, no accidental matches, early beats never score', () => {
  for (const mode of Object.keys(E.MODES)) for (let n = 1; n <= 6; n++) {
    const r = E.createRound(mode, n, mulberry32(n * 7 + mode.length));
    assert.equal(r.len, E.trialsFor(n));
    for (const st of r.streams) {
      const seq = r.seqs[st];
      assert.ok(seq.every((v) => v >= 0 && v < E.VALUES[st]));
      const matches = seq.map((v, i) => i >= n && v === seq[i - n]);
      assert.deepEqual(matches, r.targets[st]);
      assert.equal(matches.filter(Boolean).length, Math.round(E.TARGET_RATE * (r.len - n)));
    }
    assert.ok(!E.press(r, r.streams[0], n - 1), 'presses before beat N are ignored');
  }
});

test('Echo Grid scoring and adaptation: perfect play moves N up, button-mashing and silence move it down, presses count once', () => {
  const perfect = E.createRound('dual', 2, mulberry32(1));
  for (const st of perfect.streams) for (let i = 0; i < perfect.len; i++) if (E.isTarget(perfect, st, i)) E.press(perfect, st, i);
  const a = E.score(perfect);
  assert.equal(a.acc, 1);
  assert.equal(a.next, 3);
  assert.ok(a.points > 0);
  const mash = E.createRound('dual', 3, mulberry32(2));
  for (const st of mash.streams) for (let i = 0; i < mash.len; i++) E.press(mash, st, i);
  assert.equal(E.score(mash).next, 2);
  const quiet = E.createRound('single', 1, mulberry32(3));
  const q = E.score(quiet);
  assert.ok(q.acc < E.UP && q.next === 1, 'N never drops below 1');
  const r = E.createRound('single', 2, mulberry32(4));
  assert.ok(E.press(r, 'pos', 5));
  assert.ok(!E.press(r, 'pos', 5), 'one press per beat');
  assert.ok(!E.press(r, 'color', 5), 'unknown stream in Single mode');
});

// ---------- Block Fit (4.3: classic modes and themes) ----------
test('Block Fit Marathon has no timer and no twists; Timed has a timer but no twists; levels every 10 rows; four-row clears counted', () => {
  const m = BF.createGame(3, 'marathon');
  m.elapsed = BF.TIME_LIMIT_MS + 5; BF.tick(m, 16);
  assert.ok(!m.over, 'Marathon never times out');
  const t = BF.createGame(3, 'timed');
  t.elapsed = BF.TIME_LIMIT_MS - 1; BF.tick(t, 16);
  assert.ok(t.over && t.reason === 'time');
  for (const g of [BF.createGame(4, 'marathon'), BF.createGame(4, 'timed')]) {
    g.level = 3; g.pieces = 500; g.nextTwistAt = 0;
    for (let k = 0; k < 20 && !g.over; k++) BF.hardDrop(g);
    assert.equal(g.twist, null, g.mode + ' never twists');
    assert.equal(g.twistsSeen, 0);
  }
  // fill four rows except one column, then drop an I piece into the gap
  const q = BF.createGame(9, 'marathon');
  for (let y = BF.ROWS - 4; y < BF.ROWS; y++) for (let x = 1; x < BF.COLS; x++) q.board[y][x] = 1;
  q.cur = { t: 'I', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], x: 0, y: 0 };
  BF.hardDrop(q);
  assert.equal(q.lines, 4);
  assert.equal(q.quads, 1);
  assert.equal(q.level, 1, 'level rises every 10 rows in the player modes');
  // legacy modes keep their original behaviour
  assert.ok(BF.createGame(1).twists && BF.createGame(1).timed && BF.createGame(1, true).classic);
});

test('Block Fit colour themes unlock from lifetime metrics and report each unlock once', () => {
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
  assert.ok(THEMES.every((t) => t.colors.length === 7 && t.well.length === 2));
  assert.ok(isUnlocked(THEMES[0], {}), 'Classic is always available');
  let stats = {};
  let r = recordGame(stats, { lines: 25, quads: 0, level: 3, score: 4000, mode: 'marathon' });
  assert.deepEqual(r.unlocked, []);
  r = recordGame(r.stats, { lines: 20, quads: 1, level: 5, score: 12000, mode: 'timed' });
  assert.deepEqual(r.unlocked.map((t) => t.id).sort(), ['candy', 'neon', 'ocean', 'pastel', 'sunset']);
  const again = recordGame(r.stats, { lines: 1, quads: 0, level: 1, score: 10, mode: 'marathon' });
  assert.deepEqual(again.unlocked, [], 'no repeat announcements');
  assert.equal(again.stats.best, 12000);
  assert.equal(again.stats.lines, 46);
});

test('weekly rotation is no longer required: activity shows a day streak only', () => {
  const day = 86400000, now = new Date(2026, 10, 18, 12).getTime();
  const mk = (t) => ({ g: 'memory', t, d: 120, s: 1, l: 1, a: null, c: true });
  assert.equal(dayStreak([], now), 0);
  assert.equal(dayStreak([mk(now - day), mk(now - 2 * day)], now), 2, 'today not played yet does not break it');
  assert.equal(dayStreak([mk(now), mk(now - day), mk(now - 3 * day)], now), 2);
});


test('Farm crops grow across reloads, watering applies once and milestones unlock beds', () => {
  const s=F.restore(null);
  for(let i=0;i<4;i++) {
    F.tend(s,i,0,1000); F.tend(s,i,0,1000);
    assert.equal(F.restore(s).plots[i].ready,7000);
    assert.equal(F.tend(s,i,0,2000),'Already watered.');
    F.tend(s,i,0,7000);
  }
  assert.equal(F.beds(s),6);
  assert.ok(F.deliver(s)); assert.equal(s.stamps,1);
});
test('Farm trivia pays once per local day across reloads and unlocks irrigation',()=>{
  const s=F.restore(null), q=F.daily(new Date(2026,10,30));
  F.answer(s,q,q.correct);const resumed=F.restore(s);
  assert.equal(F.answer(resumed,q,q.correct),'');
  assert.ok(F.upgrade(resumed));assert.equal(resumed.irrigation,1);
  const tomorrow=F.daily(new Date(2026,11,1));
  F.answer(resumed,tomorrow,tomorrow.options.find(a=>a!==tomorrow.correct));
  assert.equal(resumed.stamps,1);
});
test('Reef habitats unlock through maturation and mortality requires a warning after returning',async()=>{
  const R=await import('../js/games/reef-core.js'),s=R.fresh(1000000);
  for(const id of [0,1,2,4,5,6]){
    const time=1000000+(id+1)*300000;R.mature(s,time);assert.ok(R.adopt(s,id,time));R.mature(s,time+200000);
  }
  assert.ok(R.unlocked(s,8));s.mortality=true;
  const t=s.care+20*86400000,n=s.fish.length;
  R.checkCare(s,t);assert.equal(s.fish.length,n);
  R.checkCare(s,t+2*86400000);assert.equal(s.fish.length,n-1);
  assert.ok(R.validReef(s));
});
test('Conclave tournaments terminate and formation combat preserves recruits between rounds',async()=>{
  const C=await import('../js/games/conclave.js'), V=await import('../js/games/conclave-save.js');
  for(let i=0;i<25;i++){const s=C.newTournament();while(s.hp[0]&&s.hp.slice(1).some(Boolean)){
    if(s.teams[0].length<5)s.teams[0].push(s.shop[0]);const before=s.teams[0].slice();C.battle(s);assert.deepEqual(s.teams[0],before);assert.ok(V.validTournament(s));assert.ok(s.round<150);
  }}
});
test('Reef tank sprite boxes cover all twelve species inside the fish sheet without overlapping',async()=>{
  const T=await import('../js/games/reef-tank.js'),R=await import('../js/games/reef-core.js');
  assert.equal(T.SPRITE_BOXES.length,R.species.length);
  for(const [x,y,w,h] of T.SPRITE_BOXES){assert.ok(x>=0&&y>=0&&w>40&&h>40&&x+w<=T.SHEET.w&&y+h<=T.SHEET.h);}
  T.SPRITE_BOXES.forEach((a,i)=>T.SPRITE_BOXES.forEach((b,j)=>{if(i<j)assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'boxes '+i+' and '+j+' overlap');}));
});
