import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../js/registry.js';
import { installStorage } from './storage-fixture.mjs';
installStorage();
import { GAME_IDS, ROTATION_IDS } from '../js/weekly.js';
import { appFiles } from './files.mjs';

import { GAME_IDS as PLAYABLE, RETIRED_IDS, KNOWN_IDS } from '../js/weekly.js';
import { sanitize } from '../js/store.js';

// 4.2: the owner retired Lingo (cafe), Deep Delve (dungeon) and Classic Blocks (classic). Every other
// baseline game must stay, and the retired IDs keep their history but are never reused.
const kept = ['relics', 'blockfit', 'survivor', 'estate', 'conquest', 'cup', 'memory'];
test('preservation contract: kept games stay registered; retired IDs are not reused', async () => {
  const ids = GAMES.map(g => g.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate registry IDs');
  for (const id of [...kept, 'echo', 'reef']) {
    assert.ok(ids.includes(id), `missing game: ${id}`);
    assert.ok(GAME_IDS.includes(id), `missing storage ID: ${id}`);
    const game = GAMES.find(g => g.id === id);
    assert.equal(typeof (await game.load()).mount, 'function', `missing mount: ${id}`);
  }
  assert.deepEqual([...GAME_IDS].sort(), [...ids].sort());
  assert.deepEqual(RETIRED_IDS, ['cafe', 'dungeon', 'classic', 'ranch','farm']);
  for (const id of RETIRED_IDS) {
    assert.ok(!ids.includes(id), `retired game is still listed: ${id}`);
    assert.ok(KNOWN_IDS.includes(id) && !PLAYABLE.includes(id));
  }
  assert.deepEqual(ROTATION_IDS, ['blockfit', 'echo', 'memory', 'cup', 'conquest']);
  for (const id of ROTATION_IDS) assert.ok(ids.includes(id));
});
test('weekly streaks earned under the pre-4.2 rotation are not lost; new weeks use the new rotation', async () => {
  const W = await import('../js/weekly.js');
  const now = new Date(2026, 10, 18, 12).getTime();
  const wk = W.weekStart(now);
  const mk = (g, t) => ({ g, t, d: 120, s: 1, l: 1, a: null, c: true });
  const sessions = [];
  for (const k of [3, 2]) W.LEGACY_ROTATION_IDS.forEach((g, i) => sessions.push(mk(g, W.shiftWeek(wk, -k) + 1000 + i)));
  W.ROTATION_IDS.forEach((g, i) => sessions.push(mk(g, W.shiftWeek(wk, -1) + 1000 + i)));
  assert.equal(W.streak(sessions, now), 3, 'two legacy weeks and one new-rotation week in a row');
  const halfOld = sessions.filter((s) => !(s.g === 'cafe' && s.t > W.shiftWeek(wk, -2)));
  assert.equal(W.streak(halfOld, now), 1);
});
test('retired games keep their sessions, learning progress and preferences', () => {
  const d = sanitize({
    sessions: [{ g: 'cafe', t: 10, d: 300, s: 420, l: 3, a: 0.9, c: true }, { g: 'dungeon', t: 20, d: 200, s: 99, l: 5, c: true }, { g: 'classic', t: 30, d: 90, s: 5000, l: 7, c: true }, {g:'ranch',t:40,d:100,s:3,l:1,c:true}],
    skills: { cafe_es: { rung: 3, box: { cafe: 2, agua: 3 } }, cafe_fr: { rung: 1, box: { pain: 1 } } },
    prefs: { cafe: { lang: 1, scene: 3, shifts_es: 12 }, dungeon: { best: 7 } },
  });
  assert.deepEqual(d.sessions.map(s => s.g), ['cafe', 'dungeon', 'classic', 'ranch']);
  assert.equal(d.sessions[0].s, 420);
  assert.deepEqual(d.skills.cafe_es, { rung: 3, box: { cafe: 2, agua: 3 } });
  assert.equal(d.skills.cafe_fr.box.pain, 1);
  assert.equal(d.prefs.cafe.shifts_es, 12);
  assert.equal(d.prefs.dungeon.best, 7);
});
test('developer tracking files never enter the offline cache; version remains included', () => {
  const files = appFiles();
  assert.ok(files.includes('js/version.js'));
  assert.ok(!files.some(f => f.startsWith('project/') || ['AGENTS.md','CLAUDE.md'].includes(f)));
});
test('Relicbound modules and styles ship in the offline release', () => {
  const files = appFiles();
  for (const f of ['js/games/cards.js', 'js/games/cards-core.js', 'js/games/cards-data.js', 'js/games/cards-rules.js', 'js/games/cards-ai.js', 'js/games/cards-profile.js', 'js/games/cards-art.js', 'css/relics.css']) assert.ok(files.includes(f), f);
});
