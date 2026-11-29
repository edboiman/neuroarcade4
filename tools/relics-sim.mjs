// Seeded balance simulation: player side driven by the CPU at a chosen tier.
// Usage: node tools/relics-sim.mjs [gamesPerRealm=40] [playerTier=2]
const root = new URL('..', import.meta.url).href.replace(/\/$/, '');
const cc = await import(root + '/js/games/cards-core.js');
const { mulberry32 } = await import(root + '/js/games/rng.js');
const N = Number(process.argv[2] || 40);
const playerTier = Number(process.argv[3] || 2);
const decks = {
  starter: cc.STARTER,
};
// a mid-progress deck: starter + some good commons/rares
const p = cc.profile(null);
for (const c of cc.ALL) if (c.rarity !== 'legendary' && c.boss == null) p.owned[c.id] = Math.max(p.owned[c.id], c.rarity==='common'?2:c.rarity==='rare'?1:0);
p.deck = []; cc.autoFill(p); decks.mid = p.deck.slice();
const q = cc.profile(null);
for (const c of cc.ALL) if (c.boss == null) q.owned[c.id] = Math.max(q.owned[c.id], c.rarity==='legendary'?(c.cost%2):c.rarity==='epic'?1:2);
q.deck = []; cc.autoFill(q); decks.late = q.deck.slice();
let maxMs = 0, totalMs = 0, steps = 0;
for (const [name, deck] of Object.entries(decks)) {
  const row = [];
  for (let stage = 0; stage < cc.BOSSES.length; stage++) {
    let wins = 0, rounds = 0;
    for (let k = 0; k < N; k++) {
      const g = cc.battle(deck, stage, mulberry32(1000 * stage + k + 7), { power: 'kindle' });
      let guard = 0;
      while (g.winner === null && guard++ < 3000) {
        const t0 = performance.now();
        if (g.turn === 0) { const a = cc.chooseAction(g, 0, playerTier); cc.applyAction(g, 0, a || { k: 'end' }); }
        else cc.cpuStep(g, stage);
        const dt = performance.now() - t0; maxMs = Math.max(maxMs, dt); totalMs += dt; steps++;
      }
      if (g.winner === null) throw Error('did not finish');
      if (g.winner === 0) wins++;
      rounds += g.round;
    }
    row.push(`${stage}:${Math.round(100 * wins / N)}%/${(rounds / N).toFixed(1)}r`);
  }
  console.log(name.padEnd(8), row.join('  '));
}
console.log(`steps ${steps}, avg ${(totalMs / steps).toFixed(2)} ms, max ${maxMs.toFixed(1)} ms`);
