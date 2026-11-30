// Relicbound public API. Pure rules, no DOM or network.
// This facade keeps the V4 exports (CARDS, CATALOG, STARTER, BOSSES, PRICE, copyLimit, profile, craft, reward,
// battle, play, attack, targets, endTurn, cpuStep) so existing saves, callers and tests keep working.
//   cards-data.js     catalog, keywords, hero powers, campaign
//   cards-rules.js    duel engine, targeting, save/resume validation, rules text
//   cards-ai.js       CPU decision making
//   cards-profile.js  collection, packs, rewards, migrations
import { ORIGIN } from './cards-data.js';
import { cpuStep as aiStep } from './cards-ai.js';

export { KEYWORDS, TRIGGERS, TERMS, ASPECTS, RARITIES, POWERS, TOKENS, BOSSES, STARTER, ORIGIN, ASTRAL, TIDAL } from './cards-data.js';
export {
  ALL, CATALOG, HAND_MAX, BOARD_MAX, MANA_MAX, PLAYER_HP, HEROIC_HP, trig, hasKw, alive, canAttack, battle, mulligan, draw, targetsFor, targets,
  attackTargets, spellpower, endTurn, playInfo, play, attack, powerInfo, heroPower, forfeit, legalActions, applyAction, clone,
  snapshot, restore, effectText, rulesText, powerText, validDeckIds, processDeaths,
} from './cards-rules.js';
export { TIERS, chooseAction, evaluate, findLethal, tierFor, MAX_ACTIONS_PER_TURN } from './cards-ai.js';
export {
  PRICE, SALVAGE, PACK_PRICE, PACK_SIZE, PACK_ODDS, WELCOME_PACKS, ACT1, ACT2, ACT3, CAMPAIGN, WILD, WILD_UNLOCK, isWild, wildGold, heroicOpen, PROFILE_VERSION, WIN_PACK_EVERY, copyLimit, collectible,
  clears, stageOpen, stageCleared, craftable, powersFor, inPacks, profile, mergeSaves, craft, buyPack, openPack, firstClearGold,
  replayGold, reward, beginDuel, settleDuel, deckProblems, autoFill, discovered,
} from './cards-profile.js';

// The original 32-card set, in its original order (V4 `CARDS`). The full catalog is `ALL`.
export const CARDS = ORIGIN;

// One CPU action for side 1 at the tier of `stage`. Returns false once the CPU has ended its turn.
export function cpuStep(g, stage) {
  return aiStep(g, stage);
}
