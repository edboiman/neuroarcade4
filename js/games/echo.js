// Echo Grid UI: n-back rounds with live match buttons, adaptive level and saved progress. Engine in echo-core.js.
import { h, fill } from '../ui.js';
import { store } from '../store.js';
import * as E from './echo-core.js';

const btn = (label, onclick, cls = 'btn', disabled = false, extra = {}) => h('button', { type: 'button', class: cls, onclick, disabled, ...extra }, label);
const KEYS = { pos: 'a', color: 'l', shape: 's' };
const PACE = [{ name: 'Relaxed', ms: 2600 }, { name: 'Standard', ms: 2200 }, { name: 'Brisk', ms: 1800 }];

export function mount(root, ctx) {
  const el = h('div', { class: 'arc-screen echo' });
  root.append(el);
  let dead = false, view = 'home', round = null, trial = -1, timer = 0, offTimer = 0, fbTimer = 0;
  let mode = ['single', 'dual', 'triple'][Math.max(0, Math.min(2, Math.round(store.pref('echo', 'mode', 1))))];
  let pace = Math.max(0, Math.min(2, Math.round(store.pref('echo', 'pace', 1))));
  let feedback = store.pref('echo', 'fb', 1) === 1;
  const session = { rounds: 0, points: 0, best: 0, lines: [] };
  const key = (m, k) => `${k}${['single', 'dual', 'triple'].indexOf(m) + 1}`;
  const level = (m) => Math.max(1, Math.min(E.MAX_N, Math.round(store.pref('echo', key(m, 'c'), 1))));
  const best = (m) => Math.round(store.pref('echo', key(m, 'b'), 0));
  const stop = () => { clearTimeout(timer); clearTimeout(offTimer); clearTimeout(fbTimer); };

  function home() {
    stop();
    view = 'home';
    const chips = (label, list, value, set) => h('div', { class: 'dom-opt' }, h('span', null, label), h('div', { class: 'theme-chips three', role: 'radiogroup', 'aria-label': label },
      list.map(([v, name, sub]) => h('button', { type: 'button', role: 'radio', 'aria-checked': value === v ? 'true' : 'false', class: 'theme-chip' + (value === v ? ' on' : ''), onclick: () => { set(v); home(); } }, h('span', null, name), sub ? h('small', null, sub) : null))));
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Back', ctx.exit), h('strong', null, 'Echo Grid'), h('span', { class: 'arc-gold' }, `N ${level(mode)}`)),
      h('div', { class: 'arc-scroll' },
        h('div', { class: 'relic-hero echo-hero' }, h('div', { class: 'relic-kicker' }, 'WORKING MEMORY'), h('h1', null, 'Echo Grid'),
          h('p', null, 'Each beat a marker glides to a square on the grid and stays there. Tap a match button when what you see is the same as N beats ago. Hold the last few beats in mind while new ones arrive.')),
        chips('Mode', Object.entries(E.MODES).map(([k, m]) => [k, m.name, `${m.streams.length} ${m.streams.length === 1 ? 'stream' : 'streams'}`]), mode, (v) => { mode = v; store.setPref('echo', 'mode', ['single', 'dual', 'triple'].indexOf(v)); }),
        chips('Pace', PACE.map((p, i) => [i, p.name, (p.ms / 1000).toFixed(1) + ' s']), pace, (v) => { pace = v; store.setPref('echo', 'pace', v); }),
        h('div', { class: 'echo-stats' }, Object.entries(E.MODES).map(([k, m]) => h('span', null, h('b', null, `N ${level(k)}`), h('small', null, `${m.name} · best ${best(k) || '–'}`)))),
        h('div', { class: 'arc-actions' }, btn(`Start ${E.MODES[mode].name} ${level(mode)}-back`, () => begin(), 'btn primary'),
          btn(feedback ? 'Feedback: on' : 'Feedback: off', () => { feedback = !feedback; store.setPref('echo', 'fb', feedback ? 1 : 0); home(); })),
        h('h2', null, 'How it works'),
        h('p', null, `In 2-back, press Position when the square is where it was two beats ago. ${E.MODES[mode].streams.length > 1 ? 'Each stream has its own button, and both can match on the same beat. ' : ''}About a third of beats are matches. Score 85% or better and N goes up; under 65% and it comes down.`),
        h('p', { class: 'fine' }, 'Keyboard: A = position, L = colour, S = shape. Short daily sessions of a few rounds work best.'),
        session.rounds ? h('div', { class: 'arc-actions' }, btn(`Finish session (${session.rounds} rounds)`, () => ctx.finish({ score: session.points, level: session.best, accuracy: null, completed: true, extra: session.lines.slice(-4) }), 'btn primary')) : null));
  }

  // ---------- round ----------
  // No flashing: one token glides to each new cell and stays visible for the whole beat. The beat number on it
  // changes every beat, so a repeat in the same cell is still clearly a new beat.
  const cells = Array.from({ length: 9 }, (_, i) => h('div', { class: 'echo-cell', 'data-i': String(i) }));
  const token = h('div', { class: 'echo-token hidden' }, h('b'), h('small'));
  const board = h('div', { class: 'echo-board', 'aria-hidden': 'true' }, cells, token);
  const fbLine = h('p', { class: 'echo-fb', 'aria-live': 'polite' });
  const progress = h('div', { class: 'mv-bar echo-progress' }, h('i'));
  const info = h('div', { class: 'arc-metrics' });
  const pads = {};
  function begin() {
    stop();
    view = 'round';
    round = E.createRound(mode, level(mode));
    trial = -1;
    for (const st of Object.keys(E.STREAMS)) pads[st] = btn(`${E.STREAMS[st]} match`, () => hit(st), 'btn echo-pad', false, { 'data-st': st, 'aria-keyshortcuts': KEYS[st].toUpperCase() });
    info.textContent = `${E.MODES[mode].name} · ${round.n}-back · ${round.len} beats`;
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Stop', home), h('strong', null, `${round.n}-back`), h('span', null, E.MODES[mode].name)),
      h('div', { class: 'arc-scroll echo-body' }, info, progress, board,
        h('div', { class: 'echo-pads' }, round.streams.map((st) => pads[st])),
        fbLine,
        h('p', { class: 'fine', role: 'status' }, round.n === 1 ? 'The first beat is just to remember. Matches start after that.' : `The first ${round.n} beats are just to remember. Matches start after that.`)));
    timer = setTimeout(beat, 900);
  }
  function show(i) {
    if (i < 0) { token.classList.add('hidden'); return; }
    const p = round.seqs.pos[i];
    token.classList.remove('hidden');
    token.style.setProperty('--col', String(p % 3));
    token.style.setProperty('--row', String(Math.floor(p / 3)));
    token.style.setProperty('--ec', round.seqs.color ? E.PALETTE[round.seqs.color[i]] : E.PALETTE[0]);
    token.firstChild.textContent = round.seqs.shape ? E.SHAPES[round.seqs.shape[i]] : '';
    token.lastChild.textContent = String(i + 1);
  }
  function judgePrev() {
    if (!feedback || trial < round.n) return;
    // Quiet text feedback for the beat that just ended (no flashing outlines).
    fbLine.textContent = 'Last beat: ' + round.streams.map((st) => {
      const t = E.isTarget(round, st, trial), p = round.presses[st][trial];
      return `${E.STREAMS[st]} ${t && p ? '✓ caught' : p ? '✗ no match' : t ? '○ missed' : '·'}`;
    }).join('   ');
  }
  function beat() {
    if (dead || view !== 'round') return;
    judgePrev();
    trial++;
    for (const st of round.streams) pads[st].classList.remove('pressed');
    if (trial >= round.len) return end();
    progress.firstChild.style.setProperty('width', `${(100 * (trial + 1)) / round.len}%`);
    show(trial);
    timer = setTimeout(beat, PACE[pace].ms);
  }
  function hit(st) {
    if (view !== 'round' || trial < 0) return;
    if (E.press(round, st, trial)) pads[st].classList.add('pressed');
  }
  function end() {
    stop();
    view = 'result';
    const r = E.score(round);
    const n = round.n;
    store.setPref('echo', key(mode, 'c'), r.next);
    if (r.acc >= E.UP && n > best(mode)) store.setPref('echo', key(mode, 'b'), n);
    session.rounds++;
    session.points += r.points;
    session.best = Math.max(session.best, r.acc >= E.UP ? n : n - 1);
    session.lines.push(`${E.MODES[mode].name} ${n}-back: ${Math.round(r.acc * 100)}%`);
    const verdict = r.next > n ? `Strong round. Next: ${r.next}-back.` : r.next < n ? `Tough one. Next: ${r.next}-back to rebuild.` : `Holding at ${n}-back. ${Math.round(E.UP * 100)}% moves you up.`;
    fill(el, h('header', { class: 'arc-header' }, btn('‹ Echo Grid', home), h('strong', null, 'Round complete'), h('span', null, '')),
      h('div', { class: 'arc-scroll relic-result' },
        h('div', { class: 'result-sigil' }, `${Math.round(r.acc * 100)}%`),
        h('h1', null, verdict),
        h('div', { class: 'echo-table' }, round.streams.map((st) => {
          const x = r.streams[st];
          return h('div', null, h('strong', null, E.STREAMS[st]), h('span', null, `${x.hits} hits`), h('span', null, `${x.misses} missed`), h('span', null, `${x.fa} false`), h('b', null, `${Math.round(x.acc * 100)}%`));
        })),
        h('div', { class: 'arc-actions col' }, btn(`Next round (${r.next}-back)`, () => begin(), 'btn primary'),
          btn('Finish session', () => ctx.finish({ score: session.points, level: session.best, accuracy: r.acc, completed: true, extra: session.lines.slice(-4) })), btn('Back to menu', home))));
  }
  const onKey = (e) => {
    if (view !== 'round' || e.repeat) return;
    const st = Object.keys(KEYS).find((k) => KEYS[k] === e.key.toLowerCase());
    if (st && round.streams.includes(st)) { e.preventDefault(); hit(st); }
  };
  document.addEventListener('keydown', onKey);
  home();
  return {
    destroy() { dead = true; stop(); document.removeEventListener('keydown', onKey); },
    pause() { if (view === 'round') home(); },
    onBack() { if (view !== 'home') { home(); return true; } return false; },
  };
}
