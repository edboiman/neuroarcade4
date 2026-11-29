import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../js/registry.js';
import { GAME_IDS, ROTATION_IDS } from '../js/weekly.js';
import { appFiles } from './files.mjs';

const original = ['blockfit','cafe','survivor','estate','dungeon'];
const required = [...original,'relics','conquest','classic','cup','memory'];
test('preservation contract: all ten baseline IDs remain registered and save-eligible', async () => {
  const ids = GAMES.map(g => g.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate registry IDs');
  for (const id of required) {
    assert.ok(ids.includes(id), `missing game: ${id}`);
    assert.ok(GAME_IDS.includes(id), `missing storage ID: ${id}`);
    const game = GAMES.find(g => g.id === id);
    assert.equal(typeof (await game.load()).mount, 'function', `missing mount: ${id}`);
  }
  assert.deepEqual([...GAME_IDS].sort(), [...ids].sort());
  assert.deepEqual(ROTATION_IDS, original);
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
