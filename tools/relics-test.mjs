// Relicbound regression tests: rules, keywords, triggers, CPU, resume, rewards, packs and save migration.
// Run: node --test tools/relics-test.mjs
import test from 'node:test';
import { installStorage } from './storage-fixture.mjs';
installStorage();
import assert from 'node:assert/strict';
import * as R from '../js/games/cards-core.js';
import { mulberry32 } from '../js/games/rng.js';
import { MOTIFS } from '../js/games/cards-art.js';
import { store } from '../js/store.js';

// ---- V4 fixture, copied verbatim from the V4 baseline cards-core.js (used to prove rollback compatibility) ----
const v4unit = (id, name, cost, atk, hp, rarity, art, keyword = '') => ({ id, name, cost, atk, hp, rarity, art, keyword, type: 'unit' });
const v4spell = (id, name, cost, rarity, art, effect, power) => ({ id, name, cost, rarity, art, effect, power, type: 'spell' });
const V4_CARDS = [
  v4unit('fox', 'Ember Fox', 1, 2, 1, 'common', 'fox'), v4unit('guard', 'Stone Sentinel', 2, 1, 4, 'common', 'shield', 'Taunt'),
  v4unit('scout', 'Moon Scout', 1, 1, 2, 'common', 'moon'), v4unit('wolf', 'Frost Wolf', 2, 3, 2, 'common', 'wolf'),
  v4unit('rider', 'Dawn Rider', 3, 3, 2, 'common', 'blade', 'Charge'), v4unit('golem', 'Iron Golem', 4, 4, 5, 'common', 'golem'),
  v4unit('owl', 'Rune Owl', 3, 2, 4, 'common', 'owl'), v4unit('giant', 'Hill Giant', 5, 5, 6, 'common', 'golem'),
  v4spell('bolt', 'Arc Bolt', 2, 'common', 'bolt', 'damage', 3), v4spell('heal', 'Renewal', 2, 'common', 'leaf', 'heal', 5),
  v4unit('wisp', 'Lantern Wisp', 1, 2, 2, 'rare', 'flame'), v4unit('knight', 'Silver Knight', 3, 3, 4, 'rare', 'shield', 'Taunt'),
  v4unit('lynx', 'Shadow Lynx', 3, 4, 2, 'rare', 'wolf', 'Charge'), v4unit('oak', 'Ancient Oak', 4, 3, 7, 'rare', 'leaf', 'Taunt'),
  v4spell('study', 'Star Study', 2, 'rare', 'moon', 'draw', 2), v4spell('storm', 'Thunder Ring', 4, 'rare', 'bolt', 'sweep', 2),
  v4unit('drake', 'Ash Drake', 5, 6, 4, 'epic', 'dragon', 'Charge'), v4unit('warden', 'Crystal Warden', 5, 4, 8, 'epic', 'golem', 'Taunt'),
  v4spell('inferno', 'Solar Spear', 4, 'epic', 'flame', 'damage', 7), v4spell('bloom', 'Wild Bloom', 3, 'rare', 'leaf', 'heal', 8),
  v4unit('phoenix', 'Sun Phoenix', 7, 7, 5, 'legendary', 'flame', 'Charge'), v4unit('leviathan', 'Astral Leviathan', 8, 8, 10, 'legendary', 'dragon', 'Taunt'),
  v4unit('stag', 'Celestial Stag', 6, 6, 8, 'epic', 'leaf'), v4spell('eclipse', 'Eclipse', 6, 'legendary', 'moon', 'sweep', 5),
  v4unit('squire', 'Iron Squire', 2, 2, 3, 'common', 'blade'), v4unit('moth', 'Dream Moth', 1, 1, 3, 'rare', 'owl'),
  v4unit('wyrm', 'Glacier Wyrm', 6, 7, 7, 'epic', 'dragon'), v4spell('spark', 'Spark', 1, 'common', 'bolt', 'damage', 1),
  v4unit('oracle', 'Star Oracle', 4, 4, 4, 'rare', 'moon'), v4unit('citadel', 'Living Citadel', 7, 5, 12, 'epic', 'shield', 'Taunt'),
  v4unit('griffin', 'Royal Griffin', 4, 5, 3, 'rare', 'owl', 'Charge'), v4spell('comet', 'Cometfall', 5, 'epic', 'bolt', 'damage', 9),
];
const V4_CATALOG = Object.assign(Object.create(null), Object.fromEntries(V4_CARDS.map((c) => [c.id, c])));
const V4_STARTER = V4_CARDS.slice(0, 10).flatMap((c) => [c.id, c.id]);
const v4limit = (id) => (V4_CATALOG[id]?.rarity === 'legendary' ? 1 : 2);
const v4count = (a, id) => a.filter((x) => x === id).length;
function v4profile(raw) {
  const owned = Object.fromEntries(V4_CARDS.map((c) => [c.id, Math.max(v4count(V4_STARTER, c.id), Math.min(v4limit(c.id), Number.isInteger(raw?.owned?.[c.id]) ? raw.owned[c.id] : 0))]));
  const deck = []; for (const id of Array.isArray(raw?.deck) ? raw.deck.slice(0, 20) : V4_STARTER) if (V4_CATALOG[id] && v4count(deck, id) < owned[id]) deck.push(id);
  return { owned, deck, unlocked: Math.max(0, Math.min(6, Number.isInteger(raw?.unlocked) ? raw.unlocked : 0)), gold: Math.max(0, Math.min(999999, Number.isInteger(raw?.gold) ? raw.gold : 0)), wins: Math.max(0, Math.min(999999, Number.isInteger(raw?.wins) ? raw.wins : 0)) };
}

// ---- helpers ----
const fresh = (stage = 0, seed = 1, power = 'kindle') => R.battle(R.STARTER, stage, mulberry32(seed), { power });
// A blank duel position for focused rule tests: empty boards and hands, 10 mana, player's turn.
function blank(stage = 0) {
  const g = fresh(stage, 3);
  for (const p of g.sides) { p.hand = []; p.board = []; p.mana = 10; p.maxMana = 10; p.armor = 0; }
  g.sides[0].hp = 30; g.sides[1].hp = 30; g.sides[1].maxHp = 30;
  g.mull = false;
  return g;
}
function put(g, s, id, extra = {}) {
  const c = R.CATALOG[id];
  const u = { id, uid: g.next++, atk: c.atk, hp: c.hp, maxHp: c.hp, kw: [...c.kw], ready: true, sick: false, ...extra };
  g.sides[s].board.push(u);
  return u;
}
const hand = (g, s, ...ids) => { g.sides[s].hand.push(...ids); };
function playOut(g, tiers, limit = 4000) {
  let n = 0;
  while (g.winner === null && n++ < limit) {
    const i = g.turn;
    const a = R.chooseAction(g, i, tiers[i]);
    assert.ok(a, 'CPU must always return an action');
    assert.ok(R.applyAction(g, i, a), `illegal action chosen: ${JSON.stringify(a)}`);
  }
  return n;
}

// ---------- catalog ----------
test('Relicbound catalog: the 32 V4 cards keep their IDs, order, names, costs, stats, rarities and keywords', () => {
  assert.equal(R.CARDS.length, 32);
  R.CARDS.forEach((c, i) => {
    const o = V4_CARDS[i];
    for (const k of ['id', 'name', 'cost', 'rarity', 'type', 'art']) assert.equal(c[k], o[k], `${o.id}.${k}`);
    if (o.type === 'unit') { assert.equal(c.atk, o.atk); assert.equal(c.hp, o.hp); assert.equal(c.keyword, o.keyword); }
    else { assert.equal(c.effect, o.effect); assert.equal(c.power, o.power); }
  });
  assert.deepEqual(R.STARTER, V4_STARTER);
  for (let i = 0; i < 6; i++) assert.equal(R.BOSSES[i].reward, ['wisp', 'knight', 'oak', 'storm', 'drake', 'leviathan'][i]);
});

test('Relicbound catalog: unique IDs, valid data, rules text, 20-card rival decks and art for every card', () => {
  const ids = [...R.ALL, ...R.TOKENS].map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(R.ALL.length >= 100, 'expanded card pool');
  const DO = new Set(['damage', 'heal', 'draw', 'summon', 'buff', 'armor', 'destroy', 'grant', 'ramp', 'freeze', 'silence', 'bounce', 'gain']);
  const TO = new Set(['target', 'self', 'hero', 'foeHero', 'foeMinions', 'myMinions', 'otherMyMinions', 'allMinions', 'foes', 'randomFoe', 'randomFoeMinion', 'randomMyMinion']);
  for (const c of [...R.ALL, ...R.TOKENS]) {
    assert.ok(R.ASPECTS[c.aspect], c.id + ' aspect');
    assert.ok(R.RARITIES.includes(c.rarity), c.id + ' rarity');
    assert.ok(MOTIFS[c.art], c.id + ' art ' + c.art);
    assert.ok(Number.isInteger(c.cost) && c.cost >= 0 && c.cost <= 10);
    for (const k of c.kw) assert.ok(R.KEYWORDS[k], c.id + ' keyword ' + k);
    for (const [trig, fx] of Object.entries(c.on)) {
      assert.ok(R.TRIGGERS[trig], c.id + ' trigger ' + trig);
      for (const e of fx) {
        assert.ok(DO.has(e.do), c.id + ' effect ' + e.do);
        if (e.to) assert.ok(TO.has(e.to), c.id + ' selector ' + e.to);
        if (e.to === 'target') assert.ok(c.target, c.id + ' needs a target rule');
        if (e.do === 'summon') assert.ok(R.CATALOG[e.card]?.type === 'unit', c.id + ' summons ' + e.card);
        if (e.do === 'gain') assert.ok(R.CATALOG[e.card] && !R.CATALOG[e.card].token, c.id + ' adds ' + e.card);
        if (e.do === 'grant') assert.ok(R.KEYWORDS[e.kw], c.id + ' grants ' + e.kw);
      }
    }
    const text = R.rulesText(c);
    assert.ok(!/undefined|NaN/.test(text), c.id + ': ' + text);
    if (c.type === 'spell' || c.kw.length || Object.keys(c.on).length) assert.ok(text.length > 3, c.id);
  }
  for (const [i, b] of R.BOSSES.entries()) {
    assert.ok(R.validDeckIds(b.deck), b.name);
    if (b.act === 0) assert.equal(b.reward, null, b.name + ' wandering rivals carry no relic');
    else assert.ok(R.CATALOG[b.reward] && !R.CATALOG[b.reward].token, b.name + ' reward');
    if (b.power) assert.ok(R.POWERS[b.power], b.name + ' power');
    assert.ok(R.TIERS[b.ai], b.name + ' tier');
    if (b.act >= 2) assert.equal(R.CATALOG[b.reward].boss, i, 'exclusive relic belongs to its realm');
  }
  // Campaign stages come first in act order (stage indexes are save keys), wandering rivals after them.
  assert.deepEqual(R.BOSSES.map((b) => b.act), [...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3), ...Array(12).fill(0)]);
  assert.equal(R.BOSSES.length, 30);
  assert.ok(R.ALL.length >= 160, 'Tidal set adds the seventh aspect and new mechanics');
  assert.ok(Object.keys(R.ASPECTS).every((a) => R.ALL.filter((c) => c.aspect === a).length >= 18), 'every aspect has real depth');
  assert.ok(R.ALL.filter((c) => c.boss != null).every((c) => !R.inPacks(c)));
});

// ---------- keywords ----------
test('Relicbound keywords: Ward absorbs one hit, Venom destroys in combat only, Drain heals, armor absorbs first', () => {
  const g = blank();
  const acolyte = put(g, 1, 'acolyte'); // 1/1 Ward
  const spider = put(g, 0, 'bogspider'); // 1/2 Venom
  assert.ok(R.attack(g, 0, spider.uid, acolyte.uid));
  assert.equal(acolyte.hp, 1, 'Ward absorbed the hit, so Venom did not apply');
  assert.ok(!R.hasKw(acolyte, 'ward'));
  assert.equal(spider.hp, 1);
  const golem = put(g, 1, 'golem'); // 4/5
  const spider2 = put(g, 0, 'bogspider');
  assert.ok(R.attack(g, 0, spider2.uid, golem.uid));
  assert.ok(!g.sides[1].board.includes(golem), 'Venom destroyed the golem');
  hand(g, 0, 'firebrand'); // spell damage has no venom
  const stag = put(g, 1, 'stag'); // 6/8, no Taunt
  assert.ok(R.play(g, 0, 0, stag.uid));
  assert.equal(stag.hp, 6);
  stag.dead = true; R.processDeaths(g);
  const bat = put(g, 0, 'duskbat'); // 2/1 Drain
  g.sides[0].hp = 20;
  assert.ok(R.attack(g, 0, bat.uid, 'hero'));
  assert.equal(g.sides[0].hp, 22);
  g.sides[1].armor = 3;
  const hp = g.sides[1].hp;
  const fox = put(g, 0, 'fox'); // 2 attack
  assert.ok(R.attack(g, 0, fox.uid, 'hero'));
  assert.equal(g.sides[1].armor, 1, 'armor absorbed all 2 damage');
  assert.equal(g.sides[1].hp, hp);
  fox.ready = true;
  assert.ok(R.attack(g, 0, fox.uid, 'hero'));
  assert.equal(g.sides[1].armor, 0);
  assert.equal(g.sides[1].hp, hp - 1, 'the rest goes through to health');
});

test('Relicbound keywords: Rush hits minions but not heroes on arrival, Charge hits heroes, Taunt guards, 0 attack cannot attack', () => {
  const g = blank();
  hand(g, 0, 'thornback', 'ashhound');
  const enemy = put(g, 1, 'scout');
  assert.ok(R.play(g, 0, 0));
  const boar = g.sides[0].board.at(-1);
  assert.deepEqual(R.attackTargets(g, 0, boar.uid), [enemy.uid]);
  assert.ok(!R.attack(g, 0, boar.uid, 'hero'));
  assert.ok(R.play(g, 0, 0));
  const hound = g.sides[0].board.at(-1);
  assert.ok(R.attackTargets(g, 0, hound.uid).includes('hero'));
  const wall = put(g, 1, 'guard');
  assert.deepEqual(R.attackTargets(g, 0, hound.uid), [wall.uid]);
  assert.ok(!R.attack(g, 0, hound.uid, 'hero'));
  const zero = put(g, 0, 'fox', { atk: 0 });
  assert.deepEqual(R.attackTargets(g, 0, zero.uid), []);
  R.endTurn(g, 0); R.endTurn(g, 1);
  assert.ok(R.attackTargets(g, 0, boar.uid).length > 0, 'Rush minion fully ready next turn');
});

// ---------- triggers and ordering ----------
test('Relicbound triggers: Farewell after deaths (chained), Dusk/Dawn timing, Spellbound, Rally, board and hand limits', () => {
  let g = blank();
  const treant = put(g, 1, 'eldertreant'); // Farewell: two 2/2 Taunt Treants
  hand(g, 0, 'shatter');
  assert.ok(R.play(g, 0, 0, treant.uid));
  assert.deepEqual(g.sides[1].board.map((u) => u.id), ['treant', 'treant']);
  // Magma Brute's Farewell kills a Crypt Crawler, whose own Farewell then summons a rat.
  g = blank();
  const brute = put(g, 0, 'magmabrute', { hp: 1 });
  put(g, 1, 'cryptcrawler'); // 2/1
  const hp = g.sides[1].hp;
  const killer = put(g, 1, 'wolf');
  R.endTurn(g, 0);
  assert.ok(R.attack(g, 1, killer.uid, brute.uid));
  assert.equal(g.sides[1].hp, hp - 2);
  assert.deepEqual(g.sides[1].board.map((u) => u.id), ['bonerat'], 'wolf (2 hp) and crawler died, crawler left a rat');
  // Dusk fires only at the end of its owner's turn; Dawn before the draw.
  g = blank();
  put(g, 0, 'kindler');
  const foeHp = g.sides[1].hp;
  R.endTurn(g, 0);
  assert.equal(g.sides[1].hp, foeHp - 1);
  R.endTurn(g, 1);
  assert.equal(g.sides[1].hp, foeHp - 1, 'rival turn end did not trigger my Dusk');
  g = blank();
  const cleric = put(g, 1, 'daybreak');
  g.sides[1].hp = 20;
  R.endTurn(g, 0);
  assert.equal(g.sides[1].hp, 23);
  assert.ok(cleric);
  // Spellbound after a spell; Rally on other summons only.
  g = blank();
  const sprite = put(g, 0, 'galesprite');
  hand(g, 0, 'spark');
  assert.ok(R.play(g, 0, 0, 'hero'));
  assert.equal(sprite.atk, 2);
  const caller = put(g, 0, 'packcaller');
  hand(g, 0, 'rootcall');
  assert.ok(R.play(g, 0, 0));
  assert.equal(caller.atk, 4, 'two Saplings rallied the Pack Caller twice');
  // Summons stop at seven minions; hand overflow burns.
  g = blank();
  for (let i = 0; i < 6; i++) put(g, 0, 'scout');
  hand(g, 0, 'moonherd');
  assert.ok(R.play(g, 0, 0));
  assert.equal(g.sides[0].board.length, R.BOARD_MAX);
  g = blank();
  g.sides[0].hand = Array(10).fill('fox');
  const deckBefore = g.sides[0].deck.length;
  R.draw(g, 0);
  assert.equal(g.sides[0].hand.length, 10);
  assert.equal(g.sides[0].deck.length, deckBefore - 1);
});

test('Relicbound spellpower boosts spell damage only; hero power is once per turn and validated', () => {
  const g = blank();
  put(g, 0, 'familiar'); // Spellpower +1
  hand(g, 0, 'bolt', 'cinderimp');
  const hp = g.sides[1].hp;
  assert.ok(R.play(g, 0, 0, 'hero'));
  assert.equal(g.sides[1].hp, hp - 4);
  assert.ok(R.play(g, 0, 0, 'hero')); // minion Arrival is not a spell
  assert.equal(g.sides[1].hp, hp - 5);
  assert.ok(!R.heroPower(g, 0, 'nowhere'));
  assert.ok(R.heroPower(g, 0, 'hero'));
  assert.equal(g.sides[1].hp, hp - 6, 'Kindle is not boosted by spellpower');
  assert.ok(!R.heroPower(g, 0, 'hero'), 'once per turn');
  assert.equal(g.sides[0].mana, 10 - 2 - 1 - 2);
  const s = blank();
  s.sides[0].power = 'sprout';
  for (let i = 0; i < 7; i++) put(s, 0, 'scout');
  assert.equal(R.powerInfo(s, 0).ok, false);
  s.sides[0].mana = 1;
  s.sides[0].board.pop();
  assert.equal(R.powerInfo(s, 0).ok, false, 'needs 2 mana');
});

test('Relicbound mulligan: once, only before the first action, cards return to the deck', () => {
  const g = fresh(0, 9);
  const total = g.sides[0].hand.length + g.sides[0].deck.length;
  assert.ok(R.mulligan(g, [0, 1, 1, 99]));
  assert.equal(g.sides[0].hand.length + g.sides[0].deck.length, total);
  assert.equal(g.sides[0].hand.length, 4);
  assert.ok(!R.mulligan(g, [0]));
  const h = fresh(0, 9);
  R.endTurn(h, 0);
  assert.ok(!R.mulligan(h, [0]));
});

// ---------- determinism and resume ----------
test('Relicbound duels are deterministic and resume exactly from a JSON save', () => {
  for (const stage of [0, 5, 9, 11]) {
    const a = fresh(stage, 100 + stage);
    let n = 0;
    while (a.winner === null && n++ < 30) R.applyAction(a, a.turn, R.chooseAction(a, a.turn, 3));
    const saved = JSON.parse(JSON.stringify(R.snapshot(a)));
    const b = R.restore(saved);
    assert.ok(b, 'restorable');
    playOut(a, [2, R.tierFor(stage)]);
    playOut(b, [2, R.tierFor(stage)]);
    assert.deepEqual(R.snapshot(a), R.snapshot(b));
  }
});

test('Relicbound restore rejects malformed or hostile duel saves without throwing', () => {
  const good = R.snapshot(fresh(2, 5));
  assert.ok(R.restore(good));
  const bad = [null, 7, 'x', {}, { ...good, v: 1 }, { ...good, stage: 99 }, { ...good, winner: 3 }, { ...good, sides: [good.sides[0]] }, { ...good, rs: 1.5 }];
  const mut = (f) => { const x = JSON.parse(JSON.stringify(good)); f(x); return x; };
  bad.push(mut((x) => x.sides[0].hand.push('nonexistent')));
  bad.push(mut((x) => x.sides[0].hand.push('sapling')));
  bad.push(mut((x) => { x.next = 10; x.sides[1].board.push({ id: 'fox', uid: 1, atk: 2, hp: 1 }, { id: 'fox', uid: 1, atk: 2, hp: 1 }); }));
  bad.push(mut((x) => { x.sides[1].board.push({ id: 'fox', uid: 50, atk: 2, hp: 1 }); }));
  bad.push(mut((x) => { x.sides[0].hp = 'lots'; }));
  bad.push(mut((x) => { x.sides[0].board = Array(9).fill({ id: 'fox', uid: 2, atk: 2, hp: 1 }); }));
  bad.push(mut((x) => { x.sides[0].power = 'dragonfire'; }));
  bad.push(mut((x) => { x.sides[0].board = [{ id: '__proto__', uid: 1, atk: 1, hp: 1 }]; }));
  for (const b of bad) assert.equal(R.restore(b), null, JSON.stringify(b).slice(0, 80));
  const odd = mut((x) => { x.next = 10; x.log = ['ok', 5, 'x'.repeat(500)]; x.sides[0].board = [{ id: 'fox', uid: 1, atk: 2, hp: 1, kw: ['taunt', 'bogus'], ready: 'yes' }]; });
  const r = R.restore(odd);
  assert.deepEqual(r.sides[0].board[0].kw, ['taunt']);
  assert.equal(r.sides[0].board[0].ready, false);
  assert.ok(r.log.every((t) => typeof t === 'string' && t.length <= 160));
});

// ---------- CPU ----------
test('Relicbound CPU finds lethal, including clearing a Taunt first, and only chooses legal actions', () => {
  let g = blank();
  R.endTurn(g, 0);
  g.sides[1].mana = 4; g.sides[1].hand = ['rider']; // 3/2 Charge
  put(g, 1, 'wolf'); // 3 attack ready
  g.sides[0].hp = 6;
  const seq = R.findLethal(g, 1, 2000);
  assert.ok(seq && seq.length >= 2);
  playOut(g, [0, 3]);
  assert.equal(g.winner, 1);
  g = blank();
  R.endTurn(g, 0);
  g.sides[1].mana = 2; g.sides[1].hand = ['bolt'];
  put(g, 0, 'guard'); // 1/4 Taunt
  put(g, 1, 'golem'); put(g, 1, 'wolf'); // 4 + 3
  g.sides[0].hp = 3;
  const s2 = R.findLethal(g, 1, 4000);
  assert.ok(s2, 'must break the Taunt then attack');
  for (const a of s2) assert.ok(R.applyAction(g, 1, a));
  assert.equal(g.winner, 1);
});

test('Relicbound CPU protects itself: plays a Taunt when facing lethal on board', () => {
  const g = blank();
  R.endTurn(g, 0);
  const cpu = g.sides[1];
  cpu.hp = 5; cpu.mana = 3; cpu.hand = ['guard', 'fox'];
  put(g, 0, 'golem');
  const a = R.chooseAction(g, 1, 3);
  assert.equal(a.k, 'play');
  assert.equal(cpu.hand[a.index], 'guard');
});

test('Relicbound CPU: every tier terminates and stays legal across all twelve realms', () => {
  for (let stage = 0; stage < R.BOSSES.length; stage++) {
    for (let k = 0; k < 3; k++) {
      const g = fresh(stage, 31 * stage + k);
      const steps = playOut(g, [k + 1, R.tierFor(stage)]);
      assert.notEqual(g.winner, null);
      assert.ok(steps < 4000);
      assert.ok(g.sides.every((s) => s.board.length <= 7 && s.hand.length <= 10 && s.mana >= 0 && s.mana <= 10));
    }
  }
});

test('Relicbound CPU tiers are distinct: Sovereign beats Novice in a mirror match', () => {
  let wins = 0;
  const N = 30;
  for (let k = 0; k < N; k++) {
    const g = R.battle(R.BOSSES[0].deck, 0, mulberry32(500 + k), { power: 'kindle' });
    g.sides[1].hp = g.sides[1].maxHp = 30;
    g.sides[1].power = 'kindle';
    const flip = k % 2; // alternate who goes first
    playOut(g, flip ? [0, 4] : [4, 0]);
    if (g.winner === (flip ? 1 : 0)) wins++;
  }
  assert.ok(wins / N >= 0.7, `Sovereign won ${wins}/${N}`);
});

test('Relicbound balance guard (seeded): starter deck can clear the opening realms; the finale stays hard; every realm is winnable', () => {
  const N = 40;
  const rate = (deck, stage, tier = 2) => {
    let w = 0;
    for (let k = 0; k < N; k++) {
      const g = R.battle(deck, stage, mulberry32(1000 * stage + k + 7), { power: 'kindle' });
      playOut(g, [tier, R.tierFor(stage)]);
      if (g.winner === 0) w++;
    }
    return w / N;
  };
  const late = R.profile(null);
  for (const c of R.ALL) if (c.boss == null) late.owned[c.id] = Math.max(late.owned[c.id], c.rarity === 'legendary' ? c.cost % 2 : c.rarity === 'epic' ? 1 : 2);
  late.deck = [];
  assert.ok(R.autoFill(late));
  assert.ok(rate(R.STARTER, 0) >= 0.85, 'Iris is beatable with the starter deck');
  assert.ok(rate(R.STARTER, 1) >= 0.6, 'Silver Keep is beatable with the starter deck');
  for (let stage = 0; stage < R.BOSSES.length; stage++) assert.ok(rate(late.deck, stage) > 0, 'realm ' + stage + ' is winnable');
  assert.ok(rate(late.deck, 11) <= 0.7, 'the final sovereign remains a challenge');
});

test('Relicbound CPU decisions are fast enough for a phone (bounded search)', () => {
  let worst = 0;
  for (const stage of [5, 9, 11]) {
    const g = fresh(stage, 77);
    let n = 0;
    while (g.winner === null && n++ < 600) {
      const t = performance.now();
      const a = R.chooseAction(g, g.turn, g.turn === 0 ? 4 : R.tierFor(stage));
      worst = Math.max(worst, performance.now() - t);
      R.applyAction(g, g.turn, a);
    }
  }
  assert.ok(worst < 400, `worst decision ${worst.toFixed(1)} ms`);
});

// ---------- profile, rewards and packs ----------
test('Relicbound migration: a V4 save keeps every field, gains welcome packs once, and nothing is reset', () => {
  const v4 = { owned: { wisp: 1, knight: 2, drake: 1, fox: 2 }, deck: [...V4_STARTER.slice(0, 18), 'wisp', 'knight'], unlocked: 6, gold: 1234, wins: 17 };
  const p = R.profile(JSON.parse(JSON.stringify(v4)));
  assert.equal(p.unlocked, 6); assert.equal(p.gold, 1234); assert.equal(p.wins, 17);
  assert.deepEqual(p.deck, v4.deck);
  assert.equal(p.owned.knight, 2); assert.equal(p.owned.drake, 1);
  assert.equal(p.packs, R.WELCOME_PACKS);
  assert.equal(p.unlocked2, 0);
  assert.equal(p.power, 'kindle');
  assert.ok(p.seen.knight && p.seen.fox, 'existing cards are not announced as new');
  assert.ok(R.stageOpen(p, 6), 'Act II opens for players who already cleared Act I');
  const again = R.profile(JSON.parse(JSON.stringify(p)));
  assert.equal(again.packs, R.WELCOME_PACKS, 'welcome packs are not granted twice');
  assert.deepEqual(R.profile(null).deck, R.STARTER);
});

test('Relicbound rollback: the V4 build reads a new save, and the mirror restores new progress afterwards', () => {
  const p = R.profile({ owned: { wisp: 1 }, unlocked: 6, gold: 500, wins: 9 });
  p.unlocked2 = 2; p.owned.cinderheart = 1; p.owned.pyrrha = 1; p.packs = 4; p.rev = 7; p.foil.wisp = 1;
  const stored = JSON.parse(JSON.stringify(p));
  // The V4 build understands it: same Act I progress, gold, wins and V4 cards.
  const old = v4profile(stored);
  assert.equal(old.unlocked, 6); assert.equal(old.gold, 500); assert.equal(old.wins, 9); assert.equal(old.owned.wisp, 1);
  assert.equal(old.deck.length, 20);
  // The V4 build plays on and saves (it drops new fields from the main key)...
  old.gold += 75; old.wins++; old.owned.knight = 2;
  const back = R.profile(R.mergeSaves(JSON.parse(JSON.stringify(old)), stored));
  assert.equal(back.gold, 575); assert.equal(back.wins, 10); assert.equal(back.owned.knight, 2);
  assert.equal(back.unlocked2, 2); assert.equal(back.owned.cinderheart, 1); assert.equal(back.owned.pyrrha, 1); assert.equal(back.packs, 4);
  assert.equal(back.foil.wisp, 1);
  // A save written by this version is authoritative over a stale mirror.
  const newer = { ...stored, rev: 8, gold: 9 };
  assert.equal(R.profile(R.mergeSaves(newer, stored)).gold, 9);
});

test('Relicbound rewards: first clears, replays, Act II gating, exclusive relics, salvage and pack cadence', () => {
  const p = R.profile(null);
  p.packs = 0;
  assert.equal(R.reward(p, 1), null);
  const r0 = R.reward(p, 0);
  assert.deepEqual([r0.card, r0.first, r0.gold, r0.packs], ['wisp', true, 75, 1]);
  const r1 = R.reward(p, 0);
  assert.deepEqual([r1.card, r1.first, r1.gold, r1.packs], [null, false, 25, 0]);
  const r2 = R.reward(p, 0);
  assert.equal(r2.packs, 1, 'third win adds a pack');
  assert.equal(R.reward(p, 6), null, 'Act II stays closed during Act I');
  for (let s = 1; s < 6; s++) assert.ok(R.reward(p, s).first);
  assert.equal(p.unlocked, 6);
  assert.ok(!R.craftable(p, 'cinderheart'));
  const a2 = R.reward(p, 6);
  assert.deepEqual([a2.card, a2.first, a2.packs >= 2], ['cinderheart', true, true]);
  assert.equal(p.unlocked2, 1);
  assert.ok(R.craftable(p, 'cinderheart'));
  assert.equal(R.reward(p, 8), null);
  const q = R.profile(null);
  q.owned.wisp = 2;
  const sv = R.reward(q, 0);
  assert.equal(sv.card, null);
  assert.equal(sv.salvage, R.SALVAGE.rare);
});

test('Relicbound duel settlement is credited exactly once, even after reloading the save', () => {
  const p = R.profile(null);
  const g = R.battle(p.deck, 0, mulberry32(4), { power: p.power });
  R.beginDuel(p, g);
  const stored = JSON.parse(JSON.stringify({ ...p, duel: { ...p.duel, g: R.snapshot(g) } }));
  const resumed = R.profile(stored);
  assert.ok(resumed.duel, 'unfinished duel survives reload');
  g.winner = 0;
  const res = R.settleDuel(p);
  assert.ok(res.win && res.first);
  assert.equal(R.settleDuel(p), null);
  const after = R.profile(JSON.parse(JSON.stringify(p)));
  assert.equal(after.duel, null);
  assert.equal(after.unlocked, 1);
  // An old copy that still holds the same finished duel cannot be claimed again.
  stored.claimed = p.claimed;
  assert.equal(R.profile(stored).duel, null);
  const loss = R.profile(null);
  const lg = R.battle(loss.deck, 0, mulberry32(5));
  R.beginDuel(loss, lg);
  R.forfeit(lg, 0);
  const lr = R.settleDuel(loss);
  assert.equal(lr.win, false);
  assert.equal(loss.losses, 1);
  assert.equal(loss.unlocked, 0);
});

test('Relicbound packs: five credited cards, copy limits, duplicate protection, salvage, no exclusives, deterministic', () => {
  const p = R.profile(null);
  p.packs = 60; p.seed = 42;
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const before = { ...p.owned };
    const gold = p.gold;
    const r = R.openPack(p);
    assert.equal(r.cards.length, R.PACK_SIZE);
    for (const c of r.cards) {
      seen.add(c.id);
      assert.ok(R.inPacks(R.CATALOG[c.id]), 'no tokens or exclusives');
      if (!c.dup) assert.equal(p.owned[c.id] - before[c.id] >= 1, true);
      if (c.dup) assert.equal(before[c.id], R.copyLimit(c.id), 'a duplicate only appears once that card is complete');
    }
    assert.equal(p.gold - gold, r.gold);
    for (const c of R.ALL) assert.ok(p.owned[c.id] <= R.copyLimit(c.id));
  }
  assert.equal(p.packs, 0);
  assert.equal(R.openPack(p), null);
  assert.ok(seen.size > 70, 'packs reach most of the catalog');
  const a = R.profile(null), b = R.profile(null);
  a.seed = b.seed = 99;
  assert.deepEqual(R.openPack(a), R.openPack(b));
  const rich = R.profile(null);
  rich.gold = 250; rich.packs = 0;
  assert.ok(R.buyPack(rich)); assert.ok(R.buyPack(rich)); assert.ok(!R.buyPack(rich));
  assert.equal(rich.packs, 2); assert.equal(rich.gold, 50);
});

test('Relicbound profile sanitizer clamps hostile data and keeps decks legal; autoFill builds a valid deck', () => {
  const p = R.profile({ v: 2, packs: -4, gold: 1e12, owned: { pyrrha: 9, cinderheart: 1, __proto__: 5 }, deck: ['pyrrha', 'pyrrha', 'sapling', 'nope'], unlocked2: 4, power: 'dragonfire', foil: { fox: 1, pyrrha: 'yes' }, duel: { id: 3, g: { v: 2 } }, seen: 'x' });
  assert.equal(p.packs, 0);
  assert.equal(p.gold, 999999);
  assert.equal(p.owned.pyrrha, 1);
  assert.deepEqual(p.deck, ['pyrrha']);
  assert.equal(p.unlocked2, 0, 'Act II progress requires Act I');
  assert.equal(p.power, 'kindle');
  assert.deepEqual(p.foil, { fox: 1 });
  assert.equal(p.duel, null);
  assert.ok(R.autoFill(p));
  assert.deepEqual(R.deckProblems(p), []);
  const q = R.profile(null);
  q.deck = [];
  assert.ok(R.autoFill(q));
  assert.equal(q.deck.length, 20);
  const hp = R.profile({ v: 2, unlocked: 6, unlocked2: 1, power: 'insight' });
  assert.equal(hp.power, 'insight');
  assert.ok(R.craft(Object.assign(R.profile(null), { gold: 999 }), 'pyrrha'), 'original-style crafting works from the start');
});

test('Relicbound backups: export includes the merged collection, import restores it, older backups never erase it, erase removes both keys', () => {
  store.reset();
  const p = R.profile(null);
  p.unlocked = 6; p.unlocked2 = 3; p.packs = 5; p.owned.aeris = 1; p.rev = 3;
  store.saveGame('relics', p);
  store.saveGame('relics_ext', p);
  const text = store.exportText();
  const parsed = JSON.parse(text);
  assert.equal(parsed.saves.relics.unlocked2, 3);
  assert.equal(parsed.saves.relics.owned.aeris, 1);
  store.reset();
  assert.equal(store.loadGame('relics'), null);
  assert.equal(store.loadGame('relics_ext'), null);
  assert.ok(store.importText(text).ok);
  assert.equal(store.relicsProfile().unlocked2, 3);
  assert.equal(store.relicsProfile().packs, 5);
  // A backup from before the card game existed leaves the collection alone.
  assert.ok(store.importText(JSON.stringify({ app: 'neuro-arcade', format: 1, data: { sessions: [] } })).ok);
  assert.equal(store.relicsProfile().owned.aeris, 1);
  store.reset();
});

test('unsupported backup structures leave every durable record unchanged', () => {
  const { values } = installStorage();
  const p = R.profile(null);
  p.gold = 400;
  store.saveGame('relics', p);
  store.saveGame('relics_ext', p);
  const before = [...values];
  for (const relics of [[], null, {}, { ...p, v: 3 }, { ...p, gold: '400' }, { ...p, deck: ['unknown'] }, { ...p, duel: {} }]) {
    const backup = JSON.parse(store.exportText());
    backup.saves.relics = relics;
    assert.equal(store.importText(JSON.stringify(backup)).ok, false);
    assert.deepEqual([...values], before);
  }
  for (const override of [{ data: [] }, { data: true }, { format: 2 }, { saves: [] }]) {
    assert.equal(store.importText(JSON.stringify({ ...JSON.parse(store.exportText()), ...override })).ok, false);
    assert.deepEqual([...values], before);
  }
  assert.equal(store.relicsProfile().gold, 400);
});

test('failed restore at any write keeps the previous collection and main record on reopen', async () => {
  const { values, storage } = installStorage();
  const p = R.profile(null);
  store.saveGame('relics', p);
  store.saveGame('relics_ext', p);
  store.setSetting('sound', false);
  const backup = JSON.parse(store.exportText());
  backup.saves.relics.gold = 400;
  backup.data.settings.sound = true;
  const before = [...values];
  const write = storage.setItem;
  for (const failure of [1, 2, 3]) {
    let n = 0;
    storage.setItem = (key, v) => { if (++n === failure) throw Error('quota'); write(key, v); };
    assert.equal(store.importText(JSON.stringify(backup)).ok, false);
    assert.equal(store.persistFailed, true);
    assert.deepEqual([...values], before);
    const { store: cold } = await import('../js/store.js?quota=' + failure);
    assert.equal(cold.relicsProfile().gold, 0);
    assert.equal(cold.settings().sound, false);
  }
  storage.setItem = write;
  assert.ok(store.importText(JSON.stringify(backup)).ok);
  assert.equal(store.relicsProfile().gold, 400);
});

test('V4 erase and unrelated V4 edits respect deck projection and explicit changes', () => {
  const p = R.profile(null);
  const id = R.ASTRAL[0].id;
  p.gold = 400; p.owned[id] = 1; p.deck[4] = id;
  assert.equal(R.profile(R.mergeSaves(null, p)).gold, 0);
  const v4 = v4profile(p);
  v4.gold -= 35;
  assert.deepEqual(R.mergeSaves(v4, p).deck, p.deck);
  assert.equal(R.mergeSaves(v4, p).gold, 365);
  v4.deck.reverse();
  assert.deepEqual(R.mergeSaves(v4, p).deck, v4.deck);
});

test('lethal search can use a guaranteed final draw without reading a shuffled draw', () => {
  const g = R.battle(R.STARTER, 0, () => 0.1);
  g.mull = false;
  Object.assign(g.sides[0], { hand: ['scholar'], mana: 10, maxMana: 10, deck: ['inferno'] });
  Object.assign(g.sides[1], { hp: 5, armor: 0 });
  const line = R.findLethal(g, 0, 5000);
  assert.ok(line);
  const copy = R.clone(g);
  for (const a of line) assert.ok(R.applyAction(copy, 0, a));
  assert.equal(copy.winner, 0);
  g.sides[0].deck.unshift('fox');
  assert.equal(R.findLethal(g, 0, 5000), null);
});

// ---------- 4.2: Tidal set mechanics, Act III, wandering rivals, Heroic ----------
test('Relicbound 4.2 Stealth: cannot be attacked or targeted until it attacks; Taunt in Stealth does not guard; area effects still hit', () => {
  const g = blank();
  const a = put(g, 0, 'wolf');
  const sneak = put(g, 1, 'cutthroat');
  const wall = put(g, 1, 'guard', { kw: ['taunt', 'stealth'] });
  assert.deepEqual(R.attackTargets(g, 0, a.uid), ['hero'], 'stealthed minions, even with Taunt, are not attack targets');
  assert.ok(!R.targetsFor(g, 0, 'foeMinion').includes(sneak.uid));
  assert.ok(!R.targetsFor(g, 0, 'foe').includes(wall.uid));
  g.sides[0].hand = ['staticburst'];
  assert.ok(R.play(g, 0, 0));
  assert.ok(!R.alive(sneak), 'area damage hits Stealth');
  R.endTurn(g, 0);
  const s2 = put(g, 1, 'smokeassassin');
  assert.ok(R.attack(g, 1, s2.uid, 'hero'));
  assert.ok(!R.hasKw(s2, 'stealth'), 'attacking reveals it');
  R.endTurn(g, 1);
  assert.ok(R.attackTargets(g, 0, a.uid).includes(s2.uid));
});

test('Relicbound 4.2 Twinstrike: two attacks per turn, never three, reset each turn; Charge and Rush still apply', () => {
  const g = blank();
  const t = put(g, 0, 'twinblade');
  assert.ok(R.attack(g, 0, t.uid, 'hero'));
  assert.ok(R.attack(g, 0, t.uid, 'hero'));
  assert.ok(!R.attack(g, 0, t.uid, 'hero'), 'no third attack');
  assert.equal(g.sides[1].hp, 26);
  R.endTurn(g, 0); R.endTurn(g, 1);
  assert.ok(R.attack(g, 0, t.uid, 'hero') && R.attack(g, 0, t.uid, 'hero'));
  g.sides[0].hand = ['kaz', 'ravager'];
  assert.ok(R.play(g, 0, 0));
  const kaz = g.sides[0].board.at(-1);
  assert.ok(R.attack(g, 0, kaz.uid, 'hero') && R.attack(g, 0, kaz.uid, 'hero'), 'Charge + Twinstrike hits the hero twice on arrival');
  g.sides[0].mana = 10;
  assert.ok(R.play(g, 0, 0));
  const rav = g.sides[0].board.at(-1);
  assert.ok(!R.attackTargets(g, 0, rav.uid).includes('hero'), 'Rush still cannot hit heroes on arrival');
});

test('Relicbound 4.2 Freeze: the minion misses its owner\'s next attack window, then thaws; resume keeps the freeze', () => {
  const g = blank();
  const foe = put(g, 1, 'golem');
  g.sides[0].hand = ['frostbite'];
  assert.ok(R.play(g, 0, 0, foe.uid));
  assert.equal(foe.hp, 4);
  assert.ok(foe.frozen && !foe.ready);
  const saved = R.restore(R.snapshot(g));
  assert.ok(saved.sides[1].board[0].frozen, 'freeze survives save and resume');
  R.endTurn(g, 0);
  assert.equal(R.attackTargets(g, 1, foe.uid).length, 0, 'frozen on its own turn');
  assert.ok(!R.legalActions(g, 1).some((a) => a.k === 'attack'));
  R.endTurn(g, 1);
  assert.ok(!foe.frozen, 'thawed at the end of that turn');
  R.endTurn(g, 0);
  assert.ok(R.attackTargets(g, 1, foe.uid).length > 0, 'attacks normally the turn after');
});

test('Relicbound 4.2 Silence: removes keywords, Spellpower and triggers; stats stay; survives resume', () => {
  const g = blank();
  const wall = put(g, 1, 'guard');
  const lich = put(g, 1, 'barrowlich');
  const fam = put(g, 1, 'familiar');
  g.sides[0].hand = ['hush', 'hush', 'hush'];
  assert.ok(R.play(g, 0, 0, wall.uid));
  assert.ok(!R.hasKw(wall, 'taunt') && wall.mute && wall.hp === 4);
  assert.ok(R.play(g, 0, 0, lich.uid));
  assert.ok(R.play(g, 0, 0, fam.uid));
  assert.equal(R.spellpower(g, 1), 0, 'silenced Spellpower is gone');
  const back = R.restore(R.snapshot(g));
  assert.ok(back.sides[1].board.every((u) => u.mute && !u.kw.length));
  const hp = g.sides[0].hp;
  lich.hp = 0; R.processDeaths(g);
  assert.equal(g.sides[0].hp, hp, 'a silenced Farewell does not fire');
});

test('Relicbound 4.2 Return: no Farewell, card goes back with base stats, tokens vanish, a full hand burns it', () => {
  const g = blank();
  const crawler = put(g, 1, 'cryptcrawler', { atk: 9, hp: 9, maxHp: 9 });
  const sap = put(g, 1, 'sapling');
  g.sides[0].hand = ['undertow', 'undertow'];
  assert.ok(R.play(g, 0, 0, crawler.uid));
  assert.deepEqual(g.sides[1].board.map((u) => u.id), ['sapling'], 'no Bone Rat: no Farewell on return');
  assert.deepEqual(g.sides[1].hand, ['cryptcrawler']);
  assert.ok(R.play(g, 0, 0, sap.uid));
  assert.equal(g.sides[1].board.length, 0);
  assert.deepEqual(g.sides[1].hand, ['cryptcrawler'], 'a token vanishes');
  const full = blank();
  const u = put(full, 1, 'wolf');
  full.sides[1].hand = Array(R.HAND_MAX).fill('fox');
  full.sides[0].hand = ['undertow'];
  assert.ok(R.play(full, 0, 0, u.uid));
  assert.equal(full.sides[1].hand.length, R.HAND_MAX);
  assert.equal(full.sides[1].board.length, 0);
  // Your own minion comes back to replay its Arrival.
  const mine = blank();
  const sc = put(mine, 0, 'scholar');
  mine.sides[0].hand = ['tidalsurge'];
  assert.ok(R.play(mine, 0, 0, sc.uid));
  assert.ok(mine.sides[0].hand.includes('scholar') && mine.sides[0].hand.length === 2, 'returned and drew a card');
});

test('Relicbound 4.2 card generation: added cards are real, playable and respect the hand limit', () => {
  const g = blank();
  g.sides[0].hand = ['nerissa'];
  assert.ok(R.play(g, 0, 0));
  assert.deepEqual(g.sides[0].hand, ['riptide', 'riptide']);
  const q = blank();
  put(q, 0, 'runescribe');
  q.sides[0].hand = ['spark'];
  assert.ok(R.play(q, 0, 0, 'hero'));
  assert.deepEqual(q.sides[0].hand, ['spark'], 'Spellbound adds a Spark');
  q.sides[0].hand = Array(R.HAND_MAX).fill('spark');
  assert.ok(R.play(q, 0, 0, 'hero'));
  assert.equal(q.sides[0].hand.length, R.HAND_MAX, 'a full hand gains nothing');
});

test('Relicbound 4.2 restore keeps Twinstrike and Heroic state and rejects a rival power on the player', () => {
  const g = R.battle(R.STARTER, 13, mulberry32(4), { power: 'chill', heroic: true });
  assert.equal(g.sides[1].hp, R.BOSSES[13].hp + R.HEROIC_HP);
  assert.equal(R.tierFor(13, g), 4);
  const t = put(g, 0, 'twinblade');
  g.sides[0].mana = 10;
  assert.ok(R.attack(g, 0, t.uid, 'hero'));
  const back = R.restore(R.snapshot(g));
  assert.ok(back.heroic && back.tier === 4);
  assert.ok(back.sides[0].board.at(-1).swung && back.sides[0].board.at(-1).ready, 'one swing used, one left');
  const bad = R.snapshot(g); bad.sides[0].power = 'tidepull';
  assert.equal(R.restore(bad), null);
  const normal = R.battle(R.STARTER, 2, mulberry32(4));
  assert.equal(R.tierFor(2, normal), R.BOSSES[2].ai);
});

test('Relicbound 4.2 Act III and every wandering rival play legal, finite duels at their own tier', () => {
  for (let stage = R.ACT1 + R.ACT2; stage < R.BOSSES.length; stage++) {
    const g = R.battle(R.STARTER, stage, mulberry32(stage * 31));
    const steps = playOut(g, [2, R.tierFor(stage, g)]);
    assert.notEqual(g.winner, null, R.BOSSES[stage].name);
    assert.ok(steps < 4000);
  }
});

test('Relicbound 4.2 progression: Act III opens after Act II, wanderers after two clears, Heroic only on cleared stages', () => {
  const p = R.profile(null);
  const W = R.CAMPAIGN;
  assert.ok(!R.stageOpen(p, W), 'no wanderers for a new player');
  R.reward(p, 0); R.reward(p, 1);
  assert.ok(R.stageOpen(p, W) && R.stageOpen(p, R.BOSSES.length - 1));
  assert.ok(!R.stageOpen(p, 12) && !R.stageOpen(p, 6));
  const gold = p.gold, packs = p.packs;
  const first = R.reward(p, W);
  assert.ok(first.first && first.card === null);
  assert.equal(p.gold - gold, R.wildGold(W, true));
  assert.ok(p.packs > packs, 'first wandering win gives a pack');
  assert.ok(R.stageCleared(p, W) && R.heroicOpen(p, W) && p.wild === 1);
  const g0 = p.gold;
  const again = R.reward(p, W, true);
  assert.ok(!again.first && again.heroic);
  assert.equal(p.gold - g0, R.wildGold(W, false) * 2, 'Heroic doubles replay gold');
  assert.equal(p.heroics, 1);
  for (let s = 2; s < 12; s++) R.reward(p, s);
  assert.equal(p.unlocked, 6); assert.equal(p.unlocked2, 6);
  assert.ok(R.stageOpen(p, 12) && !R.stageOpen(p, 13));
  const r = R.reward(p, 12);
  assert.equal(r.card, 'krakenmaw'); assert.equal(p.unlocked3, 1);
  assert.ok(R.craftable(p, 'krakenmaw') && !R.craftable(p, 'twinfang'));
  assert.ok(R.powersFor(p).some((pw) => pw.id === 'chill'));
  // Heroic is never offered on a first clear, so a forged flag cannot double first-clear gold.
  const q = R.profile(null);
  const res = R.reward(q, 0, true);
  assert.ok(res.first && !res.heroic);
  assert.equal(res.gold, R.firstClearGold(0));
});

test('Relicbound 4.2 saves: new fields sanitize, V4 sees only Act I, a V4 rewrite keeps Act III via the mirror, backups import', () => {
  const p = R.profile(null);
  for (let s = 0; s < 13; s++) R.reward(p, s);
  R.reward(p, R.CAMPAIGN + 3);
  p.owned.thalassa = 1;
  const saved = JSON.parse(JSON.stringify({ ...p, duel: null }));
  const v4 = v4profile(saved);
  assert.equal(v4.unlocked, 6, 'the V4 build sees its own six realms');
  const merged = R.profile(R.mergeSaves(v4, saved));
  assert.equal(merged.unlocked3, 1); assert.equal(merged.wildMask, 1 << 3); assert.equal(merged.owned.thalassa, 1);
  const hostile = R.profile({ ...saved, unlocked3: 99, wildMask: -1, wild: 'x', heroics: 1e12, v: 2 });
  assert.equal(hostile.unlocked3, 6); assert.equal(hostile.wildMask, 0); assert.equal(hostile.wild, 0); assert.equal(hostile.heroics, 999999);
  const gated = R.profile({ ...saved, unlocked2: 3, unlocked3: 4, v: 2 });
  assert.equal(gated.unlocked3, 0, 'Act III progress needs a finished Act II');
  store.reset();
  const exported = JSON.parse(store.exportText());
  exported.saves.relics = saved;
  const res = store.importText(JSON.stringify(exported));
  assert.ok(res.ok, res.error);
  assert.equal(store.relicsProfile().unlocked3, 1);
  assert.equal(store.relicsProfile().wild, 1);
  store.reset();
});

test('Relicbound 4.2 Auto-complete keeps a minion core even when cheap spells are plentiful', () => {
  const p = R.profile(null);
  for (const c of R.ALL) if (c.boss == null) p.owned[c.id] = R.copyLimit(c.id);
  p.deck = [];
  assert.ok(R.autoFill(p));
  assert.ok(p.deck.filter((id) => R.CATALOG[id].type === 'unit').length >= 13);
  assert.equal(R.deckProblems(p).length, 0);
});
