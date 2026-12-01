export const tanks=['Willow Creek','Coral Lagoon','Jelly Gallery'];
export const species=['Neon tetra','Bronze cory','Honey gourami','Silver angelfish','Clownfish','Blue tang','Firefish','Royal gramma','Moon jelly','Golden jelly','Violet jelly','Spotted jelly'];
const age=180000, day=86400000;
export const habitat=id=>Math.floor(id/4);
export const adult=(fish,now)=>now-fish.born>=age;
export function fresh(now=Date.now()){
  return {tank:0,care:now,warning:0,mortality:false,discovered:[],fish:[0,1,2].map((_,i)=>({id:0,born:now-age+i*1000,phase:Math.random(),rare:false})),plants:[true,true,true]};
}
export function mature(s,now){
  for(const f of s.fish) if(adult(f,now)&&!s.discovered.includes(f.id))s.discovered.push(f.id);
}
export function unlocked(s,id){
  const h=habitat(id), previous=h===0||s.discovered.filter(k=>habitat(k)===h-1).length>=3;
  return previous && (id%4===0||s.discovered.includes(id-1));
}
export function adopt(s,id,now=Date.now()){
  if(!species[id]||!unlocked(s,id)||s.fish.filter(f=>habitat(f.id)===habitat(id)).length>=12)return false;
  s.fish.push({id,born:now,phase:Math.random(),rare:Math.random()<.12});return true;
}
export function checkCare(s,now){
  mature(s,now);
  if(!s.mortality||now-s.care<5*day)return '';
  if(!s.warning){s.warning=now;return 'Your tank needs food. Feed within the next 48 hours to protect your fish.';}
  if(now-s.warning>=2*day && s.fish.length){const lost=s.fish.shift();s.warning=now;return species[lost.id]+' was lost to prolonged neglect. Feed the remaining fish.';}
  return 'Care warning · feed your fish before '+new Date(s.warning+2*day).toLocaleString();
}
export function validReef(s){
  return !!s && Number.isInteger(s.tank)&&s.tank>=0&&s.tank<3&&typeof s.mortality==='boolean'&&
    Number.isFinite(s.care)&&Number.isFinite(s.warning)&&Array.isArray(s.plants)&&s.plants.length===3&&
    Array.isArray(s.discovered)&&s.discovered.every(id=>Number.isInteger(id)&&!!species[id])&&
    Array.isArray(s.fish)&&s.fish.length<=36&&s.fish.every(f=>f&&Number.isInteger(f.id)&&!!species[f.id]&&Number.isFinite(f.born)&&Number.isFinite(f.phase));
}
