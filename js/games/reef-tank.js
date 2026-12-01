// Lantern Reef living tank. A canvas simulation of the residents: steering, schooling, turning,
// tail undulation, jelly pulses, food, bubbles, light and swaying plants. Presentation only:
// it never writes saves. The UI passes residents in with sync() and hears about taps through callbacks.
import { createLoop } from '../loop.js';

// Sprite boxes in art/fish.webp (1536 × 1024), found by connected components. All sprites face right.
const BOX = [
  [28, 81, 331, 161], [398, 63, 350, 195], [788, 76, 347, 215], [1193, 15, 316, 341],
  [24, 403, 336, 190], [401, 393, 349, 198], [790, 370, 336, 220], [1176, 416, 335, 182],
  [71, 667, 298, 324], [403, 657, 332, 334], [787, 660, 347, 327], [1175, 660, 329, 329],
];
export const SPRITE_BOXES = BOX;
export const SHEET = { w: 1536, h: 1024 };

// len: adult body length as a fraction of the tank's base size. band: preferred depth (0 top … 1 sand).
// speed: cruise speed in base sizes per second. wag: tail beats per second at cruise.
const KIND = [
  { len: 0.07, band: [0.16, 0.6], speed: 0.13, wag: 3.2, school: true },             // neon tetra
  { len: 0.085, band: [0.84, 0.9], speed: 0.045, wag: 2.2, bottom: true },            // bronze cory
  { len: 0.1, band: [0.18, 0.66], speed: 0.06, wag: 1.6 },                            // honey gourami
  { len: 0.11, band: [0.14, 0.58], speed: 0.045, wag: 1.2, tall: true },              // silver angelfish
  { len: 0.085, band: [0.42, 0.8], speed: 0.07, wag: 3.4, cover: true },              // clownfish
  { len: 0.11, band: [0.14, 0.62], speed: 0.1, wag: 2.4 },                            // blue tang
  { len: 0.085, band: [0.5, 0.84], speed: 0.06, wag: 2.8, hover: true },              // firefish
  { len: 0.08, band: [0.3, 0.78], speed: 0.055, wag: 2.6, cover: true },              // royal gramma
  { len: 0.11, band: [0.12, 0.74], jelly: true, period: 3.4 },                        // moon jelly
  { len: 0.1, band: [0.12, 0.74], jelly: true, period: 2.8 },                         // golden jelly
  { len: 0.1, band: [0.12, 0.74], jelly: true, period: 3.1 },                         // violet jelly
  { len: 0.095, band: [0.12, 0.74], jelly: true, period: 2.6 },                       // spotted jelly
];
const GROW_MS = 180000;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);

export function createTank(host, { names, fps, dpr, reduce, onTapWater, onTapFish }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'reef-canvas';
  canvas.setAttribute('role', 'img');
  host.prepend(canvas);
  const g = canvas.getContext('2d');
  const sheet = new Image();
  sheet.decoding = 'async';
  sheet.src = './art/fish.webp';

  let W = 0, H = 0, base = 0, scale = 1;
  let habitat = 0, planted = true, visible = true, destroyed = false;
  let fish = [];         // simulation entities
  let flakes = [];
  let bubbles = [];
  let motes = [];
  let plants = [];
  let label = null;      // { e, until }
  let hintUntil = performance.now() + 7000;
  let time = 0, bubbleClock = 0;
  const school = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
  const sprites = new Map();
  let filterOk = null;

  // ---------- sprites ----------
  function sprite(id, rare, w, h) {
    const pw = Math.max(4, Math.round(w * scale)), ph = Math.max(4, Math.round(h * scale));
    // Bucket the size so growing fish do not re-render a sprite every frame.
    const bw = Math.ceil(pw / 6) * 6, bh = Math.max(4, Math.round(bw * BOX[id][3] / BOX[id][2]));
    const key = id + (rare ? 'r' : '') + ':' + bw;
    let c = sprites.get(key);
    if (c) return c;
    if (!sheet.complete || !sheet.naturalWidth) return null;
    c = document.createElement('canvas');
    c.width = bw; c.height = bh;
    const x = c.getContext('2d');
    if (rare) {
      if (filterOk === null) filterOk = 'filter' in x;
      if (filterOk) x.filter = 'hue-rotate(75deg) saturate(1.4)';
    }
    x.imageSmoothingQuality = 'high';
    const [sx, sy, sw, sh] = BOX[id];
    x.drawImage(sheet, sx, sy, sw, sh, 0, 0, bw, bh);
    if (sprites.size > 160) sprites.clear();
    sprites.set(key, c);
    return c;
  }

  // ---------- layout ----------
  function layout() {
    const r = host.getBoundingClientRect();
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    const d = dpr();
    if (nw === W && nh === H && scale === d) return;
    const fx = W ? nw / W : 1, fy = H ? nh / H : 1;
    W = nw; H = nh; scale = d;
    base = Math.min(W, H * 1.5);
    canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
    for (const e of fish) { e.x *= fx; e.y *= fy; e.tx *= fx; e.ty *= fy; }
    for (const f of flakes) { f.x *= fx; f.y *= fy; }
    sprites.clear();
    buildScenery();
    draw();
  }
  function buildScenery() {
    motes = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.5, 1.6), s: rnd(3, 9), p: rnd(0, TAU) }));
    plants = [];
    if (habitat === 2) return;
    const clusters = planted ? [0.04, 0.17, 0.83, 0.96] : [0.03, 0.97];
    const hue = habitat === 0 ? [96, 130] : [150, 200];
    for (const cx of clusters) {
      const n = planted ? 5 : 3;
      for (let i = 0; i < n; i++) {
        plants.push({
          x: (cx + rnd(-0.04, 0.04)) * W,
          h: H * rnd(planted ? 0.18 : 0.1, planted ? 0.42 : 0.22),
          w: rnd(3, 6) * (base / 360),
          p: rnd(0, TAU),
          hue: rnd(hue[0], hue[1]),
          dark: rnd(0.14, 0.26),
        });
      }
    }
  }

  // ---------- residents ----------
  const keyOf = (f) => f.id + ':' + f.born;
  function spawn(f, entering) {
    const k = KIND[f.id];
    const e = {
      f, k, key: keyOf(f),
      z: rnd(0.82, 1),
      x: rnd(0.15, 0.85) * W,
      y: rnd(k.band[0], k.band[1]) * H,
      vx: 0, vy: 0, tx: 0, ty: 0,
      face: Math.random() < 0.5 ? 1 : -1, tilt: 0,
      ph: rnd(0, TAU), rest: 0, dart: 0, eaten: 0, wobble: rnd(0, TAU), timer: 0,
      ox: rnd(-1, 1), oy: rnd(-1, 1), // school offset
    };
    if (entering) {
      e.x = Math.random() < 0.5 ? -base * 0.08 : W + base * 0.08;
      e.face = e.x < 0 ? 1 : -1;
    }
    pickTarget(e);
    if (k.jelly) { e.vx = 0; e.vy = 0; e.x = rnd(0.12, 0.88) * W; e.tx = e.x; e.timer = rnd(0, 6); if (entering) e.y = H + base * 0.1; }
    return e;
  }
  function sync(residents, nextHabitat, nextPlanted) {
    const changed = nextHabitat !== habitat || nextPlanted !== planted;
    habitat = nextHabitat; planted = nextPlanted;
    if (changed) { fish = []; flakes = []; bubbles = []; label = null; buildScenery(); }
    const keep = new Map(fish.map((e) => [e.key, e]));
    const first = fish.length === 0;
    const next = [];
    for (const f of residents) {
      const e = keep.get(keyOf(f));
      if (e) { e.f = f; next.push(e); keep.delete(e.key); }
      else next.push(spawn(f, !first));
    }
    fish = next.sort((a, b) => a.z - b.z);
    canvas.setAttribute('aria-label', residents.length
      ? 'Aquarium with ' + residents.length + ' residents: ' + [...new Set(residents.map((f) => names[f.id]))].join(', ')
      : 'An empty aquarium');
    draw();
  }

  function sizeOf(e, now) {
    const grow = clamp((now - e.f.born) / GROW_MS, 0, 1);
    const len = e.k.len * base * (0.55 + 0.45 * grow) * e.z;
    const [, , bw, bh] = BOX[e.f.id];
    return { w: len, h: len * bh / bw };
  }

  function pickTarget(e) {
    const k = e.k;
    let x = rnd(0.08, 0.92) * W;
    if (k.cover && planted && plants.length) {
      const p = plants[Math.floor(Math.random() * plants.length)];
      if (Math.random() < 0.65) x = clamp(p.x + rnd(-0.12, 0.12) * W, 0.06 * W, 0.94 * W);
    }
    e.tx = x;
    e.ty = rnd(k.band[0], k.band[1]) * H;
    e.timer = rnd(3, 9);
    if (!k.jelly && Math.random() < (k.hover ? 0.18 : 0.08)) e.dart = rnd(0.5, 0.9);
  }

  // ---------- simulation ----------
  function step(dt, now) {
    time += dt;
    const slow = reduce() ? 0.6 : 1;
    // A wandering anchor for the tetra school.
    school.t -= dt;
    if (school.t <= 0 || Math.hypot(school.tx - school.x, school.ty - school.y) < base * 0.05) {
      school.tx = rnd(0.15, 0.85) * W; school.ty = rnd(0.2, 0.55) * H; school.t = rnd(5, 10);
      if (!school.x) { school.x = school.tx; school.y = school.ty; }
    }
    const sd = Math.hypot(school.tx - school.x, school.ty - school.y) || 1;
    school.x += (school.tx - school.x) / sd * base * 0.08 * slow * dt;
    school.y += (school.ty - school.y) / sd * base * 0.08 * slow * dt;

    for (const e of fish) (e.k.jelly ? stepJelly : stepFish)(e, dt * slow, now);

    // Food sinks with a gentle sway, rests on the sand, then dissolves.
    const floor = H * 0.94;
    for (const f of flakes) {
      f.life += dt;
      if (f.y < floor) {
        f.y += f.vy * dt * slow;
        f.x += Math.sin(f.life * 2 + f.p) * 8 * dt;
        f.rot += f.spin * dt;
        f.vy = Math.min(f.vy + 4 * dt, base * 0.075);
      } else f.y = floor;
    }
    flakes = flakes.filter((f) => !f.gone && f.life < 22);

    // Bubbles rise from the bubbler and from fish.
    bubbleClock -= dt;
    if (bubbleClock <= 0 && habitat !== 2) {
      bubbleClock = reduce() ? 0.7 : rnd(0.12, 0.3);
      bubbles.push({ x: W * 0.9 + rnd(-3, 3), y: H * 0.97, r: rnd(1.2, 3.4) * base / 360, v: rnd(40, 75) * base / 360, p: rnd(0, TAU) });
    }
    for (const b of bubbles) { b.y -= b.v * dt * slow; b.x += Math.sin(time * 3 + b.p) * 12 * dt; b.r *= 1 + 0.06 * dt; }
    bubbles = bubbles.filter((b) => b.y > H * 0.02);
    if (bubbles.length > 90) bubbles.splice(0, bubbles.length - 90);

    for (const m of motes) { m.y -= m.s * 0.4 * dt * slow; m.x += Math.sin(time * 0.3 + m.p) * m.s * 0.3 * dt; if (m.y < 0) { m.y = H; m.x = rnd(0, W); } }
  }

  function nearestFlake(e, bottomOnly) {
    let best = null, bd = Infinity;
    for (const f of flakes) {
      if (f.gone || (bottomOnly && f.y < H * 0.7)) continue;
      const d = (f.x - e.x) ** 2 + (f.y - e.y) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  function stepFish(e, dt, now) {
    const k = e.k;
    const { w } = sizeOf(e, now);
    const cruise = k.speed * base;
    let tx = e.tx, ty = e.ty, speed = cruise, chasing = null;

    if (flakes.length && e.eaten < 4) {
      chasing = nearestFlake(e, k.bottom);
      if (chasing) { tx = chasing.x - Math.sign(chasing.x - e.x || 1) * w * 0.42; ty = chasing.y; speed = cruise * 1.9; }
    }
    if (!chasing) {
      if (k.school) {
        tx = school.x + e.ox * base * 0.12; ty = school.y + e.oy * base * 0.06;
        speed = cruise * (Math.hypot(tx - e.x, ty - e.y) > base * 0.2 ? 1.5 : 1);
      }
      e.timer -= dt;
      if (e.rest > 0) { e.rest -= dt; tx = e.x; ty = e.y + Math.sin(time * 1.3 + e.wobble) * 2; speed = cruise * 0.15; }
      else if (!k.school && (Math.hypot(e.tx - e.x, e.ty - e.y) < w * 0.6 || e.timer <= 0)) {
        if (Math.random() < (k.bottom || k.hover ? 0.6 : 0.3)) e.rest = rnd(1, k.bottom ? 5 : 3);
        pickTarget(e);
      }
    }
    if (e.dart > 0) { e.dart -= dt; speed *= 2.6; }

    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    const arrive = Math.min(1, d / (w * 1.5));
    let dvx = dx / d * speed * arrive, dvy = dy / d * speed * arrive * 0.7;
    // Personal space.
    for (const o of fish) {
      if (o === e || o.k.jelly) continue;
      const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy);
      const r = w * (k.school && o.k.school ? 0.75 : 1.1);
      if (od > 0 && od < r) { dvx += ox / od * cruise * (1 - od / r) * 1.2; dvy += oy / od * cruise * (1 - od / r) * 1.2; }
    }
    const agility = k.school ? 3 : 1.8;
    e.vx += (dvx - e.vx) * Math.min(1, dt * agility);
    e.vy += (dvy - e.vy) * Math.min(1, dt * agility);
    e.x += e.vx * dt; e.y += e.vy * dt;

    const top = H * (k.bottom ? 0.78 : 0.08), bottom = H * (k.bottom ? 0.92 : 0.88);
    if (e.x > -base * 0.1 && e.x < W + base * 0.1) e.x = clamp(e.x, w * 0.5, W - w * 0.5);
    else e.x += (W / 2 - e.x) * dt;
    e.y = clamp(e.y, top, bottom);

    // Eat a flake when the mouth reaches it.
    if (chasing) {
      const mx = e.x + Math.sign(e.face) * w * 0.45;
      if (Math.hypot(chasing.x - mx, chasing.y - e.y) < w * 0.32) {
        chasing.gone = true; e.eaten++; e.dart = 0;
        bubbles.push({ x: mx, y: e.y - 2, r: 1.4 * base / 360, v: 30 * base / 360, p: rnd(0, TAU) });
      }
    }
    // Turn: the facing scale passes through zero, which reads as the body swinging round.
    const want = e.vx > cruise * 0.12 ? 1 : e.vx < -cruise * 0.12 ? -1 : Math.sign(e.face) || 1;
    e.face += (want - e.face) * Math.min(1, dt * 4.5);
    const tilt = clamp(Math.atan2(e.vy, Math.abs(e.vx) + cruise * 0.25), -0.38, 0.38);
    e.tilt += (tilt - e.tilt) * Math.min(1, dt * 3);
    const effort = 0.45 + Math.min(1.8, Math.hypot(e.vx, e.vy) / cruise) * 0.7;
    e.ph += dt * TAU * (k.wag || 2) * effort;
    e.effort = effort;
    if (Math.random() < dt * 0.04) bubbles.push({ x: e.x + Math.sign(e.face) * w * 0.45, y: e.y, r: 1.1 * base / 360, v: 26 * base / 360, p: rnd(0, TAU) });
  }

  function stepJelly(e, dt, now) {
    const k = e.k;
    e.ph += dt * TAU / k.period;
    e.timer -= dt;
    if (e.timer <= 0) { e.ty = rnd(k.band[0], k.band[1]) * H; e.tx = rnd(0.12, 0.88) * W; e.timer = rnd(8, 16); }
    const c = (e.ph % TAU) / TAU;            // 0..1 through one pulse
    const stroke = c < 0.28 ? Math.sin(c / 0.28 * Math.PI) : 0;
    // Pulse harder when below the chosen depth, barely when above it, so each jelly hangs at its own level.
    const effort = clamp((e.y - e.ty) / (H * 0.1) + 0.12, 0, 1.3);
    e.vy += (-stroke * base * 0.3 * effort + base * 0.022) * dt;
    e.vy *= 1 - Math.min(1, dt * 1.4);
    e.vx += ((e.tx - e.x) / W * base * 0.04 + Math.sin(time * 0.17 + e.wobble) * base * 0.008 - e.vx * 0.6) * dt;
    e.x = clamp(e.x + e.vx * dt, W * 0.08, W * 0.92);
    e.y = clamp(e.y + e.vy * dt, H * 0.06, H * 1.1);
    e.pulse = stroke ? stroke : -0.35 * Math.sin((c - 0.28) / 0.72 * Math.PI);
    // Flakes that drift into the bell or tentacles are caught.
    if (flakes.length) {
      const { w, h } = sizeOf(e, now);
      for (const f of flakes) if (!f.gone && Math.abs(f.x - e.x) < w * 0.4 && f.y > e.y - h * 0.4 && f.y < e.y + h * 0.5) f.gone = true;
    }
  }

  // ---------- drawing ----------
  function drawRays() {
    const n = 4;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const x = W * (0.12 + i * 0.26) + Math.sin(time * 0.11 + i * 1.7) * W * 0.04;
      const a = (habitat === 2 ? 0.035 : 0.065) * (0.6 + 0.4 * Math.sin(time * 0.35 + i * 2.1));
      const grad = g.createLinearGradient(0, 0, 0, H * 0.85);
      grad.addColorStop(0, `rgba(220,250,255,${a})`);
      grad.addColorStop(1, 'rgba(220,250,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x - W * 0.05, 0); g.lineTo(x + W * 0.05, 0);
      g.lineTo(x + W * 0.2, H * 0.85); g.lineTo(x + W * 0.02, H * 0.85);
      g.closePath(); g.fill();
    }
    // Surface shimmer.
    g.strokeStyle = habitat === 2 ? 'rgba(200,170,255,.10)' : 'rgba(230,255,255,.14)';
    g.lineWidth = 1.2;
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const y = H * (0.02 + j * 0.018) + Math.sin(x * 0.045 + time * (1.2 + j * 0.3) + j) * 2.2;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.restore();
  }
  function drawMotes() {
    g.fillStyle = habitat === 2 ? 'rgba(210,190,255,.45)' : 'rgba(230,255,240,.35)';
    for (const m of motes) { g.globalAlpha = 0.35 + 0.35 * Math.sin(time * 0.8 + m.p); g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  function drawPlants(front) {
    for (let i = front ? 0 : 1; i < plants.length; i += 2) {
      const p = plants[i];
      const sway = Math.sin(time * 0.9 + p.p) * p.h * 0.12;
      const sway2 = Math.sin(time * 0.9 + p.p - 0.8) * p.h * 0.2;
      const by = H + 2;
      const grad = g.createLinearGradient(0, by - p.h, 0, by);
      grad.addColorStop(0, `hsla(${p.hue},55%,${front ? 30 : 36}%,${front ? 0.92 : 0.7})`);
      grad.addColorStop(1, `hsla(${p.hue},60%,${front ? 9 : 14}%,${front ? 0.98 : 0.85})`);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(p.x - p.w, by);
      g.quadraticCurveTo(p.x - p.w * 0.6 + sway, by - p.h * 0.55, p.x + sway2, by - p.h);
      g.quadraticCurveTo(p.x + p.w * 0.6 + sway, by - p.h * 0.5, p.x + p.w, by);
      g.closePath(); g.fill();
    }
  }
  function drawFlakes() {
    for (const f of flakes) {
      const a = f.life > 18 ? Math.max(0, 1 - (f.life - 18) / 4) : 1;
      g.save(); g.globalAlpha = a; g.translate(f.x, f.y); g.rotate(f.rot);
      g.fillStyle = f.c; g.fillRect(-f.s, -f.s * 0.6, f.s * 2, f.s * 1.2);
      g.restore();
    }
  }
  function drawBubbles() {
    g.lineWidth = 1;
    for (const b of bubbles) {
      g.strokeStyle = 'rgba(235,255,255,.55)';
      g.fillStyle = 'rgba(235,255,255,.10)';
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath(); g.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.28, 0, TAU); g.fill();
    }
  }
  function drawFish(e, now) {
    const { w, h } = sizeOf(e, now);
    const spr = sprite(e.f.id, e.f.rare, w, h);
    if (!spr) return;
    const strips = e.k.tall ? 7 : 9;
    const amp = h * (e.k.tall ? 0.045 : 0.07) * Math.min(1.4, e.effort || 1) * (reduce() ? 0.6 : 1);
    g.save();
    g.translate(e.x, e.y);
    g.globalAlpha = 0.78 + 0.22 * (e.z - 0.82) / 0.18;
    // Soft shadow on the sand for bottom dwellers.
    if (e.k.bottom) {
      g.fillStyle = 'rgba(0,20,20,.25)';
      g.beginPath(); g.ellipse(0, h * 0.48, w * 0.42, h * 0.12, 0, 0, TAU); g.fill();
    }
    const f = Math.abs(e.face) < 0.12 ? 0.12 * Math.sign(e.face || 1) : e.face;
    g.scale(f, 1);
    g.rotate(e.tilt);
    const sw = spr.width / strips;
    for (let i = 0; i < strips; i++) {
      const u = (i + 0.5) / strips; // 0 = tail, 1 = nose
      const weight = (1 - u) ** 1.6 - 0.12 * u;
      const off = Math.sin(e.ph - u * 2.4) * amp * weight;
      g.drawImage(spr, i * sw, 0, sw + 0.5, spr.height, -w / 2 + i * w / strips, -h / 2 + off, w / strips + 0.6, h);
    }
    g.restore();
  }
  function drawJelly(e, now) {
    const { w, h } = sizeOf(e, now);
    const spr = sprite(e.f.id, e.f.rare, w, h);
    if (!spr) return;
    const p = e.pulse || 0;
    g.save();
    g.translate(e.x, e.y);
    g.globalAlpha = 0.82 + 0.18 * (e.z - 0.82) / 0.18;
    // Glow.
    const glow = g.createRadialGradient(0, -h * 0.18, 0, 0, -h * 0.18, w * 0.9);
    const tint = ['200,230,255', '255,210,140', '210,180,255', '255,190,215'][e.f.id - 8] || '220,220,255';
    glow.addColorStop(0, `rgba(${tint},${0.16 + 0.08 * Math.max(0, p)})`);
    glow.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = glow;
    g.globalCompositeOperation = 'lighter';
    g.beginPath(); g.arc(0, -h * 0.18, w * 0.9, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    // Bell squeezes narrow and tall on the stroke; tentacles trail with a travelling wave.
    const sx = 1 - 0.12 * p, sy = 1 + 0.1 * p;
    const bands = 10, sh = spr.height / bands, bh = h / bands;
    const bellRows = 4;
    const total = bh * (bellRows * sy + (bands - bellRows) * (1 - 0.06 * p));
    let y = -total / 2;
    for (let i = 0; i < bands; i++) {
      const bell = i < bellRows;
      const kx = bell ? sx : 1 + 0.08 * p;
      const ky = bell ? sy : 1 - 0.06 * p;
      const v = (i - bellRows + 0.5) / (bands - bellRows); // 0..1 down the tentacles
      const off = bell ? 0 : Math.sin(e.ph - v * 3.2) * w * 0.07 * v;
      g.drawImage(spr, 0, i * sh, spr.width, sh + 0.5, -w * kx / 2 + off, y, w * kx, bh * ky + 0.6);
      y += bh * ky;
    }
    g.restore();
  }
  function drawLabel(now) {
    if (!label || now > label.until || !fish.includes(label.e)) { label = null; return; }
    const e = label.e, { h } = sizeOf(e, now);
    const text = label.text;
    g.save();
    g.font = '600 12px Poppins, system-ui, sans-serif';
    const tw = g.measureText(text).width + 16;
    const x = clamp(e.x - tw / 2, 4, W - tw - 4), y = clamp(e.y - h * 0.6 - 30, 4, H - 28);
    g.globalAlpha = Math.min(1, (label.until - now) / 300);
    g.fillStyle = 'rgba(4,22,30,.82)';
    g.beginPath(); g.roundRect ? g.roundRect(x, y, tw, 24, 12) : g.rect(x, y, tw, 24); g.fill();
    g.strokeStyle = 'rgba(140,227,216,.6)'; g.stroke();
    g.fillStyle = '#e8fbf6'; g.textBaseline = 'middle';
    g.fillText(text, x + 8, y + 12.5);
    g.restore();
  }
  function drawHint(now) {
    if (now > hintUntil) return;
    const a = Math.min(1, (hintUntil - now) / 800);
    g.save();
    g.globalAlpha = a * 0.9;
    g.font = '500 12px Poppins, system-ui, sans-serif';
    const text = 'Tap the water to sprinkle food · tap a fish to meet it';
    const tw = Math.min(W - 16, g.measureText(text).width + 20);
    const x = (W - tw) / 2, y = 10;
    g.fillStyle = 'rgba(4,22,30,.66)';
    g.beginPath(); g.roundRect ? g.roundRect(x, y, tw, 26, 13) : g.rect(x, y, tw, 26); g.fill();
    g.fillStyle = '#e8fbf6'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(text, W / 2, y + 13.5, tw - 12);
    g.restore();
  }

  function draw() {
    if (!W || destroyed) return;
    const now = Date.now();
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, W, H);
    drawRays();
    drawMotes();
    drawPlants(false);
    for (const e of fish) if (e.k.bottom) drawFish(e, now);
    drawFlakes();
    for (const e of fish) if (!e.k.bottom) (e.k.jelly ? drawJelly : drawFish)(e, now);
    drawBubbles();
    drawPlants(true);
    drawLabel(performance.now());
    drawHint(performance.now());
  }

  // ---------- input ----------
  function feedAt(x, count, spread) {
    for (let i = 0; i < count; i++) {
      flakes.push({
        x: clamp(x + rnd(-spread, spread), 6, W - 6), y: rnd(-4, H * 0.04), vy: rnd(0.03, 0.06) * base,
        rot: rnd(0, TAU), spin: rnd(-2, 2), s: rnd(1.3, 2.3) * base / 360, p: rnd(0, TAU), life: 0,
        c: ['#f2b25c', '#e88a4a', '#f5d28a', '#d96a3c'][i % 4],
      });
    }
    if (flakes.length > 80) flakes.splice(0, flakes.length - 80);
    for (const e of fish) e.eaten = 0;
  }
  function onPointer(ev) {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top, now = Date.now();
    let hit = null, hd = Infinity;
    for (const e of fish) {
      const { w, h } = sizeOf(e, now);
      const d = Math.hypot((x - e.x) / Math.max(w * 0.6, 22), (y - e.y) / Math.max(h * 0.6, 22));
      if (d < 1 && d < hd) { hd = d; hit = e; }
    }
    if (hit) {
      const grown = now - hit.f.born >= GROW_MS;
      label = { e: hit, until: performance.now() + 2600, text: names[hit.f.id] + (hit.f.rare ? ' · rare colour' : '') + (grown ? '' : ' · juvenile') };
      onTapFish?.(hit.f);
    } else {
      feedAt(x, 6, base * 0.04);
      onTapWater?.();
    }
    hintUntil = 0;
  }
  canvas.addEventListener('pointerdown', onPointer);

  const loop = createLoop((dt) => { if (!visible) return; step(dt, Date.now()); draw(); }, fps);
  const ro = new ResizeObserver(layout);
  ro.observe(host);
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => { visible = entries.some((x) => x.isIntersecting); })
    : null;
  io?.observe(host);
  sheet.onload = () => { sprites.clear(); draw(); };
  layout();
  loop.start();

  return {
    sync,
    feed() { feedAt(W / 2, 16, W * 0.38); hintUntil = 0; },
    pause() { loop.stop(); },
    resume() { loop.start(); },
    destroy() {
      destroyed = true;
      loop.destroy(); ro.disconnect(); io?.disconnect();
      canvas.removeEventListener('pointerdown', onPointer);
      sprites.clear();
    },
  };
}
