import {CATALOG,ASPECTS} from './cards-core.js';
export function validTournament(s){
  const known=id=>typeof id==='string'&&CATALOG[id]?.type==='unit';
  return !!s&&Array.isArray(s.aspects)&&s.aspects.length===4&&s.aspects.every(a=>Object.hasOwn(ASPECTS,a))&&
    Array.isArray(s.teams)&&s.teams.length===4&&s.teams.every(team=>Array.isArray(team)&&team.length<=5&&team.every(known))&&
    Array.isArray(s.hp)&&s.hp.length===4&&s.hp.every(n=>Number.isInteger(n)&&n>=0&&n<=12)&&
    Array.isArray(s.shop)&&s.shop.length<=4&&s.shop.every(known)&&Array.isArray(s.recap)&&s.recap.length<=101&&s.recap.every(t=>typeof t==='string')&&
    Number.isInteger(s.tier)&&s.tier>=1&&s.tier<=6&&Number.isInteger(s.gold)&&s.gold>=0&&Number.isInteger(s.round)&&s.round>=1&&
    Number.isInteger(s.relic)&&s.relic>=0&&s.relic<=4&&(s.lock===null||known(s.lock));
}
