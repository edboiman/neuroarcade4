// Relicbound collection, campaign progress, packs and rewards. Pure functions over a plain profile object.
//
// Save compatibility (key `neuroarcade.v1.save.relics`):
//  * V4 wrote { owned, deck, unlocked (0-6), gold, wins }. Every V4 field keeps its meaning; new fields are additive.
//  * `unlocked` stays the Act I clear count (0-6) and `unlocked2` is the Act II clear count (0-6), so a V4 build
//    reading a new save sees exactly the progress it understands. 4.2 adds `unlocked3` (Act III clears, 0-6),
//    `wildMask` (bit n = wandering rival n beaten), `wild` (wandering wins) and `heroics` (Heroic wins): additive.
//  * The same profile is mirrored to `neuroarcade.v1.save.relics_ext`. A V4 build that saves after a rollback drops
//    new fields from the main key only; `mergeSaves` restores them from the mirror on the next upgrade.
import { BOSSES, ORIGIN, POWERS, STARTER, RARITIES } from './cards-data.js';
import { ALL, CATALOG, restore } from './cards-rules.js';

export const PRICE = { common: 35, rare: 75, epic: 150, legendary: 300 }; // crafting cost (unchanged from V4)
export const SALVAGE = { common: 10, rare: 25, epic: 60, legendary: 150 }; // gold for a copy beyond the limit
export const PACK_PRICE = 100;
export const PACK_SIZE = 5;
export const WELCOME_PACKS = 2;
export const ACT1 = BOSSES.filter((b) => b.act === 1).length; // 6
export const ACT2 = BOSSES.filter((b) => b.act === 2).length; // 6
export const ACT3 = BOSSES.filter((b) => b.act === 3).length; // 6
export const CAMPAIGN = ACT1 + ACT2 + ACT3; // campaign stages come first, in act order
export const WILD = BOSSES.length - CAMPAIGN; // wandering rivals follow the campaign
export const WILD_UNLOCK = 2; // realm clears needed before wandering rivals appear
export const isWild = (stage) => Number.isInteger(stage) && stage >= CAMPAIGN && stage < BOSSES.length;
export const wildGold = (stage, first) => (first ? 100 : 35) + BOSSES[stage].ai * (first ? 20 : 10);
export const PROFILE_VERSION = 2;

export const copyLimit = (id) => (CATALOG[id]?.rarity === 'legendary' ? 1 : 2);
export const collectible = (id) => !!CATALOG[id] && !CATALOG[id].token;
const count = (a, id) => a.filter((x) => x === id).length;
const int = (x, min, max, d = 0) => (Number.isInteger(x) ? Math.max(min, Math.min(max, x)) : d);

export const clears = (p) => p.unlocked + p.unlocked2 + (p.unlocked3 || 0);
export function stageOpen(p, stage) {
  if (!Number.isInteger(stage) || stage < 0) return false;
  if (stage < ACT1) return stage <= p.unlocked;
  if (stage < ACT1 + ACT2) return p.unlocked >= ACT1 && stage - ACT1 <= p.unlocked2;
  if (stage < CAMPAIGN) return p.unlocked2 >= ACT2 && stage - ACT1 - ACT2 <= (p.unlocked3 || 0);
  return isWild(stage) && clears(p) >= WILD_UNLOCK;
}
export function stageCleared(p, stage) {
  if (!Number.isInteger(stage) || stage < 0) return false;
  if (stage < ACT1) return stage < p.unlocked;
  if (stage < ACT1 + ACT2) return stage - ACT1 < p.unlocked2;
  if (stage < CAMPAIGN) return stage - ACT1 - ACT2 < (p.unlocked3 || 0);
  return isWild(stage) && !!((p.wildMask || 0) & (1 << (stage - CAMPAIGN)));
}
// Heroic difficulty is offered for any realm already cleared and for wandering rivals already beaten.
export const heroicOpen = (p, stage) => stageCleared(p, stage);
export const craftable = (p, id) => collectible(id) && (CATALOG[id].boss == null || stageCleared(p, CATALOG[id].boss));
export const powersFor = (p) => Object.values(POWERS).filter((pw) => !pw.rival && clears(p) >= pw.unlock);
export const inPacks = (c) => !c.token && c.boss == null;
const PACK_POOL = Object.fromEntries(RARITIES.map((r) => [r, ALL.filter((c) => inPacks(c) && c.rarity === r).map((c) => c.id)]));

// Sanitizes any stored or imported profile (V4, current or hostile) into a valid current profile.
export function profile(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const fresh = r.v !== PROFILE_VERSION;
  const owned = Object.fromEntries(ALL.map((c) => [c.id, Math.max(count(STARTER, c.id), Math.min(copyLimit(c.id), Number.isInteger(r.owned?.[c.id]) ? r.owned[c.id] : 0))]));
  const deck = [];
  for (const id of Array.isArray(r.deck) ? r.deck.slice(0, 20) : STARTER) if (collectible(id) && count(deck, id) < owned[id]) deck.push(id);
  const flags = (src, keep) => Object.fromEntries(ALL.filter((c) => keep(c.id) && src && typeof src === 'object' && src[c.id] === 1).map((c) => [c.id, 1]));
  const p = {
    v: PROFILE_VERSION,
    rev: int(r.rev, 0, 1e9),
    recent: [...new Set(Array.isArray(r.recent) ? r.recent.filter(id => owned[id] > 0) : [])].slice(0, ALL.length),
    owned,
    deck,
    unlocked: int(r.unlocked, 0, ACT1),
    unlocked2: 0,
    gold: int(r.gold, 0, 999999),
    wins: int(r.wins, 0, 999999),
    losses: int(r.losses, 0, 999999),
    packs: Math.min(999, int(r.packs, 0, 999) + (fresh ? WELCOME_PACKS : 0)),
    opened: int(r.opened, 0, 1e6),
    seed: Number.isInteger(r.seed) ? r.seed | 0 : 0x2545f491,
    foil: flags(r.foil, (id) => owned[id] > 0),
    // Cards already owned before this version are not announced as new.
    seen: fresh ? Object.fromEntries(ALL.filter((c) => owned[c.id] > 0).map((c) => [c.id, 1])) : flags(r.seen, (id) => owned[id] > 0),
    power: 'kindle',
    duelSeq: int(r.duelSeq, 0, 1e9),
    claimed: int(r.claimed, 0, 1e9),
    unlocked3: 0,
    wildMask: int(r.wildMask, 0, 2 ** WILD - 1),
    wild: int(r.wild, 0, 999999),
    heroics: int(r.heroics, 0, 999999),
    duel: null,
  };
  p.unlocked2 = p.unlocked >= ACT1 ? int(r.unlocked2, 0, ACT2) : 0;
  p.unlocked3 = p.unlocked2 >= ACT2 ? int(r.unlocked3, 0, ACT3) : 0;
  if (typeof r.power === 'string' && powersFor(p).some((pw) => pw.id === r.power)) p.power = r.power;
  if (r.duel && typeof r.duel === 'object' && Number.isInteger(r.duel.id) && r.duel.id > p.claimed) {
    const g = restore(r.duel.g);
    if (g && stageOpen(p, g.stage)) p.duel = { id: r.duel.id, stage: g.stage, g };
  }
  if (p.duel) p.duelSeq = Math.max(p.duelSeq, p.duel.id);
  return p;
}

// Combine the main save and its mirror. See the header comment.
export function mergeSaves(base, ext) {
  const okObj = (x) => x && typeof x === 'object';
  if (!okObj(ext)) return base ?? null;
  if (!okObj(base)) return null; // V4 erase removes the primary key and leaves an orphan mirror.
  if (Number.isInteger(base.rev)) return base; // written by this version: authoritative
  // The main save was rewritten by an older build after the mirror: its V4 fields win, new fields come from the mirror.
  const owned = {};
  for (const c of ALL) owned[c.id] = Math.max(Number.isInteger(base.owned?.[c.id]) ? base.owned[c.id] : 0, Number.isInteger(ext.owned?.[c.id]) ? ext.owned[c.id] : 0);
  const unlocked = Math.max(int(base.unlocked, 0, ACT1), int(ext.unlocked, 0, ACT1));
  const legacyIds = new Set(ORIGIN.map((c) => c.id));
  const projected = Array.isArray(ext.deck) ? ext.deck.filter((id) => legacyIds.has(id)) : [];
  const edited = Array.isArray(base.deck) && JSON.stringify(base.deck) !== JSON.stringify(projected);
  // An explicit V4 edit wins, including its ordering and an intentionally incomplete deck.
  return { ...ext, owned, deck: edited ? base.deck : ext.deck, unlocked, gold: int(base.gold, 0, 999999), wins: Math.max(int(base.wins, 0, 999999), int(ext.wins, 0, 999999)), rev: int(ext.rev, 0, 1e9) };
}

// ---- crafting and packs ----
export function craft(p, id) {
  const c = CATALOG[id];
  if (!c || !craftable(p, id) || p.owned[id] >= copyLimit(id) || p.gold < PRICE[c.rarity]) return false;
  p.gold -= PRICE[c.rarity];
  p.owned[id]++;
  return true;
}
export function buyPack(p) {
  if (p.gold < PACK_PRICE || p.packs >= 999) return false;
  p.gold -= PACK_PRICE;
  p.packs++;
  return true;
}
function rng32(p) {
  const a = (p.seed = (p.seed + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const SLOT_ODDS = [
  [['common', 85], ['rare', 15]],
  [['common', 85], ['rare', 15]],
  [['common', 85], ['rare', 15]],
  [['rare', 74], ['epic', 21], ['legendary', 5]],
  [['common', 40], ['rare', 38], ['epic', 16], ['legendary', 6]],
];
export const PACK_ODDS = SLOT_ODDS;
function roll(p, odds) {
  let x = rng32(p) * odds.reduce((a, [, w]) => a + w, 0);
  for (const [r, w] of odds) if ((x -= w) < 0) return r;
  return odds[odds.length - 1][0];
}
// Opens one pack, credits it immediately and returns what was found. Duplicate protection: a card is drawn
// from those you can still add whenever any are left in that rarity; extra copies become gold.
export function openPack(p) {
  if (p.packs < 1) return null;
  p.packs--;
  p.opened++;
  const cards = [];
  let gold = 0;
  for (const odds of SLOT_ODDS) {
    const rarity = roll(p, odds);
    const pool = PACK_POOL[rarity];
    const open = pool.filter((id) => p.owned[id] < copyLimit(id));
    const from = open.length ? open : pool;
    const id = from[Math.floor(rng32(p) * from.length)];
    const foil = rng32(p) < 1 / 12;
    if (p.owned[id] < copyLimit(id)) {
      const isNew = p.owned[id] === 0;
      p.owned[id]++;
      if (foil) p.foil[id] = 1;
      cards.push({ id, foil, isNew, dup: false, gold: 0 });
    } else {
      const g = SALVAGE[CATALOG[id].rarity];
      gold += g;
      if (foil) p.foil[id] = 1;
      cards.push({ id, foil, isNew: false, dup: true, gold: g });
    }
  }
  p.recent = [...new Set([...cards.filter(c => !c.dup).map(c => c.id), ...p.recent])];
  p.gold = Math.min(999999, p.gold + gold);
  return { cards, gold };
}

// ---- campaign rewards ----
export const firstClearGold = (stage) => 75 + stage * 20;
export const replayGold = (stage) => 25 + stage * 5;
export const WIN_PACK_EVERY = 3;
// V4 API, extended: credits a win at `stage`. Returns null for a stage that is not open.
// `heroic` doubles replay gold (Heroic is only offered once a stage is cleared).
export function reward(p, stage, heroic = false) {
  if (!Number.isInteger(stage) || stage < 0 || stage >= BOSSES.length || !stageOpen(p, stage)) return null;
  let card = null, salvage = 0, packs = 0, gold;
  const first = !stageCleared(p, stage);
  if (isWild(stage)) {
    p.wildMask |= 1 << (stage - CAMPAIGN);
    p.wild = Math.min(999999, p.wild + 1);
    gold = wildGold(stage, first) * (heroic && !first ? 2 : 1);
    if (first) packs++;
  } else {
    const act = BOSSES[stage].act;
    if (first) {
      if (act === 1) p.unlocked++;
      else if (act === 2) p.unlocked2++;
      else p.unlocked3++;
      const id = BOSSES[stage].reward;
      if (p.owned[id] < copyLimit(id)) {
        p.owned[id]++;
        card = id;
      } else salvage = SALVAGE[CATALOG[id].rarity];
      packs += act >= 2 ? 2 : 1;
    }
    gold = first ? firstClearGold(stage) : replayGold(stage) * (heroic ? 2 : 1);
  }
  if (heroic && !first) p.heroics = Math.min(999999, p.heroics + 1);
  p.gold = Math.min(999999, p.gold + gold + salvage);
  p.wins++;
  if (p.wins % WIN_PACK_EVERY === 0) packs++;
  p.packs = Math.min(999, p.packs + packs);
  return { gold, card, first, packs, salvage, heroic: heroic && !first };
}

// Starts tracking a duel for resume. The duel object is stored live and saved after each action.
export function beginDuel(p, g) {
  p.duelSeq++;
  p.duel = { id: p.duelSeq, stage: g.stage, g };
  return p.duel.id;
}
// Settles a finished duel exactly once (the duel id is recorded before rewards are returned).
export function settleDuel(p) {
  const d = p.duel;
  if (!d || d.g.winner === null) return null;
  p.duel = null;
  if (d.id <= p.claimed) return null;
  p.claimed = d.id;
  if (d.g.winner === 0) return { win: true, stage: d.stage, rounds: d.g.round, ...reward(p, d.stage, d.g.heroic === true) };
  p.losses++;
  return { win: false, stage: d.stage, rounds: d.g.round };
}

// ---- deck helpers ----
export function deckProblems(p, deck = p.deck) {
  const out = [];
  if (deck.length !== 20) out.push(`Deck has ${deck.length} of 20 cards.`);
  for (const id of new Set(deck)) {
    if (!collectible(id)) out.push(`Unknown card ${id}.`);
    else if (count(deck, id) > Math.min(copyLimit(id), p.owned[id])) out.push(`Too many copies of ${CATALOG[id].name}.`);
  }
  return out;
}
// Rough worth of an effect list, used only to rank cards for Auto-complete.
const MULTI = new Set(['foeMinions', 'myMinions', 'otherMyMinions', 'allMinions', 'foes']);
function fxWorth(fx, target) {
  let v = 0;
  for (const e of fx || []) {
    const k = (e.times || 1) * (MULTI.has(e.to) ? 1.8 : 1);
    const own = e.to === 'target' && target === 'myMinion';
    switch (e.do) {
      case 'damage': v += (e.to === 'hero' ? -0.6 : 1) * e.n * k; break;
      case 'heal': v += 0.45 * e.n * k; break;
      case 'draw': v += 2 * e.n; break;
      case 'summon': { const t = CATALOG[e.card]; v += (e.n || 1) * (t.atk + t.hp) * 0.8; break; }
      case 'buff': v += ((e.atk || 0) + (e.hp || 0)) * k * 0.9; break;
      case 'armor': v += 0.5 * e.n; break;
      case 'destroy': v += own ? -3 : 5 * k; break;
      case 'grant': v += 1.5 * k; break;
      case 'ramp': v += 2.5 * e.n; break;
      case 'freeze': v += 1.4 * k; break;
      case 'silence': v += 1.8 * k; break;
      case 'bounce': v += own ? 0.5 : 2.5 * k; break;
      case 'gain': v += 1.8 * (e.n || 1); break;
      default: break;
    }
  }
  return v;
}
const KW_WORTH = { taunt: 1.5, charge: 1.5, rush: 1.2, ward: 1.8, drain: 1.2, venom: 2, stealth: 1.2, twin: 2 };
const cardScore = (c) => {
  const rare = { common: 0, rare: 0.3, epic: 0.6, legendary: 0.9 }[c.rarity];
  if (c.type === 'spell') return (fxWorth(c.on.play, c.target) + 1) / Math.max(1, c.cost) + rare;
  const kw = (c.kw || []).reduce((a, k) => a + (KW_WORTH[k] || 1), 0) + (c.kw?.includes('twin') ? c.atk * 0.8 : 0);
  const fx = Object.values(c.on || {}).reduce((a, f) => a + fxWorth(f, c.target), 0);
  return (c.atk + c.hp + kw + fx + (c.sp || 0) * 1.5) / Math.max(1, c.cost) + rare;
};
const MIN_UNITS = 13, MAX_SPELLS = 7;
// Fills the deck to 20 with owned cards: a core of minions on a smooth mana curve, then the best spells.
export function autoFill(p) {
  const want = [0, 3, 4, 4, 3, 2, 2, 1, 1, 1, 1];
  const inDeck = (id) => count(p.deck, id);
  const curve = (cost) => p.deck.filter((id) => Math.min(10, CATALOG[id].cost) === Math.min(10, cost)).length;
  const kind = (type) => p.deck.filter((id) => CATALOG[id].type === type).length;
  const rank = (c) => cardScore(c) + (curve(c.cost) < (want[Math.min(10, c.cost)] || 1) ? 3 : 0);
  while (p.deck.length < 20) {
    let options = ALL.filter((c) => inDeck(c.id) < Math.min(copyLimit(c.id), p.owned[c.id]));
    if (!options.length) break;
    const units = options.filter((c) => c.type === 'unit');
    const spells = options.filter((c) => c.type === 'spell');
    if (kind('unit') < MIN_UNITS && units.length) options = units;
    else if (kind('spell') >= MAX_SPELLS && units.length) options = units;
    else if (kind('unit') >= MIN_UNITS && kind('spell') < MAX_SPELLS && spells.length) options = [...units, ...spells];
    options.sort((a, b) => rank(b) - rank(a));
    p.deck.push(options[0].id);
  }
  return p.deck.length === 20;
}
export const discovered = (p) => ALL.filter((c) => p.owned[c.id] > 0).length;
