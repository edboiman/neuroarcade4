// Searches every Orbit Cup level for solutions and reports how hard each is (fraction of shots that solve it).
// Usage: node tools/orbit-solve.mjs [levelIndex]
const root = new URL('..', import.meta.url).href.replace(/\/$/, '');
const O = await import(root + '/js/games/orbit-core.js');
const { LEVELS } = await import(root + '/js/games/orbit-levels.js');
const only = process.argv[2] != null ? Number(process.argv[2]) : null;
export function search(l, aStep = 1, pStep = 5) {
  const [a0, a1] = O.angleRange(l), [p0, p1] = O.powerRange(l);
  let tried = 0, solved = 0, full = 0, best = null;
  for (const choice of O.slotChoices(l)) {
    for (let a = a0; a <= a1; a += aStep) for (let p = p0; p <= p1; p += pStep) {
      tried++;
      const r = O.fly(l, a, p, choice, 1000);
      if (r.hit) { solved++; if (r.got === (l.stars || []).length) { full++; if (!best) best = { angle: a, power: p, choice }; } }
    }
  }
  return { tried, solved, full, best };
}
const t0 = performance.now();
LEVELS.forEach((l, i) => {
  if (only != null && i !== only) return;
  const r = search(l, l.lock ? 1 : 1, 5);
  const ok = l.sol ? O.fly(l, l.sol.angle, l.sol.power, l.sol.choice || []).hit : null;
  console.log(String(i).padStart(2), l.name.padEnd(22), `solve ${(100 * r.solved / r.tried).toFixed(2)}%  full ${(100 * r.full / r.tried).toFixed(2)}%  sol ${ok}`, r.best ? JSON.stringify(r.best) : 'UNSOLVABLE');
});
console.error(`${((performance.now() - t0) / 1000).toFixed(1)} s`);
