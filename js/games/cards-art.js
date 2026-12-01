// Relicbound card illustrations, drawn in code as SVG. Original artwork: an aspect scene, a creature or relic
// silhouette, rarity ornaments and a per-card seeded variation, so every card looks distinct.
import { s } from '../ui.js';
import { portraits } from './card-plates.js';
import { ASPECTS } from './cards-data.js';

const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
function starPath(cx, cy, n, r1, r2, rot = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n;
    d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
}
function snowPath(cx, cy, r) {
  let d = '';
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3, c = Math.cos(a), sn = Math.sin(a), w = 2.2;
    const px = -sn * w, py = c * w;
    d += `M${(cx + px).toFixed(1)} ${(cy + py).toFixed(1)}L${(cx + c * r + px).toFixed(1)} ${(cy + sn * r + py).toFixed(1)}L${(cx + c * r - px).toFixed(1)} ${(cy + sn * r - py).toFixed(1)}L${(cx - px).toFixed(1)} ${(cy - py).toFixed(1)}Z`;
  }
  return d + circ(cx, cy, 5);
}

// Silhouettes on a 60x60 grid. `d` is filled (even-odd), `l` is an optional stroked detail.
export const MOTIFS = {
  fox: { d: 'M12 21 20 7 28 17 39 7 47 23 43 42 30 51 17 42Z', eyes: true },
  wolf: { d: 'M9 15 23 21 30 8 38 21 51 15 45 40 30 52 15 40Z', eyes: true },
  shield: { d: 'M13 10 30 5 47 10 45 34 30 53 15 34Z', l: 'M30 12V46M20 24H40' },
  moon: { d: 'M39 7A24 24 0 1 0 52 42 23 23 0 0 1 39 7Z' },
  blade: { d: 'M47 4 47 18 23 43 16 36 40 8ZM12 32 29 49 25 53 18 46 9 55 5 51 14 42 8 36Z' },
  golem: { d: 'M21 7H39L45 19 52 25 48 42 37 42 37 54H23V42H12L8 25 15 19Z', eyes: true },
  owl: { d: 'M7 12 23 17 30 10 37 17 53 12 49 38 30 53 11 38Z', eyes: true },
  bolt: { d: 'M34 3 11 34H27L23 57 50 22H34Z' },
  leaf: { d: 'M48 6Q6 8 12 37Q17 54 33 43Q50 30 48 6Z', l: 'M12 52 38 21' },
  flame: { d: 'M31 3Q47 20 40 28Q50 25 52 39Q52 54 30 56Q9 54 9 37Q9 24 24 17Q22 30 30 33Q37 24 31 3Z' },
  dragon: { d: 'M5 13 24 21 30 6 36 21 55 13 48 38 36 31 41 48 30 56 19 48 24 31 12 38Z', eyes: true },
  imp: { d: 'M16 10 24 22Q30 19 36 22L44 10 42 28Q48 36 42 46Q36 53 30 53Q24 53 18 46Q12 36 18 28Z', eyes: true },
  hound: { d: 'M8 32 18 20 22 8 28 18H40L54 28 52 34H40L36 46 26 52 18 46Z', l: 'M44 28h2' },
  torch: { d: 'M26 30H34L32 57H28ZM30 3Q41 13 37 21Q43 19 41 28H19Q17 19 23 21Q19 11 30 3Z' },
  spear: { d: 'M30 2 37 17 32 19V58H28V19L23 17Z', l: 'M22 24H38' },
  meteor: { d: `${circ(38, 38, 12)}M5 5 28 29 24 33ZM15 3 32 21 28 24ZM3 15 21 32 18 36Z` },
  witch: { d: 'M30 2 42 30H52V34H8V30H18ZM20 38H40Q40 52 30 55Q20 52 20 38Z' },
  sun: { d: starPath(30, 30, 12, 27, 17) + circ(30, 30, 12), rule: 'nonzero' },
  crown: { d: 'M8 44 11 14 22 29 30 8 38 29 49 14 52 44ZM9 48H51V55H9Z' },
  snow: { d: snowPath(30, 30, 25), rule: 'nonzero' },
  tower: { d: 'M18 56V20H14V7H20V12H26V7H34V12H40V7H46V20H42V56ZM26 56V44Q30 38 34 44V56Z' },
  crystal: { d: 'M30 2 45 20 38 57H22L15 20Z', l: 'M15 20H45M30 2V57' },
  mountain: { d: 'M2 56 22 16 30 28 39 12 58 56Z', l: 'M18 24 22 16 26 23M35 19 39 12 43 20' },
  bear: { d: 'M14 17A7 7 0 1 1 22 12Q30 9 38 12A7 7 0 1 1 46 17Q52 27 48 39Q42 52 30 52Q18 52 12 39Q8 27 14 17Z', eyes: true },
  sprout: { d: 'M28 56V31Q13 30 9 15Q26 13 29 27Q32 9 51 9Q49 28 32 31V56Z' },
  acorn: { d: 'M13 25Q30 9 47 25Q47 31 30 31Q13 31 13 25ZM18 31H42Q42 49 30 57Q18 49 18 31ZM28 9H32V16H28Z' },
  tree: { d: 'M30 3Q48 7 51 25Q53 41 36 41V57H24V41Q7 41 9 25Q12 7 30 3Z' },
  boar: { d: 'M5 34Q9 20 25 18L31 9 36 18Q50 20 55 34Q51 44 38 44L36 53H28L26 44Q12 44 5 34Z', l: 'M18 36 12 42M42 36 48 42' },
  horn: { d: 'M8 51Q3 30 18 18Q32 5 55 7Q40 14 34 24Q26 38 31 51Z', l: 'M20 40 28 34M24 30 32 24' },
  rose: { d: 'M30 7Q45 7 45 21Q45 34 30 36Q15 34 15 21Q15 7 30 7ZM29 36H31V58H29ZM31 47Q42 40 49 44Q41 53 31 51Z', l: 'M24 20Q30 14 36 20Q30 28 24 20' },
  wing: { d: 'M3 45Q9 11 53 5Q46 13 51 15Q40 20 47 24Q36 28 43 32Q30 36 35 40Q20 42 3 45Z' },
  orb: { d: circ(30, 30, 17), l: 'M8 34Q30 18 52 26M8 26Q30 42 52 34' },
  star: { d: starPath(30, 31, 5, 27, 11) },
  scroll: { d: 'M14 9H45Q51 9 51 15V50Q51 57 44 57H16Q9 57 9 50V44H14V14Q14 9 19 9Z', l: 'M20 20H42M20 28H42M20 36H36' },
  eye: { d: `M2 30Q30 6 58 30Q30 54 2 30Z${circ(30, 30, 10)}${circ(30, 30, 4)}` },
  serpent: { d: 'M10 51Q3 41 14 36Q30 32 22 24Q14 16 26 9Q39 3 49 10L55 6 53 14Q44 10 36 14Q28 18 36 24Q47 32 30 43Q20 49 31 55Z' },
  storm: { d: 'M14 34Q4 32 6 24Q8 15 18 17Q20 7 32 7Q45 7 47 17Q57 18 55 28Q53 34 44 34ZM30 34 21 48H30L26 59 41 41H32L36 34Z' },
  halo: { d: `${circ(30, 26, 7)}M17 57Q17 37 30 35Q43 37 43 57Z`, l: 'M14 12Q30 2 46 12Q30 20 14 12' },
  chalice: { d: 'M13 7H47Q47 30 33 35V48H41V55H19V48H27V35Q13 30 13 7Z' },
  mushroom: { d: 'M3 31Q5 7 30 5Q55 7 57 31ZM24 31H36L39 57H21Z', l: 'M14 20h1M30 14h1M44 22h1' },
  bat: { d: 'M30 22 26 15 24 24Q14 13 2 18Q10 24 8 33Q16 28 20 35Q24 30 30 41Q36 30 40 35Q44 28 52 33Q50 24 58 18Q46 13 36 24L34 15Z' },
  spider: { d: `${circ(30, 22, 7)}${circ(30, 38, 10)}`, l: 'M24 30 10 20 4 28M23 35 8 35 4 43M24 40 10 47 8 55M36 30 50 20 56 28M37 35 52 35 56 43M36 40 50 47 52 55' },
  rat: { d: 'M8 41Q10 26 26 24Q34 15 41 20Q51 22 55 32L59 34 55 38Q49 44 37 44H14Q8 44 8 41Z', l: 'M10 43Q2 47 4 55' },
  skull: { d: `M30 5Q51 5 51 26Q51 36 45 40V49H15V40Q9 36 9 26Q9 5 30 5Z${circ(21, 26, 5)}${circ(39, 26, 5)}M27 40H33V45H27Z` },
  shell: { d: 'M30 52 6 30Q4 12 30 8Q56 12 54 30Z', l: 'M30 52V12M30 52 16 16M30 52 44 16M30 52 9 26M30 52 51 26' },
  wave: { d: 'M2 40Q10 22 26 26Q40 30 38 18Q36 8 48 8Q58 10 58 22Q52 16 46 20Q54 30 44 40Q36 48 22 46Q12 50 2 40Z', l: 'M6 50Q18 44 30 50T56 50' },
  anchor: { d: `${circ(30, 9, 5)}M28 14H32V48Q42 46 48 36L54 40Q46 56 30 56Q14 56 6 40L12 36Q18 46 28 48ZM20 22H40V26H20Z` },
  tentacle: { d: 'M22 56Q8 40 18 26Q26 14 20 4Q34 8 34 22Q34 34 26 42Q22 50 30 56ZM34 56Q46 46 44 34Q42 24 52 18Q56 30 50 40Q46 50 40 56Z', l: 'M22 22h1M27 32h1M44 36h1' },
  trident: { d: 'M28 20H32V58H28ZM14 4 18 4 18 18Q18 24 26 24H34Q42 24 42 18V4H46V18Q46 30 34 30H26Q14 30 14 18ZM28 2H32V24H28Z' },
  mask: { d: 'M4 16Q30 6 56 16Q58 36 44 42Q36 44 30 36Q24 44 16 42Q2 36 4 16Z', l: 'M12 24Q18 20 24 25M36 25Q42 20 48 24' },
  bone: { d: `M14 18 18 14 46 42 42 46Z${circ(13, 13, 5)}${circ(19, 9, 4)}${circ(47, 47, 5)}${circ(51, 41, 4)}M42 14 46 18 18 46 14 42Z${circ(47, 13, 5)}${circ(13, 47, 5)}`, rule: 'nonzero' },
};

const hashOf = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};
const RARITY = { common: '#b9c7d6', rare: '#57c5ff', epic: '#c18bff', legendary: '#ffd177' };
export const rarityColor = (r) => RARITY[r] || RARITY.common;
export const aspectColor = (a) => ASPECTS[a]?.color || '#9db8cb';

// One shared set of gradients per screen; illustrations reference them by id.
export function artDefs() {
  const grad = (id, stops, radial = true) => s(radial ? 'radialGradient' : 'linearGradient', radial ? { id, cx: '50%', cy: '38%', r: '75%' } : { id, x1: 0, y1: 0, x2: 0, y2: 1 },
    stops.map(([o, c]) => s('stop', { offset: o, 'stop-color': c })));
  const SKY = { ember: ['#6b2a1c', '#1d0d12'], frost: ['#2b5a7a', '#0b1726'], grove: ['#28512e', '#0b1910'], storm: ['#3e2f6e', '#0f0b22'], radiant: ['#7a5a1e', '#1f170a'], umbral: ['#4a1f4f', '#120914'], tide: ['#13505a', '#071419'] };
  return s('svg', { class: 'relic-defs', width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false' }, s('defs', null,
    Object.entries(SKY).map(([a, [c1, c2]]) => grad('rb-sky-' + a, [['0%', c1], ['100%', c2]])),
    Object.entries(ASPECTS).map(([a, x]) => grad('rb-fig-' + a, [['0%', '#ffffff'], ['55%', x.color], ['100%', x.color]], false)),
    grad('rb-gold', [['0%', '#fff4c8'], ['100%', '#c98b2b']], false),
  ));
}

function scenery(aspect, h) {
  const col = aspectColor(aspect);
  const j = (k, m) => ((h >>> k) % m);
  switch (aspect) {
    case 'ember': return [s('path', { d: `M0 58Q20 ${48 + j(1, 6)} 40 56T100 52V70H0Z`, fill: '#2a0f0c', opacity: 0.9 }), ...[0, 1, 2, 3, 4].map((i) => s('circle', { cx: (j(i * 3, 90) + 5), cy: 10 + j(i * 5, 40), r: 0.8 + (i % 2), fill: '#ffb36b', opacity: 0.7 }))];
    case 'frost': return [s('path', { d: `M0 60 ${18 + j(2, 8)} 38 32 52 ${52 + j(4, 10)} 30 72 50 86 40 100 56V70H0Z`, fill: '#cfeaff', opacity: 0.22 }), ...[0, 1, 2, 3, 4, 5].map((i) => s('circle', { cx: j(i * 4, 100), cy: j(i * 7, 60), r: 0.7, fill: '#ffffff', opacity: 0.8 }))];
    case 'grove': return [s('path', { d: 'M0 70V54Q8 40 14 54Q20 36 28 54Q36 44 42 56H58Q64 42 72 54Q80 38 88 54Q94 46 100 52V70Z', fill: '#0e2612', opacity: 0.9 }), ...[0, 1, 2].map((i) => s('circle', { cx: 15 + j(i * 6, 70), cy: 12 + j(i * 3, 20), r: 0.9, fill: '#d6ffb5', opacity: 0.8 }))];
    case 'storm': return [s('path', { d: 'M0 22Q12 12 24 20Q36 8 50 18Q64 10 76 20Q90 12 100 20V0H0Z', fill: '#1a1238', opacity: 0.9 }), s('path', { d: `M${70 + j(3, 20)} 18 ${64 + j(3, 20)} 34 ${70 + j(3, 20)} 34 ${62 + j(3, 20)} 50`, stroke: col, fill: 'none', 'stroke-width': 1.2, opacity: 0.8 })];
    case 'radiant': return [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => s('path', { d: `M50 30L${50 + 80 * Math.cos(i * 0.785 + (h % 10) / 10)} ${30 + 80 * Math.sin(i * 0.785 + (h % 10) / 10)}`, stroke: '#ffe9a8', 'stroke-width': 5, opacity: 0.08 }))];
    case 'umbral': return [s('circle', { cx: 18 + j(2, 64), cy: 14, r: 9, fill: '#f0d9ff', opacity: 0.18 }), s('path', { d: 'M0 60Q25 50 50 58T100 56V70H0Z', fill: '#2a1030', opacity: 0.8 })];
    case 'tide': return [s('path', { d: `M0 54Q12 ${46 + j(2, 6)} 25 54T50 54T75 54T100 52V70H0Z`, fill: '#0a3a3f', opacity: 0.9 }), s('path', { d: 'M0 60Q15 55 30 60T60 60T100 58', stroke: col, fill: 'none', 'stroke-width': 1, opacity: 0.5 }), ...[0, 1, 2, 3].map((i) => s('circle', { cx: 8 + j(i * 5, 84), cy: 8 + j(i * 3, 36), r: 0.6 + (i % 2) * 0.6, fill: '#c9fff6', opacity: 0.6 }))];
    default: return [];
  }
}

// Local WebP plates share a decoded bitmap across cards in the same set.
function painted(id, cssClass, ratio) {
  const pos = portraits.get(id);
  if (!pos) return null;
  const cell = 256;
  const height = cell / ratio;
  const cols=pos.sheet===9?4:5;
  const x = pos.cell % cols * cell;
  const y = Math.floor(pos.cell / cols) * cell + (cell - height) / 2;
  return s('svg', { class: cssClass, viewBox: [x, y, cell, height].join(' '), preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' },
    s('image', { href: './art/cards/plate-' + pos.sheet + '.webp', width: cell * cols, height: cell * (pos.sheet===9?7:4) }));
}

// Full illustration for a card art window (viewBox 100 x 70).
export function cardArt(c, { small = false } = {}) {
  const art = painted(c.id, 'relic-art', 100 / 70);
  if (art) return art;
  const h = hashOf(c.id);
  const m = MOTIFS[c.art] || MOTIFS.star;
  const col = aspectColor(c.aspect);
  const rc = rarityColor(c.rarity);
  const scale = small ? 0.88 : 0.95;
  const ox = 50 - 30 * scale + (((h >>> 3) % 7) - 3), oy = 35 - 30 * scale + 1;
  const tilt = ((h >>> 9) % 11) - 5;
  const figure = s('g', { transform: `translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${scale}) rotate(${tilt} 30 30)` },
    s('path', { d: m.d, fill: `url(#rb-fig-${c.aspect})`, 'fill-rule': m.rule || 'evenodd', stroke: '#0c0f1c', 'stroke-width': 1.4, 'stroke-linejoin': 'round', opacity: 0.96 }),
    m.l ? s('path', { d: m.l, fill: 'none', stroke: '#0c0f1c', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.7 }) : null,
    m.eyes ? s('path', { d: 'M21 29 27 32 21 34ZM39 29 33 32 39 34Z', fill: '#140f22' }) : null,
  );
  const orn = [];
  if (c.rarity === 'rare') orn.push(s('path', { d: 'M50 3 53 6 50 9 47 6Z', fill: rc }));
  if (c.rarity === 'epic') orn.push(s('circle', { cx: 50, cy: 35, r: 30, fill: 'none', stroke: rc, 'stroke-width': 0.8, 'stroke-dasharray': '2 3', opacity: 0.75 }));
  if (c.rarity === 'legendary') orn.push(s('path', { d: starPath(50, 35, 16, 36, 30), fill: 'none', stroke: 'url(#rb-gold)', 'stroke-width': 0.9, opacity: 0.85 }));
  return s('svg', { viewBox: '0 0 100 70', class: 'relic-art', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid slice' },
    s('rect', { width: 100, height: 70, fill: `url(#rb-sky-${c.aspect})` }),
    scenery(c.aspect, h),
    s('ellipse', { cx: 50, cy: 38, rx: 26, ry: 24, fill: col, opacity: 0.14 }),
    orn,
    figure,
  );
}

// Round portrait for minions on the board and for heroes.
export function portrait(c) {
  const art = painted(c.id, 'relic-portrait', 1);
  if (art) return art;
  const m = MOTIFS[c.art] || MOTIFS.star;
  return s('svg', { viewBox: '0 0 60 60', class: 'relic-portrait', 'aria-hidden': 'true', focusable: 'false' },
    s('circle', { cx: 30, cy: 30, r: 30, fill: `url(#rb-sky-${c.aspect})` }),
    s('g', { transform: 'translate(7 7) scale(0.77)' },
      s('path', { d: m.d, fill: `url(#rb-fig-${c.aspect})`, 'fill-rule': m.rule || 'evenodd', stroke: '#0c0f1c', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
      m.eyes ? s('path', { d: 'M21 29 27 32 21 34ZM39 29 33 32 39 34Z', fill: '#140f22' }) : null),
  );
}

// Hero crest for rivals and the player.
export function crest(aspect, motif, signature) {
  const heroes = { radiant: 'knight', grove: 'giant', storm: 'owl', ember: 'pyrewitch', frost: 'warden', umbral: 'lynx', tide: 'skyserpent' };
  return portrait({ id: signature || heroes[aspect], aspect, art: motif });
}
