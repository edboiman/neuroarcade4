// Relicbound card catalog and campaign data. Pure data, no DOM, no randomness.
// Card IDs are permanent save keys: never rename or remove one. Add new cards at the end of a list.
//
// Card shape:
//   { id, name, type:'unit'|'spell', cost, rarity, aspect, art, set ('origin' | 'astral' | 'tidal'),
//     atk, hp, kw:[keywords], sp (spellpower), target (targeting rule), on:{ trigger: [effects] },
//     boss (stage index whose first clear unlocks it), token (not collectible) }
// Triggers: play (Arrival / spell effect), death (Farewell), dusk (end of your turn),
//           dawn (start of your turn), cast (Spellbound: after you cast a spell), ally (Rally: you summon another minion)
// Effects:  { do, n, to, card, atk, hp, kw, times }   (see cards-rules.js `resolve`)
//           do: damage heal draw summon buff armor destroy grant ramp freeze silence bounce gain

export const KEYWORDS = {
  taunt: { name: 'Taunt', text: 'Enemy minions must attack this first.' },
  charge: { name: 'Charge', text: 'Can attack immediately.' },
  rush: { name: 'Rush', text: 'Can attack enemy minions the turn it is summoned.' },
  ward: { name: 'Ward', text: 'Ignores the first damage it would take.' },
  drain: { name: 'Drain', text: 'Combat damage this deals also heals your hero.' },
  venom: { name: 'Venom', text: 'Destroys any minion it damages in combat.' },
  stealth: { name: 'Stealth', text: 'Cannot be attacked or targeted by the enemy until it attacks.' },
  twin: { name: 'Twinstrike', text: 'Can attack twice each turn.' },
};
// Effect terms explained in the field guide.
export const TERMS = {
  freeze: { name: 'Freeze', text: 'A frozen minion cannot attack during its next turn.' },
  silence: { name: 'Silence', text: 'Removes a minion’s keywords, Spellpower and card text. Its stats stay.' },
  bounce: { name: 'Return', text: 'Sends a minion back to its owner’s hand with its original stats. Tokens vanish; a full hand burns it.' },
};
export const TRIGGERS = {
  play: { name: 'Arrival', text: 'Happens when you play the card from your hand.' },
  death: { name: 'Farewell', text: 'Happens when the minion is destroyed.' },
  dusk: { name: 'Dusk', text: 'Happens at the end of your turn.' },
  dawn: { name: 'Dawn', text: 'Happens at the start of your turn.' },
  cast: { name: 'Spellbound', text: 'Happens after you cast a spell.' },
  ally: { name: 'Rally', text: 'Happens when you summon another minion.' },
};
export const ASPECTS = {
  ember: { name: 'Ember', color: '#ff7a45', text: 'Aggression: Charge, burn and direct damage.' },
  frost: { name: 'Frost', color: '#7fd3ff', text: 'Control: armor, Taunt and removal.' },
  grove: { name: 'Grove', color: '#7ee07a', text: 'Swarm: summons, Rally and buffs.' },
  storm: { name: 'Storm', color: '#b99bff', text: 'Spells: Spellpower, Spellbound and card draw.' },
  radiant: { name: 'Radiant', color: '#ffd76a', text: 'Protection: Ward, healing and Dawn.' },
  umbral: { name: 'Umbral', color: '#d06bd6', text: 'Attrition: Venom, Drain, Stealth and Farewell.' },
  tide: { name: 'Tide', color: '#3fd6c6', text: 'Tempo: Freeze, return to hand and extra cards.' },
};
export const RARITIES = ['common', 'rare', 'epic', 'legendary'];

// ---- effect helpers ----
const dmg = (n, to = 'target', times) => ({ do: 'damage', n, to, ...(times ? { times } : {}) });
const heal = (n, to = 'hero') => ({ do: 'heal', n, to });
const draw = (n = 1) => ({ do: 'draw', n });
const summon = (card, n = 1) => ({ do: 'summon', card, n });
const buff = (atk, hp, to = 'target') => ({ do: 'buff', atk, hp, to });
const armor = (n) => ({ do: 'armor', n });
const destroy = (to = 'target') => ({ do: 'destroy', to });
const grant = (kw, to = 'target') => ({ do: 'grant', kw, to });
const ramp = (n = 1) => ({ do: 'ramp', n });
const freeze = (to = 'target') => ({ do: 'freeze', to });
const silence = (to = 'target') => ({ do: 'silence', to });
const bounce = (to = 'target') => ({ do: 'bounce', to });
const gain = (card, n = 1) => ({ do: 'gain', card, n });

// ---- builders ----
// Original V4 cards keep their exact IDs, stats and legacy fields (keyword / effect / power).
const legacyUnit = (id, name, cost, atk, hp, rarity, art, keyword, aspect) => ({
  id, name, cost, atk, hp, rarity, art, keyword: keyword || '', type: 'unit', aspect, set: 'origin',
  kw: keyword ? [keyword.toLowerCase()] : [], on: {},
});
const LEGACY_FX = {
  damage: (n) => [dmg(n)], heal: (n) => [heal(n)], draw: (n) => [draw(n)], sweep: (n) => [dmg(n, 'foeMinions')],
};
const legacySpell = (id, name, cost, rarity, art, effect, power, aspect) => ({
  id, name, cost, rarity, art, effect, power, type: 'spell', aspect, set: 'origin',
  kw: [], on: { play: LEGACY_FX[effect](power) }, target: effect === 'damage' ? 'foe' : null,
});
const unit = (id, name, cost, atk, hp, rarity, aspect, art, o = {}) => ({
  id, name, cost, atk, hp, rarity, aspect, art, type: 'unit', set: o.set || 'astral',
  kw: o.kw || [], on: o.on || {}, target: o.target || null, ...(o.sp ? { sp: o.sp } : {}), ...(o.boss != null ? { boss: o.boss } : {}),
  keyword: o.kw?.length ? KEYWORDS[o.kw[0]].name : '',
});
const spell = (id, name, cost, rarity, aspect, art, fx, target = null, o = {}) => ({
  id, name, cost, rarity, aspect, art, type: 'spell', set: o.set || 'astral', kw: [], on: { play: fx }, target,
  ...(o.boss != null ? { boss: o.boss } : {}),
});
const token = (id, name, cost, atk, hp, aspect, art, kw = [], plural) => ({
  id, name, plural: plural || name + 's', cost, atk, hp, rarity: 'common', aspect, art, type: 'unit', set: 'token', token: true, kw, on: {}, keyword: kw.length ? KEYWORDS[kw[0]].name : '',
});

// The 32 original cards, in their original order (the starter deck is the first ten, two copies each).
export const ORIGIN = [
  legacyUnit('fox', 'Ember Fox', 1, 2, 1, 'common', 'fox', '', 'ember'),
  legacyUnit('guard', 'Stone Sentinel', 2, 1, 4, 'common', 'shield', 'Taunt', 'frost'),
  legacyUnit('scout', 'Moon Scout', 1, 1, 2, 'common', 'moon', '', 'radiant'),
  legacyUnit('wolf', 'Frost Wolf', 2, 3, 2, 'common', 'wolf', '', 'frost'),
  legacyUnit('rider', 'Dawn Rider', 3, 3, 2, 'common', 'blade', 'Charge', 'radiant'),
  legacyUnit('golem', 'Iron Golem', 4, 4, 5, 'common', 'golem', '', 'frost'),
  legacyUnit('owl', 'Rune Owl', 3, 2, 4, 'common', 'owl', '', 'storm'),
  legacyUnit('giant', 'Hill Giant', 5, 5, 6, 'common', 'golem', '', 'grove'),
  legacySpell('bolt', 'Arc Bolt', 2, 'common', 'bolt', 'damage', 3, 'storm'),
  legacySpell('heal', 'Renewal', 2, 'common', 'leaf', 'heal', 5, 'radiant'),
  legacyUnit('wisp', 'Lantern Wisp', 1, 2, 2, 'rare', 'flame', '', 'ember'),
  legacyUnit('knight', 'Silver Knight', 3, 3, 4, 'rare', 'shield', 'Taunt', 'radiant'),
  legacyUnit('lynx', 'Shadow Lynx', 3, 4, 2, 'rare', 'wolf', 'Charge', 'umbral'),
  legacyUnit('oak', 'Ancient Oak', 4, 3, 7, 'rare', 'leaf', 'Taunt', 'grove'),
  legacySpell('study', 'Star Study', 2, 'rare', 'moon', 'draw', 2, 'storm'),
  legacySpell('storm', 'Thunder Ring', 4, 'rare', 'bolt', 'sweep', 2, 'storm'),
  legacyUnit('drake', 'Ash Drake', 5, 6, 4, 'epic', 'dragon', 'Charge', 'ember'),
  legacyUnit('warden', 'Crystal Warden', 5, 4, 8, 'epic', 'golem', 'Taunt', 'frost'),
  legacySpell('inferno', 'Solar Spear', 4, 'epic', 'flame', 'damage', 7, 'ember'),
  legacySpell('bloom', 'Wild Bloom', 3, 'rare', 'leaf', 'heal', 8, 'grove'),
  legacyUnit('phoenix', 'Sun Phoenix', 7, 7, 5, 'legendary', 'flame', 'Charge', 'ember'),
  legacyUnit('leviathan', 'Astral Leviathan', 8, 8, 10, 'legendary', 'dragon', 'Taunt', 'frost'),
  legacyUnit('stag', 'Celestial Stag', 6, 6, 8, 'epic', 'leaf', '', 'grove'),
  legacySpell('eclipse', 'Eclipse', 6, 'legendary', 'moon', 'sweep', 5, 'umbral'),
  legacyUnit('squire', 'Iron Squire', 2, 2, 3, 'common', 'blade', '', 'radiant'),
  legacyUnit('moth', 'Dream Moth', 1, 1, 3, 'rare', 'owl', '', 'umbral'),
  legacyUnit('wyrm', 'Glacier Wyrm', 6, 7, 7, 'epic', 'dragon', '', 'frost'),
  legacySpell('spark', 'Spark', 1, 'common', 'bolt', 'damage', 1, 'storm'),
  legacyUnit('oracle', 'Star Oracle', 4, 4, 4, 'rare', 'moon', '', 'storm'),
  legacyUnit('citadel', 'Living Citadel', 7, 5, 12, 'epic', 'shield', 'Taunt', 'frost'),
  legacyUnit('griffin', 'Royal Griffin', 4, 5, 3, 'rare', 'owl', 'Charge', 'radiant'),
  legacySpell('comet', 'Cometfall', 5, 'epic', 'bolt', 'damage', 9, 'ember'),
];

// Summoned by effects only; never in packs or decks.
export const TOKENS = [
  token('sapling', 'Sapling', 1, 1, 1, 'grove', 'sprout'),
  token('treant', 'Treant', 2, 2, 2, 'grove', 'tree', ['taunt']),
  token('spiritwolf', 'Spirit Wolf', 2, 2, 2, 'grove', 'wolf', ['rush'], 'Spirit Wolves'),
  token('bonerat', 'Bone Rat', 1, 1, 1, 'umbral', 'rat'),
  token('skeleton', 'Skeleton', 2, 2, 2, 'umbral', 'skull'),
  token('emberling', 'Emberling', 1, 2, 1, 'ember', 'flame', ['charge']),
  token('shade', 'Shade', 1, 1, 1, 'umbral', 'mask', ['stealth']),
  token('construct', 'Construct', 2, 2, 2, 'radiant', 'tower', ['taunt']),
  token('tidespawn', 'Tidespawn', 1, 1, 2, 'tide', 'shell'),
];

// Astral set: archetype cards added after V4. Boss exclusives carry `boss` (unlocked by that realm's first clear).
export const ASTRAL = [
  // Ember: aggression
  unit('cinderimp', 'Cinder Imp', 1, 1, 1, 'common', 'ember', 'imp', { target: 'foe', on: { play: [dmg(1)] } }),
  unit('ashhound', 'Ash Hound', 2, 2, 1, 'common', 'ember', 'hound', { kw: ['charge'] }),
  unit('kindler', 'Flame Kindler', 3, 3, 3, 'common', 'ember', 'torch', { on: { dusk: [dmg(1, 'foeHero')] } }),
  unit('blazelancer', 'Blaze Lancer', 4, 4, 2, 'common', 'ember', 'spear', { kw: ['charge'] }),
  spell('firebrand', 'Firebrand', 1, 'common', 'ember', 'flame', [dmg(2)], 'foeMinion'),
  spell('volley', 'Ember Volley', 3, 'rare', 'ember', 'meteor', [dmg(2, 'foeHero'), dmg(1, 'foeMinions')]),
  unit('pyrewitch', 'Pyre Witch', 3, 2, 4, 'rare', 'ember', 'witch', { on: { dusk: [dmg(1, 'randomFoe')] } }),
  unit('magmabrute', 'Magma Brute', 5, 5, 4, 'rare', 'ember', 'golem', { on: { death: [dmg(2, 'foes')] } }),
  unit('ignis', 'Ignis, Forge Heart', 6, 5, 5, 'epic', 'ember', 'sun', { on: { play: [dmg(2, 'foeMinions')] } }),
  unit('pyrrha', 'Pyrrha, Flame Empress', 7, 6, 6, 'legendary', 'ember', 'crown', { on: { play: [dmg(4, 'foeHero')] } }),

  // Frost: control
  unit('snowsentry', 'Snowdrift Sentry', 1, 1, 3, 'common', 'frost', 'shield', { kw: ['taunt'] }),
  spell('rimeshield', 'Rime Shield', 1, 'common', 'frost', 'snow', [armor(3)]),
  unit('glacierguard', 'Glacier Guard', 3, 2, 5, 'common', 'frost', 'tower', { kw: ['taunt'], on: { play: [armor(2)] } }),
  spell('frostlance', 'Frost Lance', 3, 'common', 'frost', 'spear', [dmg(4)], 'foeMinion'),
  unit('tundrabear', 'Tundra Bear', 4, 4, 5, 'common', 'frost', 'bear'),
  unit('hoarfrost', 'Hoarfrost Adept', 3, 3, 3, 'rare', 'frost', 'snow', { on: { play: [armor(4)] } }),
  spell('shatter', 'Shatter', 5, 'rare', 'frost', 'crystal', [destroy()], 'foeMinion'),
  spell('avalanche', 'Avalanche', 5, 'epic', 'frost', 'mountain', [dmg(3, 'allMinions')]),
  unit('boreas', 'Boreas, Long Winter', 8, 7, 7, 'legendary', 'frost', 'snow', { kw: ['taunt'], on: { dusk: [armor(3)] } }),

  // Grove: swarm and buffs
  unit('mossling', 'Mossling', 1, 1, 1, 'common', 'grove', 'sprout', { on: { death: [summon('sapling')] } }),
  unit('seedkeeper', 'Seedkeeper', 2, 2, 1, 'common', 'grove', 'acorn', { on: { play: [summon('sapling')] } }),
  spell('rootcall', 'Rootcall', 2, 'common', 'grove', 'tree', [summon('sapling', 2)]),
  spell('verdant', 'Verdant Blessing', 1, 'common', 'grove', 'leaf', [buff(2, 2)], 'myMinion'),
  unit('thornback', 'Thornback Boar', 3, 3, 2, 'common', 'grove', 'boar', { kw: ['rush'] }),
  unit('packcaller', 'Pack Caller', 3, 2, 3, 'rare', 'grove', 'horn', { on: { ally: [buff(1, 1, 'self')] } }),
  spell('wildgrowth', 'Wild Growth', 2, 'rare', 'grove', 'acorn', [ramp(1)]),
  spell('wildrally', 'Wild Rally', 3, 'rare', 'grove', 'horn', [buff(1, 1, 'myMinions')]),
  unit('eldertreant', 'Elder Treant', 5, 4, 4, 'rare', 'grove', 'tree', { on: { death: [summon('treant', 2)] } }),
  unit('briarwitch', 'Briar Witch', 4, 3, 4, 'epic', 'grove', 'witch', { on: { dusk: [summon('sapling')] } }),
  spell('moonherd', 'Moonlit Herd', 5, 'epic', 'grove', 'wolf', [summon('spiritwolf', 3)]),
  unit('oakheart', 'Mother Oakheart', 7, 5, 6, 'legendary', 'grove', 'tree', { on: { play: [buff(2, 2, 'otherMyMinions')] } }),

  // Storm: spells
  unit('galesprite', 'Gale Sprite', 1, 1, 3, 'common', 'storm', 'wing', { on: { cast: [buff(1, 0, 'self')] } }),
  unit('familiar', 'Static Familiar', 2, 2, 2, 'common', 'storm', 'orb', { sp: 1 }),
  spell('shards', 'Starfall Shards', 1, 'common', 'storm', 'star', [dmg(1, 'randomFoe', 3)]),
  spell('staticburst', 'Static Burst', 2, 'common', 'storm', 'bolt', [dmg(1, 'foes')]),
  unit('scholar', 'Tempest Scholar', 3, 2, 2, 'common', 'storm', 'scroll', { on: { play: [draw(1)] } }),
  spell('lash', 'Lightning Lash', 3, 'rare', 'storm', 'bolt', [dmg(3), draw(1)], 'foe'),
  unit('stormadept', 'Stormcaller Adept', 4, 3, 4, 'rare', 'storm', 'eye', { sp: 1, kw: ['rush'] }),
  unit('skyserpent', 'Sky Serpent', 5, 4, 5, 'epic', 'storm', 'serpent', { on: { cast: [dmg(2, 'randomFoe')] } }),
  spell('tempest', 'Tempest', 7, 'epic', 'storm', 'storm', [dmg(3, 'foes'), draw(1)]),
  unit('aeris', 'Aeris, Eye of the Storm', 6, 4, 6, 'legendary', 'storm', 'eye', { sp: 2, on: { cast: [dmg(1, 'foes')] } }),

  // Radiant: protection
  unit('acolyte', 'Dawn Acolyte', 1, 1, 1, 'common', 'radiant', 'halo', { kw: ['ward'] }),
  unit('lumensquire', 'Lumen Squire', 2, 2, 2, 'common', 'radiant', 'blade', { kw: ['ward'] }),
  unit('sanctumhealer', 'Sanctum Healer', 3, 2, 4, 'common', 'radiant', 'chalice', { on: { play: [heal(4)] } }),
  spell('halostrike', 'Halo Strike', 2, 'common', 'radiant', 'halo', [dmg(2), heal(2)], 'foe'),
  spell('aegis', 'Aegis Blessing', 1, 'common', 'radiant', 'shield', [grant('ward'), buff(1, 1)], 'myMinion'),
  unit('sunward', 'Sunward Paladin', 4, 3, 3, 'rare', 'radiant', 'shield', { kw: ['ward', 'taunt'] }),
  unit('daybreak', 'Daybreak Cleric', 3, 2, 3, 'rare', 'radiant', 'sun', { on: { dawn: [heal(3)] } }),
  spell('nova', 'Radiant Nova', 4, 'rare', 'radiant', 'sun', [dmg(2, 'foes')]),
  unit('champion', 'Lightsworn Champion', 5, 4, 4, 'epic', 'radiant', 'wing', { kw: ['ward', 'rush'] }),
  spell('sanctuary', 'Sanctuary', 5, 'epic', 'radiant', 'tower', [buff(1, 2, 'myMinions'), grant('ward', 'myMinions')]),
  unit('aurelia', 'Aurelia, Lightbringer', 7, 6, 6, 'legendary', 'radiant', 'halo', { kw: ['ward'], on: { play: [heal(8)] } }),

  // Umbral: attrition
  unit('gloomspore', 'Gloomspore', 1, 1, 1, 'common', 'umbral', 'mushroom', { kw: ['venom'] }),
  unit('duskbat', 'Dusk Bat', 1, 2, 1, 'common', 'umbral', 'bat', { kw: ['drain'] }),
  unit('bogspider', 'Bog Spider', 2, 1, 2, 'common', 'umbral', 'spider', { kw: ['venom'] }),
  unit('cryptcrawler', 'Crypt Crawler', 2, 2, 1, 'common', 'umbral', 'rat', { on: { death: [summon('bonerat')] } }),
  spell('bargain', 'Midnight Bargain', 2, 'common', 'umbral', 'eye', [draw(2), dmg(3, 'hero')]),
  spell('siphon', 'Soul Siphon', 3, 'common', 'umbral', 'skull', [dmg(3), heal(3)], 'foe'),
  unit('nightstalker', 'Nightstalker', 3, 2, 2, 'rare', 'umbral', 'hound', { kw: ['rush', 'venom'] }),
  unit('soulreaver', 'Soulreaver', 4, 4, 4, 'rare', 'umbral', 'blade', { kw: ['drain'] }),
  spell('darkpact', 'Dark Pact', 1, 'rare', 'umbral', 'skull', [destroy(), draw(2)], 'myMinion'),
  spell('miasma', 'Miasma', 3, 'rare', 'umbral', 'mushroom', [dmg(2, 'allMinions')]),
  unit('barrowlich', 'Barrow Lich', 5, 4, 4, 'epic', 'umbral', 'skull', { on: { death: [dmg(3, 'foeHero')] } }),
  unit('colossus', 'Bone Colossus', 6, 5, 6, 'epic', 'umbral', 'bone', { on: { death: [summon('skeleton', 2)] } }),
  unit('morvane', 'Morvane, Last Shadow', 7, 5, 5, 'legendary', 'umbral', 'crown', { kw: ['drain'], target: 'foeMinion', on: { play: [destroy()] } }),

  // Boss exclusives (Act II signature relics). Craftable only after that realm's first clear.
  unit('cinderheart', 'Cinderheart Drake', 6, 6, 5, 'legendary', 'ember', 'dragon', { kw: ['charge'], on: { play: [dmg(2, 'foeMinions')] }, boss: 6 }),
  unit('rimeheart', 'Rimeheart Colossus', 7, 6, 9, 'legendary', 'frost', 'golem', { kw: ['taunt'], on: { play: [armor(6)] }, boss: 8 }),
  unit('thornmother', 'Thornmother Briar', 5, 4, 5, 'legendary', 'grove', 'rose', { on: { ally: [buff(1, 1, 'self')], dusk: [summon('sapling')] }, boss: 7 }),
  unit('archon', 'Voltaic Archon', 5, 4, 4, 'legendary', 'storm', 'storm', { sp: 1, on: { cast: [dmg(1, 'foes')] }, boss: 9 }),
  unit('seraph', 'Dawnbringer Seraph', 6, 5, 6, 'legendary', 'radiant', 'wing', { kw: ['ward', 'taunt'], on: { dawn: [heal(3)] }, boss: 10 }),
  unit('hollowking', 'The Hollow King', 9, 7, 7, 'legendary', 'umbral', 'crown', { kw: ['drain'], on: { play: [dmg(4, 'foeMinions')] }, boss: 11 }),
];

// Tidal set (4.2): the Tide aspect, Stealth, Twinstrike, Freeze, Silence, Return and card generation for every aspect,
// and the Act III exclusives. Same rules as the Astral set; IDs are permanent.
const tu = (id, name, cost, atk, hp, rarity, aspect, art, o = {}) => unit(id, name, cost, atk, hp, rarity, aspect, art, { ...o, set: 'tidal' });
const ts = (id, name, cost, rarity, aspect, art, fx, target = null, o = {}) => spell(id, name, cost, rarity, aspect, art, fx, target, { ...o, set: 'tidal' });
export const TIDAL = [
  // Tide: tempo
  tu('gull', 'Saltwind Gull', 1, 2, 1, 'common', 'tide', 'wing', { kw: ['rush'] }),
  tu('tidecrab', 'Tidepool Crab', 1, 1, 2, 'common', 'tide', 'shell', { target: 'foeMinion', on: { play: [freeze()] } }),
  ts('riptide', 'Riptide Bolt', 1, 'common', 'tide', 'wave', [freeze(), draw(1)], 'foeMinion'),
  tu('reefwarden', 'Reef Warden', 2, 2, 3, 'common', 'tide', 'shell', { kw: ['taunt'] }),
  tu('sprayeel', 'Spray Eel', 2, 3, 2, 'common', 'tide', 'serpent', { kw: ['rush'] }),
  ts('tidalsurge', 'Tidal Surge', 2, 'common', 'tide', 'wave', [bounce(), draw(1)], 'myMinion'),
  tu('brinescout', 'Brine Scout', 3, 2, 3, 'common', 'tide', 'anchor', { on: { play: [gain('spark')] } }),
  tu('kelpguard', 'Kelp Guardian', 4, 3, 6, 'common', 'tide', 'trident', { kw: ['taunt'] }),
  tu('pearldiver', 'Pearl Diver', 2, 2, 2, 'rare', 'tide', 'shell', { on: { death: [gain('riptide')] } }),
  ts('undertow', 'Undertow', 2, 'rare', 'tide', 'wave', [bounce()], 'foeMinion'),
  tu('tidecaller', 'Tide Caller', 3, 2, 4, 'rare', 'tide', 'trident', { on: { cast: [freeze('randomFoeMinion')] } }),
  tu('mistsiren', 'Mistcloak Siren', 3, 3, 2, 'rare', 'tide', 'wing', { kw: ['stealth'], on: { dusk: [freeze('randomFoeMinion')] } }),
  ts('whirlpool', 'Whirlpool', 4, 'rare', 'tide', 'wave', [dmg(1, 'foeMinions'), freeze('foeMinions')]),
  tu('abyssquid', 'Abyssal Squid', 5, 4, 6, 'epic', 'tide', 'tentacle', { on: { play: [freeze('foeMinions')] } }),
  ts('maelstrom', 'Maelstrom', 6, 'epic', 'tide', 'wave', [bounce('allMinions')]),
  tu('coralcolossus', 'Coral Colossus', 6, 5, 7, 'epic', 'tide', 'golem', { kw: ['taunt'], on: { death: [summon('tidespawn', 2)] } }),
  tu('nerissa', 'Nerissa, Pearl Oracle', 6, 4, 5, 'legendary', 'tide', 'eye', { sp: 1, on: { play: [gain('riptide', 2)] } }),
  tu('thalassa', 'Thalassa, the Deep', 8, 6, 9, 'legendary', 'tide', 'tentacle', { kw: ['taunt'], on: { play: [bounce('foeMinions')] } }),

  // Ember: Twinstrike and ambush
  tu('flickerimp', 'Flicker Imp', 1, 1, 2, 'common', 'ember', 'imp', { kw: ['twin'] }),
  tu('twinblade', 'Twinblade Duelist', 3, 2, 3, 'common', 'ember', 'blade', { kw: ['twin'] }),
  tu('smokeassassin', 'Smoke Assassin', 2, 3, 1, 'rare', 'ember', 'mask', { kw: ['stealth'] }),
  tu('cindertotem', 'Cinder Totem', 3, 0, 4, 'epic', 'ember', 'torch', { on: { dusk: [dmg(1, 'foeMinions')] } }),
  tu('ravager', 'Molten Ravager', 5, 4, 4, 'epic', 'ember', 'boar', { kw: ['twin', 'rush'] }),
  tu('kaz', 'Kaz, Ember Twin', 6, 4, 3, 'legendary', 'ember', 'dragon', { kw: ['twin', 'charge'] }),

  // Frost: Freeze
  ts('frostbite', 'Frostbite', 1, 'common', 'frost', 'snow', [dmg(1), freeze()], 'foeMinion'),
  ts('glacialshell', 'Glacial Shell', 3, 'common', 'frost', 'crystal', [armor(5), draw(1)]),
  tu('icewarden', 'Ice Warden', 3, 2, 4, 'rare', 'frost', 'shield', { kw: ['taunt'], target: 'foeMinion', on: { play: [freeze()] } }),
  tu('rimeelem', 'Rime Elemental', 4, 3, 5, 'rare', 'frost', 'crystal', { on: { dusk: [freeze('randomFoeMinion')] } }),
  ts('blizzard', 'Blizzard', 6, 'epic', 'frost', 'snow', [dmg(2, 'foeMinions'), freeze('foeMinions')]),

  // Grove: ambush and growth
  tu('prowler', 'Thicket Prowler', 2, 2, 2, 'common', 'grove', 'wolf', { kw: ['stealth'] }),
  tu('grovetender', 'Grove Tender', 2, 1, 3, 'common', 'grove', 'sprout', { on: { ally: [heal(1)] } }),
  tu('briarlurker', 'Briar Lurker', 4, 4, 3, 'rare', 'grove', 'rose', { kw: ['stealth'], on: { death: [summon('sapling')] } }),
  ts('overgrowth', 'Overgrowth', 4, 'rare', 'grove', 'tree', [summon('sapling', 3), buff(1, 0, 'myMinions')]),
  tu('antlers', 'Ancient Antlers', 6, 5, 5, 'epic', 'grove', 'horn', { on: { play: [summon('spiritwolf', 2)] } }),

  // Storm: Silence and spell generation
  ts('hush', 'Hush', 1, 'common', 'storm', 'scroll', [silence()], 'anyMinion'),
  ts('forkedbolt', 'Forked Bolt', 4, 'common', 'storm', 'bolt', [dmg(2), dmg(2, 'randomFoeMinion')], 'foe'),
  tu('runescribe', 'Rune Scribe', 2, 1, 3, 'rare', 'storm', 'scroll', { on: { cast: [gain('spark')] } }),
  tu('arcweaver', 'Arc Weaver', 3, 3, 3, 'rare', 'storm', 'orb', { target: 'foeMinion', on: { play: [silence()] } }),
  tu('djinn', 'Thunder Djinn', 6, 5, 5, 'epic', 'storm', 'storm', { on: { play: [gain('bolt', 2)] } }),
  tu('quillon', 'Quillon, Grand Arcanist', 5, 3, 5, 'legendary', 'storm', 'eye', { sp: 2, on: { play: [silence('foeMinions')] } }),

  // Radiant: cleansing and twin blades
  tu('purifier', 'Purifier', 3, 3, 2, 'common', 'radiant', 'halo', { target: 'anyMinion', on: { play: [silence()] } }),
  ts('vigil', 'Solemn Vigil', 4, 'common', 'radiant', 'chalice', [draw(2), heal(4)]),
  tu('beacon', 'Beacon Keeper', 2, 1, 4, 'rare', 'radiant', 'tower', { on: { dawn: [buff(1, 1, 'randomMyMinion')] } }),
  ts('lightward', 'Lightward', 3, 'rare', 'radiant', 'shield', [grant('ward', 'myMinions')]),
  tu('twinsun', 'Twin Sun Paladin', 5, 3, 5, 'epic', 'radiant', 'sun', { kw: ['twin', 'ward'] }),

  // Umbral: Stealth
  tu('cutthroat', 'Veiled Cutthroat', 1, 2, 1, 'common', 'umbral', 'mask', { kw: ['stealth'] }),
  ts('nightmantle', 'Night Mantle', 1, 'common', 'umbral', 'mask', [buff(2, 0), grant('stealth')], 'myMinion'),
  tu('whisperer', 'Grave Whisperer', 3, 2, 3, 'rare', 'umbral', 'skull', { on: { death: [summon('shade', 2)] } }),
  ts('banshee', 'Banshee Wail', 4, 'rare', 'umbral', 'bat', [silence('foeMinions'), dmg(1, 'foeMinions')]),
  tu('hollowassassin', 'Hollow Assassin', 4, 3, 3, 'epic', 'umbral', 'mask', { kw: ['stealth', 'venom'] }),
  tu('velkyra', 'Velkyra, Veil Queen', 6, 5, 5, 'legendary', 'umbral', 'crown', { kw: ['stealth', 'drain'], on: { dusk: [summon('shade')] } }),

  // Act III signature relics. Craftable only after that realm's first clear.
  tu('krakenmaw', 'Krakenmaw', 7, 6, 8, 'legendary', 'tide', 'tentacle', { kw: ['taunt'], on: { dusk: [bounce('randomFoeMinion')] }, boss: 12 }),
  tu('twinfang', 'Varrok’s Twinfang', 5, 3, 4, 'legendary', 'ember', 'blade', { kw: ['twin', 'charge'], on: { play: [dmg(1, 'foeMinions')] }, boss: 13 }),
  tu('veilmother', 'Mother of Veils', 6, 4, 6, 'legendary', 'umbral', 'spider', { kw: ['stealth'], on: { dusk: [summon('shade', 2)] }, boss: 14 }),
  tu('codex', 'The Silent Codex', 4, 2, 5, 'legendary', 'storm', 'scroll', { sp: 2, on: { play: [silence('foeMinions'), draw(1)] }, boss: 15 }),
  tu('glacius', 'Glacius Prime', 8, 7, 9, 'legendary', 'frost', 'crystal', { kw: ['taunt'], on: { play: [freeze('foeMinions'), armor(5)] }, boss: 16 }),
  tu('architect', 'The Eternal Architect', 9, 8, 8, 'legendary', 'radiant', 'tower', { kw: ['ward', 'taunt'], on: { play: [summon('construct', 2)], dawn: [heal(4)] }, boss: 17 }),
];

// Hero powers: once per turn. The player unlocks more by clearing realms (`unlock` = clears needed).
export const POWERS = {
  kindle: { id: 'kindle', name: 'Kindle', cost: 2, target: 'foe', fx: [dmg(1)], unlock: 0 },
  bulwark: { id: 'bulwark', name: 'Bulwark', cost: 2, target: null, fx: [armor(2)], unlock: 2 },
  sprout: { id: 'sprout', name: 'Sprout', cost: 2, target: null, fx: [summon('sapling')], unlock: 3 },
  insight: { id: 'insight', name: 'Insight', cost: 2, target: null, fx: [draw(1), dmg(2, 'hero')], unlock: 5 },
  chill: { id: 'chill', name: 'Chill', cost: 2, target: 'foeMinion', fx: [freeze()], unlock: 8 },
  shroud: { id: 'shroud', name: 'Shroud', cost: 2, target: 'myMinion', fx: [buff(1, 0), grant('stealth')], unlock: 14 },
  // Rival-only powers
  dragonfire: { id: 'dragonfire', name: 'Dragonfire', cost: 2, target: null, fx: [dmg(2, 'foeHero')], rival: true },
  frostbind: { id: 'frostbind', name: 'Frostbind', cost: 2, target: null, fx: [armor(2)], rival: true },
  spores: { id: 'spores', name: 'Spore Cloud', cost: 2, target: null, fx: [summon('sapling'), buff(0, 1, 'myMinions')], rival: true },
  arcfork: { id: 'arcfork', name: 'Arc Fork', cost: 2, target: null, fx: [dmg(1, 'randomFoe', 2)], rival: true },
  benediction: { id: 'benediction', name: 'Benediction', cost: 2, target: 'myMinion', fx: [buff(1, 1)], rival: true },
  gravecall: { id: 'gravecall', name: 'Grave Call', cost: 2, target: null, fx: [summon('bonerat'), heal(1)], rival: true },
  tidepull: { id: 'tidepull', name: 'Tidepull', cost: 2, target: null, fx: [dmg(1, 'randomFoeMinion'), freeze('randomFoeMinion')], rival: true },
  twinfang: { id: 'twinfang', name: 'Ember Spawn', cost: 2, target: null, fx: [summon('emberling')], rival: true },
  veilcall: { id: 'veilcall', name: 'Veil Call', cost: 2, target: null, fx: [summon('shade')], rival: true },
  hush: { id: 'hush', name: 'Quieting Word', cost: 2, target: null, fx: [silence('randomFoeMinion'), draw(1), dmg(1, 'hero')], rival: true },
  rimebind: { id: 'rimebind', name: 'Rimebind', cost: 2, target: null, fx: [freeze('randomFoeMinion'), armor(1)], rival: true },
  construct: { id: 'construct', name: 'Assemble', cost: 2, target: null, fx: [summon('construct')], rival: true },
};

// Starter deck: the first ten original cards, two copies each (unchanged from V4).
export const STARTER = ORIGIN.slice(0, 10).flatMap((c) => [c.id, c.id]);

const repeat = (list) => list.flatMap(([id, n]) => Array(n).fill(id));

// Campaign. Act I keeps the six original realms (index, name, HP, reward and deck are save-relevant).
// `ai` is the rival's tactical tier (see cards-ai.js); `power` is the rival's hero power.
export const BOSSES = [
  { act: 1, name: 'Iris, the Apprentice', title: 'The Lantern Road', hp: 20, reward: 'wisp', ai: 0, power: null, aspect: 'radiant',
    blurb: 'A cautious apprentice who plays whatever she can afford.', deck: STARTER },
  { act: 1, name: 'Captain Rowan', title: 'Silver Keep', hp: 24, reward: 'knight', ai: 1, power: 'bulwark', aspect: 'radiant',
    blurb: 'Holds the line with Taunt and armor. Trades minions sensibly.', deck: STARTER.map((id, i) => (i % 4 === 0 ? 'knight' : id)) },
  { act: 1, name: 'Sylva, the Grovekeeper', title: 'The Emerald Wilds', hp: 27, reward: 'oak', ai: 1, power: 'sprout', aspect: 'grove',
    blurb: 'Fills the board with saplings behind sturdy oaks.', deck: STARTER.map((id, i) => (i % 5 === 0 ? 'oak' : i % 5 === 1 ? 'lynx' : id)) },
  { act: 1, name: 'Veyra, Stormcaller', title: 'Tempest Spire', hp: 30, reward: 'storm', ai: 2, power: 'kindle', aspect: 'storm',
    blurb: 'Plans her turns and looks for lethal damage.', deck: STARTER.map((id, i) => (i % 5 === 0 ? 'storm' : i % 5 === 1 ? 'study' : i % 5 === 2 ? 'lynx' : id)) },
  { act: 1, name: 'Kael, the Dragonlord', title: 'The Ash Citadel', hp: 34, reward: 'drake', ai: 2, power: 'dragonfire', aspect: 'ember',
    blurb: 'Breathes fire at your hero every turn he can spare the mana.', deck: STARTER.map((id, i) => (i % 5 === 0 ? 'drake' : i % 5 === 1 ? 'warden' : i % 5 === 2 ? 'inferno' : id)) },
  { act: 1, name: 'Nyx, Star Sovereign', title: 'The Astral Throne', hp: 38, reward: 'leviathan', ai: 3, power: 'kindle', aspect: 'storm',
    blurb: 'The first act’s sovereign. Sees two moves ahead.', deck: STARTER.map((id, i) => (i % 5 === 0 ? 'leviathan' : i % 5 === 1 ? 'phoenix' : i % 5 === 2 ? 'eclipse' : i % 5 === 3 ? 'wisp' : id)) },
  // Act II: the Shattered Sky. Themed decks built from the Astral set; each guards an exclusive relic.
  { act: 2, name: 'Pyra, Cinder Queen', title: 'The Burning Steppe', hp: 30, reward: 'cinderheart', ai: 3, power: 'dragonfire', aspect: 'ember',
    blurb: 'Relentless burn. Keep Taunt minions up and your health high.',
    deck: repeat([['cinderimp', 2], ['fox', 2], ['ashhound', 2], ['wisp', 2], ['kindler', 2], ['rider', 2], ['firebrand', 2], ['volley', 1], ['blazelancer', 2], ['pyrewitch', 1], ['inferno', 1], ['drake', 1]]) },
  { act: 2, name: 'Elder Thessaly', title: 'Thornwood Deep', hp: 34, reward: 'thornmother', ai: 3, power: 'spores', aspect: 'grove',
    blurb: 'A swarm that grows stronger together. Sweep spells shine here.',
    deck: repeat([['mossling', 2], ['seedkeeper', 2], ['rootcall', 2], ['verdant', 1], ['thornback', 2], ['packcaller', 2], ['wildrally', 2], ['oak', 1], ['briarwitch', 2], ['eldertreant', 2], ['moonherd', 1], ['oakheart', 1]]) },
  { act: 2, name: 'Hrimfaxe, Frost Tyrant', title: 'The Rime Wastes', hp: 28, reward: 'rimeheart', ai: 3, power: 'frostbind', aspect: 'frost',
    blurb: 'Walls of ice and patient removal. Outlast the armor.',
    deck: repeat([['snowsentry', 2], ['guard', 2], ['wolf', 1], ['glacierguard', 2], ['frostlance', 2], ['hoarfrost', 2], ['tundrabear', 2], ['golem', 1], ['shatter', 1], ['avalanche', 1], ['warden', 2], ['wyrm', 1], ['boreas', 1]]) },
  { act: 2, name: 'Zephyrine, Storm Archon', title: 'The Howling Spire', hp: 36, reward: 'archon', ai: 4, power: 'arcfork', aspect: 'storm',
    blurb: 'Spell after spell. Pressure her before Spellbound minions take over.',
    deck: repeat([['galesprite', 2], ['shards', 2], ['familiar', 2], ['staticburst', 1], ['scholar', 2], ['bolt', 2], ['lash', 2], ['stormadept', 2], ['storm', 1], ['skyserpent', 2], ['tempest', 1], ['aeris', 1]]) },
  { act: 2, name: 'Seraph Lumina', title: 'Sunspire Sanctum', hp: 36, reward: 'seraph', ai: 4, power: 'benediction', aspect: 'radiant',
    blurb: 'Warded champions and constant healing. Venom and removal cut through.',
    deck: repeat([['acolyte', 2], ['lumensquire', 2], ['aegis', 1], ['halostrike', 2], ['sanctumhealer', 2], ['daybreak', 2], ['knight', 1], ['sunward', 2], ['nova', 1], ['champion', 2], ['sanctuary', 1], ['griffin', 1], ['aurelia', 1]]) },
  { act: 2, name: 'Malachar, Night Sovereign', title: 'The Hollow Moon', hp: 40, reward: 'hollowking', ai: 4, power: 'gravecall', aspect: 'umbral',
    blurb: 'The final sovereign. Venom, Drain and Farewell in perfect order.',
    deck: repeat([['gloomspore', 2], ['duskbat', 2], ['bogspider', 2], ['cryptcrawler', 2], ['siphon', 2], ['nightstalker', 2], ['soulreaver', 2], ['miasma', 1], ['barrowlich', 2], ['colossus', 1], ['eclipse', 1], ['morvane', 1]]) },
  // Act III: the Drowned Stars (4.2). Built around the Tidal set; each sovereign guards an exclusive relic.
  { act: 3, name: 'Corsair Queen Maren', title: 'The Sunken Fleet', hp: 32, reward: 'krakenmaw', ai: 4, power: 'tidepull', aspect: 'tide',
    blurb: 'Freezes your best attackers and sends them back to your hand. Wide boards beat her tempo.',
    deck: repeat([['tidecrab', 2], ['reefwarden', 2], ['sprayeel', 2], ['riptide', 2], ['tidecaller', 2], ['kelpguard', 2], ['mistsiren', 1], ['brinescout', 1], ['whirlpool', 1], ['abyssquid', 1], ['gull', 1], ['coralcolossus', 2], ['nerissa', 1]]) },
  { act: 3, name: 'Varrok, Twinblade', title: 'The Forge of Echoes', hp: 40, reward: 'twinfang', ai: 4, power: 'twinfang', aspect: 'ember',
    blurb: 'Every blade strikes twice. Taunt walls and Freeze blunt the onslaught.',
    deck: repeat([['smokeassassin', 2], ['wisp', 2], ['twinblade', 2], ['kindler', 2], ['blazelancer', 2], ['firebrand', 2], ['ravager', 2], ['magmabrute', 2], ['pyrewitch', 1], ['drake', 1], ['ignis', 1], ['kaz', 1]]) },
  { act: 3, name: 'The Veiled Mother', title: 'Gloaming Hollow', hp: 42, reward: 'veilmother', ai: 4, power: 'veilcall', aspect: 'umbral',
    blurb: 'Her brood hides in Stealth until it strikes. Sweeping spells find what targeting cannot.',
    deck: repeat([['cutthroat', 2], ['prowler', 2], ['nightmantle', 1], ['siphon', 1], ['whisperer', 2], ['nightstalker', 2], ['briarlurker', 2], ['soulreaver', 2], ['banshee', 1], ['hollowassassin', 2], ['barrowlich', 1], ['colossus', 1], ['velkyra', 1]]) },
  { act: 3, name: 'Archivist Quell', title: 'The Silent Library', hp: 44, reward: 'codex', ai: 4, power: 'hush', aspect: 'storm',
    blurb: 'Silences your best minions and buries you in spells. Plain, sturdy minions shrug off her words.',
    deck: repeat([['galesprite', 2], ['familiar', 2], ['runescribe', 2], ['scholar', 2], ['arcweaver', 2], ['lash', 2], ['forkedbolt', 2], ['stormadept', 2], ['skyserpent', 2], ['djinn', 1], ['quillon', 1]]) },
  { act: 3, name: 'Queen Isolde, the Still', title: 'The Frozen Meridian', hp: 44, reward: 'glacius', ai: 4, power: 'rimebind', aspect: 'frost',
    blurb: 'Nothing moves in her court. Charge, Rush and direct damage act before the frost lands.',
    deck: repeat([['snowsentry', 2], ['frostbite', 2], ['glacierguard', 2], ['icewarden', 2], ['frostlance', 1], ['glacialshell', 2], ['rimeelem', 2], ['tundrabear', 2], ['hoarfrost', 1], ['blizzard', 1], ['warden', 1], ['wyrm', 1], ['boreas', 1]]) },
  { act: 3, name: 'The Architect', title: 'The Clockwork Zenith', hp: 48, reward: 'architect', ai: 4, power: 'construct', aspect: 'radiant',
    blurb: 'The last sovereign builds walls of warded Constructs. Silence and Venom bring them down.',
    deck: repeat([['acolyte', 2], ['lumensquire', 2], ['reefwarden', 2], ['purifier', 2], ['beacon', 2], ['sunward', 2], ['kelpguard', 1], ['vigil', 1], ['lightward', 1], ['twinsun', 2], ['abyssquid', 1], ['champion', 1], ['aurelia', 1]]) },
  // Wandering rivals (act 0): repeatable duels outside the campaign, open after two realm clears. No relic; gold,
  // a first-win pack and Heroic difficulty. Each mixes two aspects so you meet many styles.
  { act: 0, name: 'Ilsa Cinderquill', title: 'Spellfire Duelist', hp: 26, reward: null, ai: 1, power: 'kindle', aspect: 'ember',
    blurb: 'Cheap burn and quick spells from Ember and Storm.',
    deck: repeat([['cinderimp', 2], ['fox', 2], ['spark', 2], ['firebrand', 2], ['familiar', 2], ['bolt', 2], ['scholar', 2], ['kindler', 2], ['blazelancer', 2], ['lash', 1], ['volley', 1]]) },
  { act: 0, name: 'Warden Oswin', title: 'The Bastion', hp: 30, reward: null, ai: 2, power: 'bulwark', aspect: 'frost',
    blurb: 'Frost and Radiant walls. Patient, armored and hard to break.',
    deck: repeat([['snowsentry', 2], ['acolyte', 2], ['guard', 2], ['lumensquire', 2], ['glacierguard', 2], ['knight', 2], ['sanctumhealer', 2], ['sunward', 2], ['hoarfrost', 1], ['golem', 1], ['warden', 1], ['nova', 1]]) },
  { act: 0, name: 'Mother Wrenna', title: 'Rot and Root', hp: 30, reward: null, ai: 2, power: 'gravecall', aspect: 'grove',
    blurb: 'Grove and Umbral swarms that come back when they die.',
    deck: repeat([['mossling', 2], ['gloomspore', 2], ['seedkeeper', 2], ['cryptcrawler', 2], ['bogspider', 2], ['thornback', 2], ['packcaller', 2], ['siphon', 2], ['eldertreant', 2], ['colossus', 1], ['briarwitch', 1]]) },
  { act: 0, name: 'Corin Tidecaller', title: 'The Tempo Tide', hp: 30, reward: null, ai: 3, power: 'arcfork', aspect: 'tide',
    blurb: 'Storm and Tide tempo: freeze, bounce and draw.',
    deck: repeat([['gull', 2], ['tidecrab', 2], ['galesprite', 2], ['riptide', 2], ['sprayeel', 2], ['scholar', 2], ['tidecaller', 2], ['undertow', 2], ['lash', 2], ['abyssquid', 1], ['skyserpent', 1]]) },
  { act: 0, name: 'Vex the Reckless', title: 'Blood Rush', hp: 28, reward: null, ai: 2, power: 'dragonfire', aspect: 'umbral',
    blurb: 'All-in aggression from Ember and Umbral. Stealthy, fast and fragile.',
    deck: repeat([['duskbat', 2], ['fox', 2], ['cutthroat', 2], ['ashhound', 2], ['smokeassassin', 2], ['nightstalker', 2], ['rider', 2], ['blazelancer', 2], ['soulreaver', 2], ['barrowlich', 1], ['drake', 1]]) },
  { act: 0, name: 'Sister Amaryll', title: 'The Sacred Grove', hp: 30, reward: null, ai: 2, power: 'benediction', aspect: 'radiant',
    blurb: 'Radiant blessings on Grove minions. Buffed boards that heal.',
    deck: repeat([['acolyte', 2], ['seedkeeper', 2], ['aegis', 2], ['verdant', 2], ['grovetender', 2], ['daybreak', 2], ['packcaller', 2], ['sunward', 2], ['wildrally', 1], ['oak', 1], ['sanctuary', 1], ['oakheart', 1]]) },
  { act: 0, name: 'Captain Morra', title: 'Deep Freeze', hp: 32, reward: null, ai: 3, power: 'frostbind', aspect: 'tide',
    blurb: 'Tide and Frost lock your board down while Taunts hold the line.',
    deck: repeat([['tidecrab', 2], ['frostbite', 2], ['reefwarden', 2], ['snowsentry', 2], ['riptide', 2], ['icewarden', 2], ['kelpguard', 2], ['rimeelem', 2], ['frostlance', 1], ['whirlpool', 1], ['tundrabear', 1], ['coralcolossus', 1]]) },
  { act: 0, name: 'The Pale Scribe', title: 'The Hex Library', hp: 30, reward: null, ai: 3, power: 'hush', aspect: 'storm',
    blurb: 'Umbral and Storm curses: silences, drains and sweeps.',
    deck: repeat([['duskbat', 2], ['hush', 2], ['bargain', 2], ['familiar', 2], ['bogspider', 2], ['arcweaver', 2], ['siphon', 2], ['soulreaver', 2], ['miasma', 1], ['banshee', 1], ['skyserpent', 1], ['barrowlich', 1]]) },
  { act: 0, name: 'Hask Ashpaw', title: 'Wildfire', hp: 28, reward: null, ai: 1, power: 'sprout', aspect: 'grove',
    blurb: 'Ember and Grove: a fast, burning swarm.',
    deck: repeat([['fox', 2], ['mossling', 2], ['ashhound', 2], ['seedkeeper', 2], ['thornback', 2], ['rootcall', 2], ['kindler', 2], ['flickerimp', 2], ['blazelancer', 2], ['wildrally', 1], ['magmabrute', 1]]) },
  { act: 0, name: 'Lady Coralie', title: 'Moonwater', hp: 32, reward: null, ai: 3, power: 'benediction', aspect: 'tide',
    blurb: 'Radiant and Tide: warded minions and a hand that never runs dry.',
    deck: repeat([['acolyte', 2], ['gull', 2], ['lumensquire', 2], ['pearldiver', 2], ['halostrike', 2], ['brinescout', 2], ['sanctumhealer', 2], ['tidecaller', 2], ['nova', 1], ['champion', 1], ['abyssquid', 1], ['nerissa', 1]]) },
  { act: 0, name: 'Old Skarn', title: 'Grave Winter', hp: 32, reward: null, ai: 4, power: 'rimebind', aspect: 'frost',
    blurb: 'Frost and Umbral attrition. He rarely makes a mistake.',
    deck: repeat([['snowsentry', 2], ['gloomspore', 2], ['frostbite', 2], ['cryptcrawler', 2], ['glacierguard', 2], ['nightstalker', 2], ['frostlance', 2], ['soulreaver', 2], ['shatter', 1], ['blizzard', 1], ['colossus', 1], ['morvane', 1]]) },
  { act: 0, name: 'The Curator', title: 'The Hall of Relics', hp: 34, reward: null, ai: 4, power: 'insight', aspect: 'storm',
    blurb: 'A collector’s deck of famous relics from every aspect.',
    deck: repeat([['wisp', 2], ['knight', 2], ['lynx', 2], ['oracle', 2], ['griffin', 2], ['twinblade', 2], ['arcweaver', 2], ['ravager', 1], ['ignis', 1], ['champion', 1], ['phoenix', 1], ['leviathan', 1], ['eclipse', 1]]) },
];

export const WAYFARERS = [
  unit('copperpost','Copperpost Courier',2,2,1,'common','ember','fox',{kw:['rush'],on:{death:[draw(1)]}}),
  unit('glaivedancer','Glaive Dancer',4,3,3,'rare','ember','blade',{kw:['twin']}),
  spell('embersky','Emberfall',4,'rare','ember','bolt',[dmg(2,'foeMinions')]),
  unit('iceshell','Icebound Tortoise',3,1,5,'common','frost','shell',{kw:['taunt'],on:{death:[armor(2)]}}),
  unit('gatekeeperice','Glacial Gatekeeper',5,3,6,'epic','frost','golem',{kw:['taunt'],on:{play:[freeze('randomFoeMinion')]}}),
  spell('winterbell','Winter Bell',3,'rare','frost','snow',[freeze(),draw(1)],'foeMinion'),
  unit('orchardmaid','Orchard Dryad',3,2,3,'common','grove','tree',{on:{play:[summon('sapling')]}}),
  unit('bramblestag','Bramble Stag',5,4,5,'rare','grove','horn',{kw:['taunt'],on:{death:[summon('sapling')]}}),
  spell('seedrain','Seed Rain',3,'common','grove','tree',[summon('sapling',2),draw(1)]),
  unit('wirecrow','Wire Crow',2,2,1,'common','storm','wing',{on:{play:[gain('spark')]}}),
  unit('thunderharp','Thunder Harpist',4,2,5,'epic','storm','eye',{sp:1,on:{cast:[armor(1)]}}),
  spell('seafork','Forked Squall',4,'rare','storm','wave',[dmg(2,'randomFoeMinion'),dmg(2,'randomFoeMinion'),draw(1)]),
  unit('lampwalker','Lantern Pilgrim',2,1,3,'common','radiant','halo',{on:{death:[heal(3)]}}),
  unit('basilicalion','Lion of the Basilica',6,4,6,'legendary','radiant','crown',{kw:['taunt'],on:{dawn:[armor(2)]}}),
  spell('silverfont','Silver Fountain',3,'rare','radiant','halo',[heal(4),draw(1)]),
  unit('silkmoth','Silkblade Moth',3,3,2,'rare','umbral','wing',{kw:['stealth'],on:{death:[draw(1)]}}),
  unit('duskwake','Duskwake Keeper',5,3,5,'epic','umbral','skull',{on:{death:[summon('skeleton',2)]}}),
  spell('paleparade','Pale Procession',4,'rare','umbral','skull',[summon('skeleton',3)]),
  unit('pearlotter','Pearlrunner Otter',2,2,2,'common','tide','shell',{on:{play:[gain('riptide')]}}),
  unit('tideveil','Veil of the Tide',6,4,6,'legendary','tide','wave',{on:{cast:[freeze('randomFoeMinion')],death:[gain('riptide')]}}),
].map(card => ({ ...card, set: 'wayfarer' }));

export const CONCLAVE = [
  unit('cinderkit','Cinderkit',2,2,2,'common','ember','wing',{kw:['rush']}),
  unit('basaltsentinel','Basalt Sentinel',4,2,5,'rare','ember','golem',{kw:['taunt'],on:{play:[armor(2)]}}),
  unit('furnaceseer','Furnace Seer',5,3,5,'epic','ember','eye',{on:{cast:[dmg(2,'randomFoeMinion')]}}),
  spell('saffronsky','Saffron Sky',5,'rare','ember','halo',[dmg(3,'foeMinions')]),
  unit('frostkestrel','Frost Kestrel',2,2,2,'common','frost','wing',{kw:['ward']}),
  unit('rimebastion','Rime Bastion',4,2,5,'rare','frost','golem',{kw:['taunt'],on:{play:[freeze('randomFoeMinion')]}}),
  unit('auroraweaver','Aurora Weaver',5,3,5,'epic','frost','eye',{on:{cast:[armor(2)]}}),
  spell('midwintergale','Midwinter Gale',5,'rare','frost','halo',[freeze('foeMinions'),draw(1)]),
  unit('fernrunner','Fern Runner',2,2,2,'common','grove','wing',{kw:['rush']}),
  unit('aldersentinel','Alder Sentinel',4,2,5,'rare','grove','golem',{kw:['taunt'],on:{play:[summon('sapling')]}}),
  unit('orchardelder','Orchard Elder',5,3,5,'epic','grove','eye',{on:{cast:[summon('sapling')]}}),
  spell('springcanopy','Spring Canopy',5,'rare','grove','halo',[summon('sapling',3)]),
  unit('copperwing','Copperwing',2,2,2,'common','storm','wing',{kw:['rush']}),
  unit('stormbulwark','Storm Bulwark',4,2,5,'rare','storm','golem',{kw:['taunt'],on:{play:[gain('spark')]}}),
  unit('thunderchronicler','Thunder Chronicler',5,3,5,'epic','storm','eye',{on:{cast:[gain('spark')]}}),
  spell('tempestcrossing','Tempest Crossing',5,'rare','storm','halo',[dmg(2,'foeMinions'),draw(1)]),
  unit('daybreakcourier','Daybreak Courier',2,2,2,'common','radiant','wing',{kw:['ward']}),
  unit('giltprotector','Gilt Protector',4,2,5,'rare','radiant','golem',{kw:['taunt'],on:{play:[heal(2)]}}),
  unit('aureatecantor','Aureate Cantor',5,3,5,'epic','radiant','eye',{on:{cast:[heal(2)]}}),
  spell('beaconchapel','Beacon Chapel',5,'rare','radiant','halo',[heal(5),armor(3)]),
  unit('velvetprowler','Velvet Prowler',2,2,2,'common','umbral','wing',{kw:['stealth']}),
  unit('ossuaryknight','Ossuary Knight',4,1,3,'rare','umbral','golem',{kw:['taunt'],on:{play:[summon('skeleton')]}}),
  unit('duskarchivist','Dusk Archivist',5,3,5,'epic','umbral','eye',{on:{cast:[draw(1)]}}),
  spell('midnightparade','Midnight Parade',5,'rare','umbral','halo',[summon('skeleton',2)]),
  unit('opaldiver','Opal Diver',2,2,2,'common','tide','wing',{kw:['rush']}),
  unit('reeframpart','Reef Rampart',4,2,5,'rare','tide','golem',{kw:['taunt'],on:{play:[gain('riptide')]}}),
  unit('tidescribe','Tide Scribe',5,3,5,'epic','tide','eye',{on:{cast:[freeze('randomFoeMinion')]}}),
  spell('singingcurrent','Singing Current',5,'rare','tide','halo',[bounce('foeMinions')])
].map(card=>({...card,set:'conclave'}));
