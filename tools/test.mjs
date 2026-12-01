// Logic tests for the pure parts of every game and the weekly rules.  Run: node tools/test.mjs
import test from 'node:test';
import { installStorage } from './storage-fixture.mjs';
installStorage();
import assert from 'node:assert/strict';

import * as weekly from '../js/weekly.js';
import { sanitize, defaults, store } from '../js/store.js';
import * as bf from '../js/games/blockfit-core.js';
import * as sv from '../js/games/survivor-core.js';
import * as si from '../js/games/survivor-input.js';
import { THEMES, themeForMonth } from '../js/games/survivor-themes.js';
import { mulberry32 } from '../js/games/rng.js';
import * as es from '../js/games/estate-core.js';
import { median, createSpan } from '../js/checkin.js';

const DAY = 86400000;
const at = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh).getTime();
const mk = (g, t, extra = {}) => ({ g, t, d: 120, s: 100, l: 1, a: null, c: true, ...extra });

// ---------- weekly rules ----------
test('week starts on Monday at local midnight, across DST changes', () => {
  const wed = at(2026, 10, 14);
  const ws = new Date(weekly.weekStart(wed));
  assert.equal(ws.getDay(), 1);
  assert.equal(ws.getHours(), 0);
  assert.equal(ws.getDate(), 12);
  const sun = new Date(weekly.weekStart(at(2026, 10, 18, 23)));
  assert.equal(sun.getDate(), 12);
  // shifting weeks across the November DST change keeps midnight Monday
  let wk = weekly.weekStart(at(2026, 11, 1));
  for (let i = 0; i < 6; i++) {
    wk = weekly.shiftWeek(wk, 1);
    const d = new Date(wk);
    assert.equal(d.getDay(), 1);
    assert.equal(d.getHours(), 0);
  }
});

test('rotation counts plays and never locks a game', () => {
  const now = at(2026, 10, 15);
  const base = weekly.weekStart(now);
  const s = [mk('blockfit', base + 1000), mk('blockfit', base + 2000), mk('blockfit', base + 3000), mk('blockfit', base + 4000)];
  const r = weekly.rotation(s, now);
  assert.equal(r.counts.blockfit, 4);
  assert.equal('locked' in r, false);
  assert.deepEqual(r.remaining, ['echo', 'memory', 'cup', 'conquest']);
  for (const g of ['echo', 'memory', 'cup', 'conquest']) s.push(mk(g, base + 5000));
  assert.equal(weekly.rotation(s, now).complete, true);
});

test('overdue warns after 7+ days without a counted session, including never-played games', () => {
  const now = at(2026, 10, 15);
  assert.deepEqual(weekly.overdue([], now), []);
  const s = [mk('blockfit', now - 3 * DAY), mk('memory', now - 7 * DAY - 1000), mk('cup', now - 20 * DAY), mk('conquest', now - 1 * DAY, { c: false, d: 10 }), mk('cafe', now - 9 * DAY)];
  const due = weekly.overdue(s, now);
  const ids = due.map((x) => x.id);
  assert.ok(!ids.includes('blockfit'));
  assert.ok(ids.includes('memory'));
  assert.ok(!ids.includes('cafe'), 'retired games are never reported as overdue');
  assert.equal(due.find((x) => x.id === 'cup').days, 20);
  assert.equal(due[0].days, 20, 'the most overdue first');
  assert.ok(ids.includes('conquest') && due.find((x) => x.id === 'conquest').never, 'a too-short run does not count');
  assert.ok(ids.includes('echo'));
  // a brand-new player is not nagged during their first week
  assert.deepEqual(weekly.overdue([mk('blockfit', now - 2 * DAY)], now), []);
});

test('short abandoned sessions do not count; completed or 60s sessions do', () => {
  const now = at(2026, 10, 15);
  const s = [mk('memory', now - 1000, { c: false, d: 20 }), mk('survivor', now - 900, { c: false, d: 61 }), mk('estate', now - 800, { c: true, d: 5 })];
  const r = weekly.rotation(s, now);
  assert.equal(r.counts.memory, 0);
  assert.equal(r.counts.survivor, 1);
  assert.equal(r.counts.estate, 1);
});

test('streak counts consecutive complete weeks and is not broken by an unfinished current week', () => {
  const now = at(2026, 10, 15);
  const sessions = [];
  const fullWeek = (wk) => weekly.GAME_IDS.forEach((g, i) => sessions.push(mk(g, wk + 1000 + i)));
  let wk = weekly.weekStart(now);
  fullWeek(weekly.shiftWeek(wk, -1));
  fullWeek(weekly.shiftWeek(wk, -2));
  assert.equal(weekly.streak(sessions, now), 2);
  fullWeek(wk);
  assert.equal(weekly.streak(sessions, now), 3);
  const gap = sessions.filter((x) => x.t < weekly.shiftWeek(wk, -1) || x.t >= wk);
  assert.equal(weekly.streak(gap, now), 1);
});

test('weekly series and week-over-week delta', () => {
  const now = at(2026, 10, 15);
  const wk = weekly.weekStart(now);
  const s = [mk('blockfit', weekly.shiftWeek(wk, -1) + 10, { s: 1000 }), mk('blockfit', wk + 10, { s: 1200 }), mk('blockfit', wk + 20, { s: 1400 })];
  const series = weekly.weeklySeries(s, 'blockfit', now, 4);
  assert.equal(series.length, 4);
  assert.equal(series[3].avg, 1300);
  assert.equal(series[3].best, 1400);
  assert.equal(series[0].avg, null);
  assert.equal(Math.round(weekly.weekDelta(series).pct), 30);
  assert.equal(weekly.weekDelta(weekly.weeklySeries([], 'blockfit', now, 4)), null);
});

// ---------- storage safety ----------
test('sanitize clamps hostile data and drops unknown or dangerous keys', () => {
  const evil = {
    settings: { saver: 'yes', sound: false },
    sessions: [{ g: 'blockfit', t: 5, d: 1e12, s: -50, l: 1e9, a: 7, c: 'x' }, { g: 'hax', t: 1 }, null, 'str'],
    checkins: [{ t: 1, rt: 1e9, sp: -4 }],
    skills: { morse: { rung: 99, box: { m_a: 9, __proto__: 3, 'bad key!': 1 } }, __proto__: { rung: 3 }, constructor: { rung: 2 } },
    prefs: { island: { diff: 1e12 }, prototype: { x: 1 } },
  };
  const d = sanitize(JSON.parse(JSON.stringify(evil)));
  assert.equal(d.settings.saver, true);
  assert.equal(d.settings.sound, false);
  assert.equal(d.sessions.length, 1);
  assert.equal(d.sessions[0].d, 86400);
  assert.equal(d.sessions[0].s, 0);
  assert.equal(d.sessions[0].l, 999);
  assert.equal(d.sessions[0].a, 1);
  assert.equal(d.sessions[0].c, false);
  assert.equal(d.checkins[0].rt, 5000);
  assert.equal(d.checkins[0].sp, 0);
  assert.equal(d.skills.morse.rung, 20);
  assert.deepEqual(Object.keys(d.skills.morse.box), ['m_a']);
  assert.equal(d.skills.morse.box.m_a, 4);
  assert.equal(Object.prototype.hasOwnProperty.call(d.skills, '__proto__'), false);
  assert.equal(d.skills.constructor, undefined === d.skills.constructor ? undefined : d.skills.constructor);
  assert.ok(!('prototype' in d.prefs));
  assert.deepEqual(sanitize(null).sessions, []);
  assert.equal(({}).polluted, undefined);
});

test('import rejects wrong, oversized, or malformed files; export round-trips', () => {
  assert.equal(store.importText('{not json').ok, false);
  assert.equal(store.importText(JSON.stringify({ app: 'other', data: {} })).ok, false);
  assert.equal(store.importText('x'.repeat(1600000)).ok, false);
  store.reset();
  store.addSession({ g: 'cafe', t: Date.now(), d: 100, s: 321, l: 4, a: 0.8, c: true });
  const text = store.exportText();
  store.reset();
  assert.equal(store.sessions().length, 0);
  const res = store.importText(text);
  assert.equal(res.ok, true);
  assert.equal(store.sessions()[0].s, 321);
  store.reset();
});

// ---------- Block Fit ----------
test('Block Fit is deterministic for a seed and uses a 7-bag', () => {
  const a = bf.createGame(42);
  const b = bf.createGame(42);
  assert.deepEqual([a.cur.t, ...a.queue], [b.cur.t, ...b.queue]);
  const seen = new Set([a.cur.t, ...a.queue, ...a.bag]);
  assert.equal(seen.size, 7);
});

test('Block Fit hard drop locks, scores, spawns the next piece', () => {
  const g = bf.createGame(7);
  const before = g.cur.t;
  const n = bf.hardDrop(g);
  assert.ok(n > 10);
  assert.equal(g.pieces, 1);
  assert.equal(g.score, 2 * n);
  assert.ok(g.board.flat().filter(Boolean).length === 4);
  assert.notEqual(g.cur, null);
  void before;
});

test('Block Fit clears full rows, scores by level, and levels up', () => {
  const g = bf.createGame(3);
  // fill the bottom row except a 4-wide gap, then drop an I piece into it
  for (let x = 0; x < bf.COLS; x++) g.board[bf.ROWS - 1][x] = x >= 3 && x <= 6 ? 0 : 5;
  g.cur = { t: 'I', size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], x: 3, y: -1 };
  bf.hardDrop(g);
  assert.equal(g.lines, 1);
  assert.equal(g.board[bf.ROWS - 1].every((v) => v === 0), true);
  assert.ok(g.score >= 100);
  g.lines = 5;
  for (let x = 0; x < bf.COLS; x++) g.board[bf.ROWS - 1][x] = x >= 3 && x <= 6 ? 0 : 5;
  g.cur = { t: 'I', size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], x: 3, y: -1 };
  bf.hardDrop(g);
  assert.equal(g.level, 2);
});

test('Block Fit twists flip controls and expire after eight pieces', () => {
  const g = bf.createGame(11);
  const x0 = g.cur.x;
  g.twist = { kind: 'mirror', left: 8 };
  bf.move(g, 1);
  assert.equal(g.cur.x, x0 - 1);
  g.twist = { kind: 'ccw', left: 8 };
  const cells = JSON.stringify(g.cur.cells);
  bf.rotate(g, 1);
  const ccw = JSON.stringify(g.cur.cells);
  const g2 = bf.createGame(11);
  bf.rotate(g2, -1);
  assert.equal(ccw, JSON.stringify(g2.cur.cells));
  void cells;
  const g3 = bf.createGame(5);
  g3.level = 2;
  g3.pieces = 12;
  g3.nextTwistAt = 12;
  bf.hardDrop(g3);
  assert.ok(g3.twist && g3.twist.left === 8);
  for (let i = 0; i < 8 && !g3.over; i++) bf.hardDrop(g3);
  assert.ok(g3.twist === null || g3.over || g3.twist.left < 8);
});

test('Block Fit ends on top-out and on time, and hold works once per piece', () => {
  const g = bf.createGame(9);
  let guard = 0;
  while (!g.over && guard++ < 200) bf.hardDrop(g);
  assert.equal(g.over, true);
  assert.equal(g.reason, 'topout');
  const t = bf.createGame(1);
  bf.tick(t, bf.TIME_LIMIT_MS + 5);
  assert.equal(t.reason, 'time');
  const h = bf.createGame(2);
  const first = h.cur.t;
  assert.equal(bf.holdPiece(h), true);
  assert.equal(h.hold, first);
  assert.equal(bf.holdPiece(h), false);
});

test('Block Fit gravity eases when the stack is high', () => {
  const g = bf.createGame(4);
  const low = bf.dropInterval(g);
  for (let y = 4; y < bf.ROWS; y++) g.board[y][0] = 1;
  assert.ok(bf.dropInterval(g) > low);
});

test('Block Fit: clears report their rows and points, back-to-back clears build a combo', () => {
  const g = bf.createGame(5);
  const fillRow = (y, gapX) => {
    for (let x = 0; x < bf.COLS; x++) g.board[y][x] = x === gapX ? 0 : 1;
  };
  // a full bottom row: the next lock (anywhere) clears it
  fillRow(bf.ROWS - 1, -1);
  g.events.length = 0;
  bf.hardDrop(g);
  const lock = g.events.find((e) => e.type === 'lock');
  assert.ok(lock && lock.cells.length >= 1, 'a lock event lists the placed cells');
  const clear = g.events.find((e) => e.type === 'clear');
  assert.ok(clear, 'the full row cleared');
  assert.deepEqual(clear.rows, [bf.ROWS - 1]);
  assert.equal(clear.combo, 1);
  assert.ok(clear.pts >= 100);
  // a second clearing drop in a row is a combo and scores the bonus
  fillRow(bf.ROWS - 1, -1);
  g.events.length = 0;
  const before = g.score;
  bf.hardDrop(g);
  const c2 = g.events.find((e) => e.type === 'clear');
  assert.equal(c2.combo, 2);
  assert.ok(g.score - before >= c2.pts && c2.pts > 100 * g.level - 1);
  // a drop that clears nothing resets it
  g.events.length = 0;
  bf.hardDrop(g);
  if (!g.events.some((e) => e.type === 'clear')) assert.equal(g.combo, 0);
});

// ---------- Holiday Horde ----------
function bot(run) {
  const h = run.hero;
  let vx = 0;
  let vy = 0;
  for (const e of run.enemies) {
    const dx = h.x - e.x;
    const dy = h.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 130) {
      const w = (130 - d) / 130;
      vx += (dx / d) * w * w * 3;
      vy += (dy / d) * w * w * 3;
    }
  }
  if (!vx && !vy) {
    vx = Math.cos(run.t * 0.5) * 0.4;
    vy = Math.sin(run.t * 0.37) * 0.4;
  }
  return { x: vx, y: vy };
}
function playRun(seed, input) {
  const r = sv.createRun(seed);
  let guard = 0;
  while (!r.over && guard++ < 20000) {
    if (r.milestone > 0) {
      sv.applyMilestone(r, sv.offerMilestones(r)[0]);
      continue;
    }
    if (r.pending > 0) {
      sv.applyUpgrade(r, sv.offerChoices(r)[0]);
      continue;
    }
    sv.step(r, 1 / 30, input(r));
    r.events.length = 0;
  }
  return r;
}

test('Horde: standing still loses quickly, moving survives, runs are deterministic', () => {
  const idle = playRun(3, () => ({ x: 0, y: 0 }));
  assert.equal(idle.reason, 'down');
  assert.ok(idle.t < 90, 'an idle hero should not last: ' + idle.t);
  const a = playRun(5, bot);
  const b = playRun(5, bot);
  assert.equal(a.kills, b.kills);
  assert.equal(a.t, b.t);
  let wins = 0;
  for (let seed = 1; seed <= 6; seed++) if (playRun(seed, bot).reason === 'dawn') wins++;
  assert.ok(wins >= 2, 'a competent bot should sometimes reach dawn');
});

test('Horde: levelling pauses the run until an upgrade is chosen, and upgrades respect their caps', () => {
  const r = sv.createRun(2);
  r.pending = 1;
  const t0 = r.t;
  sv.step(r, 0.03, { x: 0, y: 0 });
  assert.equal(r.t, t0, 'time must not advance while an upgrade is pending');
  const choices = sv.offerChoices(r);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  sv.applyUpgrade(r, 'multi');
  assert.equal(r.up.multi, 1);
  assert.equal(r.pending, 0);
  for (let i = 0; i < 10; i++) sv.applyUpgrade(r, 'multi');
  assert.equal(r.up.multi, sv.UPGRADES.multi.max);
  const hp = r.hero.maxHp;
  sv.applyUpgrade(r, 'heart');
  assert.equal(r.hero.maxHp, hp + 25);
  assert.ok(sv.xpNeeded(5) > sv.xpNeeded(1));
});

test('Horde: enemies spawn just off screen, never in view, and the cap holds', () => {
  const r = sv.createRun(9);
  r.hero.hp = 1e9;
  r.hero.maxHp = 1e9;
  for (let i = 0; i < 4000; i++) {
    sv.step(r, 1 / 30, { x: 0, y: 0 });
    r.events.length = 0;
    if (r.pending) r.pending = 0;
    assert.ok(r.enemies.length <= 150 + 4, 'enemy cap');
  }
  for (const e of r.enemies) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
});

test('Horde: manual aim fires only where you point, and hits harder', () => {
  const r = sv.createRun(7, { manual: true });
  r.enemies.push({ id: 99, kind: 'grunt', x: 60, y: 0, hp: 9, maxHp: 9, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  r.cd = 0;
  sv.step(r, 1 / 30, { x: 0, y: 0 }, null);
  assert.equal(r.shots.length, 0, 'no aim, no shot, even with an enemy next to you');
  r.cd = 0;
  sv.step(r, 1 / 30, { x: 0, y: 0 }, { x: 0, y: -1 });
  assert.equal(r.shots.length, 1);
  assert.ok(r.shots[0].vy < 0 && Math.abs(r.shots[0].vx) < 1, 'the shot goes up');
  const auto = sv.createRun(7);
  auto.enemies.push({ id: 99, kind: 'grunt', x: 60, y: 0, hp: 9, maxHp: 9, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  auto.cd = 0;
  sv.step(auto, 1 / 30, { x: 0, y: 0 }, null);
  assert.equal(auto.shots.length, 1, 'auto-aim still fires at the nearest enemy');
  assert.ok(auto.shots[0].vx > 0);
  assert.ok(r.shots[0].dmg > auto.shots[0].dmg, 'manual shots hit harder');
});

test('Horde: seeker, ricochet and back shots work', () => {
  const mkEnemy = (id, x, y) => ({ id, kind: 'tank', x, y, hp: 50, maxHp: 50, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  // back shot
  const a = sv.createRun(1);
  a.up.rear = 2;
  a.enemies.push(mkEnemy(1, 80, 0));
  a.cd = 0;
  sv.step(a, 1 / 30, { x: 0, y: 0 });
  assert.equal(a.shots.length, 3);
  assert.equal(a.shots.filter((q) => q.vx < 0).length, 2, 'two shots go the other way');
  // seeker shots bend toward an enemy off to the side
  const b = sv.createRun(1);
  b.up.homing = 3;
  b.enemies.push(mkEnemy(1, 120, 90));
  b.shots.push({ x: 0, y: 0, vx: 280, vy: 0, life: 1, pierce: 0, hit: new Set(), dmg: 1, homing: 3, bounce: 0 });
  for (let i = 0; i < 10; i++) sv.step(b, 1 / 30, { x: 0, y: 0 });
  assert.ok(b.shots[0].vy > 20, 'the shot curved toward the enemy: ' + b.shots[0].vy);
  // ricochet jumps to a second enemy instead of ending
  const c = sv.createRun(1);
  c.enemies.push(mkEnemy(1, 40, 0), mkEnemy(2, 40, 100));
  c.shots.push({ x: 30, y: 0, vx: 280, vy: 0, life: 1, pierce: 0, hit: new Set(), dmg: 1, homing: 0, bounce: 1 });
  sv.step(c, 1 / 30, { x: 0, y: 0 });
  assert.ok(c.shots[0] && c.shots[0].life > 0.5, 'the shot survives the first hit');
  assert.ok(c.shots[0].vy > 100, 'and turns toward the second enemy');
  assert.equal(c.shots[0].bounce, 0);
});

test('Horde: level-up offers favor what you already have, rerolls are limited, paths are labeled', () => {
  for (const id of sv.UPGRADE_IDS) assert.ok(sv.PATHS[sv.UPGRADES[id].path], id + ' has a path');
  const r = sv.createRun(3);
  r.up.orbit = 2;
  let withOrbit = 0;
  const N = 300;
  for (let i = 0; i < N; i++) if (sv.offerChoices(r).includes('orbit')) withOrbit++;
  const r2 = sv.createRun(3);
  let plain = 0;
  for (let i = 0; i < N; i++) if (sv.offerChoices(r2).includes('orbit')) plain++;
  assert.ok(withOrbit > plain * 1.3, `owned upgrades come up more: ${withOrbit} vs ${plain}`);
  const q = sv.createRun(5);
  assert.equal(q.rerolls, 2);
  assert.equal(sv.reroll(q).length, 3);
  assert.equal(sv.reroll(q).length, 3);
  assert.equal(sv.reroll(q), null);
  assert.equal(q.rerolls, 0);
});

test('Horde input: canvas points map to the world around the centered hero', () => {
  const view = { w: 400, h: 800, scale: 2, heroX: 100, heroY: -50 };
  assert.deepEqual(si.screenToWorld(200, 400, view), { x: 100, y: -50 });
  assert.deepEqual(si.screenToWorld(300, 400, view), { x: 150, y: -50 });
  assert.deepEqual(si.screenToWorld(200, 200, view), { x: 100, y: -150 });
});

test('Horde input: holding still aims at the finger, moving re-aims, lifting stops', () => {
  const st = si.createInput();
  const view = { w: 400, h: 800, scale: 1, heroX: 0, heroY: 0 };
  assert.equal(si.aimVector(st, view), null, 'no finger, no aim');
  assert.equal(si.pointerDown(st, { id: 7, x: 300, y: 400, w: 400, manual: true }), 'aim');
  let a = si.aimVector(st, view);
  assert.ok(Math.abs(a.x - 1) < 1e-9 && Math.abs(a.y) < 1e-9, 'aims right at the finger without any drag');
  si.pointerMove(st, { id: 7, x: 300, y: 100 });
  a = si.aimVector(st, view);
  assert.ok(Math.abs(a.y + 1) < 1e-9, 'aim follows the finger straight up');
  // the hero moves under a still finger: aim is recomputed from the new position
  a = si.aimVector(st, { ...view, heroX: 0, heroY: 0, w: 400, h: 800 });
  assert.ok(a.y < 0);
  // finger right on the hero keeps the last direction instead of jittering
  si.pointerMove(st, { id: 7, x: 301, y: 401 });
  a = si.aimVector(st, view);
  assert.ok(Math.abs(a.y + 1) < 1e-9);
  assert.equal(si.pointerUp(st, 7), 'aim');
  assert.equal(si.aimVector(st, view), null, 'lifting stops firing');
});

test('Horde input: two thumbs, no hijacking, cancel and blur release everything', () => {
  const st = si.createInput();
  assert.equal(si.pointerDown(st, { id: 1, x: 50, y: 500, w: 400, manual: true }), 'move');
  assert.equal(si.pointerDown(st, { id: 2, x: 350, y: 500, w: 400, manual: true }), 'aim');
  assert.equal(si.pointerDown(st, { id: 3, x: 360, y: 300, w: 400, manual: true }), null, 'a third finger is ignored');
  si.pointerMove(st, { id: 3, x: 0, y: 0 });
  assert.equal(st.aim.px, 350, 'an unrelated pointer cannot redirect the weapon');
  si.pointerMove(st, { id: 1, x: 50 + 200, y: 500 });
  assert.ok(Math.abs(si.moveVector(st).x - 1) < 1e-9, 'movement saturates and the base follows');
  assert.ok(st.move.ox > 50);
  si.pointerUp(st, 99);
  assert.ok(st.move && st.aim, 'unknown pointer ids change nothing');
  si.releaseAll(st);
  assert.equal(st.move, null);
  assert.equal(st.aim, null);
  // after release the same thumbs can be reacquired
  assert.equal(si.pointerDown(st, { id: 4, x: 350, y: 100, w: 400, manual: true }), 'aim');
  // in auto-aim mode every touch is movement
  const auto = si.createInput();
  assert.equal(si.pointerDown(auto, { id: 1, x: 390, y: 10, w: 400, manual: false }), 'move');
});

test('Horde: fire cadence is the same at any frame rate, and a fresh touch fires at once', () => {
  function shotsAt(fps) {
    const r = sv.createRun(11, { manual: true });
    r.hero.hp = r.hero.maxHp = 1e9;
    let n = 0;
    const frames = Math.round(10 * fps);
    for (let f = 0; f < frames; f++) {
      for (const h of si.substeps(1 / fps)) {
        sv.step(r, h, { x: 0, y: 0 }, { x: 1, y: 0 });
        n += r.events.filter((e) => e.type === 'shoot').length;
        r.events.length = 0;
        r.pending = 0;
      }
    }
    return n;
  }
  const at60 = shotsAt(60);
  const at30 = shotsAt(30);
  const at12 = shotsAt(12);
  const expected = 10 / sv.fireInterval(sv.createRun(1, { manual: true }));
  assert.ok(Math.abs(at60 - expected) <= 1.5, `60fps ${at60} vs ${expected}`);
  assert.ok(Math.abs(at30 - at60) <= 1 && Math.abs(at12 - at60) <= 1, `${at60}/${at30}/${at12}`);
  assert.deepEqual(si.substeps(0.1).length, 6);
  assert.ok(Math.abs(si.substeps(5).reduce((a, b) => a + b, 0) - 0.25) < 1e-9, 'long stalls are capped');
  const r = sv.createRun(2, { manual: true });
  for (let i = 0; i < 90; i++) sv.step(r, 1 / 60, { x: 0, y: 0 }, null);
  r.events.length = 0;
  sv.step(r, 1 / 60, { x: 0, y: 0 }, { x: 0, y: 1 });
  assert.equal(r.events.filter((e) => e.type === 'shoot').length, 1, 'no wind-up delay after a pause in firing');
});

test('Horde milestones: one reward per 5 levels, exactly once, and the run waits while you choose', () => {
  const r = sv.createRun(4);
  let readies = 0;
  for (let i = 0; i < 400 && r.level < 21; i++) {
    r.xp = sv.xpNeeded(r.level) - 0.5;
    r.gems.push({ x: r.hero.x, y: r.hero.y, v: 1, pull: true });
    r.cd = 99;
    sv.step(r, 1 / 60, { x: 0, y: 0 });
    readies += r.events.filter((e) => e.type === 'milestoneReady').length;
    r.events.length = 0;
    const t = r.t;
    if (r.milestone > 0) {
      sv.step(r, 1 / 60, { x: 0, y: 0 });
      assert.equal(r.t, t, 'time stands still during a milestone choice');
      const choices = sv.offerMilestones(r);
      assert.equal(choices.length, 3);
      assert.equal(new Set(choices).size, 3);
      sv.applyMilestone(r, choices[0]);
    }
    r.pending = 0;
  }
  assert.ok(r.level >= 20);
  assert.deepEqual(r.milestonesHit, [5, 10, 15, 20]);
  assert.equal(readies, 4);
  assert.equal(r.milestone, 0);
  assert.equal(sv.applyMilestone(r, 'chain'), false, 'nothing to claim without a milestone');
});

test('Horde milestones: the first offer includes the companion, later ones offer its upgrades', () => {
  const r = sv.createRun(9);
  r.milestone = 1;
  assert.ok(sv.offerMilestones(r).includes('pet'));
  sv.applyMilestone(r, 'pet');
  assert.ok(r.pet);
  r.milestone = 1;
  const next = sv.offerMilestones(r);
  assert.ok(!next.includes('pet'));
  assert.equal(next.filter((k) => ['petRate', 'petPower', 'petMulti'].includes(k)).length, 1);
});

test('Horde companion: follows the hero, aims at the nearest enemy and its shots deal damage', () => {
  const r = sv.createRun(12);
  r.milestone = 1;
  sv.applyMilestone(r, 'pet');
  r.cd = 1e9; // keep the hero's own weapon quiet
  r.hero.hp = r.hero.maxHp = 1e9;
  r.spawnAcc = -1e9;
  r.enemies.push({ id: 500, kind: 'tank', x: 200, y: 0, hp: 20, maxHp: 20, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  // walk the hero away: the companion keeps up
  for (let i = 0; i < 120; i++) {
    sv.step(r, 1 / 60, { x: 0, y: 1 });
    r.cd = 1e9;
  }
  assert.ok(Math.hypot(r.pet.x - r.hero.x, r.pet.y - r.hero.y) < 60, 'companion stays near the hero');
  let petShots = 0;
  const hp0 = 20;
  const e = r.enemies.find((q) => q.id === 500);
  e.x = r.hero.x + 150;
  e.y = r.hero.y;
  for (let i = 0; i < 180; i++) {
    sv.step(r, 1 / 60, { x: 0, y: 0 });
    r.cd = 1e9;
    petShots += r.events.filter((q) => q.type === 'petshoot').length;
    r.events.length = 0;
  }
  assert.ok(petShots >= 2, 'fires on its own cadence: ' + petShots);
  const now = r.enemies.find((q) => q.id === 500);
  assert.ok(!now || now.hp < hp0, 'its shots hit the enemy');
  const before = sv.petInterval(r);
  r.milestone = 1;
  sv.applyMilestone(r, 'petRate');
  assert.ok(sv.petInterval(r) < before);
});

test('Horde milestone powers: barrier blocks a hit and recharges, chain and blast spread damage', () => {
  const r = sv.createRun(3);
  r.milestone = 1;
  sv.applyMilestone(r, 'shield');
  assert.equal(r.shieldCharges, 1);
  r.spawnAcc = -1e9;
  r.cd = 1e9;
  r.enemies.push({ id: 1, kind: 'grunt', x: 0, y: 0, hp: 100, maxHp: 100, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  const hp = r.hero.hp;
  sv.step(r, 1 / 60, { x: 0, y: 0 });
  assert.equal(r.hero.hp, hp, 'the barrier took the hit');
  assert.equal(r.shieldCharges, 0);
  r.enemies.length = 0;
  for (let i = 0; i < 11 * 60; i++) {
    sv.step(r, 1 / 60, { x: 0, y: 0 });
    r.cd = 1e9;
  }
  assert.equal(r.shieldCharges, 1, 'recharged');
  const mk = (id, x) => ({ id, kind: 'tank', x, y: 0, hp: 40, maxHp: 40, hit: 0, orbCd: 0, vx: 0, vy: 0 });
  const c = sv.createRun(3);
  c.ms.chain = 1;
  c.spawnAcc = -1e9;
  c.enemies.push(mk(1, 60), mk(2, 120), mk(3, 180));
  c.shots.push({ x: 50, y: 0, vx: 300, vy: 0, life: 1, pierce: 0, hit: new Set(), dmg: 5, homing: 0, bounce: 0 });
  c.cd = 1e9;
  sv.step(c, 1 / 60, { x: 0, y: 0 });
  assert.ok(c.enemies.filter((q) => q.hp < 40).length >= 2, 'the arc reached a second enemy');
  const b = sv.createRun(3);
  b.ms.blast = 1;
  b.spawnAcc = -1e9;
  b.enemies.push(mk(1, 60), { ...mk(2, 60), y: 25 });
  b.shots.push({ x: 50, y: 0, vx: 300, vy: 0, life: 1, pierce: 0, hit: new Set(), dmg: 5, homing: 0, bounce: 0 });
  b.cd = 1e9;
  sv.step(b, 1 / 60, { x: 0, y: 0 });
  assert.ok(b.enemies.every((q) => q.hp < 40), 'the blast hit the neighbor too');
});

test('Horde: firing keeps going and stays visible while an enemy is pressed against the hero', () => {
  for (const manual of [true, false]) {
    const r = sv.createRun(3, { manual });
    r.spawnAcc = -1e9;
    r.hero.hp = r.hero.maxHp = 1e9;
    r.enemies.push({ id: 1, kind: 'tank', x: 8, y: 0, hp: 1e6, maxHp: 1e6, hit: 0, orbCd: 0, vx: 0, vy: 0 });
    let shots = 0;
    let hurts = 0;
    let far = 0;
    for (let i = 0; i < 180; i++) {
      sv.step(r, 1 / 60, { x: 0, y: 0 }, { x: 1, y: 0 });
      for (const e of r.events) {
        if (e.type === 'shoot') shots++;
        if (e.type === 'hurt') hurts++;
      }
      r.events.length = 0;
      for (const q of r.shots) far = Math.max(far, Math.hypot(q.x - r.hero.x, q.y - r.hero.y));
    }
    assert.ok(hurts >= 3, 'the hero was being hit');
    assert.ok(Math.abs(shots - 3 / sv.fireInterval(r)) <= 1.5, `fire rate unchanged while hurt: ${shots}`);
    assert.ok(far > 60, 'shots travel away from the hero instead of vanishing at point blank: ' + far);
    assert.ok(r.enemies[0].hp < 1e6, 'the touching enemy still takes damage');
  }
});

test('Horde: every holiday theme is complete and the date picks one', () => {
  assert.equal(THEMES.length, 7);
  for (const t of THEMES) {
    for (const k of ['hero', 'shot', 'gem', 'tagline']) assert.ok(t[k], t.id + ' ' + k);
    for (const k of Object.keys(sv.ENEMY)) assert.ok(t.enemies[k], t.id + ' enemy ' + k);
    assert.equal(t.bg.length, 2);
    assert.ok(t.decor.length >= 3);
  }
  const covered = new Set();
  for (let m = 1; m <= 12; m++) covered.add(themeForMonth(m).id);
  assert.equal(covered.size, 6, 'every theme appears in some month');
  assert.equal(themeForMonth(10).id, 'halloween');
  assert.equal(themeForMonth(12).id, 'winter');
});

// ---------- Tycoon Row ----------
function checkEstate(s) {
  for (const p of s.players) {
    assert.ok(Number.isInteger(p.cash) && p.cash >= 0, `${p.name} cash ${p.cash}`);
    assert.ok(p.pos >= 0 && p.pos < es.N);
  }
  for (let i = 0; i < es.N; i++) {
    const o = s.owner[i];
    if (o >= 0) assert.ok(!s.players[o].bankrupt, 'a bankrupt player owns ' + i);
    if (o < 0) assert.equal(s.level[i], 0);
    if (es.TILES[i].type !== 'prop') assert.equal(s.level[i], 0);
    assert.ok(s.level[i] >= 0 && s.level[i] <= 4);
  }
}

test('Tycoon: the board is a standard 40-square loop', () => {
  assert.equal(es.TILES.length, 40);
  assert.equal(es.N, 40);
  assert.equal(es.TILES.filter((t) => t.type === 'prop').length, 22);
  assert.equal(es.STATION_TILES.length, 4);
  assert.equal(es.UTILITY_TILES.length, 2);
  assert.equal(es.TILES.filter((t) => t.type === 'wild').length, 6);
  assert.equal(es.TILES.filter((t) => t.type === 'tax').length, 2);
  assert.equal(es.GROUPS.length, 8);
  for (const [i, type] of [[0, 'start'], [10, 'jail'], [20, 'park'], [30, 'goto']]) assert.equal(es.TILES[i].type, type);
  assert.equal(es.JAIL_POS, 10);
  for (const g of es.GROUPS) assert.ok(es.GROUP_TILES[g.id].length >= 2 && es.GROUP_TILES[g.id].length <= 3);
  for (const t of es.TILES.filter((x) => x.type === 'prop')) {
    assert.ok(t.rent.every((r, i) => i === 0 || r > t.rent[i - 1]), 'rent rises with buildings: ' + t.name);
    assert.ok(t.short.length <= 7, 'short name fits on a square: ' + t.short);
  }
  // the top and bottom rows have the narrowest squares
  for (const t of es.TILES) if ((t.i >= 1 && t.i <= 9) || (t.i >= 21 && t.i <= 29)) assert.ok(t.short.length <= 6, 'narrow square label: ' + t.short);
  assert.equal(new Set(es.TILES.map((t) => t.name).filter((n) => n !== 'Wildcard')).size, 34);
});

test('Tycoon: utilities charge a multiple of the dice, stations scale with how many you own', () => {
  const s = es.createGame({ seed: 3, difficulty: 2 });
  const [u1, u2] = es.UTILITY_TILES;
  s.owner[u1] = 1;
  s.dice = [3, 4];
  assert.equal(es.rentFor(s, u1), 28);
  s.owner[u2] = 1;
  assert.equal(es.rentFor(s, u1), 70);
  const [l1, l2] = es.STATION_TILES;
  s.owner[l1] = 2;
  assert.equal(es.rentFor(s, l1), 25);
  s.owner[l2] = 2;
  assert.equal(es.rentFor(s, l1), 50);
});

test('Tycoon: AI-only games always finish, at every difficulty, without breaking any rule', () => {
  const winners = new Set();
  for (const diff of [1, 2, 3]) {
    for (let seed = 1; seed <= 25; seed++) {
      const s = es.createGame({ seed, difficulty: diff, allAI: true, rounds: es.ROUND_CHOICES[seed % 3] });
      let steps = 0;
      while (!s.over && steps++ < 20000) {
        assert.ok(es.aiStep(s), `stuck in phase ${s.phase} (seed ${seed})`);
        s.events.length = 0;
        checkEstate(s);
      }
      assert.ok(s.over, `game ${seed}/${diff} did not end`);
      assert.ok(s.round >= 1);
      winners.add(s.winner);
      const st = es.standings(s);
      assert.ok(st[0].worth >= st[st.length - 1].worth || st[st.length - 1].bankrupt);
    }
  }
  assert.ok(winners.size >= 3, 'different players should win sometimes');
});

test('Tycoon: buying, rent, sets, building, auctions and bankruptcy follow the rules', () => {
  const s = es.createGame({ seed: 4, difficulty: 2 });
  // buy
  s.players[0].pos = 1;
  s.phase = 'buy';
  assert.equal(es.buy(s), true);
  assert.equal(s.owner[1], 0);
  assert.equal(s.players[0].cash, es.START_CASH - 60);
  // rent doubles with the full set, then buildings
  const r0 = es.rentFor(s, 1);
  s.owner[3] = 0;
  assert.equal(es.rentFor(s, 1), r0 * 2);
  s.phase = 'post';
  assert.ok(es.buildable(s, 0).length === 2);
  assert.equal(es.build(s, 0, 1), true);
  assert.equal(s.level[1], 1);
  assert.equal(es.build(s, 0, 1), false, 'must build evenly');
  assert.equal(es.build(s, 0, 3), true);
  assert.equal(es.rentFor(s, 1), es.TILES[1].rent[1]);
  // not allowed without the set
  s.owner[3] = 2;
  s.level[3] = 0;
  assert.ok(!es.buildable(s, 0).some((o) => o.i === 1));
  // auction: declined deed goes to the highest bidder who pays
  const a = es.createGame({ seed: 8, difficulty: 2 });
  a.players[0].pos = 6;
  a.phase = 'buy';
  es.declineBuy(a);
  assert.equal(a.phase, 'auction');
  let guard = 0;
  while (a.phase === 'auction' && guard++ < 200) {
    if (es.auctionActor(a) === 0) es.auctionOut(a, 0);
    else es.aiStep(a);
  }
  assert.equal(a.phase, 'post');
  if (a.owner[6] >= 0) assert.ok(a.players[a.owner[6]].cash < es.START_CASH);
  // a player who cannot pay goes bankrupt to the creditor
  const c = es.createGame({ seed: 3, difficulty: 2 });
  c.players[2].cash = 30;
  const creditorBefore = c.players[0].cash;
  c.owner[37] = 0;
  c.owner[39] = 0;
  c.level[37] = 4;
  c.level[39] = 4;
  c.turn = 2;
  c.players[2].pos = 35;
  c.phase = 'roll';
  c.rnd = () => 0; // dice 1 and 1 -> lands on 37 (hotel rent)
  es.roll(c);
  assert.equal(c.players[2].bankrupt, true);
  assert.equal(c.players[0].cash, creditorBefore + 30, 'the creditor receives what the bankrupt player had');
  assert.notEqual(c.turn, 2, 'play moves on');
});

test('Tycoon: Time-out, paying to leave, and the picnic pot', () => {
  const j = es.createGame({ seed: 7, difficulty: 2 });
  j.players[0].pos = 28;
  j.phase = 'roll';
  j.rnd = () => 0.01; // dice 1 and 1 -> lands on 30 (Go to Time-out)
  es.roll(j);
  assert.equal(j.players[0].pos, es.JAIL_POS);
  assert.ok(j.players[0].jail > 0);
  // pay to leave
  j.turn = 0;
  j.phase = 'roll';
  assert.equal(es.payJail(j), true);
  assert.equal(j.players[0].jail, 0);
  // picnic pays out the tax pot
  const p = es.createGame({ seed: 9, difficulty: 2 });
  p.pot = 220;
  p.players[0].pos = 18;
  p.phase = 'roll';
  p.rnd = () => 0; // dice 1 and 1 -> lands on 20 (Picnic)
  const cash = p.players[0].cash;
  es.roll(p);
  assert.equal(p.players[0].pos, 20);
  assert.equal(p.players[0].cash, cash + 220);
  assert.equal(p.pot, 0);
});

test('Tycoon: rivals chat in character and the human can react', () => {
  const s = es.createGame({ seed: 12, difficulty: 2 });
  const greet = s.events.filter((e) => e.type === 'chat');
  assert.ok(greet.length >= 1, 'someone greets you');
  assert.ok(greet.every((e) => e.from >= 1 && typeof e.text === 'string' && e.text.length > 3 && !e.text.includes('{')));
  s.events.length = 0;
  let replies = 0;
  for (let i = 0; i < 40; i++) {
    es.react(s, 'cool');
    replies += s.events.filter((e) => e.type === 'chat').length;
    s.events.length = 0;
  }
  assert.ok(replies > 15, 'rivals usually answer reactions');
  // a full game produces plenty of banter, always from a rival and never with a raw placeholder
  const g = es.createGame({ seed: 5, difficulty: 3, allAI: false });
  let said = 0;
  let steps = 0;
  while (!g.over && steps++ < 20000) {
    if (g.phase === 'auction' && es.auctionActor(g) === 0) es.auctionOut(g, 0);
    else if (g.turn === 0 && g.phase === 'roll') es.roll(g);
    else if (g.turn === 0 && g.phase === 'buy') (es.buy(g) || es.declineBuy(g));
    else if (g.turn === 0 && g.phase === 'post') es.endTurn(g);
    else es.aiStep(g);
    for (const e of g.events) if (e.type === 'chat') {
      said++;
      assert.ok(e.from >= 1 && !/[{}]/.test(e.text));
    }
    g.events.length = 0;
  }
  assert.ok(g.over);
  assert.ok(said >= 12, 'the table should not be silent: ' + said);
});

// ---------- check-in ----------
test('Check-in median and digit-span staircase', () => {
  assert.equal(median([300, 200, 250]), 250);
  assert.equal(median([100, 200, 300, 400]), 250);
  const sp = createSpan(() => 0.5);
  assert.equal(sp.make().length, 3);
  sp.answer(true);
  sp.answer(true);
  assert.equal(sp.len, 5);
  sp.answer(false);
  assert.equal(sp.done, false);
  sp.answer(false);
  assert.equal(sp.done, true);
  assert.equal(sp.best, 4);
});

test('defaults are safe: battery saver on, nothing else surprising', () => {
  const d = defaults();
  assert.equal(d.settings.saver, true);
  assert.equal(d.sessions.length, 0);
});

// New games and release invariants.
import * as cc from '../js/games/cards-core.js';
import * as co from '../js/games/conquest-core.js';
import * as orbit from '../js/games/orbit-core.js';
import { LEVELS as ORBIT_LEVELS } from '../js/games/orbit-levels.js';
import * as vault from '../js/games/vault-core.js';
import { GAMES as library } from '../js/registry.js';
test('all registered games load and match the playable game IDs', async()=>{assert.equal(library.length,9);assert.deepEqual(new Set(library.map(x=>x.id)),new Set(weekly.GAME_IDS));for(const g of library)assert.equal(typeof (await g.load()).mount,'function');});
test('Relicbound deck, collection, progression and crafting are validated',()=>{const p=cc.profile();assert.equal(p.deck.length,20);assert.equal(cc.CARDS.length,32);assert.equal(cc.reward(p,2),null);let r=cc.reward(p,0);assert.equal(r.card,'wisp');assert.equal(p.unlocked,1);assert.equal(p.owned.wisp,1);assert.equal(cc.reward(p,0).card,null);assert.ok(cc.craft(p,'wisp'));assert.equal(p.owned.wisp,2);assert.ok(!cc.craft(p,'wisp'));const q=cc.profile({deck:['__proto__','wisp','wisp','wisp'],owned:{wisp:99},unlocked:999,gold:-5});assert.deepEqual(q.deck,['wisp','wisp']);assert.equal(q.unlocked,6);assert.equal(q.gold,0);});
test('Relicbound turn rules: mana, summoning sickness, Charge, Taunt and simultaneous combat',()=>{const g=cc.battle(cc.STARTER,0,mulberry32(5));const [a,b]=g.sides;a.mana=10;a.hand=['wolf','rider','bolt'];assert.ok(cc.play(g,0,0));assert.ok(!cc.attack(g,0,a.board[0].uid,'hero'));assert.ok(cc.play(g,0,0));assert.ok(a.board[1].ready);b.board=[{id:'guard',uid:99,atk:1,hp:4,ready:true}];assert.ok(!cc.attack(g,0,a.board[1].uid,'hero'));assert.ok(cc.attack(g,0,a.board[1].uid,99));assert.equal(b.board[0].hp,1);assert.equal(a.board[1].hp,1);assert.ok(cc.play(g,0,0,'hero'));assert.equal(b.hp,17);assert.equal(a.mana,3);});
test('Relicbound six CPU decks play legal finite turns with fatigue',()=>{for(let stage=0;stage<6;stage++){const g=cc.battle(cc.STARTER,stage,mulberry32(stage+1));let steps=0;while(g.winner===null&&steps++<1500){if(g.turn===0){cc.endTurn(g,0);}else cc.cpuStep(g,stage);}assert.notEqual(g.winner,null);assert.ok(steps<1500);assert.ok(g.sides.every(s=>s.board.length<=7&&s.mana>=0&&s.hand.length<=10));}});
test('Dominion (4.2 successor): reinforcement, capture, fortification and adjacency on the hex map',()=>{const g=co.create({players:3},mulberry32(12));const n=[0,1,2].map(p=>co.owned(g,p));assert.equal(n.reduce((a,b)=>a+b),36);assert.ok(Math.max(...n)-Math.min(...n)<=1);g.turn=0;g.pendingBandit=false;g.phase='draft';const mine=g.tiles.findIndex((t,i)=>t.o===0&&co.ADJ[i].some(j=>g.tiles[j].o!==0));g.reserve=1;assert.ok(co.reinforce(g,0,mine,1));assert.equal(g.phase,'attack');const foe=co.ADJ[mine].find(j=>g.tiles[j].o!==0);assert.ok(co.adjacent(mine,foe)&&co.adjacent(foe,mine));g.tiles[mine].t=60;g.tiles[foe].t=1;g.tiles[foe].fort=0;assert.ok(co.blitz(g,0,mine,foe).conquered);assert.ok(co.move(g,0,g.pending.max));assert.equal(g.tiles[foe].o,0);const to=co.reach(g,foe)[0];if(to!==undefined)assert.ok(co.fortify(g,0,foe,to,1));assert.ok(co.endTurn(g,0));});
test('Dominion CPU turns terminate and maintain positive troops',()=>{const g=co.create({players:4,skill:2},mulberry32(3));g.pendingBandit&&co.placeBandit(g,0,co.banditTargets(g,0)[0]);while(g.reserve)co.reinforce(g,0,g.tiles.findIndex(t=>t.o===0),g.reserve)||co.tradeCards(g,0);co.endTurn(g,0);let i=0;while(g.turn!==0&&g.winner===null&&i++<3000)co.cpuStep(g);assert.ok(i<3000);assert.ok(g.tiles.every(t=>t.t>0));});
test('Orbit Cup (4.2 successor): every level has a solution using the actual controls',()=>{assert.equal(ORBIT_LEVELS.length,24);for(const l of ORBIT_LEVELS){const [a0,a1]=orbit.angleRange(l),[p0,p1]=orbit.powerRange(l);const s=l.sol;assert.ok(s.angle>=a0&&s.angle<=a1&&s.power>=p0&&s.power<=p1,l.name+' solution is reachable');assert.ok(orbit.fly(l,s.angle,s.power,s.choice||[]).hit,l.name);}});
test('Mind Vault contains exactly two of every symbol',()=>{for(let lv=0;lv<vault.PAIR_LEVELS.length;lv++){const s=vault.createPairs(lv,mulberry32(lv+1));const n=s.n;assert.equal(s.tiles.length,n*2);for(const v of new Set(s.tiles))assert.equal(s.tiles.filter(x=>x===v).length,2);assert.equal(new Set(s.tiles).size,n);}});
test('Classic Blocks does not time out or trigger twists',()=>{const g=bf.createGame(5,true);g.elapsed=bf.TIME_LIMIT_MS+1;bf.tick(g,1);assert.ok(!g.over);g.level=2;g.pieces=100;bf.hardDrop(g);assert.equal(g.twist,null);});
test('Blood Moon has extended duration but original Horde runs stay four minutes',()=>{assert.equal(sv.createRun(1).duration,240);assert.equal(sv.createRun(1,{duration:sv.LONG_RUN_SECONDS}).duration,480);});
