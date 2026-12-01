// Relicbound UI. Rules live in cards-core.js; this file only draws and routes taps.
// Saves after every action, so a duel survives the app being closed and resumes exactly where it stopped.
import { conclave } from './conclave.js';
import { h, fill, toast, haptic } from '../ui.js';
import * as R from './cards-core.js';
import { artDefs, cardArt, portrait, crest, rarityColor, aspectColor } from './cards-art.js';

const SPEED = [620, 300]; // CPU step delay: normal, fast
const btn = (text, fn, cls = 'btn', disabled = false, label) => h('button', { type: 'button', class: cls, onclick: fn, disabled, 'aria-label': label }, text);
const typeLine = (c) => `${c.type === 'unit' ? 'Minion' : 'Spell'} · ${R.ASPECTS[c.aspect]?.name || ''}`;
const kwGloss = (c) => [
  ...(c.kw || []).map((k) => `${R.KEYWORDS[k].name}: ${R.KEYWORDS[k].text}`),
  ...Object.keys(c.on || {}).filter((k) => c.type === 'unit' && R.TRIGGERS[k]).map((k) => `${R.TRIGGERS[k].name}: ${R.TRIGGERS[k].text}`),
  ...(c.sp ? ['Spellpower: your spells deal extra damage.'] : []),
];
const HERO_MOTIF = { radiant: 'halo', grove: 'tree', storm: 'eye', ember: 'crown', frost: 'snow', umbral: 'skull', tide: 'trident' };

// Card face used in hand, collection, rewards and packs.
function cardFace(c, o = {}) {
  const cls = ['rcard', o.cls, o.foil ? 'foil' : '', o.locked ? 'locked' : '', o.playable ? 'playable' : '', o.selected ? 'selected' : ''].filter(Boolean).join(' ');
  return h('button', {
    type: 'button', 'data-rarity': c.rarity, 'data-type': c.type, 'data-focus': o.focusKey || c.id, class: cls, onclick: o.onClick, disabled: o.disabled,
    style: { '--rarity': rarityColor(c.rarity), '--aspect': aspectColor(c.aspect) },
    'aria-label': o.locked ? `${c.name}, not found yet` : `${c.name}, ${c.cost} mana ${c.type === 'unit' ? `${c.atk} attack ${c.hp} health ` : 'spell '}${c.rarity}. ${R.rulesText(c)}`,
  },
  h('span', { class: 'rc-cost' }, String(o.cost ?? c.cost)),
  h('span', { class: 'rc-art' }, cardArt(c, { small: o.small })),
  h('strong', { class: 'rc-name' }, c.name),
  h('span', { class: 'rc-type' }, typeLine(c)),
  h('span', { class: 'rc-text' }, R.rulesText(c) || (c.type === 'unit' ? '' : '')),
  c.type === 'unit' ? h('span', { class: 'rc-stats' }, h('b', { class: 'rc-atk' }, String(c.atk)), h('b', { class: 'rc-hp' }, String(c.hp))) : null,
  h('span', { class: 'rc-gem', title: c.rarity }),
  o.count != null ? h('span', { class: 'rc-count' }, o.count) : null,
  o.isNew ? h('span', { class: 'rc-new' }, 'NEW') : null,
  );
}

export function mount(root, ctx) {
  const store = ctx.store;
  let { p, needsSave } = load();
  let view = 'home';
  let dead = false, timer = 0, cpuPending = false;
  let realm = 0;
  let heroic = false;
  let tab = 'collection';
  let sort = 'cost';
  let searchTerm = '';
  let filter = { owned: 'all', aspect: 'all', rarity: 'all', type: 'all' };
  let ui = { sel: null, msg: '', log: false, overlay: null };
  let result = null;
  let opening = null; // { cards, revealed:Set, gold }
  const fast = () => store.pref('relics', 'fast', 0) === 1;

  const screen = h('div', { class: 'arc-screen relic-screen rb' });
  const fx = h('div', { class: 'rb-fx', 'aria-hidden': 'true' });
  root.append(artDefs(), screen, fx);
  if (needsSave) save();

  function load() {
    const base = store.loadGame('relics'), ext = store.loadGame('relics_ext');
    const merged = R.mergeSaves(base, ext);
    const q = R.profile(merged);
    let dirty = !merged || merged.v !== R.PROFILE_VERSION || !Number.isInteger(base?.rev);
    if (!Number.isInteger(merged?.seed)) {
      q.seed = (Math.random() * 4294967296) | 0;
      dirty = true;
    }
    return { p: q, needsSave: dirty };
  }
  function save() {
    p.rev++;
    const data = { ...p, duel: p.duel ? { id: p.duel.id, stage: p.duel.stage, g: R.snapshot(p.duel.g) } : null };
    const ok = store.saveGame('relics', data);
    const mirrored = ok && store.saveGame('relics_ext', data);
    if (ok && !mirrored) toast('Collection saved. Rollback copy failed. Export a backup before switching versions.', 5000);
    if (!ok) toast('Storage unavailable: export a backup from Settings before closing the app.', 5000);
  }
  const header = (title, back, right) => h('header', { class: 'arc-header' }, btn('‹ Back', back), h('strong', null, title), right || h('span', { class: 'arc-gold' }, `${p.gold} gold`));
  function go(v) {
    view = v;
    clearTimeout(timer);
    cpuPending = false;
    render();
  }
  let drawnView, returnFocus, selectedFocus;
  function render() {
    if (dead) return;
    const sameView = drawnView === view;
    drawnView = view;
    const scroll = [];
    const areas = ['.arc-scroll', '.rb-table', '.rb-hand', '.rb-row.ally', '.rb-row.enemy'];
    if (sameView) for (const selector of areas) {
      const el = screen.querySelector(selector);
      if (el && (el.scrollLeft || el.scrollTop)) scroll.push([selector, el.scrollLeft, el.scrollTop]);
    }
    const active = document.activeElement;
    const key = screen.contains(active) ? active?.dataset.focus : null;
    const oldDialog = screen.querySelector('[role="dialog"]');
    if (!sameView) returnFocus = null;
    ({ home, realm: realmView, collection: collectionView, packs: packsView, guide: guideView, duel: duelView, result: resultView })[view]();
    const dialog = screen.querySelector('[role="dialog"]');
    if (dialog && !oldDialog) returnFocus = key;
    if (ui.sel && key && !active.closest('.rb-detail')) selectedFocus = key;
    const closingDetail = !ui.sel && active?.closest('.rb-detail');
    const focusKey = closingDetail ? selectedFocus : oldDialog && !dialog ? returnFocus : key;
    if (!ui.sel) selectedFocus = null;
    if (dialog && !dialog.contains(document.activeElement)) dialog.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    else if (!dialog && sameView && focusKey) {
      screen.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    }
    for (const [selector, x, y] of scroll) screen.querySelector(selector)?.scrollTo(x, y);
  }

  // ---------- home / campaign ----------
  const stageLabel = (i) => (R.isWild(i) ? 'W' + (i - R.CAMPAIGN + 1) : String(i + 1).padStart(2, '0'));
  function stageRow(i) {
    const b = R.BOSSES[i];
    const open = R.stageOpen(p, i), done = R.stageCleared(p, i), wild = R.isWild(i);
    return h('button', { type: 'button', class: 'rb-stage' + (done ? ' done' : '') + (!open ? ' locked' : '') + (wild ? ' wild' : ''), style: { '--aspect': aspectColor(b.aspect) }, disabled: !open, onclick: () => { realm = i; heroic = false; go('realm'); } },
      h('span', { class: 'stage-index' }, stageLabel(i)),
      h('span', { class: 'rb-crest' }, crest(b.aspect, HERO_MOTIF[b.aspect], b.reward)),
      h('span', { class: 'stage-info' }, h('strong', null, b.title), h('small', null, `${b.name} · ${b.hp} HP · ${R.TIERS[b.ai].name}`), h('small', null, wild ? `${R.ASPECTS[b.aspect].name} rival · ${R.wildGold(i, !done)} gold` : `Relic: ${R.CATALOG[b.reward].name}`)),
      h('span', { class: 'rb-pill' + (done ? ' ok' : open ? ' go' : '') }, done ? (wild ? 'Beaten' : 'Cleared') : open ? 'Battle' : 'Locked'));
  }
  function home() {
    const d = p.duel;
    fill(screen, header('Relicbound', ctx.exit), h('div', { class: 'arc-scroll' },
      h('div', { class: 'relic-hero' },
        h('div', { class: 'relic-kicker' }, 'THE ASTRAL CAMPAIGN'),
        h('h1', null, 'Relicbound'),
        h('p', null, 'Duel rival mages, earn relic packs and build a deck worthy of the Hollow Moon.'),
        h('div', { class: 'arc-metrics' },
          h('span', null, `${R.clears(p)}/${R.CAMPAIGN} realms`),
          h('span', null, `${R.discovered(p)}/${R.ALL.length} cards`),
          h('span', null, `${p.wins} wins`),
          h('span', null, `${p.packs} ${p.packs === 1 ? 'pack' : 'packs'}`))),
      d ? h('div', { class: 'rb-resume' },
        h('div', null, h('strong', null, 'Duel in progress'), h('small', null, `${R.BOSSES[d.stage].name}${d.g.heroic ? ' (Heroic)' : ''} · Round ${d.g.round} · ${d.g.turn === 0 ? 'your turn' : 'rival turn'}`)),
        btn('Resume', () => enterDuel(), 'btn primary')) : null,
      h('div', { class: 'arc-actions' },
        btn(`Deck · ${p.deck.length}/20`, () => { tab = 'deck'; go('collection'); }, 'btn primary'),
        btn('Relic Conclave',()=>{view='conclave';conclave(screen,store,()=>go('home'));}),
        btn('Collection', () => { tab = 'collection'; go('collection'); }, 'btn'),
        btn(p.packs ? `Open packs (${p.packs})` : 'Packs', () => go('packs'), 'btn' + (p.packs ? ' glow' : '')),
        btn('Field guide', () => go('guide'))),
      R.deckProblems(p).length ? h('p', { class: 'fine warn-text' }, 'Your deck needs 20 cards before you can battle. Open Deck and use Auto-complete.') : null,
      h('h2', null, 'Act I · The Astral Road'),
      R.BOSSES.map((b, i) => (b.act === 1 ? stageRow(i) : null)),
      h('h2', null, 'Act II · The Shattered Sky'),
      p.unlocked < R.ACT1 ? h('p', { class: 'fine' }, 'Clear all six realms of Act I to open the Shattered Sky. Each Act II sovereign guards an exclusive legendary relic.') : null,
      R.BOSSES.map((b, i) => (b.act === 2 ? stageRow(i) : null)),
      h('h2', null, 'Act III · The Drowned Stars'),
      p.unlocked2 < R.ACT2 ? h('p', { class: 'fine' }, 'Clear all six realms of Act II to open the Drowned Stars, where Tide magic, Stealth, Freeze and Silence rule. Six more exclusive relics wait there.') : null,
      R.BOSSES.map((b, i) => (b.act === 3 ? stageRow(i) : null)),
      h('h2', null, 'Wandering rivals'),
      h('p', { class: 'fine' }, R.clears(p) < R.WILD_UNLOCK
        ? `Clear ${R.WILD_UNLOCK} realms and twelve wandering duelists start to appear. Each mixes two aspects.`
        : `Repeatable duels against twelve two-aspect decks. First wins give a pack; Heroic replays pay double gold. ${p.wild} wandering ${p.wild === 1 ? 'win' : 'wins'} so far.`),
      R.BOSSES.map((b, i) => (b.act === 0 ? stageRow(i) : null)),
    ));
  }

  function realmView() {
    const b = R.BOSSES[realm];
    const wild = R.isWild(realm);
    const first = !R.stageCleared(p, realm);
    const pw = b.power ? R.POWERS[b.power] : null;
    const relic = b.reward ? R.CATALOG[b.reward] : null;
    const deckOk = !R.deckProblems(p).length;
    const canHeroic = R.heroicOpen(p, realm);
    const hero = heroic && canHeroic;
    const tier = hero ? Math.min(4, b.ai + 1) : b.ai;
    const rewardLine = wild
      ? (first ? `First win: ${R.wildGold(realm, true)} gold and a pack` : `Win: ${R.wildGold(realm, false) * (hero ? 2 : 1)} gold${hero ? ' (Heroic double)' : ''}; every ${R.WIN_PACK_EVERY}rd win adds a pack`)
      : (first ? `First clear: ${relic.name}, ${R.firstClearGold(realm)} gold and ${b.act >= 2 ? 'two packs' : 'a pack'}` : `Replay: ${R.replayGold(realm) * (hero ? 2 : 1)} gold${hero ? ' (Heroic double)' : ''}; every ${R.WIN_PACK_EVERY}rd win adds a pack`);
    const action = p.duel
      ? h('div', { class: 'arc-actions' }, btn('Resume current duel', () => enterDuel(), 'btn primary'), btn('Concede it', () => confirmConcede(), 'btn danger'))
      : h('div', { class: 'arc-actions' }, btn(first ? 'Battle' : hero ? 'Heroic duel' : 'Replay', () => startDuel(realm, hero), 'btn primary', !deckOk), !deckOk ? btn('Fix deck', () => { tab = 'deck'; go('collection'); }) : null);
    const heroicToggle = canHeroic && !p.duel ? h('div', { class: 'rb-heroic', role: 'radiogroup', 'aria-label': 'Difficulty' },
      [['Normal', false], ['Heroic', true]].map(([label, v]) => h('button', { type: 'button', role: 'radio', 'aria-checked': hero === v ? 'true' : 'false', class: 'theme-chip' + (hero === v ? ' on' : ''), onclick: () => { heroic = v; render(); } }, label)),
      h('small', null, `Heroic: rival plays at ${R.TIERS[Math.min(4, b.ai + 1)].name} level with ${R.HEROIC_HP} extra health.`)) : null;
    fill(screen, header(b.title, () => go('home')), h('div', { class: 'arc-scroll' },
      h('div', { class: 'rb-realm', style: { '--aspect': aspectColor(b.aspect) } },
        h('span', { class: 'rb-crest big' }, crest(b.aspect, HERO_MOTIF[b.aspect], b.reward)),
        h('div', null, h('h1', null, b.name), h('p', null, b.blurb),
          h('ul', { class: 'rb-facts' },
            h('li', null, `${b.hp + (hero ? R.HEROIC_HP : 0)} health · ${R.TIERS[tier].name} tactics`),
            h('li', null, pw ? `Hero power — ${pw.name} (${pw.cost}): ${R.powerText(pw)}` : 'No hero power'),
            h('li', null, rewardLine)))),
      relic ? h('div', { class: 'rb-reward' }, cardFace(relic, { cls: 'big', disabled: true }), relic.boss != null ? h('p', { class: 'fine' }, 'Exclusive relic: never found in packs. Once you clear this realm you can also craft it.') : null) : null,
      heroicToggle,
      action,
      p.duel ? h('p', { class: 'fine' }, 'Finish or concede your current duel before starting another.') : null,
    ), ui.overlay);
  }

  // ---------- collection and deck ----------
  function matches(c) {
    if (filter.owned === 'owned' && !p.owned[c.id]) return false;
    if (filter.owned === 'recent' && !p.recent.includes(c.id)) return false;
    if (filter.owned === 'missing' && p.owned[c.id]) return false;
    if (filter.aspect !== 'all' && c.aspect !== filter.aspect) return false;
    if (filter.rarity !== 'all' && c.rarity !== filter.rarity) return false;
    if (filter.type !== 'all' && c.type !== filter.type) return false;
    return true;
  }
  const chips = (key, opts) => h('div', { class: 'arc-filters', role: 'group' }, opts.map(([v, label]) => btn(label, () => { filter[key] = v; render(); }, 'btn chip' + (filter[key] === v ? ' primary' : ''), false, `${key} ${label}`)));
  const inDeck = (id) => p.deck.filter((x) => x === id).length;
  function addToDeck(id) {
    if (p.deck.length >= 20 || inDeck(id) >= Math.min(R.copyLimit(id), p.owned[id])) return false;
    p.deck.push(id);
    save();
    return true;
  }
  function removeFromDeck(id) {
    const i = p.deck.indexOf(id);
    if (i < 0) return;
    p.deck.splice(i, 1);
    save();
  }
  function inspect(id) {
    const c = R.CATALOG[id];
    if (p.owned[id] && !p.seen[id]) {
      p.seen[id] = 1;
      save();
    }
    const n = inDeck(id);
    const lockReason = !R.craftable(p, id) ? `Defeat ${R.BOSSES[c.boss].name} to unlock crafting.` : null;
    ui.overlay = h('div', { class: 'rb-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': c.name },
      h('div', { class: 'rb-sheet' },
        cardFace(c, { cls: 'big', disabled: true, foil: !!p.foil[id] }),
        h('ul', { class: 'rb-gloss' }, kwGloss(c).map((t) => h('li', null, t))),
        h('p', { class: 'fine' }, `Owned ${p.owned[id]}/${R.copyLimit(id)} · In deck ${n} · ${c.rarity}${p.foil[id] ? ' · radiant foil' : ''}`),
        h('div', { class: 'arc-actions' },
          btn('− Deck', () => { removeFromDeck(id); inspect(id); }, 'btn', !n),
          btn('+ Deck', () => { addToDeck(id); inspect(id); }, 'btn', p.deck.length >= 20 || n >= Math.min(R.copyLimit(id), p.owned[id]))),
        lockReason ? h('p', { class: 'fine' }, lockReason)
          : h('div', { class: 'arc-actions' }, btn(p.owned[id] >= R.copyLimit(id) ? 'Fully collected' : `Craft · ${R.PRICE[c.rarity]} gold`, () => {
            if (R.craft(p, id)) { p.seen[id] = 1; save(); haptic(15); toast(`Crafted ${c.name}.`); }
            inspect(id);
          }, 'btn', p.owned[id] >= R.copyLimit(id) || p.gold < R.PRICE[c.rarity])),
        btn('Close', () => { ui.overlay = null; render(); }, 'btn primary')));
    render();
  }
  function collectionView() {
    const recentRank = new Map(p.recent.map((id, i) => [id, i]));
    const shown = R.ALL.filter(matches).sort((a, b) =>
      (sort === 'recent' ? (recentRank.get(a.id) ?? Infinity) - (recentRank.get(b.id) ?? Infinity) : 0) ||
      (sort === 'theme' ? a.aspect.localeCompare(b.aspect) : 0) || a.cost - b.cost || a.name.localeCompare(b.name));
    const byAspect = Object.keys(R.ASPECTS).map((a) => `${R.ASPECTS[a].name} ${R.ALL.filter((c) => c.aspect === a && p.owned[c.id]).length}/${R.ALL.filter((c) => c.aspect === a).length}`);
    const tabs = h('div', { class: 'rb-tabs', role: 'tablist' },
        btn('Collection', () => { tab = 'collection'; render(); }, 'btn' + (tab === 'collection' ? ' primary' : '')),
      btn(`Deck ${p.deck.length}/20`, () => { tab = 'deck'; render(); }, 'btn' + (tab === 'deck' ? ' primary' : '')));
    const results = h('div', {class: 'rb-search-results'});
    function updateCards() {
      const query = searchTerm.trim().toLowerCase();
      const list = shown.filter(c => !query || (c.name + ' ' + R.rulesText(c)).toLowerCase().includes(query));
      fill(results, list.length ? h('div', { class: 'rb-grid' }, list.map((c) => cardFace(c, {
        onClick: () => inspect(c.id), locked: !p.owned[c.id], foil: !!p.foil[c.id], isNew: p.owned[c.id] > 0 && !p.seen[c.id],
        count: p.owned[c.id] ? `${inDeck(c.id)}/${p.owned[c.id]}` : null,
      }))) : h('p', { class: 'fine' }, 'No cards match these filters.'));
    }
    if (tab !== 'deck') updateCards();
    const body = tab === 'deck' ? deckBody() : h('div', null,
      h('p', { class: 'fine' }, `Discovered ${R.discovered(p)}/${R.ALL.length} · ${byAspect.join(' · ')}`),
      h('input', { type: 'search', class: 'rb-search', value: searchTerm, placeholder: 'Search cards or effects', 'aria-label': 'Search cards or effects', oninput: e => { searchTerm = e.target.value; updateCards(); } }),
      h('label', null, 'Sort cards ', h('select', { onchange: e => { sort = e.target.value; render(); } },
        [['cost','Mana cost'],['recent','Latest pack pulls'],['theme','Aspect, then mana']].map(([value,name]) => h('option',{value,selected:sort === value},name)))),
      chips('owned', [['all', 'All'], ['owned', 'Owned'], ['missing', 'Missing'], ['recent', 'Pack pulls']]),
      chips('aspect', [['all', 'Every aspect'], ...Object.entries(R.ASPECTS).map(([k, a]) => [k, a.name])]),
      chips('rarity', [['all', 'Any rarity'], ...R.RARITIES.map((r) => [r, r])]),
      chips('type', [['all', 'Minions & spells'], ['unit', 'Minions'], ['spell', 'Spells']]),
      h('p', { class: 'fine' }, 'Tap a card to inspect it, add it to your deck or craft another copy.'),
      results);

    fill(screen, header('Collection & deck', () => go('home')), h('div', { class: 'arc-scroll' }, tabs, body), ui.overlay);
  }
  function deckBody() {
    const groups = [...new Set(p.deck)].map((id) => R.CATALOG[id]).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    const curve = Array(8).fill(0);
    for (const id of p.deck) curve[Math.min(7, R.CATALOG[id].cost)]++;
    const peak = Math.max(1, ...curve);
    const problems = R.deckProblems(p);
    const unlocked = R.powersFor(p);
    return h('div', null,
      h('p', { class: problems.length ? 'fine warn-text' : 'fine' }, problems.length ? problems.join(' ') : 'Deck ready: 20 cards.'),
      h('div', { class: 'rb-curve', 'aria-label': 'Mana curve' }, curve.map((n, cost) => h('div', { class: 'rb-bar' }, h('span', { style: { '--h': Math.round((n / peak) * 100) + '%' } }), h('b', null, String(n)), h('small', null, cost === 7 ? '7+' : String(cost))))),
      h('details', { class: 'rb-power-picker' }, h('summary', null, 'Hero power · ' + R.POWERS[p.power].name),
      h('div', { class: 'rb-powers' }, Object.values(R.POWERS).filter((pw) => !pw.rival).map((pw) => {
        const ok = unlocked.includes(pw);
        return btn(h('span', null, h('strong', null, `${pw.name} (${pw.cost})`), h('small', null, ok ? R.powerText(pw) : `Clear ${pw.unlock} realms to unlock`)), () => { p.power = pw.id; save(); render(); }, 'btn rb-power' + (p.power === pw.id ? ' primary' : ''), !ok);
      }))),
      h('div', { class: 'arc-actions' },
        btn('Auto-complete', () => { if (R.autoFill(p)) toast('Deck completed.'); save(); render(); }, 'btn primary', p.deck.length >= 20),
        btn('Restore starter', () => { p.deck = [...R.STARTER]; save(); render(); }),
        btn('Clear', () => { p.deck = []; save(); render(); })),
      h('ul', { class: 'rb-decklist' }, groups.map((c) => h('li', { style: { '--aspect': aspectColor(c.aspect), '--rarity': rarityColor(c.rarity) } },
        h('span', { class: 'dl-cost' }, String(c.cost)),
        h('button', { type: 'button', class: 'dl-name', onclick: () => inspect(c.id) }, portrait(c), c.name),
        h('span', { class: 'dl-n' }, '×' + inDeck(c.id)),
        btn('−', () => { removeFromDeck(c.id); render(); }, 'btn', false, 'Remove one ' + c.name)))),
      h('p', { class: 'fine' }, 'Add cards from the Collection tab. At most two copies of a card, one of a legendary.'));
  }

  // ---------- packs ----------
  function packsView() {
    if (opening) return revealView();
    fill(screen, header('Relic packs', () => go('home')), h('div', { class: 'arc-scroll rb-packs' },
      h('div', { class: 'rb-pack' + (p.packs ? ' has' : '') }, h('span', { class: 'rb-pack-art' }, crest('storm', 'star')), h('strong', null, `${p.packs} unopened`)),
      h('div', { class: 'arc-actions' },
        btn('Open a pack', () => openOne(), 'btn primary', !p.packs),
        btn(`Buy a pack · ${R.PACK_PRICE} gold`, () => { if (R.buyPack(p)) { save(); haptic(10); } render(); }, 'btn', p.gold < R.PACK_PRICE)),
      h('p', null, `Each pack holds ${R.PACK_SIZE} cards: three commons (sometimes a rare), one rare or better, and one wild card of any rarity. Cards you can still add are always chosen first, so duplicates only appear once a rarity is complete; a copy beyond the limit becomes gold instead. About one card in twelve is a radiant foil.`),
      h('p', { class: 'fine' }, 'Earn packs by clearing realms for the first time and with every third win. Exclusive relics from Act II never appear in packs.')));
  }
  function openOne() {
    const r = R.openPack(p);
    if (!r) return;
    save(); // credited before the reveal, so closing the app now cannot lose or repeat the pack
    opening = { ...r, revealed: new Set() };
    haptic(20);
    render();
  }
  function revealView() {
    const all = opening.revealed.size === opening.cards.length;
    fill(screen, header('Opening pack', () => { opening = null; go('packs'); }), h('div', { class: 'arc-scroll rb-packs' },
      h('p', { class: 'fine' }, all ? 'All revealed.' : 'Tap each card to reveal it.'),
      h('div', { class: 'rb-reveal' }, opening.cards.map((x, i) => {
        const c = R.CATALOG[x.id];
        if (!opening.revealed.has(i)) return h('button', { type: 'button', class: 'rb-back', style: { '--rarity': rarityColor(c.rarity) }, 'aria-label': 'Reveal card ' + (i + 1), onclick: () => { opening.revealed.add(i); haptic(c.rarity === 'legendary' ? 40 : 8); render(); } }, h('span', null, '✦'));
        return h('div', { class: 'rb-revealed ' + c.rarity }, cardFace(c, { disabled: true, foil: x.foil, isNew: x.isNew, small: true }), h('small', null, x.dup ? `Extra copy → ${x.gold} gold` : x.isNew ? 'New card!' : 'Added to collection'));
      })),
      all ? h('p', null, `${opening.cards.filter((x) => x.isNew).length} new · ${opening.gold ? opening.gold + ' gold from extra copies' : 'no duplicates beyond the limit'}`) : null,
      h('div', { class: 'arc-actions' },
        !all ? btn('Reveal all', () => { opening.cards.forEach((_, i) => opening.revealed.add(i)); render(); }) : null,
        all && p.packs ? btn(`Open another (${p.packs})`, () => { opening = null; openOne(); }, 'btn primary') : null,
        all ? btn('Done', () => { opening = null; go('home'); }, 'btn' + (p.packs ? '' : ' primary')) : null)));
  }

  // ---------- guide ----------
  function guideView() {
    fill(screen, header('Field guide', () => go('home')), h('div', { class: 'arc-scroll' },
      h('h2', null, 'Turns'),
      h('p', null, 'You start with 30 health. Each turn you gain a mana crystal (up to ten), refill your mana and draw a card. Tap a card in your hand to read it, then tap Play, or tap a highlighted target. Before your first move you may replace any opening cards once.'),
      h('h2', null, 'Combat'),
      h('p', null, 'Minions can attack once per turn, starting the turn after they arrive. Tap a glowing minion, then a highlighted enemy. Both minions deal damage at the same time. Minions with Taunt must be attacked first. Reduce the rival hero to zero health to win. An empty deck deals growing fatigue damage.'),
      h('h2', null, 'Hero power'),
      h('p', null, 'Once per turn you may use your hero power for 2 mana. Choose it in the Deck tab; clearing realms unlocks more.'),
      h('h2', null, 'Keywords'),
      h('ul', { class: 'rb-gloss' }, Object.values(R.KEYWORDS).map((k) => h('li', null, h('strong', null, k.name + ': '), k.text)), h('li', null, h('strong', null, 'Spellpower: '), 'Your spells deal that much extra damage.'), h('li', null, h('strong', null, 'Armor: '), 'Absorbs damage to your hero before health.')),
      h('h2', null, 'Effects'),
      h('ul', { class: 'rb-gloss' }, Object.values(R.TERMS).map((k) => h('li', null, h('strong', null, k.name + ': '), k.text))),
      h('h2', null, 'Triggers'),
      h('ul', { class: 'rb-gloss' }, Object.values(R.TRIGGERS).map((k) => h('li', null, h('strong', null, k.name + ': '), k.text))),
      h('h2', null, 'Collecting'),
      h('p', null, 'First clears award a relic card, gold and packs. Replays award gold, and every third win adds a pack. Craft any card with gold (Act II and Act III relics after their realm is cleared). Wandering rivals open after two clears and give a pack on your first win against each. Any cleared realm or beaten rival can be replayed on Heroic for double gold. Decks hold 20 cards, at most two copies, one of a legendary. No purchases or internet are ever required.'),
      h('h2', null, 'Saving'),
      h('p', null, 'Your collection saves instantly. A duel in progress saves after every move: leave with Save and leave, or simply close the app, and resume from the campaign screen.'),
      h('div', { class: 'arc-actions' }, btn(fast() ? 'Rival speed: fast' : 'Rival speed: normal', () => { store.setPref('relics', 'fast', fast() ? 0 : 1); render(); }), btn('Back to campaign', () => go('home'), 'btn primary'))));
  }

  // ---------- duel ----------
  function startDuel(stage, hero = false) {
    if (p.duel || R.deckProblems(p).length || !R.stageOpen(p, stage)) return;
    const g = R.battle(p.deck, stage, Math.random, { power: p.power, heroic: hero && R.heroicOpen(p, stage) });
    R.beginDuel(p, g);
    ui = { sel: null, msg: '', log: false, overlay: null };
    save();
    enterDuel();
  }
  function enterDuel() {
    if (!p.duel) return go('home');
    ui = { sel: null, msg: '', log: false, overlay: null };
    go('duel');
  }
  const G = () => p.duel?.g;
  function after() {
    const g = G();
    ui.sel = null;
    if (g.winner !== null) return finishDuel();
    save();
    render();
    if (g.turn === 1) cpuLoop();
  }
  function act(ok) {
    if (!ok) {
      ui.msg = 'That move is not allowed.';
      render();
      return;
    }
    haptic(8);
    after();
  }
  function cpuLoop() {
    clearTimeout(timer);
    cpuPending = true;
    timer = setTimeout(() => {
      cpuPending = false;
      const g = G();
      if (dead || view !== 'duel' || !g || g.turn !== 1 || g.winner !== null) return;
      R.cpuStep(g, g.stage);
      if (g.winner !== null) return finishDuel();
      save();
      render();
      if (g.turn === 1) cpuLoop();
      else haptic(12);
    }, SPEED[fast() ? 1 : 0]);
  }
  function finishDuel() {
    clearTimeout(timer);
    cpuPending = false;
    const stage = p.duel.stage;
    result = R.settleDuel(p) || { win: false, stage, rounds: 0 };
    save();
    ui = { sel: null, msg: '', log: false, overlay: null };
    fx.replaceChildren();
    if (result.win) haptic(60);
    go('result');
  }
  function confirmConcede() {
    if (!p.duel) return;
    ui.overlay = h('div', { class: 'rb-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Concede' },
      h('div', { class: 'rb-sheet' }, h('h2', null, 'Concede this duel?'), h('p', null, 'It counts as a loss. Your collection and campaign progress are safe.'),
        h('div', { class: 'arc-actions' }, btn('Keep playing', () => { ui.overlay = null; view === 'duel' ? render() : enterDuel(); }, 'btn primary'), btn('Concede', () => { R.forfeit(p.duel.g, 0); finishDuel(); }, 'btn danger'))));
    render();
  }
  function leaveMenu() {
    ui.overlay = h('div', { class: 'rb-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Leave duel' },
      h('div', { class: 'rb-sheet' }, h('h2', null, 'Leave the duel?'), h('p', null, 'Save and leave keeps this duel exactly as it is; resume it from the campaign screen, even after closing the app.'),
        h('div', { class: 'arc-actions' },
          btn('Save and leave', () => { ui.overlay = null; save(); go('home'); }, 'btn primary'),
          btn('Concede', () => confirmConcede(), 'btn danger'),
          btn('Keep playing', () => { ui.overlay = null; render(); }))));
    render();
  }

  function selection() {
    const g = G();
    const sel = ui.sel;
    if (!sel) return { targets: [] };
    if (sel.kind === 'hand') {
      const info = R.playInfo(g, 0, sel.index);
      return { info, targets: info.ok && info.needsTarget ? info.targets : [] };
    }
    if (sel.kind === 'unit') return { targets: R.attackTargets(g, 0, sel.uid) };
    if (sel.kind === 'power') {
      const info = R.powerInfo(g, 0);
      return { info, targets: info.ok && info.needsTarget ? info.targets : [] };
    }
    return { targets: [] };
  }
  function chooseTarget(t) {
    const g = G();
    const sel = ui.sel;
    if (!sel || g.turn !== 0) return false;
    const { targets } = selection();
    if (!targets.includes(t)) return false;
    if (sel.kind === 'hand') act(R.play(g, 0, sel.index, t));
    else if (sel.kind === 'unit') act(R.attack(g, 0, sel.uid, t));
    else if (sel.kind === 'power') act(R.heroPower(g, 0, t));
    return true;
  }
  function tapHand(i) {
    const g = G();
    if (ui.sel?.kind === 'hand' && ui.sel.index === i) {
      const info = R.playInfo(g, 0, i);
      if (g.turn === 0 && info.ok && !info.needsTarget) return act(R.play(g, 0, i));
      ui.sel = null;
    } else ui.sel = { kind: 'hand', index: i };
    ui.msg = '';
    render();
  }
  function tapUnit(u, mine) {
    const g = G();
    if (chooseTarget(u.uid)) return;
    if (mine && g.turn === 0 && R.canAttack(u) && R.attackTargets(g, 0, u.uid).length) ui.sel = ui.sel?.kind === 'unit' && ui.sel.uid === u.uid ? null : { kind: 'unit', uid: u.uid };
    else ui.sel = { kind: 'inspect', uid: u.uid };
    ui.msg = '';
    render();
  }
  function tapHero(enemy) {
    if (chooseTarget(enemy ? 'hero' : 'me')) return;
    ui.sel = null;
    render();
  }
  function tapPower() {
    const g = G();
    const info = R.powerInfo(g, 0);
    if (ui.sel?.kind === 'power') {
      if (info.ok && !info.needsTarget) return act(R.heroPower(g, 0));
      ui.sel = null;
    } else ui.sel = { kind: 'power' };
    render();
  }

  function minionEl(u, s, targets) {
    const g = G();
    const c = R.CATALOG[u.id];
    const mine = s === 0;
    const targetable = targets.includes(u.uid);
    const ready = mine && g.turn === 0 && R.canAttack(u) && R.attackTargets(g, 0, u.uid).length > 0;
    const k = (x) => R.hasKw(u, x);
    const cls = ['rminion', targetable ? 'targetable' : '', ready ? 'ready' : '', ui.sel?.uid === u.uid ? 'selected' : '', k('taunt') ? 'taunt' : '', k('ward') ? 'ward' : '',
      k('stealth') ? 'stealth' : '', u.frozen ? 'frozen' : '', u.mute ? 'muted' : '',
      u.hp < u.maxHp ? 'hurt' : '', mine && u.sick && !u.ready && !u.frozen ? 'sick' : ''].filter(Boolean).join(' ');
    const marks = [k('venom') ? '☠' : '', k('drain') ? '♥' : '', k('charge') ? '»' : '', k('rush') ? '›' : '', k('twin') ? '⨯2' : '', !u.mute && c.sp ? '✧' + c.sp : '', !u.mute && Object.keys(c.on || {}).length ? '✶' : '', u.frozen ? '❄' : ''].filter(Boolean).join(' ');
    return h('button', {
      type: 'button', class: cls, 'data-focus': 'unit-' + u.uid, 'data-fx': String(u.uid), style: { '--aspect': aspectColor(c.aspect), '--rarity': rarityColor(c.rarity) },
      'aria-label': `${mine ? 'Your' : 'Enemy'} ${c.name}, ${u.atk} attack, ${u.hp} health${k('taunt') ? ', Taunt' : ''}${k('ward') ? ', Ward' : ''}${k('stealth') ? ', Stealth' : ''}${k('twin') ? ', Twinstrike' : ''}${u.frozen ? ', frozen' : ''}${u.mute ? ', silenced' : ''}${ready ? ', ready to attack' : ''}${targetable ? ', can be targeted' : ''}`,
      onclick: () => tapUnit(u, mine),
    },
    h('span', { class: 'rm-art' }, portrait(c)),
    h('span', { class: 'rm-name' }, c.name),
    marks ? h('span', { class: 'rm-marks' }, marks) : null,
    h('b', { class: 'rm-atk' + (u.atk > c.atk ? ' up' : '') }, String(u.atk)),
    h('b', { class: 'rm-hp' + (u.hp < u.maxHp ? ' down' : u.hp > c.hp ? ' up' : '') }, String(u.hp)),
    mine && u.sick && !u.ready && !u.frozen ? h('span', { class: 'rm-zz' }, 'z') : null);
  }
  function heroEl(s, targets) {
    const g = G();
    const p0 = g.sides[s];
    const enemy = s === 1;
    const boss = R.BOSSES[g.stage];
    const tid = enemy ? 'hero' : 'me';
    const targetable = targets.includes(tid);
    const pw = R.POWERS[p0.power];
    const powerInfo = !enemy ? R.powerInfo(g, 0) : null;
    return h('div', { class: 'rhero' + (enemy ? ' enemy' : ' ally') + (targetable ? ' targetable' : '') },
      h('button', { type: 'button', class: 'rh-main', 'data-fx': 'h' + s, onclick: () => tapHero(enemy), 'aria-label': `${enemy ? boss.name : 'You'}: ${p0.hp} health${p0.armor ? `, ${p0.armor} armor` : ''}${targetable ? ', can be targeted' : ''}` },
        h('span', { class: 'rh-crest' }, crest(enemy ? boss.aspect : 'radiant', enemy ? HERO_MOTIF[boss.aspect] : 'star', enemy ? boss.reward : null)),
        h('span', { class: 'rh-info' }, h('strong', null, enemy ? boss.name : 'You'), h('small', null, `Mana ${p0.mana}/${p0.maxMana} · ${p0.hand.length} in hand · ${p0.deck.length} in deck`)),
        h('span', { class: 'rh-life' }, p0.armor ? h('b', { class: 'rh-armor' }, '⛨' + p0.armor) : null, h('b', { class: 'rh-hp' + (p0.hp <= 10 ? ' low' : '') }, '♥' + Math.max(0, p0.hp)))),
      pw ? (enemy
        ? h('span', { class: 'rh-power' + (p0.powerUsed ? ' used' : '') }, `${pw.name} (${pw.cost})`)
        : h('button', { type: 'button', class: 'rh-power btn' + (ui.sel?.kind === 'power' ? ' selected' : '') + (powerInfo.ok ? ' ok' : ''), onclick: tapPower, disabled: g.turn !== 0, 'aria-label': `Hero power ${pw.name}, ${pw.cost} mana: ${R.powerText(pw)}` }, `${pw.name} (${pw.cost})`)) : null);
  }
  function abilityButton(c) {
    return btn('Read abilities', () => {
      const terms = Object.values(c.on || {}).flat().map(effect => R.TERMS[effect.do]).filter(Boolean);
      ui.overlay = h('div', {class:'rb-overlay',role:'dialog','aria-modal':'true','aria-label':c.name},
        h('div',{class:'rb-sheet'},h('h2',null,c.name),h('strong',null,`${c.cost} mana · ${c.rarity} · ${typeLine(c)}`),
          h('p',null,R.rulesText(c) || 'This minion uses its printed attack and health.'),
          h('ul',{class:'rb-gloss'},[...kwGloss(c), ...new Set(terms.map(t => t.name + ' — ' + t.text))].map(t => h('li',null,t))),
          btn('Back to duel',()=>{ui.overlay=null;render();},'btn primary')));
      render();
    });
  }
  function detailEl() {
    const g = G();
    const sel = ui.sel;
    if (!sel) {
      const last = g.log.at(-1) || 'The duel begins.';
      const hint = g.turn === 0 ? (R.legalActions(g, 0).length <= 1 ? 'No moves left: end your turn.' : 'Tap a card to read it. Glowing minions can attack.') : 'The rival is taking its turn…';
      return h('div', { class: 'rb-detail' }, h('strong', null, ui.msg || last), h('small', null, hint));
    }
    if (sel.kind === 'hand') {
      const id = g.sides[0].hand[sel.index];
      const c = R.CATALOG[id];
      const info = R.playInfo(g, 0, sel.index);
      const sp = c.type === 'spell' && c.on.play?.some((e) => e.do === 'damage') ? R.spellpower(g, 0) : 0;
      return h('div', { class: 'rb-detail sel' },
        h('strong', null, `${c.name} · ${c.cost} mana${c.type === 'unit' ? ` · ${c.atk}/${c.hp}` : ''}`),
        h('small', null, (R.rulesText(c) || 'No special text.') + (sp ? ` (Spellpower +${sp} active)` : '')),
        h('div', { class: 'rb-detail-actions' },
          abilityButton(c), g.turn !== 0 ? h('em', null, 'Wait for your turn.') : !info.ok ? h('em', null, info.why || 'Cannot play now.') : info.needsTarget ? h('em', null, 'Tap a highlighted target.') : btn('Play', () => act(R.play(g, 0, sel.index)), 'btn primary'),
          btn('Cancel', () => { ui.sel = null; render(); })));
    }
    if (sel.kind === 'power') {
      const pw = R.POWERS[g.sides[0].power];
      const info = R.powerInfo(g, 0);
      return h('div', { class: 'rb-detail sel' }, h('strong', null, `${pw.name} · ${pw.cost} mana`), h('small', null, R.powerText(pw)),
        h('div', { class: 'rb-detail-actions' }, !info.ok ? h('em', null, info.why || 'Not available.') : info.needsTarget ? h('em', null, 'Tap a highlighted target.') : btn('Use', () => act(R.heroPower(g, 0)), 'btn primary'), btn('Cancel', () => { ui.sel = null; render(); })));
    }
    const f = [0, 1].map((s) => g.sides[s].board.find((u) => u.uid === sel.uid)).find(Boolean);
    if (!f) { ui.sel = null; return detailEl(); }
    const c = R.CATALOG[f.id];
    return h('div', { class: 'rb-detail sel' }, h('strong', null, `${c.name} · ${f.atk}/${f.hp}`), h('small', null, R.rulesText(c) || 'No special text.'),
      h('div', { class: 'rb-detail-actions' }, abilityButton(c), h('em', null, sel.kind === 'unit' ? 'Tap a highlighted enemy to attack.' : ''), btn('Close', () => { ui.sel = null; render(); })));
  }
  function mulliganEl() {
    const g = G();
    const marked = ui.mull || (ui.mull = new Set());
    return h('div', { class: 'rb-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Opening hand' },
      h('div', { class: 'rb-sheet wide' }, h('h2', null, 'Opening hand'), h('p', { class: 'fine' }, 'Tap cards to send back. You draw replacements once.'),
        h('div', { class: 'rb-mull' }, g.sides[0].hand.map((id, i) => cardFace(R.CATALOG[id], { small: true, cls: marked.has(i) ? 'marked' : '', onClick: () => { marked.has(i) ? marked.delete(i) : marked.add(i); render(); } }))),
        h('div', { class: 'arc-actions' },
          btn('Keep all', () => { R.mulligan(g, []); ui.mull = null; save(); render(); }),
          btn(marked.size ? `Replace ${marked.size}` : 'Replace selected', () => { R.mulligan(g, [...marked]); ui.mull = null; save(); render(); }, 'btn primary', !marked.size))));
  }
  function playCues(table) {
    const g = G();
    if (!g?.ev?.length) return;
    const cues = g.ev.splice(0);
    const base = fx.getBoundingClientRect();
    for (const c of cues) {
      const el = table.querySelector(`[data-fx="${c.id}"]`);
      if (c.t === 'attack' && el) el.classList.add('lunge');
      if (c.t === 'summon' && el) el.classList.add('arrive');
      if (!el || !['dmg', 'heal', 'ward', 'armor', 'freeze', 'silence'].includes(c.t)) continue;
      if (c.t === 'dmg') el.classList.add('hit');
      const r = el.getBoundingClientRect();
      const label = c.t === 'dmg' ? '−' + c.n : c.t === 'heal' ? '+' + c.n : c.t === 'armor' ? '⛨+' + c.n : c.t === 'freeze' ? '❄ Frozen' : c.t === 'silence' ? 'Silenced' : 'Ward';
      const f = h('span', { class: 'rb-float ' + c.t, style: { left: Math.round(r.left - base.left + r.width / 2) + 'px', top: Math.round(r.top - base.top + r.height / 3) + 'px' } }, label);
      fx.append(f);
      setTimeout(() => f.remove(), 1100);
    }
  }
  function duelView() {
    const g = G();
    if (!g) return go('home');
    const { targets } = selection();
    const [me, foe] = g.sides;
    const boss = R.BOSSES[g.stage];
    const myTurn = g.turn === 0;
    const noMoves = myTurn && R.legalActions(g, 0).length <= 1;
    const table = h('div', { class: 'rb-table', style: { '--aspect': aspectColor(boss.aspect) } },
      heroEl(1, targets),
      h('div', { class: 'rb-row enemy', 'aria-label': 'Enemy minions' }, foe.board.length ? foe.board.map((u) => minionEl(u, 1, targets)) : h('span', { class: 'empty-board' }, 'No enemy minions')),
      h('div', { class: 'rb-mid', 'aria-live': 'polite' }, h('span', null, myTurn ? 'Your turn' : `${boss.name.split(',')[0]} is acting…`), h('small', null, g.log.at(-1) || '')),
      h('div', { class: 'rb-row ally', 'aria-label': 'Your minions' }, me.board.length ? me.board.map((u) => minionEl(u, 0, targets)) : h('span', { class: 'empty-board' }, 'Your minions appear here')),
      heroEl(0, targets),
      detailEl(),
      h('div', { class: 'rb-hand', 'aria-label': 'Your hand' }, me.hand.map((id, i) => {
        const info = myTurn ? R.playInfo(g, 0, i) : { ok: false };
        return cardFace(R.CATALOG[id], { small: true, focusKey: 'hand-' + id + '-' + i, playable: info.ok, selected: ui.sel?.kind === 'hand' && ui.sel.index === i, onClick: () => tapHand(i) });
      })),
      h('div', { class: 'rb-actions' },
        btn('Log', () => { ui.log = !ui.log; render(); }, 'btn' + (ui.log ? ' primary' : '')),
        btn(myTurn ? 'End turn' : 'Rival turn', () => { if (!myTurn) return; ui.sel = null; act(R.endTurn(g, 0)); }, 'btn primary end' + (noMoves ? ' glow' : ''), !myTurn)),
    );
    const logEl = ui.log ? h('div', { class: 'rb-log' }, h('strong', null, 'Duel log'), h('ol', null, [...g.log].reverse().map((t) => h('li', null, t)))) : null;
    fill(screen, h('header', { class: 'arc-header' }, btn('‹ Menu', leaveMenu), h('strong', null, `Round ${g.round}`), h('span', { class: 'arc-gold' }, g.heroic ? `Heroic · ${R.TIERS[R.tierFor(g.stage, g)].name}` : `${R.TIERS[boss.ai].name} rival`)),
      table, logEl, g.mull && myTurn && g.round === 1 && !ui.overlay ? mulliganEl() : null, ui.overlay);
    playCues(table);
    if (g.turn === 1 && g.winner === null && !cpuPending) cpuLoop();
  }

  function resultView() {
    const r = result || { win: false, stage: realm, rounds: 0 };
    const b = R.BOSSES[r.stage];
    const card = r.card ? R.CATALOG[r.card] : null;
    const score = r.win ? (R.isWild(r.stage) ? 150 + 100 * b.ai : 100 * (r.stage + 1)) * (r.heroic ? 2 : 1) + Math.max(0, 30 - r.rounds) : 0;
    fill(screen, header(r.win ? 'Victory' : 'Defeat', () => go('home')), h('div', { class: 'arc-scroll relic-result' },
      h('div', { class: 'result-sigil' }, r.win ? '✧' : '◇'),
      h('h1', null, r.win ? 'Realm conquered' : 'The rival prevailed'),
      h('p', null, `${b.name} · ${r.rounds} rounds`),
      r.win ? h('p', null, `Earned ${r.gold} gold${r.salvage ? ` (+${r.salvage} for an extra relic copy)` : ''}${r.packs ? ` and ${r.packs} ${r.packs === 1 ? 'pack' : 'packs'}` : ''}.`) : h('p', null, 'Your collection and unlocked realms are safe. Try a different deck or hero power.'),
      card ? cardFace(card, { cls: 'big', disabled: true, isNew: true }) : null,
      r.win && r.first && r.stage === R.ACT1 - 1 ? h('p', null, 'Act II, the Shattered Sky, is now open.') : null,
      r.win && r.first && r.stage === R.ACT1 + R.ACT2 - 1 ? h('p', null, 'Act III, the Drowned Stars, is now open.') : null,
      r.win && r.heroic ? h('p', null, 'Heroic victory: double gold.') : null,
      h('div', { class: 'arc-actions col' },
        p.packs ? btn(`Open packs (${p.packs})`, () => go('packs'), 'btn primary') : null,
        btn('Back to campaign', () => go('home'), 'btn' + (p.packs ? '' : ' primary')),
        btn('Finish session', () => ctx.finish({ score, level: r.stage + 1, completed: true, extra: [r.win ? 'Victory' : 'Defeat', `${b.title}`, ...(r.win ? [`Gold earned: ${r.gold}`, card ? `New card: ${card.name}` : 'Replay reward'] : [])] })))));
  }

  const onVis = () => {
    if (!document.hidden && view === 'duel' && G()?.turn === 1 && G()?.winner === null) cpuLoop();
  };
  document.addEventListener('visibilitychange', onVis);
  render();
  return {
    destroy() {
      dead = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    },
    pause() {
      clearTimeout(timer);
      cpuPending = false;
      if (p.duel) save();
    },
    onBack() {
      if (ui.overlay) { ui.overlay = null; render(); return true; }
      if (view === 'duel') { leaveMenu(); return true; }
      if (view !== 'home') { opening = null; go('home'); return true; }
      return false;
    },
  };
}
