import { localImage, stamp } from './painted-art.js';
// Gloop Ranch UI: canvas world, floating joystick, hold-to-vacuum, shoot, slot bar, context actions and menus.
// Rules live in ranch-core.js. Touch design: a joystick appears wherever the left thumb lands (left half of the
// screen); the right thumb holds Vac or taps Shoot; the tank slots sit at the bottom like a hotbar.
import { h, fill, haptic } from '../ui.js';
import { store } from '../store.js';
import * as R from './ranch-core.js';

const SAVE = 'ranch';
const btn = (label, onclick, cls = 'btn', disabled = false, extra = {}) => h('button', { type: 'button', class: cls, onclick, disabled, ...extra }, label);

export function mount(root, ctx) {
  let s = R.restore(store.loadGame(SAVE));
  let view = 'home', raf = 0, last = 0, acc = 0, saveT = 0, uiT = 0, dead = false, sheet = null, startEarned = s ? s.stats.earned : 0;
  const props = localImage('ranchprops');
  let meadow;
  const grass = localImage('terrain/meadow', () => { meadow = g2.createPattern(grass, 'repeat'); });
  const input = { mx: 0, my: 0, vac: false, keys: new Set() };
  const el = h('div', { class: 'arc-screen ranch' });
  root.append(el);
  const save = () => { if (s && !s.over) store.saveGame(SAVE, R.snapshot(s)); };

  // ---------- home ----------
  function home() {
    stop();
    view = 'home';
    const choose = (mode) => {
      if (s && !s.over && !window.confirm('Start over? Your current ranch will be replaced.')) return;
      s = R.create({ mode });
      startEarned = 0;
      save();
      play();
    };
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Back', ctx.exit), h('strong', null, 'Gloop Ranch'), h('span', null, '')),
      h('div', { class: 'arc-scroll' },
        h('div', { class: 'relic-hero ranch-hero' }, h('div', { class: 'relic-kicker' }, 'CREATURE RANCH'), h('h1', null, 'Gloop Ranch'),
          h('p', null, 'Vacuum up bouncy gloops, build pens, gardens and coops, feed your herd and sell the gems they make. Watch the market, breed hybrids for double gems, and keep the Murk away.')),
        s && !s.over ? h('div', { class: 'rb-resume' }, h('div', null, h('strong', null, `Day ${s.day} · ${s.coins.toLocaleString()} coins`), h('small', null, `${{ ranch: 'Ranch', casual: 'Casual', rush: 'Rush' }[s.mode]} mode · ${s.zones.ranch.gloops.length} gloops at home`)), btn('Continue', play, 'btn primary')) : null,
        h('h2', null, s && !s.over ? 'New ranch' : 'Choose a mode'),
        h('div', { class: 'ranch-modes' },
          modeCard('Ranch', 'The full game. Hybrids that eat a third kind of gem turn into Murk.', () => choose('ranch')),
          modeCard('Casual', 'No Murk. Hybrids never eat gems. Relaxed ranching.', () => choose('casual')),
          modeCard('Rush', `Five days, fixed prices. Earn as much as you can.`, () => choose('rush'))),
        h('h2', null, 'Controls'),
        h('ul', { class: 'dom-rules' },
          h('li', null, h('strong', null, 'Move: '), 'put your left thumb down anywhere on the left half and slide.'),
          h('li', null, h('strong', null, 'Vac: '), 'hold to suck up gloops, food and gems in front of you. Stand still and it turns to the nearest one.'),
          h('li', null, h('strong', null, 'Shoot: '), 'fires the selected tank slot. Tap a slot at the bottom to choose it.'),
          h('li', null, h('strong', null, 'Action button: '), 'appears near the Exchange, Shop, plots and gates.'),
          h('li', null, 'Keyboard: WASD or arrows, Space = vac, F = shoot, 1-6 = slot, E = action.')),
        h('p', { class: 'fine' }, 'Your ranch saves itself every few seconds and when you leave.')));
  }
  const modeCard = (title, text, onclick) => h('button', { type: 'button', class: 'ranch-mode', onclick }, h('strong', null, title), h('small', null, text));

  // ---------- play ----------
  const cv = h('canvas', { class: 'ranch-canvas', 'aria-label': 'Ranch view' });
  const g2 = cv.getContext('2d');
  const hudCoins = h('b'), hudDay = h('span'), hudGoal = h('button', { type: 'button', class: 'ranch-goal', onclick: () => openLog() });
  const hud = h('div', { class: 'ranch-hud' }, h('div', { class: 'ranch-top' }, btn('❚❚', () => openPause(), 'ranch-icon', false, { 'aria-label': 'Menu' }), h('span', { class: 'ranch-coins' }, '🪙 ', hudCoins), hudDay), hudGoal);
  const toastEl = h('div', { class: 'ranch-toast', role: 'status', 'aria-live': 'polite' });
  const stickBase = h('div', { class: 'ranch-stick hidden' }, h('i'));
  const stickZone = h('div', { class: 'ranch-stickzone', 'aria-hidden': 'true' });
  const vacBtn = h('button', { type: 'button', class: 'ranch-vac', 'aria-label': 'Vacuum (hold)' }, 'VAC');
  const shootBtn = h('button', { type: 'button', class: 'ranch-shoot', 'aria-label': 'Shoot selected slot' }, 'SHOOT');
  const actBtn = h('button', { type: 'button', class: 'ranch-act hidden' });
  const slotBar = h('div', { class: 'ranch-slots', role: 'toolbar', 'aria-label': 'Tank slots' });
  const stage = h('div', { class: 'ranch-stage' }, cv, stickZone, stickBase, hud, toastEl, actBtn, h('div', { class: 'ranch-pad' }, shootBtn, vacBtn), slotBar);
  let toastTimer = 0;
  const toast = (t) => { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600); };

  // joystick: appears where the thumb lands
  let stickId = null, sx = 0, sy = 0;
  const STICK = 46;
  stickZone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    const r = stage.getBoundingClientRect();
    sx = e.clientX - r.left; sy = e.clientY - r.top;
    stickBase.style.setProperty('left', sx + 'px'); stickBase.style.setProperty('top', sy + 'px');
    stickBase.classList.remove('hidden');
    stickZone.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const r = stage.getBoundingClientRect();
    let dx = e.clientX - r.left - sx, dy = e.clientY - r.top - sy;
    const d = Math.hypot(dx, dy);
    if (d > STICK) { dx = (dx / d) * STICK; dy = (dy / d) * STICK; }
    const k = d < 6 ? 0 : 1; // small dead zone
    input.mx = (dx / STICK) * k; input.my = (dy / STICK) * k;
    stickBase.firstChild.style.setProperty('transform', `translate(${dx}px, ${dy}px)`);
  });
  const stickUp = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null; input.mx = 0; input.my = 0;
    stickBase.classList.add('hidden');
    stickBase.firstChild.style.removeProperty('transform');
  };
  stickZone.addEventListener('pointerup', stickUp);
  stickZone.addEventListener('pointercancel', stickUp);
  // vac: hold
  const vacOn = (e) => { input.vac = true; vacBtn.classList.add('on'); e.preventDefault(); vacBtn.setPointerCapture?.(e.pointerId); };
  const vacOff = () => { input.vac = false; vacBtn.classList.remove('on'); };
  vacBtn.addEventListener('pointerdown', vacOn);
  vacBtn.addEventListener('pointerup', vacOff);
  vacBtn.addEventListener('pointercancel', vacOff);
  // shoot: tap, or hold to keep firing
  let shootRep = 0;
  const fire = () => { if (s && R.shoot(s)) { haptic(6); paintSlots(); } };
  shootBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); clearInterval(shootRep); shootRep = setInterval(fire, 190); });
  const shootOff = () => clearInterval(shootRep);
  shootBtn.addEventListener('pointerup', shootOff);
  shootBtn.addEventListener('pointercancel', shootOff);
  shootBtn.addEventListener('pointerleave', shootOff);
  actBtn.addEventListener('click', () => doAction());

  function paintSlots() {
    if (!s) return;
    fill(slotBar, s.tank.map((x, i) => h('button', { type: 'button', class: 'ranch-slot' + (i === s.sel ? ' sel' : ''), 'aria-pressed': i === s.sel ? 'true' : 'false', 'aria-label': x ? `${R.itemName(x)} ×${x.n}` : `Empty slot ${i + 1}`, onclick: () => { R.select(s, i); paintSlots(); } },
      x ? h('i', { class: 'ranch-dot ' + x.t, style: { '--c': colorOf(x) } }) : h('span', { class: 'ranch-slot-ic empty' }, '·'),
      x ? h('small', null, `${shortName(x)} ${x.n}`) : h('small', null, ''))));
  }
  const shortName = (x) => (x.t === 'gem' ? R.GLOOPS[x.sub].name + '◆' : x.t === 'gloop' ? R.GLOOPS[x.sub].name : x.t === 'water' ? 'Water' : R.FOODS[x.sub].name);
  const colorOf = (x) => (x.t === 'gem' || x.t === 'gloop' ? R.GLOOPS[x.sub].color : x.t === 'water' ? '#6fc3ff' : R.FOODS[x.sub].color);

  // context action
  function context() {
    if (!s) return null;
    const gate = R.gateAt(s);
    if (gate) {
      const name = R.ZONES[gate.to].name;
      if (gate.to === 'ranch' || s.unlocked[gate.to]) return { label: `Go to ${name}`, run: () => { R.travel(s, gate); save(); toast(name); } };
      if (s.mode === 'rush' && gate.to === 'grotto') return { label: `${name} is closed in Rush`, run: () => {} };
      return { label: `Open ${name} · ${R.UNLOCK[gate.to].toLocaleString()}🪙`, run: () => { if (R.unlockZone(s, gate.to)) { toast(`${name} opened!`); save(); } else toast(`Need ${R.UNLOCK[gate.to].toLocaleString()} coins.`); } };
    }
    if (s.zone !== 'ranch') return null;
    const Z = R.ZONES.ranch;
    if (R.near(s, Z.exchange, Z.exchange.r)) return { label: s.tank.some((x) => x?.t === 'gem') ? 'Sell all gems' : 'Market prices', run: () => { const c = R.sellAll(s); if (c) { toast(`Sold for ${c} coins`); haptic(20); save(); } else openSheet('market'); } };
    if (R.near(s, Z.shop, Z.shop.r)) return { label: 'Shop', run: () => openSheet('shop') };
    if (R.near(s, Z.well, Z.well.r)) return { label: 'Hold Vac to draw water', run: () => toast('Water dissolves Murk. Vacuum the well to fill a slot.') };
    const i = R.plotAt(s);
    if (i >= 0) {
      const p = s.plots[i];
      if (!p.type) return { label: 'Build here', run: () => openSheet('build', i) };
      const stash = Object.values(p.stash || {}).reduce((a, b) => a + b, 0);
      if (stash) return { label: `Collect ${stash} gems`, run: () => { const n = R.collect(s, i); toast(n ? `Collected ${n} gems` : 'Your tank is full'); paintSlots(); save(); } };
      return { label: `${R.BUILD[p.type].name} options`, run: () => openSheet('plot', i) };
    }
    return null;
  }
  let action = null;
  function doAction() { if (action) { action.run(); paintSlots(); uiTick(true); } }

  function uiTick(force = false) {
    if (!s) return;
    hudCoins.textContent = s.coins.toLocaleString();
    const tod = R.timeOfDay(s), hrs = Math.floor((6 + tod * 24) % 24), mins = Math.floor(((tod * 24) % 1) * 60 / 15) * 15;
    hudDay.textContent = `Day ${s.day}${s.mode === 'rush' ? `/${R.RUSH_DAYS}` : ''} · ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} · ${R.ZONES[s.zone].name}`;
    const G = R.GOALS[s.goal];
    hudGoal.textContent = G ? `Goal: ${G.text} (+${G.reward})` : 'All goals done. Grow the biggest ranch you can!';
    const a = context();
    if (force || a?.label !== action?.label) {
      action = a;
      actBtn.classList.toggle('hidden', !a);
      actBtn.textContent = a ? a.label : '';
    }
    for (const e of s.events.splice(0)) {
      if (e.type === 'goal') { toast(`Goal complete! +${e.reward} coins`); haptic(30); }
      if (e.type === 'day') toast(s.mode === 'rush' ? `Day ${e.day} of ${R.RUSH_DAYS}` : `Day ${e.day}: new market prices`);
    }
    const lastLog = s.log.at(-1);
    if (lastLog && lastLog !== uiTick.seen) { if (uiTick.seen) toast(lastLog.t); uiTick.seen = lastLog; }
  }

  // ---------- sheets ----------
  function openSheet(kind, i) {
    sheet = h('div', { class: 'game-overlay', role: 'dialog', 'aria-modal': 'true' });
    const close = () => { sheet?.remove(); sheet = null; uiTick(true); };
    let body;
    if (kind === 'build') {
      body = [h('h2', null, 'Build on this plot'), h('div', { class: 'ranch-list' }, Object.entries(R.BUILD).map(([k, b]) => h('button', { type: 'button', class: 'ranch-row', disabled: s.coins < b.cost, onclick: () => { if (R.build(s, i, k)) { toast(`${b.name} built`); save(); close(); } } }, h('strong', null, b.name), h('small', null, b.text), h('em', null, `${b.cost}🪙`))))];
    } else if (kind === 'plot') {
      const p = s.plots[i];
      const extra = p.type === 'garden' ? (p.crop ? `Growing ${R.FOODS[p.crop].name}.` : 'Empty: shoot a fruit or vegetable in to plant it.') : p.type === 'pen' ? `${s.zones.ranch.gloops.filter((g) => g.pen === i).length} gloops inside.${p.up.feeder ? ` Feeder holds ${p.feed.length}/20.` : ''}` : 'Hens appear here over time.';
      body = [h('h2', null, R.BUILD[p.type].name), h('p', { class: 'fine' }, extra),
        h('div', { class: 'ranch-list' }, (R.PLOT_UP[p.type] || []).map((u) => h('button', { type: 'button', class: 'ranch-row', disabled: !!p.up[u.id] || s.coins < u.cost, onclick: () => { if (R.upgradePlot(s, i, u.id)) { toast(`${u.name} added`); save(); close(); } } }, h('strong', null, u.name), h('small', null, u.text), h('em', null, p.up[u.id] ? 'Owned' : `${u.cost}🪙`)))),
        btn(`Clear plot (refund ${Math.floor(R.BUILD[p.type].cost / 2)}🪙)`, () => { if (window.confirm('Clear this plot? Gloops inside are released.')) { R.demolish(s, i); save(); close(); } }, 'btn danger')];
    } else if (kind === 'shop') {
      body = [h('h2', null, 'Ranch shop'), h('div', { class: 'ranch-list' }, R.SHOP.map((x) => h('button', { type: 'button', class: 'ranch-row', disabled: !!s.up[x.id] || (x.need && !s.up[x.need]) || s.coins < x.cost, onclick: () => { if (R.buy(s, x.id)) { toast(`Bought: ${x.name}`); paintSlots(); save(); close(); } } }, h('strong', null, x.name), h('small', null, x.need && !s.up[x.need] ? 'Buy the previous upgrade first' : ''), h('em', null, s.up[x.id] ? 'Owned' : `${x.cost}🪙`))))];
    } else if (kind === 'market') {
      body = [h('h2', null, 'Gem Exchange'), h('p', { class: 'fine' }, s.mode === 'rush' ? 'Rush mode: prices are fixed.' : 'Prices change each day. Selling lots of one kind lowers its price until the market recovers overnight. Shoot gems onto the pad or tap Sell.'),
        h('div', { class: 'ranch-prices' }, R.KINDS.map((k) => h('div', null, h('span', { style: { color: R.GLOOPS[k].color } }, '◆ ' + R.GLOOPS[k].name), h('b', null, `${R.priceOf(s, k)}🪙`), h('small', null, s.market.sat[k] > 0.05 ? `−${Math.round(s.market.sat[k] * 50)}% flooded` : ''))))];
    } else if (kind === 'log') {
      body = [h('h2', null, 'Ranch notes'), h('ol', { class: 'ranch-log' }, s.log.slice().reverse().map((l) => h('li', null, `Day ${l.day}: ${l.t}`))),
        h('h2', null, 'Goals'), h('ol', { class: 'ranch-goals' }, R.GOALS.map((G, k) => h('li', { class: k < s.goal ? 'done' : k === s.goal ? 'now' : '' }, `${G.text} (+${G.reward})`)))];
    }
    sheet.append(h('div', { class: 'go-card ranch-sheet' }, body, h('div', { class: 'go-actions' }, btn('Close', close, 'btn primary'))));
    el.append(sheet);
    sheet.querySelector('.btn.primary')?.focus({ preventScroll: true });
  }
  const openLog = () => openSheet('log');
  function openPause() {
    if (sheet) return;
    save();
    sheet = h('div', { class: 'game-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' },
      h('div', { class: 'go-card' }, h('h2', null, 'Paused'), h('p', { class: 'fine' }, 'Your ranch is saved.'),
        h('div', { class: 'go-actions col' },
          btn('Resume', () => { sheet.remove(); sheet = null; }, 'btn primary'),
          s.tank[s.sel] ? btn(`Empty slot: drop all ${R.itemName(s.tank[s.sel])}`, () => { R.dump(s); paintSlots(); sheet.remove(); sheet = null; }) : null,
          btn('Finish session', () => { save(); finish(); }),
          btn('Save and leave', () => { save(); ctx.exit(); }))));
    el.append(sheet);
  }
  function finish() {
    stop();
    const earned = Math.max(0, s.stats.earned - startEarned);
    ctx.finish({ score: s.mode === 'rush' ? s.stats.earned : earned, level: s.day, completed: true,
      extra: [`${{ ranch: 'Ranch', casual: 'Casual', rush: 'Rush' }[s.mode]} mode, day ${s.day}`, `Coins earned this session: ${earned.toLocaleString()}`, `${s.zones.ranch.gloops.length} gloops on the ranch · ${s.stats.sold} gems sold in total`] });
  }

  // ---------- loop ----------
  function play() {
    view = 'play';
    fill(el, stage);
    resize();
    paintSlots();
    uiTick(true);
    last = 0; acc = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; input.vac = false; clearInterval(shootRep); }
  function frame(t) {
    if (dead || view !== 'play') return;
    if (last) acc += Math.min(0.1, (t - last) / 1000);
    last = t;
    if (!sheet) {
      // keyboard
      const k = input.keys;
      const kx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
      const ky = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
      let mx = input.mx || kx, my = input.my || ky;
      const vac = input.vac || k.has(' ');
      // standing still with the vac on: turn to the nearest thing it can pull
      if (vac && Math.hypot(mx, my) < 0.2) {
        const Z = s.zones[s.zone];
        let best = null, bd = R.vacRange(s) ** 2 * 1.4;
        for (const o of [...Z.items, ...Z.gloops.filter((g) => !g.murk && !g.k2)]) { const d = (o.x - s.player.x) ** 2 + (o.y - s.player.y) ** 2; if (d < bd) { bd = d; best = o; } }
        if (best) { const d = Math.sqrt(bd) || 1; s.player.fx = (best.x - s.player.x) / d; s.player.fy = (best.y - s.player.y) / d; }
      }
      R.control(s, mx, my, vac);
      while (acc >= R.DT) { R.step(s); acc -= R.DT; }
      if (s.over) { save(); store.clearGame(SAVE); return finish(); }
      saveT += 1 / 60; uiT += 1 / 60;
      if (saveT > 5) { saveT = 0; save(); }
      if (uiT > 0.2) { uiT = 0; uiTick(); paintSlotsIfChanged(); }
    } else acc = 0;
    draw();
    raf = requestAnimationFrame(frame);
  }
  let slotSig = '';
  function paintSlotsIfChanged() { const sig = JSON.stringify(s.tank) + s.sel; if (sig !== slotSig) { slotSig = sig; paintSlots(); } }

  // ---------- drawing ----------
  let W = 360, H = 600, dpr = 1, scale = 1;
  function resize() {
    const r = stage.getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(300, r.height);
    dpr = ctx.dpr();
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.setProperty('width', W + 'px'); cv.style.setProperty('height', H + 'px');
    scale = Math.max(0.8, Math.min(1.5, W / 400));
  }
  const ro = new ResizeObserver(() => { if (view === 'play') resize(); });
  ro.observe(el);
  function blob(x, y, r, col, t, k2col, murk) {
    const sq = 1 + Math.sin(t) * 0.07;
    g2.save();
    g2.translate(x, y);
    g2.fillStyle = 'rgba(0,0,0,.22)'; g2.beginPath(); g2.ellipse(0, r * 0.85, r * 0.9, r * 0.3, 0, 0, 7); g2.fill();
    g2.scale(1 / sq, sq);
    g2.fillStyle = murk ? '#2b1838' : col;
    g2.beginPath(); g2.ellipse(0, 0, r, r * 0.92, 0, 0, 7); g2.fill();
    g2.strokeStyle = '#29312e'; g2.lineWidth = 1.2; g2.stroke();
    if (k2col && !murk) { g2.save(); g2.beginPath(); g2.ellipse(0, 0, r, r * 0.92, 0, 0, 7); g2.clip(); g2.fillStyle = k2col; g2.fillRect(-r, -r, r * 2, r * 0.85); g2.restore(); }
    if (murk) { g2.strokeStyle = '#a24cff'; g2.lineWidth = 1.5; g2.beginPath(); g2.arc(-r * 0.3, r * 0.1, r * 0.35, 0, 5); g2.stroke(); g2.beginPath(); g2.arc(r * 0.35, -r * 0.2, r * 0.25, 1, 6); g2.stroke(); }
    g2.fillStyle = 'rgba(255,255,255,.35)'; g2.beginPath(); g2.ellipse(-r * 0.35, -r * 0.45, r * 0.28, r * 0.16, -0.5, 0, 7); g2.fill();
    g2.fillStyle = murk ? '#ff5d73' : '#1b1426';
    g2.beginPath(); g2.arc(-r * 0.32, -r * 0.05, r * 0.13, 0, 7); g2.arc(r * 0.32, -r * 0.05, r * 0.13, 0, 7); g2.fill();
    g2.strokeStyle = murk ? '#ff5d73' : '#1b1426'; g2.lineWidth = 1.4; g2.beginPath();
    if (murk) { g2.moveTo(-r * 0.25, r * 0.38); g2.lineTo(r * 0.25, r * 0.3); } else g2.arc(0, r * 0.2, r * 0.2, 0.2, Math.PI - 0.2);
    g2.stroke();
    g2.restore();
  }
  function draw() {
    if (!s) return;
    const Z = R.ZONES[s.zone], St = s.zones[s.zone], p = s.player, now = performance.now() / 1000;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    // zoom so the zone always fills the screen (no empty bands), at least 400 world units across
    const sc = Math.max(scale, H / Z.h, W / Z.w);
    const vw = W / sc, vh = H / sc;
    const camX = Math.max(0, Math.min(Z.w - vw, p.x - vw / 2)), camY = Math.max(0, Math.min(Z.h - vh, p.y - vh / 2 + 40));
    g2.fillStyle = '#0b1020'; g2.fillRect(0, 0, W, H);
    g2.setTransform(dpr * sc, 0, 0, dpr * sc, -camX * dpr * sc, -camY * dpr * sc);
    // ground
    g2.fillStyle = Z.ground; g2.fillRect(0, 0, Z.w, Z.h);
    if (meadow) {
      g2.globalAlpha = s.zone === 'ranch' || s.zone === 'meadow' ? .83 : .2;
      g2.fillStyle = meadow;
      g2.fillRect(camX, camY, vw, vh);
      g2.globalAlpha = 1;
    }
    g2.strokeStyle = 'rgba(0,0,0,.35)'; g2.lineWidth = 6; g2.strokeRect(3, 3, Z.w - 6, Z.h - 6);
    // gates
    for (const gt of Z.gates || []) {
      const open = gt.to === 'ranch' || s.unlocked[gt.to];
      g2.fillStyle = open ? 'rgba(255,240,160,.35)' : 'rgba(40,40,60,.6)'; g2.fillRect(gt.x, gt.y, gt.w, gt.h);
      g2.fillStyle = '#fff'; g2.font = '700 11px system-ui'; g2.textAlign = 'center';
      const label = (open ? '' : '🔒 ') + R.ZONES[gt.to].name;
      g2.fillText(label, Math.min(Z.w - 50, Math.max(50, gt.x + gt.w / 2)), gt.y < 10 ? gt.y + gt.h + 14 : gt.y > Z.h - 40 ? gt.y - 6 : gt.y + gt.h / 2 + 4);
    }
    if (s.zone === 'ranch') {
      R.ZONES.ranch.plots.forEach((r, i) => {
        const pl = s.plots[i];
        if (!pl.type) { g2.setLineDash([6, 6]); g2.strokeStyle = 'rgba(255,255,255,.45)'; g2.lineWidth = 2; g2.strokeRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8); g2.setLineDash([]); g2.fillStyle = 'rgba(255,255,255,.55)'; g2.font = '700 22px system-ui'; g2.textAlign = 'center'; g2.fillText('+', r.x + r.w / 2, r.y + r.h / 2 + 8); return; }
        if (pl.type === 'pen') {
          g2.fillStyle = 'rgba(120,180,90,.25)'; g2.fillRect(r.x, r.y, r.w, r.h);
          g2.strokeStyle = pl.up.walls ? '#d9e2ff' : '#8b5a2b'; g2.lineWidth = pl.up.walls ? 6 : 4; g2.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
          if (pl.up.collector) { g2.fillStyle = '#ffd76a'; g2.fillRect(r.x + r.w - 22, r.y + 6, 16, 12); }
          if (pl.up.feeder) { g2.fillStyle = '#9fd36b'; g2.fillRect(r.x + 6, r.y + 6, 16, 12); }
        } else if (pl.type === 'garden') {
          g2.fillStyle = '#6b4423'; g2.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
          g2.strokeStyle = '#4e2f16'; g2.lineWidth = 2;
          for (let k = 1; k < 5; k++) { g2.beginPath(); g2.moveTo(r.x + 8, r.y + k * r.h / 5); g2.lineTo(r.x + r.w - 8, r.y + k * r.h / 5); g2.stroke(); }
          if (pl.crop) { g2.fillStyle = R.FOODS[pl.crop].color; for (let k = 0; k < 8; k++) { g2.beginPath(); g2.arc(r.x + 18 + (k % 4) * (r.w - 36) / 3, r.y + r.h / 3 + Math.floor(k / 4) * r.h / 3, 4, 0, 7); g2.fill(); } }
        } else if (pl.type === 'coop') {
          g2.fillStyle = 'rgba(220,190,120,.25)'; g2.fillRect(r.x, r.y, r.w, r.h);
          g2.fillStyle = '#b5532f'; g2.beginPath(); g2.moveTo(r.x + 20, r.y + 40); g2.lineTo(r.x + 50, r.y + 14); g2.lineTo(r.x + 80, r.y + 40); g2.fill();
          g2.fillStyle = '#e8c88f'; g2.fillRect(r.x + 26, r.y + 40, 48, 30);
          g2.strokeStyle = '#d9c39a'; g2.lineWidth = 2; g2.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
        }
      });
      const X = R.ZONES.ranch;
      g2.fillStyle = '#ffd76a'; g2.beginPath(); g2.arc(X.exchange.x, X.exchange.y, X.exchange.r, 0, 7); g2.fill();
      g2.fillStyle = '#8a5a00'; g2.font = '800 22px system-ui'; g2.textAlign = 'center'; g2.fillText('◆', X.exchange.x, X.exchange.y + 8);
      g2.fillStyle = '#fff'; g2.font = '700 10px system-ui'; g2.fillText('EXCHANGE', X.exchange.x, X.exchange.y - X.exchange.r - 6);
      g2.fillStyle = '#7b6bff'; g2.fillRect(X.shop.x - 22, X.shop.y - 16, 44, 32); g2.fillStyle = '#fff'; g2.fillText('SHOP', X.shop.x, X.shop.y + 4);
      g2.fillStyle = '#7a8597'; g2.beginPath(); g2.arc(X.well.x, X.well.y, X.well.r, 0, 7); g2.fill(); g2.fillStyle = '#3aa0ff'; g2.beginPath(); g2.arc(X.well.x, X.well.y, X.well.r - 6, 0, 7); g2.fill();
      stamp(g2, props, 4, X.well.x - 24, X.well.y - 32, 48);
      stamp(g2, props, 5, X.shop.x - 36, X.shop.y - 52, 72);
      g2.fillStyle = '#fff'; g2.fillText('WELL', X.well.x, X.well.y + X.well.r + 14);
    }
    for (const src of Z.sources || []) { g2.fillStyle = '#2d5a2a'; g2.beginPath(); g2.arc(src.x, src.y, 16, 0, 7); g2.fill(); g2.fillStyle = R.FOODS[src.food].color; for (let k = 0; k < 4; k++) { g2.beginPath(); g2.arc(src.x + Math.cos(k * 1.6) * 8, src.y + Math.sin(k * 1.6) * 8, 3, 0, 7); g2.fill(); } }
    for (const o of Z.obstacles) {
      const size = o.r * 2.45;
      const sprite = o.kind === 'tree' ? 0 : o.kind === 'rock' ? 1 : 2;
      if (stamp(g2, props, sprite, o.x - size / 2, o.y - size * .56, size)) continue;
      if (o.kind === 'tree') { g2.fillStyle = '#1f4d24'; g2.beginPath(); g2.arc(o.x, o.y, o.r, 0, 7); g2.fill(); g2.fillStyle = '#2f6b33'; g2.beginPath(); g2.arc(o.x - o.r * 0.25, o.y - o.r * 0.25, o.r * 0.6, 0, 7); g2.fill(); }
      else if (o.kind === 'rock') { g2.fillStyle = '#7d5a3c'; g2.beginPath(); g2.arc(o.x, o.y, o.r, 0, 7); g2.fill(); g2.fillStyle = '#9b7552'; g2.beginPath(); g2.arc(o.x - o.r * 0.3, o.y - o.r * 0.3, o.r * 0.45, 0, 7); g2.fill(); }
      else { g2.fillStyle = '#5ef0d6aa'; g2.beginPath(); for (let k = 0; k < 6; k++) g2.lineTo(o.x + Math.cos(k * 1.047) * o.r, o.y + Math.sin(k * 1.047) * o.r * 1.2); g2.fill(); }
    }
    for (const it of St.items) {
      if (it.t === 'gem') { const c = R.GLOOPS[it.sub].color; g2.fillStyle = c; g2.beginPath(); g2.moveTo(it.x, it.y - 8); g2.lineTo(it.x + 6, it.y); g2.lineTo(it.x, it.y + 8); g2.lineTo(it.x - 6, it.y); g2.fill(); g2.strokeStyle = '#fff8'; g2.lineWidth = 1; g2.stroke(); }
      else if (it.t === 'water') { g2.fillStyle = '#6fc3ff'; g2.beginPath(); g2.arc(it.x, it.y, 6, 0, 7); g2.fill(); }
      else if (it.sub === 'hen') { g2.fillStyle = '#f4efe6'; g2.beginPath(); g2.ellipse(it.x, it.y, 8, 6, 0, 0, 7); g2.fill(); g2.fillStyle = '#e63946'; g2.beginPath(); g2.arc(it.x + 5, it.y - 6, 2.5, 0, 7); g2.fill(); }
      else { g2.fillStyle = R.FOODS[it.sub].color; g2.beginPath(); g2.arc(it.x, it.y, 7, 0, 7); g2.fill(); g2.fillStyle = '#2f7a2f'; g2.fillRect(it.x - 1, it.y - 10, 2, 4); }
    }
    for (const g of St.gloops) blob(g.x, g.y, g.k2 ? 17 : 13, R.GLOOPS[g.k].color, now * 4 + g.id, g.k2 ? R.GLOOPS[g.k2].color : null, g.murk);
    // player and vac cone
    if (s.player.vac) {
      const a = Math.atan2(p.fy, p.fx), rr = R.vacRange(s);
      g2.fillStyle = 'rgba(200,240,255,.16)'; g2.beginPath(); g2.moveTo(p.x, p.y); g2.arc(p.x, p.y, rr, a - 0.7, a + 0.7); g2.closePath(); g2.fill();
    }
    g2.fillStyle = 'rgba(0,0,0,.25)'; g2.beginPath(); g2.ellipse(p.x, p.y + 12, 12, 4, 0, 0, 7); g2.fill();
    g2.fillStyle = '#ffd28a'; g2.beginPath(); g2.arc(p.x - p.fx * 7, p.y - p.fy * 7, 8, 0, 7); g2.fill();
    g2.fillStyle = '#3cc7b4'; g2.beginPath(); g2.arc(p.x, p.y, 11, 0, 7); g2.fill();
    g2.strokeStyle = '#e8f6ff'; g2.lineWidth = 4; g2.lineCap = 'round'; g2.beginPath(); g2.moveTo(p.x, p.y); g2.lineTo(p.x + p.fx * 18, p.y + p.fy * 18); g2.stroke();
    g2.save();
    g2.translate(p.x, p.y);
    if (p.fx < 0) g2.scale(-1, 1);
    stamp(g2, props, 3, -23, -29, 46);
    g2.restore();
    // night
    const n = R.night(s);
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (n > 0) { g2.fillStyle = `rgba(8,12,40,${(0.45 * n).toFixed(3)})`; g2.fillRect(0, 0, W, H); }
  }

  const onKey = (e) => {
    if (view !== 'play') return;
    const k = e.key.toLowerCase();
    if (e.type === 'keydown') {
      if (sheet) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) { input.keys.add(k); e.preventDefault(); }
      if (k === 'f' && !e.repeat) fire();
      if (k === 'e' && !e.repeat) doAction();
      if (/^[1-6]$/.test(k)) { R.select(s, Number(k) - 1); paintSlots(); }
    } else input.keys.delete(k);
  };
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKey);
  if (s?.over) s = null;
  home();
  return {
    destroy() { dead = true; save(); stop(); ro.disconnect(); clearTimeout(toastTimer); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); },
    pause() { if (view === 'play') { save(); input.vac = false; input.mx = input.my = 0; input.keys.clear(); openPause(); } },
    onBack() {
      if (sheet) { sheet.remove(); sheet = null; return true; }
      if (view === 'play') { save(); stop(); home(); return true; }
      return false;
    },
  };
}
