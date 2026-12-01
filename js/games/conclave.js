import {validTournament} from './conclave-save.js';
import {h,fill} from '../ui.js';
import {ALL,CATALOG,ASPECTS} from './cards-core.js';
import {cardArt} from './cards-art.js';
import {shuffle,pick} from './rng.js';

const names=['You','Juniper','Ash Captain','Pearl Regent'];
const units=ALL.filter(c=>c.type==='unit');
function market(s){
  const pool=units.filter(c=>s.aspects.includes(c.aspect)&&c.cost<=s.tier+2);
  return shuffle(Math.random,pool).slice(0,4).map(c=>c.id);
}
export function newTournament(){
  const s={aspects:shuffle(Math.random,Object.keys(ASPECTS)).slice(0,4),teams:names.map(()=>[]),hp:[12,12,12,12],round:1,tier:1,gold:5,lock:null,relic:0,recap:[]};
  s.shop=market(s);return s;
}
export function skirmish(left,right,link=-1){
  const rows=[left,right].map(ids=>ids.map((id,slot)=>({...CATALOG[id],slot,vitality:CATALOG[id].hp,ward:CATALOG[id].kw.includes('ward')})));
  const cursor=[0,0],log=[];let charge=false;
  function hit(target,damage){if(target.ward)target.ward=false;else target.vitality-=damage;}
  for(let i=0;i<100&&rows.every(row=>row.some(c=>c.vitality>0));i++){
    const side=i%2, row=rows[side];
    let a;do{a=row[cursor[side]++%row.length]}while(a.vitality<=0);
    const foes=rows[1-side].filter(c=>c.vitality>0), guards=foes.filter(c=>c.kw.includes('taunt'));
    const b=pick(Math.random,guards.length?guards:foes);
    const bonus=side===0&&charge&&a.slot===link+1?3:0;
    if(bonus)charge=false;
    if(side===0&&a.slot===link)charge=true;
    hit(b,a.atk+bonus);hit(a,b.atk);log.push(a.name+' → '+b.name+(bonus?' · Storm Bell +3':''));
  }
  const totals=rows.map(row=>row.reduce((n,c)=>n+Math.max(0,c.vitality),0));
  return {winner:Math.sign(totals[0]-totals[1]),log};
}
export function battle(s){
  const alive=s.hp.map((hp,i)=>hp>0?i:-1).filter(i=>i>=0);
  for(const i of alive.filter(i=>i!==0)){
    const options=market(s).map(id=>CATALOG[id]).sort((a,b)=>(b.atk+b.hp)-(a.atk+a.hp));
    const team=s.teams[i];if(team.length<5)team.push(options[0].id);
    else {const weak=team.reduce((a,id,k)=>CATALOG[id].atk+CATALOG[id].hp<CATALOG[team[a]].atk+CATALOG[team[a]].hp?k:a,0);if(options[0].atk+options[0].hp>CATALOG[team[weak]].atk+CATALOG[team[weak]].hp)team[weak]=options[0].id;}
  }
  const foes=alive.filter(i=>i!==0);const foe=foes[(s.round-1)%foes.length];
  const fights=[[0,foe]], rest=foes.filter(i=>i!==foe);if(rest.length===2)fights.push(rest);
  for(const [a,b] of fights){
    const {winner,log}=skirmish(s.teams[a],s.teams[b],a===0?s.relic:-1);
    const loss=2+Math.floor(s.round/4);
    if(winner<=0)s.hp[a]=Math.max(0,s.hp[a]-loss);
    if(winner>=0)s.hp[b]=Math.max(0,s.hp[b]-loss);
    if(a===0)s.recap=[(winner>0?'Victory':winner<0?'Defeat':'Draw · both lose resolve')+' against '+names[b],...log];
  }
  s.round++;s.gold=Math.min(10,5+s.round);s.shop=market(s);
  if(s.lock)s.shop[0]=s.lock;s.lock=null;
}
export function conclave(screen,store,back){
  const saved=store.loadGame('conclave');
  let s=validTournament(saved)?saved:newTournament(), selected=-1;
  const btn=(text,fn,disabled=false)=>h('button',{class:'btn',onclick:()=>{fn();draw()},disabled},text);
  function draw(){
    const team=s.teams[0],over=s.hp[0]<=0||s.hp.slice(1).every(n=>n<=0);
    store.saveGame('conclave',s);
    const tile=(id,children)=>{const c=CATALOG[id];return h('div',{class:'cc-unit'},cardArt(c,{small:true}),h('strong',null,c.name),h('small',null,c.aspect+' · '+c.atk+' attack / '+c.hp+' health'),children)};
    fill(screen,h('header',{class:'arc-header'},h('button',{class:'btn',onclick:back},'‹ Relicbound'),h('strong',null,'Relic Conclave')),
      h('div',{class:'arc-scroll cc-body'},h('h2',null,over?(s.hp[0]>0?'Tournament champion':'Tournament complete'):'Recruitment · round '+s.round),
      h('p',null,names.map((n,i)=>n+' '+s.hp[i]).join(' · ')),over?btn('New tournament',()=>{s=newTournament();selected=-1}):h('div',null,
      h('p',null,s.gold+' gold · Market tier '+s.tier+' · '+s.aspects.join(' / ')),
      h('div',{class:'cc-grid'},s.shop.map((id,k)=>tile(id,[btn('Recruit · 3',()=>{team.push(id);s.gold-=3;s.shop.splice(k,1);if(s.lock===id)s.lock=null},team.length>=5||s.gold<3),btn(s.lock===id?'Release hold':'Hold',()=>{s.lock=s.lock===id?null:id})]))),
      btn('Refresh · 1',()=>{s.gold--;s.shop=market(s);if(s.lock)s.shop[0]=s.lock},s.gold<1),btn('Market upgrade · 4',()=>{s.gold-=4;s.tier++},s.gold<4||s.tier>=6),
      h('h3',null,'Your formation'),h('p',null,'Tap two positions to swap. Guards draw attacks and Ward blocks one hit. The Storm Bell charges on its left and adds 3 damage on its right.'),
      h('div',{class:'cc-grid'},team.map((id,k)=>tile(id,[btn(selected===k?'Selected':'Position '+(k+1),()=>{if(selected<0){selected=k;return;}[team[selected],team[k]]=[team[k],team[selected]];selected=-1}),btn('Sell · 1',()=>{team.splice(k,1);s.gold++;selected=-1}),k<4?btn(s.relic===k?'Bell here':'Bell after',()=>{s.relic=k}):null]))),
      btn('Start combat',()=>{battle(s);selected=-1},!team.length)),
      s.recap.length?h('details',null,h('summary',null,s.recap[0]+' · combat log'),h('ol',null,s.recap.slice(1).map(line=>h('li',null,line)))):null));
  }
  draw();
}
