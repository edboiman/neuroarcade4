import { localImage } from './painted-art.js';
// Orbit Cup UI: sector map, level canvas, slingshot aiming, switches and star ratings. Physics in orbit-core.js.
import { h, fill } from '../ui.js';
import { store } from '../store.js';
import * as O from './orbit-core.js';
import { LEVELS, SECTORS } from './orbit-levels.js';

const btn = (label, onclick, cls = 'btn', disabled = false, extra = {}) => h('button', { type: 'button', class: cls, onclick, disabled, ...extra }, label);
const SECTOR_KEY = 5; // levels to solve in a sector before the next one opens
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mount(root, ctx) {
  let stars = O.unpack([store.pref('cup', 'p0', 0), store.pref('cup', 'p1', 0)], LEVELS.length);
  let sessionSolved = 0, sessionStars = 0;
  let misses = 0, guideOn = false, lastMiss = '';
  let L = null, angle = 45, power = 300, choice = [], attempts = 0, ball = null, trail = [], world = null, raf = 0, last = 0, acc = 0, dead = false, drag = null, result = null;
  const el = h('div', { class: 'arc-screen orb' });
  root.append(el);
  const saveStars = () => { const [a, b] = O.pack(stars); store.setPref('cup', 'p0', a || 0); store.setPref('cup', 'p1', b || 0); };
  const sectorOpen = (k) => k === 0 || LEVELS.filter((l) => l.sector === k - 1 && stars[l.id] > 0).length >= SECTOR_KEY;
  const total = () => stars.reduce((a, b) => a + b, 0);

  // ---------- map ----------
  function home() {
    cancelAnimationFrame(raf);
    L = null;
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Back', ctx.exit), h('strong', null, 'Orbit Cup'), h('span', { class: 'arc-gold' }, `★ ${total()}/${LEVELS.length * 3}`)),
      h('div', { class: 'arc-scroll' },
        h('div', { class: 'relic-hero orb-hero' }, h('div', { class: 'relic-kicker' }, 'PHYSICS BRAIN TEASERS'), h('h1', null, 'Orbit Cup'),
          h('p', null, 'Bend a ball through gravity wells, repulsors, bumpers and portals. Predict the flight yourself. After three misses on a level, you can turn on its trajectory guide.')),
        SECTORS.map((sec, k) => {
          const open = sectorOpen(k);
          const done = LEVELS.filter((l) => l.sector === k && stars[l.id] > 0).length;
          return h('section', { class: 'orb-sector' + (open ? '' : ' locked') },
            h('div', { class: 'orb-sector-head' }, h('strong', null, `${k + 1} · ${sec.name}`), h('small', null, open ? `${done}/8 solved` : `Solve ${SECTOR_KEY} in ${SECTORS[k - 1].name} to open`)),
            h('p', { class: 'fine' }, sec.text),
            h('div', { class: 'orb-grid' }, LEVELS.filter((l) => l.sector === k).map((l) => h('button', { type: 'button', class: 'orb-level' + (stars[l.id] ? ' done' : ''), disabled: !open, onclick: () => start(l.id), 'aria-label': `Level ${l.id + 1}, ${l.name}, ${stars[l.id]} stars` },
              h('b', null, String(l.id + 1)), h('small', null, l.name), h('span', { class: 'orb-stars' }, '★'.repeat(stars[l.id]) + '☆'.repeat(3 - stars[l.id]))))));
        }),
        h('div', { class: 'arc-actions' }, btn('Finish session', () => ctx.finish({ score: total() * 100 + sessionStars * 50, level: LEVELS.filter((l) => stars[l.id]).length, completed: sessionSolved > 0, extra: [`${sessionSolved} levels solved this session`, `${total()} of ${LEVELS.length * 3} stars`] }), 'btn primary'))));
  }

  // ---------- level ----------
  const cv = h('canvas', { class: 'orb-canvas', width: 360, height: 480, 'aria-label': 'Orbit Cup level. Drag back anywhere on the canvas to aim.' });
  const c = cv.getContext('2d');
  const sky = localImage('covers/cup', () => { if (L && !dead) draw(); });
  const status = h('p', { class: 'arc-message', role: 'status' });
  const aLab = h('b'), pLab = h('b');
  const aIn = h('input', { type: 'range', step: 1, 'aria-label': 'Angle', oninput: (e) => { angle = Number(e.target.value); draw(); } });
  const pIn = h('input', { type: 'range', step: 5, 'aria-label': 'Power', oninput: (e) => { power = Number(e.target.value); draw(); } });
  const guide = btn('Trajectory guide', () => { if (misses >= 3) { guideOn = !guideOn; draw(); } });
  const fire = btn('Launch', shoot, 'btn primary');
  const switches = h('div',{class:'arc-actions'});
  const nudge = (da, dp) => () => { if (ball) return; const [a0, a1] = O.angleRange(L), [p0, p1] = O.powerRange(L); angle = clamp(angle + da, a0, a1); power = clamp(power + dp, p0, p1); draw(); };

  function start(id) {
    L = LEVELS[id];
    const [a0, a1] = O.angleRange(L), [p0, p1] = O.powerRange(L);
    angle = L.lock ? L.lock.angle : Math.round((a0 + a1) / 2);
    power = L.lock ? L.lock.power : Math.round((p0 + p1) / 2 / 5) * 5;
    choice = (L.slots || []).map(() => 0);
    lastMiss = ''; misses = 0; guideOn = false; drag = null; attempts = 0; ball = null; trail = []; result = null;
    Object.assign(aIn, { min: a0, max: a1 }); Object.assign(pIn, { min: p0, max: p1 });
    const locked = !!L.lock;
    fill(switches,...(L.slots || []).map((sl,k)=>btn('',()=>{
      if(ball)return;
      choice[k]=(choice[k]+1)%sl.opts.length;draw();
    })));
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Levels', home), h('strong', null, `${L.id + 1}. ${L.name}`), h('span', { class: 'arc-gold' }, '★'.repeat(stars[L.id]) || 'New')),
      h('div', { class: 'arc-scroll orb-body' },
        h('p', { class: 'fine orb-tip' }, L.tip),
        h('div', { class: 'orb-stage' }, cv),
        status, switches,
        locked ? h('p', { class: 'fine' }, `Fixed launcher: ${L.lock.angle}° at power ${L.lock.power}. Tap the dashed switch rings to change them.`) : h('div', { class: 'orb-ctl' },
          h('label', { class: 'arc-slider' }, 'Angle', aLab, aIn), h('div', { class: 'orb-fine' }, btn('−1°', nudge(-1, 0), 'btn small'), btn('+1°', nudge(1, 0), 'btn small')),
          h('label', { class: 'arc-slider' }, 'Power', pLab, pIn), h('div', { class: 'orb-fine' }, btn('−5', nudge(0, -5), 'btn small'), btn('+5', nudge(0, 5), 'btn small'))),
        h('div', { class: 'arc-actions' }, fire, guide, btn('Reset', () => { cancelAnimationFrame(raf); ball = null; trail = []; draw(); }))));
    draw();
  }

  // pointer: drag back from the ball to aim (slingshot); tap a switch ring to change it
  const toWorld = (e) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * 360) / r.width, y: ((e.clientY - r.top) * 480) / r.height }; };
  cv.addEventListener('pointerdown', (e) => {
    if (!L || ball) return;
    const p = toWorld(e);
    const k = (L.slots || []).findIndex((sl) => Math.hypot(sl.x - p.x, sl.y - p.y) < 26);
    if (k >= 0) { choice[k] = (choice[k] + 1) % L.slots[k].opts.length; draw(); return; }
    if (L.lock) return;
    drag = p;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || !L || ball) return;
    const p = toWorld(e);
    const dx = drag.x - p.x, dy = drag.y - p.y;
    if (Math.hypot(dx, dy) < 12) return;
    const [a0, a1] = O.angleRange(L), [p0, p1] = O.powerRange(L);
    angle = Math.round(clamp((Math.atan2(-dy, dx) * 180) / Math.PI, a0, a1));
    power = Math.round(clamp(p0 + (Math.hypot(dx, dy) / 160) * (p1 - p0), p0, p1) / 5) * 5;
    draw();
  });
  const endDrag = () => { drag = null; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  function shoot() {
    if (ball?.done && !ball.hit) { ball = null; trail = []; } // relaunch straight after a miss
    if (!L || ball || dead) return;
    attempts++;
    world = O.build(L, choice);
    ball = O.launch(L, angle, power);
    trail = [];
    last = 0; acc = 0; result = null;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function frame(t) {
    if (dead || !ball) return;
    if (last) acc += Math.min(0.05, (t - last) / 1000) * 1.25;
    last = t;
    while (acc >= O.DT && !ball.done) {
      O.step(ball, world);
      acc -= O.DT;
      if (ball.steps % 3 === 0) { trail.push([ball.x, ball.y]); if (trail.length > 60) trail.shift(); }
    }
    draw();
    if (ball.done) return landed();
    raf = requestAnimationFrame(frame);
  }
  function landed() {
    if (!ball.hit) {
      lastMiss = ball.why === 'void' ? 'Hit a hazard. ' : ball.why === 'stall' ? 'Ball stalled. ' : 'Missed. '; misses++; ball = null; trail = []; draw(); return;
    }
    if (ball.hit) {
      const earned = O.rating(L, ball.got.length, attempts);
      const first = !stars[L.id];
      if (earned > stars[L.id]) { sessionStars += earned - stars[L.id]; stars[L.id] = earned; saveStars(); }
      if (first) sessionSolved++;
      result = { earned };
      const next = LEVELS[L.id + 1];
      const nextOpen = next && sectorOpen(next.sector);
      const box = h('div', { class: 'game-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Level solved' },
        h('div', { class: 'go-card' }, h('h2', null, 'In the cup!'), h('p', { class: 'orb-big' }, '★'.repeat(earned) + '☆'.repeat(3 - earned)),
          h('p', { class: 'fine' }, `${attempts} ${attempts === 1 ? 'attempt' : 'attempts'} (par ${L.par}). Stars ${ball.got.length}/${(L.stars || []).length}.${earned < 3 ? ' Collect every star within par for three.' : ''}`),
          h('div', { class: 'go-actions' }, btn('Try again', () => { box.remove(); ball = null; trail = []; draw(); }), nextOpen ? btn('Next level', () => { box.remove(); start(next.id); }, 'btn primary') : btn('Levels', () => { box.remove(); home(); }, 'btn primary'))));
      el.append(box);
      box.querySelector('.btn.primary')?.focus({ preventScroll: true });
    }
    draw();
  }

  // ---------- drawing ----------
  function drawSlot(sl) {
    c.save();
    c.setLineDash([4, 4]); c.strokeStyle = '#e9ddff'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(sl.x, sl.y, 24, 0, 7); c.stroke();
    c.setLineDash([]);
    c.restore();
  }
  function draw() {
    if (!L) return;
    const w = O.build(L, choice);
    const g = c.createLinearGradient(0, 0, 0, 480);
    if (sky.complete && sky.naturalWidth) {
      c.globalAlpha = .24;
      c.drawImage(sky, 0, 0, 360, 480);
      c.globalAlpha = 1;
    }
    if (L.g === 0) { g.addColorStop(0, '#050816'); g.addColorStop(1, '#0d0a24'); } else { g.addColorStop(0, '#0b1f3a'); g.addColorStop(1, '#10282e'); }
    c.fillStyle = g; c.fillRect(0, 0, 360, 480);
    if (sky.complete && sky.naturalWidth) {
      c.globalAlpha = .24;
      c.drawImage(sky, 0, 0, 360, 480);
      c.globalAlpha = 1;
    }
    if (L.g === 0) { c.fillStyle = '#ffffff55'; for (let i = 0; i < 60; i++) c.fillRect((i * 97) % 360, (i * 211) % 480, 1.3, 1.3); }
    else { c.strokeStyle = '#ffffff0d'; c.lineWidth = 1; for (let x = 0; x < 360; x += 30) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 480); c.stroke(); } for (let y = 0; y < 480; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(360, y); c.stroke(); } }
    for (const q of w.wells) {
      const pull = q.m > 0, col = pull ? '255,200,90' : '110,180,255';
      const rg = c.createRadialGradient(q.x, q.y, 2, q.x, q.y, 70);
      rg.addColorStop(0, `rgba(${col},.65)`); rg.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = rg; c.beginPath(); c.arc(q.x, q.y, 70, 0, 7); c.fill();
      c.strokeStyle = `rgba(${col},.5)`; c.lineWidth = 1;
      for (const r of [16, 30, 46]) { c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.stroke(); }
      c.fillStyle = `rgb(${col})`; c.beginPath(); c.arc(q.x, q.y, 6, 0, 7); c.fill();
      c.fillStyle = '#0b1222'; c.font = '700 9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pull ? '+' : '−', q.x, q.y + 0.5);
    }
    for (const [x, y, ww, hh] of w.voids) {
      c.fillStyle = '#5a1422'; c.fillRect(x, y, ww, hh);
      c.strokeStyle = '#ff5d73'; c.lineWidth = 1.5; c.strokeRect(x + 0.75, y + 0.75, ww - 1.5, hh - 1.5);
      c.save(); c.beginPath(); c.rect(x, y, ww, hh); c.clip(); c.strokeStyle = '#ff5d7355';
      for (let k = -hh; k < ww; k += 8) { c.beginPath(); c.moveTo(x + k, y + hh); c.lineTo(x + k + hh, y); c.stroke(); }
      c.restore();
    }
    for (const p of w.portals) for (const [q, col] of [[p.a, '#c77dff'], [p.b, '#ff9df5']]) {
      c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, O.PORTAL_R, 0, 7); c.stroke();
      c.fillStyle = col + '33'; c.fill();
    }
    (L.slots || []).forEach(drawSlot);
    c.lineCap = 'round';
    for (const [x1, y1, x2, y2] of w.walls) { c.strokeStyle = '#7ff3ff'; c.lineWidth = 4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    for (const [k, sl] of (L.slots || []).entries()) {
      const o = sl.opts[choice[k]];
      if (o === 'none') { c.textBaseline = 'alphabetic'; c.fillStyle = '#e9ddff99'; c.font = '600 9px system-ui'; c.textAlign = 'center'; c.fillText('tap', sl.x, sl.y + 3); }
    }
    w.stars.forEach((st, i) => {
      const got = ball && ball.got.includes(i);
      c.fillStyle = got ? '#ffffff33' : '#ffe27a';
      c.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 4.5 : 10, a = -Math.PI / 2 + (k * Math.PI) / 5; c.lineTo(st.x + r * Math.cos(a), st.y + r * Math.sin(a)); }
      c.closePath(); c.fill();
    });
    if (L.cup) {
      const { x, y, w: cw } = L.cup;
      c.fillStyle = '#71e9be22'; c.fillRect(x - cw / 2 + 4, y, cw - 8, 30);
      c.strokeStyle = '#71e9be'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - cw / 2, y); c.lineTo(x - cw / 2 + 6, y + 30); c.lineTo(x + cw / 2 - 6, y + 30); c.lineTo(x + cw / 2, y); c.stroke();
    }
    if (L.dock) {
      const { x, y, r } = L.dock;
      c.strokeStyle = '#71e9be'; c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#71e9be22'; c.fill();
    }
    if (L.need && w.stars.length) { c.fillStyle = '#ffe27acc'; c.font = '600 10px system-ui'; c.textAlign = 'left'; c.fillText('Collect every star first', 8, 14); }
    const f = L.from || { x: 40, y: 430 };
    if (!ball) {
      const a = (angle * Math.PI) / 180, len = 20 + (power / O.powerRange(L)[1]) * 36;
      c.strokeStyle = '#ffd28a'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + len * Math.cos(a), f.y - len * Math.sin(a)); c.stroke();
      if(guideOn){
        const extent = 8;
        const path = O.fly(L, angle, power, choice, 5).pts.slice(0, extent);
        c.fillStyle = '#d6f0ffaa';
        path.forEach(([x, y], k) => { if(Math.hypot(x-f.x,y-f.y)>92)return; c.globalAlpha = 1 - k / (extent + 4); c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); });
        c.globalAlpha = 1;
      }
    }
    if (trail.length) { c.strokeStyle = '#ffc86a77'; c.lineWidth = 2; c.beginPath(); trail.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    const b = ball || f;
    c.fillStyle = '#ffc86a'; c.shadowColor = '#ffb13d'; c.shadowBlur = 12; c.beginPath(); c.arc(b.x, b.y, O.BALL_R, 0, 7); c.fill(); c.shadowBlur = 0;
    aLab.textContent = angle + '°'; pLab.textContent = String(power);
    aIn.value = String(angle); pIn.value = String(power);
    const slotText = (L.slots || []).map((sl, k) => O.SLOT_NAMES[sl.opts[choice[k]]]).join(' · ');
    Array.from(switches.children).forEach((button,k)=>{
      button.textContent = 'Switch '+(k+1)+' · '+O.SLOT_NAMES[L.slots[k].opts[choice[k]]];
      button.disabled=!!ball;
    });
    status.textContent = ball ? 'In flight…' : lastMiss + 'Attempts '+attempts+' · par '+L.par+(slotText?' · '+slotText:'');
    guide.disabled = misses < 3 || !!ball;
    guide.textContent = misses < 3 ? `Guide after 3 misses (${misses}/3)` : guideOn ? "Hide trajectory" : "Show trajectory";
    guide.setAttribute("aria-pressed", String(guideOn));
    fire.disabled = !!ball && !ball.done;
    aIn.disabled = pIn.disabled = !!ball && !ball.done;
    fire.textContent = ball?.done && !ball.hit ? 'Launch again' : 'Launch';
    if (ball?.done && !ball.hit) fire.disabled = false;
  }

  home();
  return {
    destroy() { dead = true; cancelAnimationFrame(raf); },
    pause() { if (ball && !ball.done) { cancelAnimationFrame(raf); ball = null; trail = []; attempts = Math.max(0, attempts - 1); draw(); } },
    onBack() { if (L) { home(); return true; } return false; },
  };
}
