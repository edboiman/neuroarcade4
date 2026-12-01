// Lantern Reef UI. The save format and rules live in reef-core.js; the living tank is reef-tank.js.
import { h, fill } from '../ui.js';
import * as R from './reef-core.js';
import { createTank, SPRITE_BOXES, SHEET } from './reef-tank.js';

const TABS = ['Journal', 'Habitats', 'Care'];

function thumb(id, known = true) {
  const [x, y, w, hh] = SPRITE_BOXES[id];
  const wide = w / hh >= 64 / 46;
  return h('span', { class: 'reef-thumb' + (known ? '' : ' unknown') },
    h('span', {
      class: 'reef-sprite',
      style: {
        'aspect-ratio': w + ' / ' + hh,
        [wide ? 'width' : 'height']: '100%',
        'background-size': (SHEET.w / w * 100).toFixed(2) + '% ' + (SHEET.h / hh * 100).toFixed(2) + '%',
        'background-position': (x / (SHEET.w - w) * 100).toFixed(2) + '% ' + (y / (SHEET.h - hh) * 100).toFixed(2) + '%',
      },
    }));
}

export function mount(root, ctx) {
  const saved = ctx.store.loadGame('reef');
  const s = R.validReef(saved) ? saved : R.fresh();
  const el = h('div', { class: 'arc-screen' });
  const page = h('div', { class: 'arc-scroll reef-page' });
  const water = h('div', { class: 'reef-water' });
  const title = h('div', { class: 'reef-label' });
  water.append(h('div', { class: 'reef-glass' }), title);
  const panel = h('div', { class: 'reef-panel' });
  const notice = h('p', { class: 'reef-notice', role: 'status' });
  let tab = 'Journal';
  let lastTapSave = 0;

  const tank = createTank(water, {
    names: R.species,
    fps: ctx.fps,
    dpr: ctx.dpr,
    reduce: () => !!ctx.store.settings().reduce,
    onTapWater: () => {
      s.care = Date.now(); s.warning = 0;
      // Sprinkling counts as feeding; save at most every few seconds while the player keeps tapping.
      if (Date.now() - lastTapSave > 4000) { lastTapSave = Date.now(); save(); notice.textContent = 'A pinch of food for the tank.'; }
    },
  });

  const btn = (label, fn, opts = {}) => h('button', { class: 'btn' + (opts.kind ? ' ' + opts.kind : ''), type: 'button', onclick: fn, disabled: !!opts.disabled, 'aria-pressed': opts.pressed == null ? null : String(opts.pressed) }, label);
  function save() { if (!ctx.store.saveGame('reef', s)) notice.textContent = 'Storage unavailable.'; }
  function feedAll() {
    s.care = Date.now(); s.warning = 0;
    notice.textContent = 'Fed all tanks.';
    tank.feed();
    save();
  }

  function journal(residents, now) {
    const ids = [0, 1, 2, 3].map((k) => s.tank * 4 + k);
    return h('div', { class: 'reef-section' },
      h('div', { class: 'reef-head' }, h('strong', null, 'Field journal'), h('span', { class: 'reef-chip' }, s.discovered.length + '/12 discovered')),
      h('p', { class: 'reef-fine' }, 'Juveniles grow up in three minutes, even while you are away. Raise three species here to open the next habitat.'),
      h('div', { class: 'reef-stats' },
        h('span', null, h('b', null, residents.length + '/12'), ' residents'),
        h('span', null, h('b', null, String(residents.filter((f) => R.adult(f, now)).length)), ' adults'),
        h('span', null, h('b', null, String(residents.filter((f) => f.rare).length)), ' rare colours')),
      h('div', { class: 'reef-species' }, ids.map((id) => {
        const open = R.unlocked(s, id), known = s.discovered.includes(id);
        const mine = residents.filter((f) => f.id === id);
        const status = !open
          ? 'Raise a ' + R.species[id - 1].toLowerCase() + ' to adulthood to unlock'
          : mine.length
            ? mine.length + ' living · ' + mine.filter((f) => R.adult(f, now)).length + ' grown' + (known ? '' : ' · growing up')
            : known ? 'In your journal' : 'Ready to adopt';
        return h('div', { class: 'reef-card' + (open ? '' : ' locked') },
          thumb(id, open || known),
          h('div', { class: 'reef-card-text' }, h('strong', null, open || known ? R.species[id] : 'Unknown species'), h('small', null, status)),
          h('div', { class: 'reef-card-actions' },
            btn('Adopt', () => { if (R.adopt(s, id)) { notice.textContent = 'Welcomed a juvenile ' + R.species[id].toLowerCase() + '.'; render(); } }, { kind: 'primary', disabled: !open || residents.length >= 12 }),
            mine.length ? btn('Rehome', () => {
              if (!confirm('Rehome one ' + R.species[id].toLowerCase() + '? Its journal entry stays.')) return;
              const youngest = mine.reduce((a, b) => (b.born > a.born ? b : a));
              s.fish.splice(s.fish.indexOf(youngest), 1);
              notice.textContent = 'Rehomed one ' + R.species[id].toLowerCase() + '.';
              render();
            }) : null));
      })));
  }

  function habitats() {
    return h('div', { class: 'reef-section' },
      h('div', { class: 'reef-head' }, h('strong', null, 'Habitats')),
      h('div', { class: 'reef-habitats' }, R.tanks.map((name, i) => {
        const open = R.unlocked(s, i * 4);
        const count = s.fish.filter((f) => R.habitat(f.id) === i).length;
        const status = i === s.tank ? 'You are here · ' + count + ' residents' : open ? count + ' residents' : 'Discover three ' + R.tanks[i - 1] + ' species';
        return h('button', { class: 'reef-habitat', type: 'button', 'data-habitat': String(i), 'aria-pressed': String(i === s.tank), disabled: !open, onclick: () => { s.tank = i; notice.textContent = ''; render(); } },
          h('strong', null, name), h('small', null, open ? status : '🔒 ' + status));
      })),
      h('div', { class: 'reef-head' }, h('strong', null, 'Layout')),
      h('div', { class: 'reef-seg' },
        btn('Sheltered', () => { s.plants[s.tank] = true; render(); }, { pressed: !!s.plants[s.tank] }),
        btn('Open water', () => { s.plants[s.tank] = false; render(); }, { pressed: !s.plants[s.tank] })),
      h('p', { class: 'reef-fine' }, 'Sheltered tanks grow tall plants that shy species like to hide among.'));
  }

  function care() {
    return h('div', { class: 'reef-section' },
      h('div', { class: 'reef-head' }, h('strong', null, 'Care')),
      h('p', { class: 'reef-fine' }, 'Feed with the button or tap the water. With loss from neglect on, five days without food shows a warning when you return; you then have two days to feed before a fish can be lost.'),
      h('div', { class: 'reef-seg' },
        btn('Neglect off', () => { s.mortality = false; s.care = Date.now(); s.warning = 0; notice.textContent = 'Care preference saved.'; render(); }, { pressed: !s.mortality }),
        btn('Loss from neglect', () => { s.mortality = true; s.care = Date.now(); s.warning = 0; notice.textContent = 'Care preference saved.'; render(); }, { pressed: s.mortality })));
  }

  function render() {
    const now = Date.now();
    const alert = R.checkCare(s, now);
    if (alert) notice.textContent = alert;
    water.dataset.habitat = String(s.tank);
    water.dataset.planted = String(!!s.plants[s.tank]);
    const residents = s.fish.filter((f) => R.habitat(f.id) === s.tank);
    tank.sync(residents, s.tank, !!s.plants[s.tank]);
    title.textContent = R.tanks[s.tank];
    fill(panel,
      h('div', { class: 'reef-bar' },
        btn('Feed', feedAll, { kind: 'primary reef-feed' }),
        h('div', { class: 'reef-seg reef-tabs', role: 'group', 'aria-label': 'Sections' }, TABS.map((t) => btn(t, () => { tab = t; render(); }, { pressed: tab === t })))),
      notice,
      tab === 'Journal' ? journal(residents, now) : tab === 'Habitats' ? habitats() : care());
    save();
  }

  root.append(el);
  el.append(h('header', { class: 'arc-header' }, btn('‹ Back', ctx.exit), h('strong', null, 'Lantern Reef')), page);
  page.append(water, panel);
  render();
  const timer = setInterval(() => { if (!document.hidden) render(); }, 60000);
  return {
    destroy() { clearInterval(timer); tank.destroy(); },
    pause() {},
    onBack() { return false; },
  };
}
