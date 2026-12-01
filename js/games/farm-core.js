// Dates use the player's local calendar. Crop deadlines also advance while the app is closed.
export const CROPS = [
  { name: 'Radish', icon: '🌱', seed: 1, sale: 4, seconds: 12, level: 0 },
  { name: 'Corn', icon: '🌽', seed: 3, sale: 10, seconds: 40, level: 1 },
  { name: 'Strawberry', icon: '🍓', seed: 5, sale: 18, seconds: 90, level: 2 },
  { name: 'Sunflower', icon: '🌻', seed: 7, sale: 26, seconds: 150, level: 3 },
];
export const MILESTONES = [0, 4, 12, 24];
export const stage = s => MILESTONES.filter(n => s.harvests >= n).length - 1;
export const beds = s => 4 + stage(s) * 2;
export const QUESTIONS = [
  ['Which part of a carrot do we eat?', 'Root', 'Stem', 'Flower'],
  ['Which animal spins silk?', 'Silkworm', 'Honeybee', 'Dragonfly'],
  ['What gives most leaves their green color?', 'Chlorophyll', 'Pollen', 'Starch'],
  ['Which grain is used for polenta?', 'Corn', 'Rye', 'Rice'],
  ['Which crop grows underground?', 'Peanut', 'Walnut', 'Almond'],
  ['Which instrument measures rainfall?', 'Rain gauge', 'Barometer', 'Anemometer'],
  ['What carries pollen between apple blossoms?', 'Bees', 'Earthworms', 'Newts'],
  ['Which season follows summer?', 'Autumn', 'Spring', 'Winter'],
  ['Which crop is a legume?', 'Pea', 'Radish', 'Corn'],
  ['What do earthworms help aerate?', 'Soil', 'Seeds', 'Petals'],
  ['Which tool separates grain from chaff using air?', 'Winnowing fan', 'Spade', 'Dibble'],
  ['Which plant produces acorns?', 'Oak', 'Beech', 'Hazel'],
  ['Which herb is traditional in pesto alla genovese?', 'Basil', 'Dill', 'Sage'],
  ['Which crop is commonly dried into raisins?', 'Grape', 'Plum', 'Apricot'],
];
export function daily(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const [question, correct, ...wrong] = QUESTIONS[day % QUESTIONS.length];
  const options = [...wrong]; options.splice((day + Math.floor(day / QUESTIONS.length)) % 3, 0, correct);
  return { day, question, options, correct };
}
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
export function restore(raw) {
  const s = raw || {};
  return {
    coins: raw ? count(s.coins) : 12, harvests: count(s.harvests), stamps: count(s.stamps),
    lastDay: Number.isInteger(s.lastDay) ? s.lastDay : -1, irrigation: Math.min(3, count(s.irrigation)), orders: count(s.orders),
    stock: CROPS.map((_,i) => count(s.stock?.[i])),
    plots: Array.from({length:10}, (_,i) => {
      const p=s.plots?.[i];
      return p && Number.isInteger(p.crop) && CROPS[p.crop] && Number.isFinite(p.ready) ? {crop:p.crop,ready:p.ready,watered:!!p.watered} : null;
    }),
  };
}
export function tend(s, slot, crop, now = Date.now()) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= beds(s)) return '';
  const p=s.plots[slot];
  if (!p) {
    const c=CROPS[crop];
    if (!c || c.level>stage(s) || s.coins<c.seed) return 'Choose an affordable seed.';
    s.coins-=c.seed; s.plots[slot]={crop, ready:now+c.seconds*1000*(1-.15*s.irrigation), watered:false};
    return 'Planted '+c.name+'.';
  }
  if (now >= p.ready) {
    s.stock[p.crop]++; s.harvests++; s.plots[slot]=null;
    return 'Harvested '+CROPS[p.crop].name+'.';
  }
  if (!p.watered) { p.watered=true; p.ready=now+Math.ceil((p.ready-now)/2); return 'Watered. Remaining growing time halved.'; }
  return 'Already watered.';
}
export function answer(s, quiz, option) {
  if (s.lastDay>=quiz.day || !quiz.options.includes(option)) return '';
  const right=option===quiz.correct;
  s.lastDay=quiz.day; s.stamps+=right?2:1;
  return (right?'Correct! Two stamps.':'Answer: '+quiz.correct+'. One participation stamp.');
}
export function upgrade(s) {
  if (s.irrigation>=3 || s.stamps<2) return false;
  s.stamps-=2; s.irrigation++; return true;
}
export function order(s) { return {crop:s.orders%(stage(s)+1), qty:2+s.orders%2}; }
export function deliver(s) {
  const {crop,qty}=order(s); if(s.stock[crop]<qty)return false;
  s.stock[crop]-=qty;s.coins+=qty*CROPS[crop].sale+4;s.stamps++;s.orders++;return true;
}
