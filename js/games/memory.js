// Mind Vault UI: four memory drills with saved progress. Engines in vault-core.js.
import { h, fill } from '../ui.js';
import { store } from '../store.js';
import * as V from './vault-core.js';

const btn = (label, onclick, cls = 'btn', disabled = false, extra = {}) => h('button', { type: 'button', class: cls, onclick, disabled, ...extra }, label);
const sym = (i) => V.SYMBOLS[i];
const col = (i) => V.COLORS[i % V.COLORS.length];

export function mount(root, ctx) {
  const el = h('div', { class: 'arc-screen mv' });
  root.append(el);
  const timers = new Set();
  let dead = false, view = 'home', session = { points: 0, drills: 0, lines: [] };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };
  const stopAll = () => { for (const t of timers) clearTimeout(t); timers.clear(); };
  const pref = (k, d = 0) => store.pref('memory', k, d);
  const setBest = (k, v) => { if (v > pref(k)) store.setPref('memory', k, v); };
  const pairStars = () => V.unpackStars(pref('ps'), V.PAIR_LEVELS.length);
  const vaultStars = () => pairStars().reduce((a, b) => a + b, 0) + Math.min(9, pref('span')) + Math.min(9, pref('rspan')) + Math.min(12, Math.floor(pref('chg') / 2)) + Math.min(10, pref('code'));
  const award = (pts, line) => { session.points += pts; session.drills++; session.lines.push(line); };
  const header = (title, back, right = '') => h('header', { class: 'arc-header' }, btn('‹ ' + (back === home ? 'Vault' : 'Back'), back), h('strong', null, title), h('span', { class: 'arc-gold' }, right));

  // ---------- home ----------
  function home() {
    stopAll();
    view = 'home';
    const stars = pairStars();
    const open = stars.findIndex((s) => !s);
    const unlocked = open < 0 ? V.PAIR_LEVELS.length : open + 1;
    const rank = vaultStars();
    const card = (mode, best, action) => h('section', { class: 'mv-mode' }, h('div', null, h('strong', null, V.MODES[mode].name), h('small', null, V.MODES[mode].text)), h('div', { class: 'mv-mode-foot' }, h('span', null, best), action));
    fill(el, header('Mind Vault', ctx.exit, `◈ ${rank}`),
      h('div', { class: 'arc-scroll' },
        h('div', { class: 'relic-hero mv-hero' }, h('div', { class: 'relic-kicker' }, 'MEMORY GYM'), h('h1', null, 'Mind Vault'),
          h('p', null, 'Four drills for visual, spatial and working memory. Each one adapts: succeed and it gets harder, slip and it eases off. Vault rank grows with every best.')),
        h('section', { class: 'mv-mode' }, h('div', null, h('strong', null, V.MODES.pairs.name), h('small', null, V.MODES.pairs.text)),
          h('div', { class: 'mv-levels' }, V.PAIR_LEVELS.map((L, i) => h('button', { type: 'button', class: 'mv-level' + (stars[i] ? ' done' : ''), disabled: i >= unlocked, onclick: () => pairs(i), 'aria-label': `Pairs level ${i + 1}, ${L.n} pairs${L.swapEvery ? ', shifting' : ''}, ${stars[i]} stars` },
            h('b', null, String(i + 1)), h('small', null, `${L.n}${L.swapEvery ? ' ⇄' : ''}`), h('span', null, '★'.repeat(stars[i]) + '☆'.repeat(3 - stars[i])))))),
        card('span', `Best ${pref('span')} forward · ${pref('rspan')} reverse`, h('div', { class: 'mv-two' }, btn('Forward', () => span(false), 'btn primary'), btn('Reverse', () => span(true), 'btn', pref('span') < 4, { title: 'Reach a forward span of 4 first' }))),
        card('change', `Best ${pref('chg')} symbols`, btn('Play', change, 'btn primary')),
        card('code', `Best code ${pref('code')}`, btn('Play', code, 'btn primary')),
        pref('span') < 4 ? h('p', { class: 'fine' }, 'Reverse span opens once your forward span reaches 4.') : null,
        h('div', { class: 'arc-actions' }, btn(session.drills ? `Finish session (${session.points} pts)` : 'Finish session', () => ctx.finish({ score: session.points, level: rank, completed: session.drills > 0, extra: session.lines.length ? session.lines.slice(-4) : ['No drills played'] }), 'btn primary'))));
  }

  // ---------- Shifting Pairs ----------
  function pairs(level) {
    stopAll();
    view = 'pairs';
    const s = V.createPairs(level);
    let phase = 'preview', locked = true, flash = null;
    const grid = h('div', { class: 'mv-grid', style: { '--cols': String(s.cols) } });
    const info = h('div', { class: 'arc-metrics' });
    const note = h('p', { class: 'arc-message', role: 'status' });
    fill(el, header(`Pairs · Level ${level + 1}`, home), h('div', { class: 'arc-scroll' }, info, grid, note));
    const paint = () => {
      info.textContent = `${s.matched.filter(Boolean).length / 2}/${s.n} pairs · ${s.moves} moves${s.swapEvery ? ` · tiles shift every ${s.swapEvery} misses` : ''}`;
      fill(grid, s.tiles.map((v, i) => {
        const show = phase === 'preview' || s.matched[i] || s.open.includes(i);
        const cls = 'mv-tile' + (show ? ' up' : '') + (s.matched[i] ? ' matched' : '') + (flash?.includes(i) ? ' shifted' : '');
        return h('button', { type: 'button', class: cls, style: { '--tc': col(v) }, disabled: locked || s.matched[i], onclick: () => tap(i), 'aria-label': show ? `Tile ${i + 1}: ${sym(v)}` : `Hidden tile ${i + 1}` }, show ? sym(v) : '');
      }));
    };
    const tap = (i) => {
      const r = V.flip(s, i);
      if (r.kind === 'ignored') return;
      paint();
      if (r.kind === 'match' && s.done) return later(finish, 450);
      if (r.kind === 'miss') {
        locked = true; paint();
        later(() => {
          V.hide(s);
          if (r.swap) { flash = r.swap; note.textContent = `Two hidden tiles swapped places. Watch where they went.`; later(() => { flash = null; paint(); }, 1100); }
          locked = false; paint();
        }, 750);
      }
    };
    const finish = () => {
      const st = V.pairStars(s);
      const list = pairStars();
      if (st > list[level]) { list[level] = st; store.setPref('memory', 'ps', V.packStars(list)); }
      const pts = 60 * s.n * st;
      award(pts, `Pairs ${level + 1}: ${s.moves} moves, ${'★'.repeat(st)}`);
      const next = level + 1 < V.PAIR_LEVELS.length;
      done(`Level ${level + 1} cleared`, `${'★'.repeat(st)}${'☆'.repeat(3 - st)}`, `${s.moves} moves for ${s.n} pairs${s.swaps ? `, ${s.swaps} shifts` : ''}. Three stars at ${Math.ceil(s.n * 1.5)} moves or fewer.`,
        [btn('Again', () => pairs(level)), next ? btn('Next level', () => pairs(level + 1), 'btn primary') : btn('Vault', home, 'btn primary')]);
    };
    note.textContent = `Memorise the board: ${(s.preview / 1000).toFixed(1)} s`;
    paint();
    later(() => { phase = 'play'; locked = false; note.textContent = s.swapEvery ? 'Find the pairs. Misses make hidden tiles shift.' : 'Find the pairs.'; paint(); }, s.preview);
  }

  // ---------- Sequence Span ----------
  function span(reverse) {
    stopAll();
    view = 'span';
    const s = V.createSpan(reverse);
    let seq = [], input = [], lit = -1, phase = 'watch', mark = null;
    const grid = h('div', { class: 'mv-grid span', style: { '--cols': '4' } });
    const info = h('div', { class: 'arc-metrics' });
    const note = h('p', { class: 'arc-message', role: 'status' });
    fill(el, header(reverse ? 'Reverse span' : 'Sequence span', home), h('div', { class: 'arc-scroll' }, info, grid, note));
    const paint = () => {
      info.textContent = `Length ${s.len} · best this run ${s.best} · ${reverse ? 'tap it backwards' : 'tap in order'}`;
      fill(grid, Array.from({ length: V.SPAN_CELLS }, (_, i) => h('button', { type: 'button', class: 'mv-block' + (lit === i ? ' lit' : '') + (input.includes(i) && phase === 'input' ? ' tapped' : '') + (mark?.good?.includes(i) ? ' good' : '') + (mark?.bad === i ? ' bad' : ''),
        disabled: phase !== 'input', onclick: () => tap(i), 'aria-label': `Block ${i + 1}` })));
    };
    const play = () => {
      seq = V.spanSequence(s.len);
      input = []; mark = null; phase = 'watch';
      note.textContent = 'Watch…';
      let k = 0;
      const stepOn = () => {
        if (k >= seq.length) { lit = -1; phase = 'input'; note.textContent = reverse ? 'Your turn: last to first.' : 'Your turn.'; paint(); return; }
        lit = seq[k]; paint();
        later(() => { lit = -1; paint(); k++; later(stepOn, 220); }, 620);
      };
      paint();
      later(stepOn, 600);
    };
    const tap = (i) => {
      if (phase !== 'input') return;
      input.push(i);
      const ok = V.spanPrefixOk(s, seq, input);
      if (ok && input.length < seq.length) return paint();
      phase = 'judge';
      const right = ok && V.spanAnswer(s, seq, input);
      if (!ok) V.spanAnswer(s, seq, input);
      mark = right ? { good: input } : { good: V.spanTarget(s, seq).slice(0, 1), bad: i };
      note.textContent = right ? 'Correct!' : `Not quite. It started here.`;
      paint();
      later(() => (s.over ? end() : play()), right ? 700 : 1400);
    };
    const end = () => {
      setBest(reverse ? 'rspan' : 'span', s.best);
      const pts = s.best * s.best * 25 * (reverse ? 2 : 1);
      award(pts, `${reverse ? 'Reverse' : 'Forward'} span ${s.best}`);
      done('Run complete', `Span ${s.best}`, `Most adults remember 5 to 7 blocks forward and a little less in reverse. Your best: ${Math.max(s.best, pref(reverse ? 'rspan' : 'span'))}.`,
        [btn('Again', () => span(reverse), 'btn primary'), btn('Vault', home)]);
    };
    play();
  }

  // ---------- Spot the Change ----------
  function change() {
    stopAll();
    view = 'change';
    let n = 4, lives = 3, score = 0, round = null, phase = 'study', picked = null;
    const grid = h('div', { class: 'mv-grid change', style: { '--cols': '5' } });
    const info = h('div', { class: 'arc-metrics' });
    const bar = h('div', { class: 'mv-bar' }, h('i'));
    const note = h('p', { class: 'arc-message', role: 'status' });
    fill(el, header('Spot the change', home), h('div', { class: 'arc-scroll' }, info, bar, grid, note));
    const paint = () => {
      info.textContent = `${n} symbols · ${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)} · ${score} found`;
      const cells = phase === 'study' ? round.before : phase === 'blank' ? Array(V.CHANGE_CELLS).fill(null) : round.after;
      fill(grid, cells.map((x, i) => h('button', { type: 'button', class: 'mv-cell' + (phase === 'reveal' && round.answer.includes(i) ? ' good' : '') + (phase === 'reveal' && picked === i && !round.answer.includes(i) ? ' bad' : ''),
        style: x ? { '--tc': col(x.c) } : null, disabled: phase !== 'find', onclick: () => tap(i), 'aria-label': `Cell ${i + 1}${x ? ': ' + sym(x.s) : ', empty'}` }, x ? sym(x.s) : '')));
    };
    const next = () => {
      round = V.createChange(n);
      phase = 'study'; picked = null;
      note.textContent = 'Study the grid.';
      bar.firstChild.style.setProperty('animation-duration', round.study + 'ms');
      bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run');
      paint();
      later(() => { phase = 'blank'; paint(); later(() => { phase = 'find'; note.textContent = 'What changed? Tap the cell.'; bar.classList.remove('run'); paint(); }, 700); }, round.study);
    };
    const tap = (i) => {
      if (phase !== 'find') return;
      picked = i;
      const ok = V.changeHit(round, i);
      phase = 'reveal';
      const what = { swap: 'a symbol was replaced', move: 'a symbol moved', add: 'a symbol appeared', remove: 'a symbol vanished', recolor: 'a symbol changed colour' }[round.kind];
      if (ok) { score++; n++; note.textContent = `Yes: ${what}.`; } else { lives--; note.textContent = `Missed: ${what}.`; }
      paint();
      later(() => (lives <= 0 ? end() : next()), ok ? 900 : 1700);
    };
    const end = () => {
      const best = n - 1;
      setBest('chg', best);
      award(score * 60 + best * 20, `Spot the change: ${score} found, up to ${best} symbols`);
      done('Out of lives', `${score} found`, `You reached ${best} symbols on the board. Your best: ${Math.max(best, pref('chg'))}.`, [btn('Again', change, 'btn primary'), btn('Vault', home)]);
    };
    next();
  }

  // ---------- Vault Code ----------
  function code() {
    stopAll();
    view = 'code';
    let len = 3, lives = 3, round = null, input = [], phase = 'show', shown = -1, best = 0;
    const screen = h('div', { class: 'mv-code', 'aria-live': 'polite' });
    const slots = h('div', { class: 'mv-slots' });
    const pad = h('div', { class: 'mv-pad' });
    const info = h('div', { class: 'arc-metrics' });
    const note = h('p', { class: 'arc-message', role: 'status' });
    fill(el, header('Vault code', home), h('div', { class: 'arc-scroll' }, info, screen, slots, pad, note));
    const paint = () => {
      info.textContent = `Code length ${len} · ${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}`;
      fill(screen, phase === 'show' && shown >= 0 ? h('b', { style: { '--tc': col(round.code[shown]) } }, sym(round.code[shown])) : h('small', null, phase === 'show' ? '…' : 'Enter the code'));
      fill(slots, round.code.map((_, i) => h('span', { class: 'mv-slot' + (input[i] != null ? ' on' : '') }, input[i] != null ? sym(input[i]) : '')));
      fill(pad, round.palette.map((v) => h('button', { type: 'button', class: 'mv-key', style: { '--tc': col(v) }, disabled: phase !== 'input', onclick: () => tap(v), 'aria-label': 'Symbol ' + sym(v) }, sym(v))));
    };
    const next = () => {
      round = V.createCode(len);
      input = []; phase = 'show'; shown = -1;
      note.textContent = 'Memorise the code.';
      let k = 0;
      const stepOn = () => {
        if (k >= round.code.length) { shown = -1; phase = 'input'; note.textContent = 'Enter it in order.'; paint(); return; }
        shown = k; paint();
        later(() => { shown = -1; paint(); k++; later(stepOn, 180); }, round.flash);
      };
      paint();
      later(stepOn, 700);
    };
    const tap = (v) => {
      if (phase !== 'input') return;
      input.push(v);
      const ok = V.codePrefixOk(round, input);
      paint();
      if (ok && input.length < round.code.length) return;
      phase = 'judge';
      if (ok) { best = Math.max(best, len); len++; note.textContent = 'Vault opened.'; }
      else { lives--; note.textContent = `Wrong. The code was ${round.code.map(sym).join(' ')}.`; }
      paint();
      later(() => (lives <= 0 ? end() : next()), ok ? 700 : 1900);
    };
    const end = () => {
      setBest('code', best);
      award(best * best * 20, `Vault code length ${best}`);
      done('Vault sealed', `Code ${best}`, `Longest code you entered: ${best}. Your best: ${Math.max(best, pref('code'))}.`, [btn('Again', code, 'btn primary'), btn('Vault', home)]);
    };
    next();
  }

  function done(title, big, text, buttons) {
    const box = h('div', { class: 'game-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'go-card' }, h('h2', null, title), h('p', { class: 'orb-big' }, big), h('p', { class: 'fine' }, text), h('div', { class: 'go-actions' }, buttons.map((b) => { b.addEventListener('click', () => box.remove()); return b; }))));
    el.append(box);
    box.querySelector('.btn.primary')?.focus({ preventScroll: true });
  }

  home();
  return {
    destroy() { dead = true; stopAll(); },
    pause() { if (view !== 'home') { stopAll(); home(); } },
    onBack() { if (view !== 'home') { home(); return true; } return false; },
  };
}
