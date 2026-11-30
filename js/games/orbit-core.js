// Orbit Cup physics puzzles. Pure and deterministic (fixed 1/120 s steps, no randomness), so the same shot always
// flies the same way and every level can be proven solvable by search (tools/orbit-solve.mjs).
//
// World: 360 x 480 units, y grows downward. A level may contain:
//   g        gravity (units/s^2, downward). 0 in deep space.
//   from     launcher position {x, y}; aim [minDeg, maxDeg] (0 = right, 90 = straight up); power [min, max]
//   lock     {angle, power}: a fixed launcher, so only the switches matter
//   cup      {x, y, w}: catch the ball falling in from above (its rim walls bounce)
//   dock     {x, y, r}: a ring the ball must pass through (used in space)
//   walls    [[x1, y1, x2, y2]] bumpers that bounce the ball
//   voids    [[x, y, w, h]] hazards that destroy the ball
//   wells    [{x, y, m}] gravity wells (m > 0 pulls, m < 0 pushes)
//   portals  [{a: {x, y}, b: {x, y}}] enter a, leave b with the same velocity
//   stars    [{x, y}] collected by touching them; `need: true` means every star must be collected before the goal counts
//   slots    [{x, y, opts: ['none' | 'pull' | 'push' | 'wallH' | 'wallV' | 'wallD' | 'wallU']}] switches the player sets before launching
//   preview  how many trajectory dots the aim line shows (0 = blind)
//   par      attempts for the third star
export const BALL_R = 7;
export const STAR_R = 13;
export const PORTAL_R = 14;
export const DT = 1 / 120;
export const MAX_STEPS = 2400;
export const WORLD = { w: 360, h: 480 };
export const SLOT_PULL = 2.2e6, SLOT_PUSH = -2.2e6, SLOT_WALL = 34;
export const SLOT_NAMES = { none: 'Empty', pull: 'Gravity well', push: 'Repulsor', wallH: 'Flat bumper', wallV: 'Upright bumper', wallD: 'Bumper ╲', wallU: 'Bumper ╱' };

// Turn a level plus the player's switch choices into concrete physics objects.
export function build(level, choice = []) {
  const walls = (level.walls || []).map((w) => [...w]);
  const wells = (level.wells || []).map((w) => ({ ...w }));
  (level.slots || []).forEach((sl, i) => {
    const o = sl.opts[choice[i] ?? 0] || 'none';
    const L = SLOT_WALL;
    if (o === 'pull') wells.push({ x: sl.x, y: sl.y, m: sl.m || SLOT_PULL });
    if (o === 'push') wells.push({ x: sl.x, y: sl.y, m: -(sl.m || -SLOT_PUSH) });
    if (o === 'wallH') walls.push([sl.x - L, sl.y, sl.x + L, sl.y]);
    if (o === 'wallV') walls.push([sl.x, sl.y - L, sl.x, sl.y + L]);
    if (o === 'wallD') walls.push([sl.x - L * 0.72, sl.y - L * 0.72, sl.x + L * 0.72, sl.y + L * 0.72]);
    if (o === 'wallU') walls.push([sl.x - L * 0.72, sl.y + L * 0.72, sl.x + L * 0.72, sl.y - L * 0.72]);
  });
  if (level.cup) {
    const { x, y, w } = level.cup;
    walls.push([x - w / 2, y, x - w / 2 + 6, y + 30], [x + w / 2, y, x + w / 2 - 6, y + 30]);
  }
  return { ...level, walls, wells, voids: level.voids || [], portals: level.portals || [], stars: level.stars || [], g: level.g ?? 330 };
}

export function launch(level, angle, power) {
  const a = (angle * Math.PI) / 180;
  const f = level.from || { x: 40, y: 430 };
  return { x: f.x, y: f.y, vx: power * Math.cos(a), vy: -power * Math.sin(a), steps: 0, done: false, hit: false, got: [], cool: 0, slow: 0, why: '' };
}

function bounce(b, w) {
  const [x1, y1, x2, y2] = w;
  const ex = x2 - x1, ey = y2 - y1;
  const len2 = ex * ex + ey * ey || 1;
  let t = ((b.x - x1) * ex + (b.y - y1) * ey) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * ex, py = y1 + t * ey;
  let nx = b.x - px, ny = b.y - py;
  const d = Math.hypot(nx, ny);
  if (d >= BALL_R || d === 0) return false;
  nx /= d; ny /= d;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= 1.85 * vn * nx; // restitution 0.85
    b.vy -= 1.85 * vn * ny;
  }
  b.x = px + nx * BALL_R;
  b.y = py + ny * BALL_R;
  return true;
}

// Advance one fixed step. `w` is the built world.
export function step(b, w) {
  if (b.done) return b;
  let ax = 0, ay = w.g;
  for (const q of w.wells) {
    const dx = q.x - b.x, dy = q.y - b.y;
    const d2 = Math.max(dx * dx + dy * dy, 400);
    const f = q.m / d2;
    const d = Math.sqrt(d2);
    ax += (f * dx) / d;
    ay += (f * dy) / d;
  }
  b.vx += ax * DT;
  b.vy += ay * DT;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 900) { b.vx *= 900 / sp; b.vy *= 900 / sp; }
  const oy = b.y;
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  b.steps++;
  if (b.cool > 0) b.cool--;
  for (const wall of w.walls) bounce(b, wall);
  for (const [x, y, ww, hh] of w.voids) {
    const cxp = Math.max(x, Math.min(b.x, x + ww)), cyp = Math.max(y, Math.min(b.y, y + hh));
    if ((b.x - cxp) ** 2 + (b.y - cyp) ** 2 < BALL_R * BALL_R) { b.done = true; b.why = 'void'; return b; }
  }
  if (!b.cool) for (const p of w.portals) {
    if ((b.x - p.a.x) ** 2 + (b.y - p.a.y) ** 2 < PORTAL_R * PORTAL_R) {
      b.x = p.b.x; b.y = p.b.y; b.cool = 24;
      break;
    }
  }
  w.stars.forEach((s, i) => {
    if (!b.got.includes(i) && (b.x - s.x) ** 2 + (b.y - s.y) ** 2 < STAR_R * STAR_R) b.got.push(i);
  });
  const ready = !w.need || b.got.length === w.stars.length;
  if (w.cup && ready && b.vy > 0 && oy <= w.cup.y && b.y >= w.cup.y && Math.abs(b.x - w.cup.x) <= w.cup.w / 2 - BALL_R) { b.done = true; b.hit = true; return b; }
  if (w.dock && ready && (b.x - w.dock.x) ** 2 + (b.y - w.dock.y) ** 2 < w.dock.r * w.dock.r) { b.done = true; b.hit = true; return b; }
  if (b.x < -30 || b.x > WORLD.w + 30 || b.y > WORLD.h + 30 || b.y < -700) { b.done = true; b.why = 'out'; return b; }
  b.slow = Math.hypot(b.vx, b.vy) < 12 ? b.slow + 1 : 0;
  if (b.slow > 90 || b.steps >= MAX_STEPS) { b.done = true; b.why = 'stall'; }
  return b;
}

// Full flight. Returns the hit flag, stars collected and sampled points for drawing.
export function fly(level, angle, power, choice = [], every = 6) {
  const w = build(level, choice);
  const b = launch(level, angle, power);
  const pts = [];
  while (!b.done) {
    step(b, w);
    if (b.steps % every === 0) pts.push([b.x, b.y]);
  }
  return { hit: b.hit, got: b.got.length, pts, steps: b.steps, why: b.why };
}

export const angleRange = (l) => (l.lock ? [l.lock.angle, l.lock.angle] : l.aim || [5, 85]);
export const powerRange = (l) => (l.lock ? [l.lock.power, l.lock.power] : l.power || [120, 560]);
export const slotChoices = (l) => (l.slots || []).reduce((acc, sl) => acc.flatMap((c) => sl.opts.map((_, k) => [...c, k])), [[]]);

// Stars earned for a solved level: 1 for solving, +1 for every star (optional ones too) in the winning shot,
// +1 for solving within par attempts.
export function rating(level, got, attempts) {
  const all = (level.stars || []).length;
  return 1 + (got >= all ? 1 : 0) + (attempts <= (level.par || 3) ? 1 : 0);
}

// Progress is packed 2 bits per level into a few numeric preferences (prefs hold at most 20 keys per game).
export const PACK = 12;
export function unpack(nums, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push((Math.floor((nums[Math.floor(i / PACK)] || 0) / 4 ** (i % PACK)) % 4) | 0);
  return out;
}
export function pack(stars) {
  const out = [];
  stars.forEach((v, i) => { const k = Math.floor(i / PACK); out[k] = (out[k] || 0) + Math.max(0, Math.min(3, v | 0)) * 4 ** (i % PACK); });
  return out;
}
