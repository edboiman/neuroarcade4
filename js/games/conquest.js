// Dominion UI: hex map, context tray, CPU turns, save and resume. Rules live in conquest-core.js.
import { h, s, fill } from '../ui.js';
import { store } from '../store.js';
import * as D from './conquest-core.js';

const SAVE = 'conquest';
const R = 30, W = Math.sqrt(3) * R, PAD = 6;
const cx = (x) => PAD + W / 2 + x.c * W + (x.r % 2 ? W / 2 : 0);
const cy = (x) => PAD + R + x.r * 1.5 * R;
const VIEW_W = Math.ceil(PAD * 2 + W * 9.5), VIEW_H = Math.ceil(PAD * 2 + R * 2 + 6 * 1.5 * R);
const corners = (x, y, r = R - 1.5) => Array.from({ length: 6 }, (_, k) => {
  const a = (Math.PI / 180) * (60 * k - 30);
  return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const RES_COLOR = { grain: '#f3cf62', timber: '#62c97a', ore: '#a9b6c8' };
const RES_ICON = { grain: '🌾', timber: '🌲', ore: '⛰' };
const btn = (label, onclick, cls = 'btn', disabled = false, extra = {}) => h('button', { type: 'button', class: cls, onclick, disabled, ...extra }, label);
const pct = (x) => Math.round(x * 100) + '%';

export function mount(root, ctx) {
  let g = D.restore(store.loadGame(SAVE));
  let view = 'home';
  let opts = {
    players: store.pref('conquest', 'players', 3) === 4 ? 4 : 3,
    skill: Math.max(0, Math.min(2, Math.round(store.pref('conquest', 'skill', 1)))),
    mode: store.pref('conquest', 'mode', 0) === 1 ? 'dominance' : 'conquest',
  };
  let ui = { sel: null, target: null, mode: 'attack', step: 1, moveN: 0, sheet: null, fortN: 0, dest: null, flash: '' };
  let timer = 0, dead = false;
  const fast = () => store.pref('conquest', 'fast', 0) === 1;
  const el = h('div', { class: 'arc-screen dom' });
  root.append(el);

  const save = () => { if (g && g.winner === null) store.saveGame(SAVE, D.snapshot(g)); };
  const reset = () => { ui = { sel: null, target: null, mode: 'attack', step: ui.step, moveN: 0, sheet: null, fortN: 0, dest: null, flash: '' }; };

  // ---------- home ----------
  function chips(label, list, value, set) {
    return h('div', { class: 'dom-opt' }, h('span', null, label), h('div', { class: 'theme-chips three', role: 'radiogroup', 'aria-label': label },
      list.map(([v, name, sub]) => h('button', { type: 'button', role: 'radio', 'aria-checked': value === v ? 'true' : 'false', class: 'theme-chip' + (value === v ? ' on' : ''), onclick: () => { set(v); home(); } }, h('span', null, name), sub ? h('small', null, sub) : null))));
  }
  function home() {
    view = 'home';
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Back', ctx.exit), h('strong', null, 'Dominion'), h('span', null, '')),
      h('div', { class: 'arc-scroll' },
        h('div', { class: 'relic-hero dom-hero' }, h('div', { class: 'relic-kicker' }, 'GRAND STRATEGY'), h('h1', null, 'Dominion'),
          h('p', null, 'Six continents, thirty-six hexes, up to three rival empires. Roll for resources, build forts and camps, trade war cards and push your borders until the world is yours.')),
        g && g.winner === null ? h('div', { class: 'rb-resume' }, h('div', null, h('strong', null, 'Campaign in progress'), h('small', null, `Round ${g.round} · ${D.owned(g, 0)} of ${D.N_HEX} hexes · ${D.MODES[g.mode]} · ${D.SKILLS[g.skill]}`)),
          btn('Resume', () => play(), 'btn primary')) : null,
        chips('Rivals', [[3, 'Two', '3 empires'], [4, 'Three', '4 empires']], opts.players, (v) => { opts.players = v; store.setPref('conquest', 'players', v); }),
        chips('Rival skill', D.SKILLS.map((n, i) => [i, n, ['Bold, loose', 'Solid', 'Ruthless'][i]]), opts.skill, (v) => { opts.skill = v; store.setPref('conquest', 'skill', v); }),
        chips('Victory', [['conquest', 'Conquest', 'Hold every hex'], ['dominance', 'Dominance', `End a turn with ${D.DOMINANCE}`]], opts.mode, (v) => { opts.mode = v; store.setPref('conquest', 'mode', v === 'dominance' ? 1 : 0); }),
        h('div', { class: 'arc-actions' }, btn(g && g.winner === null ? 'Start a new campaign' : 'Begin campaign', () => {
          if (g && g.winner === null && !window.confirm('Abandon the saved campaign and start a new one?')) return;
          g = D.create(opts);
          reset();
          save();
          play();
        }, 'btn primary')),
        h('h2', null, 'How a turn works'),
        h('ol', { class: 'dom-rules' },
          h('li', null, h('strong', null, 'Harvest. '), 'Two dice are rolled. Every hex with that number pays its owner Grain, Timber or Ore. On a 7 the Bandit raids: large hoards are halved and you block an enemy hex and steal from it.'),
          h('li', null, h('strong', null, 'Draft. '), 'Place your troops: a third of your hexes (at least 3), plus continent bonuses, plus one per Camp. Trade three war cards for a growing troop bonus.'),
          h('li', null, h('strong', null, 'Build. '), 'Fort (2 Ore, 1 Timber) gives the defender +1 on the best die. Camp (2 Grain, 1 Timber) adds a troop every turn. Muster (one of each) adds 3 troops now. The bank swaps 3 of one resource for 1 of another.'),
          h('li', null, h('strong', null, 'Attack. '), 'Up to three dice against two; ties go to the defender. Blitz fights to the end and the odds are shown before you commit.'),
          h('li', null, h('strong', null, 'Fortify. '), 'Once per turn, move troops along a chain of your own hexes. Capturing a hex earns a war card.')),
        h('p', { class: 'fine' }, 'Your campaign saves after every move. Leave any time and resume later.')));
  }

  // ---------- play ----------
  function play() {
    view = 'play';
    reset();
    render();
  }
  function act(ok, flash = '') {
    if (!ok) { ui.flash = 'Not allowed right now.'; render(); return; }
    ui.flash = flash;
    if (g.winner !== null) { store.clearGame(SAVE); return over(); }
    save();
    render();
  }
  function schedule() {
    clearTimeout(timer);
    if (dead || view !== 'play' || !g || g.winner !== null || g.turn === 0 || document.hidden) return;
    timer = setTimeout(() => {
      if (dead || view !== 'play' || g.turn === 0 || g.winner !== null) return;
      D.cpuStep(g);
      if (g.winner !== null) { store.clearGame(SAVE); return over(); }
      save();
      if (g.turn === 0) reset();
      render();
    }, fast() ? 110 : 340);
  }

  function tapHex(i) {
    if (!g || g.turn !== 0 || g.winner !== null) return;
    const t = g.tiles[i];
    if (g.pendingBandit) return act(D.placeBandit(g, 0, i));
    if (g.pending) return;
    if (ui.mode === 'build-fort' || ui.mode === 'build-camp') {
      const what = ui.mode === 'build-fort' ? 'fort' : 'camp';
      ui.mode = 'attack';
      return act(D.build(g, 0, what, i), `${what === 'fort' ? 'Fort' : 'Camp'} built at ${D.HEXES[i].name}.`);
    }
    if (g.reserve > 0) {
      if (t.o !== 0) return;
      const n = ui.step === 0 ? g.reserve : Math.min(ui.step, g.reserve);
      return act(D.reinforce(g, 0, i, n));
    }
    if (ui.mode === 'fortify') {
      if (ui.sel !== null && D.reach(g, ui.sel).includes(i)) { ui.dest = i; ui.fortN = Math.max(1, g.tiles[ui.sel].t - 1); return render(); }
      if (t.o === 0 && t.t > 1) { ui.sel = i; ui.dest = null; } else { ui.sel = null; ui.dest = null; }
      return render();
    }
    if (t.o === 0) { ui.sel = ui.sel === i ? null : i; ui.target = null; return render(); }
    if (ui.sel !== null && D.canAttack(g, 0, ui.sel, i)) { ui.target = i; return render(); }
    ui.target = null;
    render();
  }

  function mapEl() {
    const mine = g.turn === 0;
    const targets = mine && ui.sel !== null && ui.mode === 'attack' && !g.reserve ? D.attackTargets(g, 0, ui.sel) : [];
    const reach = mine && ui.mode === 'fortify' && ui.sel !== null && !g.fortified ? D.reach(g, ui.sel) : [];
    const banditOk = mine && g.pendingBandit ? D.banditTargets(g, 0) : [];
    const svg = s('svg', { viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, class: 'dom-map', role: 'group', 'aria-label': 'World map' });
    svg.append(s('defs', null, s('radialGradient', { id: 'dom-sea', cx: '50%', cy: '40%', r: '75%' }, s('stop', { offset: '0%', 'stop-color': '#16395a' }), s('stop', { offset: '100%', 'stop-color': '#08142a' }))));
    svg.append(s('rect', { width: VIEW_W, height: VIEW_H, rx: 14, fill: 'url(#dom-sea)' }));
    const defs = svg.querySelector('defs');
    for (const resource of D.RES) {
      defs.append(s('pattern', {id: 'land-' + resource, width: 1, height: 1, patternContentUnits: 'objectBoundingBox'},
        s('image', {href: './art/terrain/' + resource + '.webp', width: 1, height: 1, preserveAspectRatio: 'xMidYMid slice'})));
    }
    svg.append(s('image', {href: './art/terrain/sea.webp', width: VIEW_W, height: VIEW_H, preserveAspectRatio: 'xMidYMid slice', opacity: .63}));
    for (const [a, b] of D.LANES) svg.append(s('line', { x1: cx(D.HEXES[a]), y1: cy(D.HEXES[a]), x2: cx(D.HEXES[b]), y2: cy(D.HEXES[b]), class: 'dom-lane' }));
    D.HEXES.forEach((x, i) => {
      const t = g.tiles[i];
      const X = cx(x), Y = cy(x);
      const col = D.FACTIONS[t.o].color;
      const cls = ['dom-hex', ui.sel === i ? 'sel' : '', ui.target === i || ui.dest === i ? 'aim' : '', targets.includes(i) || reach.includes(i) || banditOk.includes(i) ? 'can' : '',
        g.produced.includes(i) && g.turn === 0 ? 'paid' : '', mine && g.reserve && t.o === 0 ? 'draft' : '', (ui.mode === 'build-fort' || ui.mode === 'build-camp') && t.o === 0 ? 'can' : ''].filter(Boolean).join(' ');
      const k = s('g', { class: cls, role: 'button', tabindex: 0, 'aria-label': `${x.name}, ${D.CONTINENTS[x.cont].name}, ${D.FACTIONS[t.o].name}, ${t.t} troops, ${D.RES_NAME[t.res]} on ${t.num}${t.fort ? ', Fort' : ''}${t.camp ? ', Camp' : ''}${g.bandit === i ? ', Bandit' : ''}`,
        onclick: () => tapHex(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapHex(i); } } },
        s('polygon', {points: corners(X, Y), fill: 'url(#land-' + t.res + ')'}),
        s('polygon', { points: corners(X, Y), class: 'dom-land', fill: col, 'fill-opacity': 0.28, stroke: D.CONTINENTS[x.cont].color }),
        s('polygon', { points: corners(X, Y, R - 7), class: 'dom-inner', fill: 'none', stroke: col }),
        s('circle', {cx: X, cy: Y - 5, r: 11, fill: '#16251e', stroke: col, 'stroke-width': 2.4}),
        s('text', { x: X, y: Y + 2, class: 'dom-troops' }, String(t.t)),
        s('circle', { cx: X - 10, cy: Y + 15, r: 5.2, fill: RES_COLOR[t.res], class: 'dom-res' }),
        s('text', { x: X + 6, y: Y + 18.5, class: 'dom-num' + (t.num === 6 || t.num === 8 ? ' hot' : '') }, String(t.num)),
        t.fort ? s('path', { d: `M${X - 18} ${Y - 9}h7v-9h-2v3h-1v-3h-1v3h-1v-3h-2z`, class: 'dom-fort' }) : null,
        t.camp ? s('path', { d: `M${X + 11} ${Y - 9}l4.5 -9 4.5 9z`, class: 'dom-camp' }) : null,
        g.bandit === i ? s('g', { class: 'dom-bandit' }, s('circle', { cx: X, cy: Y - 15, r: 6.5 }), s('text', { x: X, y: Y - 12.5 }, 'B')) : null);
      svg.append(k);
    });
    return svg;
  }

  function factionStrip() {
    return h('div', { class: 'dom-factions' }, [...Array(g.players).keys()].map((p) => {
      const inc = D.income(g, p);
      const troops = g.tiles.reduce((a, t) => a + (t.o === p ? t.t : 0), 0);
      return h('div', { class: 'dom-fac' + (g.turn === p ? ' turn' : '') + (!g.alive[p] ? ' out' : ''), style: { '--fc': D.FACTIONS[p].color } },
        h('b', null, D.FACTIONS[p].short), h('small', null, g.alive[p] ? `${D.owned(g, p)} hex · ${troops} troops · +${inc.total}` : 'Eliminated'),
        h('small', null, `${g.hands[p].length} cards${D.continentsOf(g, p).length ? ' · ' + D.continentsOf(g, p).map((k) => D.CONTINENTS[k].name).join(', ') : ''}`));
    }));
  }

  function resBar() {
    const r = g.res[0];
    return h('div', { class: 'dom-resbar' }, D.RES.map((k) => h('span', { class: 'dom-reschip', style: { '--rc': RES_COLOR[k] } }, h('i', null, RES_ICON[k]), h('b', null, String(r[k])), h('small', null, D.RES_NAME[k]))));
  }

  function costText(what) {
    return Object.entries(D.COST[what]).map(([k, n]) => `${n} ${D.RES_NAME[k]}`).join(', ');
  }

  function tray() {
    const my = g.turn === 0;
    if (!my) return h('div', { class: 'dom-tray wait' }, h('strong', null, `${D.FACTIONS[g.turn].name} is moving…`), h('small', null, g.log.at(-1) || ''),
      h('div', { class: 'arc-actions' }, btn(fast() ? 'Rival speed: fast' : 'Rival speed: normal', () => { store.setPref('conquest', 'fast', fast() ? 0 : 1); render(); })));
    if (g.pendingBandit) return h('div', { class: 'dom-tray alert' }, h('strong', null, 'You rolled 7: move the Bandit'), h('small', null, 'Tap a glowing enemy hex. It stops producing and you steal one resource from its owner.'));
    if (g.pending) {
      const m = g.pending;
      ui.moveN = Math.max(m.min, Math.min(m.max, ui.moveN || m.max));
      const set = (n) => { ui.moveN = Math.max(m.min, Math.min(m.max, n)); render(); };
      return h('div', { class: 'dom-tray good' }, h('strong', null, `Captured ${D.HEXES[m.to].name}! Move troops in`),
        h('div', { class: 'dom-stepper' }, btn('Min', () => set(m.min), 'btn small'), btn('−', () => set(ui.moveN - 1), 'btn small', ui.moveN <= m.min),
          h('b', { class: 'dom-count', 'aria-live': 'polite' }, String(ui.moveN)), btn('+', () => set(ui.moveN + 1), 'btn small', ui.moveN >= m.max), btn('Max', () => set(m.max), 'btn small')),
        h('small', null, `${D.HEXES[m.from].name} keeps ${g.tiles[m.from].t - ui.moveN}.`),
        h('div', { class: 'arc-actions' }, btn(`Move ${ui.moveN}`, () => { const n = ui.moveN; ui.moveN = 0; ui.sel = m.to; act(D.move(g, 0, n)); }, 'btn primary')));
    }
    if (ui.sheet === 'build') return buildSheet();
    if (ui.sheet === 'bank') return bankSheet();
    if (ui.sheet === 'cards') return cardSheet();
    if (ui.mode === 'build-fort' || ui.mode === 'build-camp') return h('div', { class: 'dom-tray' }, h('strong', null, `Tap one of your hexes for the ${ui.mode === 'build-fort' ? 'Fort' : 'Camp'}`), h('div', { class: 'arc-actions' }, btn('Cancel', () => { ui.mode = 'attack'; render(); })));
    const set = D.findSet(g.hands[0], g, 0);
    if (g.reserve > 0) {
      const must = g.hands[0].length >= D.MUST_TRADE && set;
      const inc = D.income(g, 0);
      return h('div', { class: 'dom-tray' }, h('strong', null, must ? 'You hold 5 war cards: trade a set first' : `Place ${g.reserve} troops`),
        h('small', null, `Income ${inc.base} base${inc.cont ? ` + ${inc.cont} continents` : ''}${inc.camps ? ` + ${inc.camps} camps` : ''}. Tap your hexes.`),
        h('div', { class: 'theme-chips three dom-steps', role: 'radiogroup', 'aria-label': 'Troops per tap' }, [[1, '+1'], [5, '+5'], [0, 'All']].map(([v, n]) =>
          h('button', { type: 'button', role: 'radio', 'aria-checked': ui.step === v ? 'true' : 'false', class: 'theme-chip' + (ui.step === v ? ' on' : ''), onclick: () => { ui.step = v; render(); } }, n))),
        h('div', { class: 'arc-actions' }, set ? btn(`Trade set (+${D.tradeValue(g.trades)})`, () => act(D.tradeCards(g, 0), 'War cards traded.'), 'btn' + (must ? ' primary' : '')) : null,
          btn('Undo', () => act(D.undoPlace(g, 0)), 'btn', !g.placed.length)));
    }
    if (ui.mode === 'fortify') {
      if (ui.sel !== null && ui.dest !== null) {
        const max = g.tiles[ui.sel].t - 1;
        ui.fortN = Math.max(1, Math.min(max, ui.fortN));
        const setN = (n) => { ui.fortN = Math.max(1, Math.min(max, n)); render(); };
        return h('div', { class: 'dom-tray' }, h('strong', null, `Fortify ${D.HEXES[ui.dest].name} from ${D.HEXES[ui.sel].name}`),
          h('div', { class: 'dom-stepper' }, btn('1', () => setN(1), 'btn small'), btn('−', () => setN(ui.fortN - 1), 'btn small', ui.fortN <= 1), h('b', { class: 'dom-count' }, String(ui.fortN)), btn('+', () => setN(ui.fortN + 1), 'btn small', ui.fortN >= max), btn('Max', () => setN(max), 'btn small')),
          h('div', { class: 'arc-actions' }, btn(`Move ${ui.fortN}`, () => { const a = ui.sel, b = ui.dest, n = ui.fortN; ui.mode = 'attack'; ui.sel = null; ui.dest = null; act(D.fortify(g, 0, a, b, n), 'Troops moved. End your turn when ready.'); }, 'btn primary'), btn('Cancel', () => { ui.dest = null; render(); })));
      }
      return h('div', { class: 'dom-tray' }, h('strong', null, 'Fortify: tap a source hex, then any connected hex of yours'), h('small', null, 'Once per turn. Troops travel through your own territory.'),
        h('div', { class: 'arc-actions' }, btn('Back to attack', () => { ui.mode = 'attack'; ui.sel = null; render(); }), btn('End turn', endMine, 'btn primary')));
    }
    if (ui.sel !== null && ui.target !== null && D.canAttack(g, 0, ui.sel, ui.target)) {
      const a = g.tiles[ui.sel], b = g.tiles[ui.target];
      const odds = D.captureOdds(a.t, b.t, !!b.fort);
      return h('div', { class: 'dom-tray aim' }, h('strong', null, `${D.HEXES[ui.sel].name} (${a.t}) → ${D.HEXES[ui.target].name} (${b.t})`),
        h('div', { class: 'dom-odds' }, h('span', { class: 'dom-oddbar' }, h('i', { style: { width: pct(odds) } })), h('b', null, `${pct(odds)} to capture`)),
        h('small', null, `${D.attackDice(a.t)} dice vs ${D.defendDice(b.t)}${b.fort ? '. A Fort adds +1 to their best die' : ''}. Blitz keeps rolling until it falls or you have 1 left.`),
        h('div', { class: 'arc-actions' }, btn('Roll once', () => { const r = D.assault(g, 0, ui.sel, ui.target); if (r && !r.conquered && !D.canAttack(g, 0, ui.sel, ui.target)) ui.target = null; act(!!r, r ? `Rolled ${r.a.join('·')} vs ${r.d.join('·')}` : ''); }),
          btn('Blitz', () => { const r = D.blitz(g, 0, ui.sel, ui.target); if (r && !r.conquered) ui.target = null; act(!!r, r ? (r.conquered ? 'Blitz succeeded.' : 'Blitz stalled.') : ''); }, 'btn primary'),
          btn('Cancel', () => { ui.target = null; render(); })));
    }
    const hint = ui.sel !== null ? (D.attackTargets(g, 0, ui.sel).length ? 'Tap a glowing enemy hex to aim.' : 'No enemy is in reach from here. Pick another hex.') : 'Tap one of your hexes with 2+ troops, then an enemy neighbour.';
    return h('div', { class: 'dom-tray' }, h('strong', null, g.fortified ? 'Turn almost done' : 'Attack'), h('small', null, ui.flash || hint),
      h('div', { class: 'arc-actions' },
        btn('Fortify', () => { ui.mode = 'fortify'; ui.sel = null; ui.target = null; render(); }, 'btn', g.fortified),
        btn('End turn', endMine, 'btn primary')));
  }
  function endMine() {
    ui.sel = null; ui.target = null; ui.mode = 'attack';
    act(D.endTurn(g, 0));
  }
  function buildSheet() {
    const opt = (what, title, text) => h('button', { type: 'button', class: 'dom-build', disabled: !D.canAfford(g, 0, what) || !!g.pending, onclick: () => {
      ui.sheet = null;
      if (what === 'muster') return act(D.build(g, 0, 'muster'), `+${D.MUSTER_TROOPS} troops to place.`);
      ui.mode = 'build-' + what; ui.sel = null; ui.target = null; render();
    } }, h('strong', null, title), h('small', null, text), h('em', null, costText(what)));
    return h('div', { class: 'dom-tray' }, h('strong', null, 'Build'),
      h('div', { class: 'dom-builds' }, opt('fort', 'Fort', 'Defender +1 on the best die.'), opt('camp', 'Camp', '+1 troop every draft.'), opt('muster', 'Muster', `+${D.MUSTER_TROOPS} troops now.`)),
      h('div', { class: 'arc-actions' }, btn('Bank 3:1', () => { ui.sheet = 'bank'; render(); }), btn('Close', () => { ui.sheet = null; render(); })));
  }
  let give = 'grain', get = 'ore';
  function bankSheet() {
    const pick = (label, value, set) => h('div', { class: 'dom-bankrow' }, h('span', null, label), D.RES.map((k) => h('button', { type: 'button', class: 'theme-chip' + (value === k ? ' on' : ''), onclick: () => { set(k); render(); } }, RES_ICON[k] + ' ' + D.RES_NAME[k])));
    return h('div', { class: 'dom-tray' }, h('strong', null, `Bank trade: ${D.BANK_RATE} for 1`),
      pick('Give', give, (k) => (give = k)), pick('Get', get, (k) => (get = k)),
      h('div', { class: 'arc-actions' }, btn('Trade', () => act(D.bankTrade(g, 0, give, get), 'Traded with the bank.'), 'btn primary', give === get || g.res[0][give] < D.BANK_RATE), btn('Back', () => { ui.sheet = 'build'; render(); })));
  }
  function cardSheet() {
    const hand = g.hands[0];
    const set = D.findSet(hand, g, 0);
    const icon = { infantry: '♟', cavalry: '♞', artillery: '✸', wild: '★' };
    return h('div', { class: 'dom-tray' }, h('strong', null, `War cards (${hand.length})`),
      h('div', { class: 'dom-cards' }, hand.length ? hand.map((c, k) => h('span', { class: 'dom-card' + (set?.includes(k) ? ' set' : '') }, h('b', null, icon[c.type]), h('small', null, c.hex >= 0 ? D.HEXES[c.hex].name : 'Wild'))) : h('small', null, 'Capture a hex on your turn to earn one.')),
      h('small', null, `Next set: +${D.tradeValue(g.trades)} troops. Sets: three alike, one of each, or any two with a wild. Trade during your draft.`),
      h('div', { class: 'arc-actions' }, btn('Close', () => { ui.sheet = null; render(); })));
  }

  function render() {
    if (dead) return;
    if (!g) return home();
    if (g.winner !== null) return over();
    const my = g.turn === 0;
    const dice = g.roll ? h('span', { class: 'dom-dice' + (g.roll[0] + g.roll[1] === 7 ? ' seven' : '') }, h('i', null, String(g.roll[0])), h('i', null, String(g.roll[1])), h('small', null, `= ${g.roll[0] + g.roll[1]}`)) : null;
    const target = g.mode === 'dominance' ? h('div', { class: 'dom-goal' }, h('span', { class: 'dom-oddbar' }, h('i', { style: { width: pct(Math.min(1, D.owned(g, 0) / D.DOMINANCE)) } })), h('small', null, `${D.owned(g, 0)}/${D.DOMINANCE} hexes for Dominance`)) : null;
    fill(el,
      h('header', { class: 'arc-header' }, btn('‹ Leave', () => { save(); ctx.exit(); }), h('strong', null, `Round ${g.round}`), dice || h('span', null, '')),
      h('div', { class: 'arc-scroll dom-body' },
        factionStrip(),
        target,
        h('div', { class: 'dom-mapwrap' }, mapEl()),
        h('div', { class: 'dom-legend' }, Object.entries(D.CONTINENTS).map(([k, c]) => {
          const holder = [...Array(g.players).keys()].find((p) => D.ownsContinent(g, p, k));
          return h('span', { style: { '--cc': c.color, '--fc': holder != null ? D.FACTIONS[holder].color : 'transparent' }, class: holder != null ? 'held' : '' }, `${c.name} +${c.bonus}`);
        })),
        tray(),
        my ? h('div', { class: 'dom-bottom' }, resBar(), h('div', { class: 'dom-quick' },
          btn('Build', () => { ui.sheet = ui.sheet === 'build' ? null : 'build'; render(); }, 'btn' + (D.canAfford(g, 0, 'fort') || D.canAfford(g, 0, 'camp') || D.canAfford(g, 0, 'muster') ? ' glow' : ''), !!g.pending || g.pendingBandit),
          btn(`Cards ${g.hands[0].length}`, () => { ui.sheet = ui.sheet === 'cards' ? null : 'cards'; render(); }, 'btn'))) : null,
        h('details', { class: 'dom-log' }, h('summary', null, 'Battle log'), h('ol', null, g.log.slice(-14).reverse().map((t) => h('li', null, t))))));
    if (!my) schedule();
  }

  function over() {
    clearTimeout(timer);
    view = 'over';
    const win = g.winner === 0;
    const mine = D.owned(g, 0);
    const score = win ? 3000 + g.skill * 1000 + (g.players - 3) * 600 + Math.max(0, 40 - g.round) * 40 : mine * 25;
    fill(el, h('header', { class: 'arc-header' }, h('span', null, ''), h('strong', null, 'Dominion'), h('span', null, '')),
      h('div', { class: 'arc-scroll relic-result' },
        h('div', { class: 'result-sigil' }, win ? '♛' : '⚑'),
        h('h1', null, win ? (g.mode === 'dominance' ? 'Dominance achieved' : 'The world is yours') : `${D.FACTIONS[g.winner].name} prevailed`),
        h('p', null, `${D.MODES[g.mode]} · ${D.SKILLS[g.skill]} rivals · ${g.round} rounds · you held ${mine} hexes`),
        h('div', { class: 'arc-actions col' },
          btn('Finish', () => ctx.finish({ score, level: g.round, completed: true, extra: [win ? 'Victory' : 'Defeat', `${D.MODES[g.mode]}, ${D.SKILLS[g.skill]}`, `${g.round} rounds`] }), 'btn primary'),
          btn('New campaign', () => { g = null; home(); }))));
  }

  const onVis = () => { if (!document.hidden && view === 'play') render(); };
  document.addEventListener('visibilitychange', onVis);
  if (g && g.winner === null) home(); else { g = null; home(); }
  return {
    destroy() { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); save(); },
    pause() { clearTimeout(timer); save(); },
    onBack() {
      if (view === 'play' && (ui.sheet || ui.target !== null || ui.mode !== 'attack')) { ui.sheet = null; ui.target = null; ui.mode = 'attack'; render(); return true; }
      if (view === 'play') { save(); home(); return true; }
      return false;
    },
  };
}
