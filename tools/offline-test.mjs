// Simulates CacheStorage and worker lifecycle with real Request/Response objects.
// This is not a substitute for testing on Android/iOS; it protects release logic in CI.
import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const release=code.match(/const VERSION = '([^']+)'/)[1];
const files=[...code.split('/*PRECACHE_START*/')[1].split('/*PRECACHE_END*/')[0].matchAll(/'([^']+)'/g)].map(x=>x[1]);
const scope='https://example.test/neuro-arcade/';
function simulate(){let online=true,missing=null,wrong=false,stale=null,crlf=false;const buckets=new Map(),listeners=new Map();let claimed=false;
 const key=x=>typeof x==='string'?x:x.url;
 function response(u){const rel=u.slice(scope.length);if(!online||rel===missing)throw Error('Network unavailable');const type=rel.endsWith('.js')?'application/javascript':rel.endsWith('.css')?'text/css':'text/html';let body=rel==='js/version.js'&&wrong?"export const VERSION = 'deadbeef00';":readFileSync(new URL('../'+rel,import.meta.url));if(rel===stale)body=Buffer.concat([Buffer.from(body),Buffer.from('\n// older deployment\n')]);if(crlf&&/\.(js|css|html|webmanifest)$/.test(rel))body=Buffer.from(String(body).replace(/\n/g,'\r\n'));return new Response(body,{headers:{'content-type':type}});}
 const caches={async open(name){if(!buckets.has(name))buckets.set(name,new Map());const map=buckets.get(name);return {async match(x){return map.get(key(x))?.clone();},async addAll(reqs){const staged=reqs.map(x=>[key(x),response(key(x))]);for(const [k,v] of staged)map.set(k,v);},async put(x,r){map.set(key(x),r.clone());}};},async keys(){return [...buckets.keys()];},async delete(n){return buckets.delete(n);}};
 const self={registration:{scope},clients:{async claim(){claimed=true;}},skipWaiting:async()=>{},addEventListener:(k,f)=>listeners.set(k,f)};
 vm.runInNewContext(code,{self,caches,Request,Response,URL,Map,encodeURIComponent,Error,crypto:globalThis.crypto});
 const fire=async(type,extra={})=>{const tasks=[];let result;listeners.get(type)({...extra,waitUntil:p=>tasks.push(p),respondWith:p=>{result=p;}});const r=await result;await Promise.all(tasks);return r;};
 const request=(path,mode='cors')=>({method:'GET',url:new URL(path,scope).href,mode});
 const status=async()=>{let out;await fire('message',{data:'CHECK_OFFLINE',ports:[{postMessage:v=>{out=v;}}]});return out;};
 const active=()=>[...buckets.keys()].find(x=>x.endsWith(release));
 return {buckets,fire,request,status,active,online:v=>{online=v;},missing:v=>{missing=v;},wrong:v=>{wrong=v;},stale:v=>{stale=v;},crlf:v=>{crlf=v;},claimed:()=>claimed};}
test('release includes the generated version and every game module',()=>{assert.ok(files.includes('./js/version.js'));for(const f of ['cards','conquest','cup','memory','blockfit','survivor','cafe','estate','dungeon'])assert.ok(files.includes('./js/games/'+f+'.js'));});
test('complete release installs; shell, Settings version and game module are available without internet',async()=>{const s=simulate();await s.fire('install');await s.fire('activate');assert.ok(s.claimed());s.online(false);for(const [path,mode] of [['','navigate'],['js/version.js','cors'],['js/games/cards.js','cors'],['js/settings.js','cors']])assert.equal((await s.fire('fetch',{request:s.request(path,mode)})).status,200);assert.equal((await s.status()).have,files.length);});
test('missing asset is restored only by a full same-version release; an offline miss reports incomplete',async()=>{const s=simulate();await s.fire('install');const map=s.buckets.get(s.active());map.delete(scope+'js/settings.js');s.online(false);assert.equal((await s.status()).have,files.length-1);assert.equal((await s.fire('fetch',{request:s.request('js/settings.js')})).status,503);s.online(true);assert.equal((await s.status()).have,files.length);assert.equal((await s.fire('fetch',{request:s.request('js/settings.js')})).status,200);});
test('failed or mismatched install cannot activate or erase the previous release',async()=>{for(const mismatch of [false,true]){const s=simulate();s.buckets.set('previous-release',new Map());if(mismatch)s.wrong(true);else s.missing('js/settings.js');await assert.rejects(s.fire('install'));assert.ok(s.buckets.has('previous-release'));assert.ok(!s.claimed());}});
test('a different release on server cannot be mixed into the current release',async()=>{const s=simulate();await s.fire('install');s.buckets.get(s.active()).delete(scope+'js/settings.js');s.wrong(true);assert.equal((await s.status()).have,files.length-1);assert.equal((await s.fire('fetch',{request:s.request('js/settings.js')})).status,503);assert.equal((await s.fire('fetch',{request:s.request('js/version.js')})).status,200);});
test('cache eviction is recoverable online but cannot fabricate offline data',async()=>{const s=simulate();await s.fire('install');s.buckets.clear();s.online(false);assert.equal((await s.fire('fetch',{request:s.request('','navigate')})).status,503);s.online(true);assert.equal((await s.fire('fetch',{request:s.request('','navigate')})).status,200);assert.equal((await s.status()).have,files.length);});
test('every offline file has a build-time SHA-256 digest that matches the shipped bytes',async()=>{const {createHash}=await import('node:crypto');const block=code.split('/*DIGESTS_START*/')[1].split('/*DIGESTS_END*/')[0];const digests=Object.fromEntries([...block.matchAll(/'([^']+)': '([0-9a-f]{64})'/g)].map(m=>[m[1],m[2]]));assert.deepEqual(Object.keys(digests).sort(),[...files].sort());for(const f of files){const raw=readFileSync(new URL('../'+f.slice(2),import.meta.url));const text=/\.(js|css|html|webmanifest)$/.test(f);const bytes=text?Buffer.from(String(raw).replace(/\r\n/g,'\n')):raw;assert.equal(createHash('sha256').update(bytes).digest('hex'),digests[f],f);}});
test('half-propagated deployment (new version.js, stale module) is refused and the previous release survives',async()=>{for(const f of ['js/games/cards-core.js','js/main.js','css/arcade.css']){const s=simulate();s.buckets.set('neuroarcade-release-%2Fneuro-arcade%2F-previous',new Map([['x',new Response('old')]]));s.stale(f);await assert.rejects(s.fire('install'));assert.ok(s.buckets.has('neuroarcade-release-%2Fneuro-arcade%2F-previous'));assert.ok(!s.claimed());assert.ok(![...s.buckets.keys()].some(k=>k.endsWith('-staging')));}});
test('a stale file on the host cannot be used to refill an evicted file of the installed release',async()=>{const s=simulate();await s.fire('install');s.buckets.get(s.active()).delete(scope+'js/games/cards.js');s.stale('js/games/cards.js');assert.equal((await s.status()).have,files.length-1);assert.equal((await s.fire('fetch',{request:s.request('js/games/cards.js')})).status,503);s.stale(null);assert.equal((await s.status()).have,files.length);});
test('text assets served with CRLF line endings still validate, so a Windows checkout cannot block updates',async()=>{const s=simulate();s.crlf(true);await s.fire('install');await s.fire('activate');s.online(false);assert.equal((await s.fire('fetch',{request:s.request('','navigate')})).status,200);assert.equal((await s.status()).have,files.length);});

test('first-install shell permits the first claim and reloads exactly once after replacement', async () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const listeners = new Map();
  const sw = {
    controller: null,
    addEventListener: (type, fn) => listeners.set(type, fn),
    register: async () => ({ addEventListener() {}, update: async () => {} }),
  };
  let reloads = 0;
  const window = { addEventListener() {} };
  const sandbox = vm.createContext({
    navigator: { serviceWorker: sw }, document: { getElementById() {} },
    store: {}, audio: {}, window, location: { reload() { reloads++; } }, console,
  });
  // Exercise the shipped registration and router before any document or module work.
  vm.runInContext(main.replace(/^import .*;$/gm, '').replace(/boot\(\);\s*$/, ''), sandbox);
  await vm.runInContext('registerSW()', sandbox);
  sw.controller = {};
  listeners.get('controllerchange')();
  assert.equal(vm.runInContext('staleShell', sandbox), false);
  sw.controller = {};
  listeners.get('controllerchange')();
  await vm.runInContext("render('game', { id: 'memory' })", sandbox);
  await vm.runInContext("render('settings')", sandbox);
  assert.equal(reloads, 1);
});
