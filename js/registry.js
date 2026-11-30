// All games. Game code is loaded on demand, so the home screen starts fast.
// Retired in 4.2 by the owner: Lingo (cafe), Deep Delve (dungeon), Classic Blocks (classic). Their saved
// history stays in storage (see RETIRED_IDS in weekly.js); never reuse those IDs for a different game.
export const GAMES = [
  { id: 'relics', name: 'Relicbound', tag: 'Collectible card RPG', blurb: 'Duel eighteen rival mages across three acts, take on wandering challengers, open relic packs and build a 20-card deck from 160 cards.', trains: ['Planning', 'Resource management', 'Strategy'], accent: '#e6b56d', accent2: '#a668e8', rgb: '230,181,109', load: () => import('./games/cards.js') },
  { id: 'ranch', name: 'Gloop Ranch', tag: 'Creature ranch', blurb: 'Vacuum up bouncy gloops, build pens, gardens and coops, and sell the gems your herd makes. Breed hybrids, play the market and keep the Murk out.', trains: ['Planning', 'Resource management', 'Spatial awareness'], accent: '#ff9ccf', accent2: '#7ed957', rgb: '255,156,207', load: () => import('./games/ranch.js') },
  { id: 'conquest', name: 'Dominion', tag: 'Grand strategy', blurb: 'Conquer a hex world of six continents. Harvest resources, build forts and camps, trade war cards and outwit up to three rival empires.', trains: ['Strategy', 'Probability', 'Planning'], accent: '#6ab8ff', accent2: '#e0ae63', rgb: '106,184,255', load: () => import('./games/conquest.js') },
  { id: 'memory', name: 'Mind Vault', tag: 'Memory gym', blurb: 'Four memory drills that grow with you: shifting pairs, sequence span, spot the change and symbol recall. Earn stars to open deeper vaults.', trains: ['Visual memory', 'Working memory', 'Attention'], accent: '#d19bff', accent2: '#6d93ff', rgb: '209,155,255', load: () => import('./games/memory.js') },
  { id: 'echo', name: 'Echo Grid', tag: 'Working memory', blurb: 'A marker glides around a grid, one step per beat. Spot when its square or colour repeats from N steps back. No flashing; the level adapts every round.', trains: ['Working memory', 'Focus', 'Updating'], accent: '#5ef0d6', accent2: '#7b6bff', rgb: '94,240,214', load: () => import('./games/echo.js') },
  { id: 'cup', name: 'Orbit Cup', tag: 'Physics brain teaser', blurb: 'Bend a ball through gravity wells, bumpers and portals into the cup. Later sectors hide the flight path, so you must picture it.', trains: ['Spatial reasoning', 'Mental simulation', 'Problem solving'], accent: '#73e9bf', accent2: '#338fcc', rgb: '115,233,191', load: () => import('./games/cup.js') },
  {
    id: 'blockfit',
    name: 'Block Fit',
    tag: 'Shape puzzle',
    blurb: 'Classic falling blocks with ghost, hold and next. Play endless Marathon or a three-minute Timed run, and unlock new colour themes as you beat milestones.',
    trains: ['Planning', 'Mental flexibility', 'Spatial reasoning'],
    accent: '#ffc83d',
    accent2: '#ff7a18',
    rgb: '255,200,61',
    load: () => import('./games/blockfit.js'),
  },
  {
    id: 'survivor',
    name: 'Holiday Horde',
    tag: 'Action',
    blurb: 'Hold off a swarm until dawn. Auto-aim or aim it yourself, collect gems and build your weapon. The theme follows the season.',
    trains: ['Divided attention', 'Spatial awareness', 'Quick decisions'],
    accent: '#ff5878',
    accent2: '#ff9a5c',
    rgb: '255,88,120',
    load: () => import('./games/survivor.js'),
  },
  {
    id: 'estate',
    name: 'Tycoon Row',
    tag: 'Strategy',
    blurb: 'Race three chatty rivals around a full 40-square board. Buy deeds, auction, build on full sets and finish richest.',
    trains: ['Planning', 'Probability sense', 'Risk and reward'],
    accent: '#35e6a0',
    accent2: '#16a3a8',
    rgb: '53,230,160',
    load: () => import('./games/estate.js'),
  },
];

export const byId = (id) => GAMES.find((g) => g.id === id);
