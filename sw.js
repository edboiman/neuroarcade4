// Complete, versioned offline releases. Only same-scope, listed app assets are cached.
// A release is promoted only when every file has been downloaded, has the expected MIME type and
// matches the SHA-256 digest recorded at build time, so a half-propagated deployment can never mix files.
const VERSION = '90c9d5c006';
const scope = new URL(self.registration.scope);
const PREFIX = 'neuroarcade-release-' + encodeURIComponent(scope.pathname) + '-';
const CACHE = PREFIX + VERSION;
const STAGE = CACHE + '-staging';
const PRECACHE = [
  /*PRECACHE_START*/
  './css/arcade.css',
  './css/base.css',
  './css/games.css',
  './css/hub.css',
  './css/relics.css',
  './css/screens.css',
  './css/theme.css',
  './fonts/poppins-400.woff',
  './fonts/poppins-500.woff',
  './fonts/poppins-700.woff',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './index.html',
  './js/art.js',
  './js/audio.js',
  './js/checkin.js',
  './js/games/blockfit-core.js',
  './js/games/blockfit.js',
  './js/games/brain-core.js',
  './js/games/cafe-core.js',
  './js/games/cafe-data.js',
  './js/games/cafe-lesson.js',
  './js/games/cafe.js',
  './js/games/cards-ai.js',
  './js/games/cards-art.js',
  './js/games/cards-core.js',
  './js/games/cards-data.js',
  './js/games/cards-profile.js',
  './js/games/cards-rules.js',
  './js/games/cards.js',
  './js/games/common.js',
  './js/games/conquest-core.js',
  './js/games/conquest.js',
  './js/games/cup.js',
  './js/games/dungeon-art.js',
  './js/games/dungeon-core.js',
  './js/games/dungeon.js',
  './js/games/estate-chat.js',
  './js/games/estate-core.js',
  './js/games/estate.js',
  './js/games/lingo-art.js',
  './js/games/lingo-scenes.js',
  './js/games/memory.js',
  './js/games/rng.js',
  './js/games/survivor-art.js',
  './js/games/survivor-core.js',
  './js/games/survivor-input.js',
  './js/games/survivor-themes.js',
  './js/games/survivor.js',
  './js/hub.js',
  './js/loop.js',
  './js/main.js',
  './js/registry.js',
  './js/settings.js',
  './js/stats.js',
  './js/store.js',
  './js/ui.js',
  './js/version.js',
  './js/weekly.js',
  './manifest.webmanifest'
  /*PRECACHE_END*/
];
const DIGESTS = {
  /*DIGESTS_START*/
  './css/arcade.css': '7e876b0e70838d8137bdd3ccf1df49edccb68d321d722c723ec214fad6667f01',
  './css/base.css': 'babb6fea42e424dff0e6518c3db29c91bb7536bb388ba29b5c814e69de7839e6',
  './css/games.css': '746ab97d8ed8817b575f9beace992a8ed51d9186fe711caf016bb56667502017',
  './css/hub.css': '2de1638e50da807165ed6dab9b96aee5e2bf7e64285f50f2e012ba966f6e2a10',
  './css/relics.css': 'ea22abbb4f41b9adad1a496e02aad9606e994fe60217a7c9d8612787ac13ddc4',
  './css/screens.css': '2d45769e347a5781cd81cfaea75f00b65ce35e71462941c84730191675500c92',
  './css/theme.css': '40c09fe27df260296f955e3ffb861c39bf26eee156dec4699ac8ccd6e4be8465',
  './fonts/poppins-400.woff': 'f033a8aa94ff828079c141453b1ebd55b7316c4e8e17deb166c10f943a7bb34e',
  './fonts/poppins-500.woff': '6108f5b41215d07c63706c8c75a2369fa8ad2afbf8adfec13b96721dbc240ddf',
  './fonts/poppins-700.woff': '7f2695376ac8491f3636c7fac2a6f6ea8c50d9237e843dda4ba832e9ffddd72b',
  './icons/icon-192.png': '64fd3101bbf1d23044c3fd87af8e8700b029b5c736b492f3143f11f2a73548a7',
  './icons/icon-512.png': '9ad7f790d2e27e8e9f13dfd1228e1975da23ad851fc94ca21428dadc3bff71e1',
  './icons/maskable-512.png': '23b2d57deaca0fbd93d787fedef191e0ad2c83a1159ac9d6775c3eda033d4e46',
  './index.html': '38d3ee844083c531d1123caae5e957c6f6723d20f1ba9b2dbb46ff290a32eb67',
  './js/art.js': '63df5caa96b9b7f5a8c666e0f1b135dba6fdef06a4710b9672fc5fd2ac22241a',
  './js/audio.js': 'e89e972d2c030864d63b644296d273e3dd4051860a9784db036ddd714701ad16',
  './js/checkin.js': 'd8be18ed593cff544577fe34867ebe52b0c48acad26b865a6e69a53c4fc6ab1d',
  './js/games/blockfit-core.js': '29d923d965e95c5463fdf7137430420e4e978f171089f3287eef8853ade20d0e',
  './js/games/blockfit.js': '757e831f5a00f0f9ccdd336c603a11f373f1a00c5eea3f7182e8716f88ee0e01',
  './js/games/brain-core.js': '6b51eacb09f5548512e91c0ebf3fc0f0ecd5afd60379587b5c3ba508b311a396',
  './js/games/cafe-core.js': 'ea59ded0c304bf71b7133e018c70227e70bae44bc8163966d4221848fca18282',
  './js/games/cafe-data.js': '9a5d8e821e45bccd82b7ab9d90798caa55fae865c24c1f3d4cecd2dfc37d4666',
  './js/games/cafe-lesson.js': 'fd9ac3e7f2897b5f9ae7b57471179f8b502e71f48c4a06d23a93a0fb4651ea79',
  './js/games/cafe.js': 'bc159f19cbc3c1c96e4965166a113e5faa085178d02daf3186ab954232486e12',
  './js/games/cards-ai.js': '55f455fc46789a0f81640694b88d71d7d9139600628271e5b7c8ac96b4e81624',
  './js/games/cards-art.js': '7431e9784061f6fe6268ac165b94d27ab5f594ebb374a362f234bac6e38a291f',
  './js/games/cards-core.js': 'e793a1889393a7d5d8d9d8c69e11dd3b2dd51bd3d6370ce319b2dababc7f694c',
  './js/games/cards-data.js': 'aa71f4b64255ea751024719a1c2c18e27e980dc762691120fbd9c51010eed6af',
  './js/games/cards-profile.js': 'e6873fe9ab8e82c68f3820ae657d501e5be7c614acc406054d66c6a09b681c74',
  './js/games/cards-rules.js': 'ad0700b7b2c00c23046619a2c90988f233f8ce53051a63f85887fd52104f46dd',
  './js/games/cards.js': '2fab3d9a3035cefd59c718c8eebd9fa6d1078a0cace2d971839223fe9a0a3027',
  './js/games/common.js': '420f6d26b19f227a041ccd9d7ab1cc7285653e37f0323b2b8957383553c15e9a',
  './js/games/conquest-core.js': '2c1831d9f6b7fde49e1be4add40e5680145c3a8ac59e520f207ba3b5c091b7af',
  './js/games/conquest.js': '2b5c107d3ddc136d0acf7f23fe18e5a4cb095de8e05ae0eba14e981f2e479793',
  './js/games/cup.js': 'ccae1135cabaeda36f23012d16e72b166cf4daaf4d8845b72f4e69dab4425ecc',
  './js/games/dungeon-art.js': '838ed839d96cedfc8ca2fc2d89dfc447fd0605b339ea3a9718ba374c567404c0',
  './js/games/dungeon-core.js': '38cc59cf4769434f7b577a385e9455c302817a4cca2432d8555b8b5a5db82899',
  './js/games/dungeon.js': '3735272be1e346954a9d891fbd998daefec8920f6a2b20ec710d0bd8fa28391a',
  './js/games/estate-chat.js': '783c2a5232c5ec20dae7407e20035686732bc877632acd8980b930900dd442de',
  './js/games/estate-core.js': 'ec8553a1df85b5155048bfcdc3bfcaa970d58a2f2085ef2f4357b4b93b34d8a3',
  './js/games/estate.js': '41cd4b310cf8023f20a7bbf66d4c03283721408d04c50c75d9299d850aa3f6f6',
  './js/games/lingo-art.js': '7aeef8390ebd90505b0b069ab147af561e2eaaad4893864586573d47c52f3735',
  './js/games/lingo-scenes.js': '534d032787f6acd48ffee6228c1b0181c2d0ed353ac143300d8e801081e195f8',
  './js/games/memory.js': '9e5783d4a49d6bad63f3879cc8ad53c12e364921ddb68eb6d901ca135cd10770',
  './js/games/rng.js': 'd9ea756d93548e2fe66dc60d56d41ca0f72a0ad4780ca7fda9a6fab53c787c96',
  './js/games/survivor-art.js': 'd2cb3da9a5cdbb83fc9a21b2cb97ca3e0e82396d301cdd773a2c3c537a207927',
  './js/games/survivor-core.js': '7a6edaeafd46153bf741106799289c34802b85d391400e3439e2a5266ebabc8e',
  './js/games/survivor-input.js': 'ef520a84acad1f9add4aca6303afc37c921dead51d589abd21b08efdc8e8dd63',
  './js/games/survivor-themes.js': 'd0530891062203e8333f69c30c4b158cf11574d79bb38dcddb2664e6e2299ee2',
  './js/games/survivor.js': 'f70c1228ab59874e0215f4eaf30d148502467129824e936c8024756d6a7f193d',
  './js/hub.js': 'd389c0a77bc06eb1fd4336984d04fe99a0ed2f00feadbc40488ea40bb8a737d7',
  './js/loop.js': 'af4954d5140e9d79ea34b9b76009c01b057ba3a22931335cd1627117e75e124c',
  './js/main.js': '22c1ba2ac29839911cc3b57f9dcf5051fb664b2f929d2d35e4da6f266252d515',
  './js/registry.js': '9122b4bee6f97c7dc246a48edf0df5e95c3605804abee4b95bac93f483be337e',
  './js/settings.js': 'ffd8f14ffe5bd62e5c006fd727f944ab13dc4821dd2c791152f3051b2ceda704',
  './js/stats.js': '04904b902ac4a1195b850fa897e882997d8e98cb1bd7965b3d65d2f77633bbfc',
  './js/store.js': 'b3eba39cd9842b0e48a31b8918dfa217ca9a5256eba4e5eb00ab99c60e4b70be',
  './js/ui.js': 'd84cde2384e0ad0b6036f81978d6f9bbb46818e932b40040b802eb317bb38b7e',
  './js/version.js': '6300b83b55f0a735c8a4241a8abdf878be2131a2aedade8b87b50a3891546bc1',
  './js/weekly.js': '746f3bb4af52ada5ba48fca5d6a17dc0a85e78b63b98af200bbe4b78d2a2e849',
  './manifest.webmanifest': '59be53c10c07f3eea63a2839caab57314327147484f652ad07f8d8aa196baa56'
  /*DIGESTS_END*/
};
const urls = new Map(PRECACHE.map(p => [new URL(p, scope).href, p]));
const reqFor = u => new Request(new URL(u, scope), { cache: 'reload', redirect: 'error' });
const keyFor = u => new URL(u, scope).href;
const TEXT = /\.(js|css|html|webmanifest|json|svg|txt)$/;

async function count(cache) { let have = 0; for (const u of PRECACHE) if (await cache.match(keyFor(u))) have++; return have; }
async function correctVersion(cache) { const r = await cache.match(keyFor('js/version.js')); return !!r && (await r.text()).includes(`'${VERSION}'`); }
// CRLF is folded to LF for text assets, matching tools/files.mjs normalizeBytes.
function norm(u, buf) {
  const b = new Uint8Array(buf);
  if (!TEXT.test(u)) return b;
  const out = new Uint8Array(b.length); let n = 0;
  for (let i = 0; i < b.length; i++) if (!(b[i] === 13 && b[i + 1] === 10)) out[n++] = b[i];
  return out.subarray(0, n);
}
async function digest(u, r) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', norm(u, await r.clone().arrayBuffer())));
  let hex = ''; for (const x of d) hex += x.toString(16).padStart(2, '0'); return hex;
}
async function validate(cache) {
  if (await count(cache) !== PRECACHE.length || !await correctVersion(cache)) throw Error('Incomplete or mismatched release');
  for (const u of PRECACHE) {
    const r = await cache.match(keyFor(u));
    const type = r.headers.get('content-type') || '';
    if (u.endsWith('.js') && !/(javascript|ecmascript)/i.test(type)) throw Error('Invalid script MIME: ' + u);
    if (u.endsWith('.css') && !type.includes('text/css')) throw Error('Invalid CSS MIME: ' + u);
    if (r.redirected || !r.ok) throw Error('Invalid response: ' + u);
    const want = DIGESTS[u];
    if (!want || await digest(u, r) !== want) throw Error('Content does not match this release: ' + u);
  }
}
let filling = null;
function ensure() {
  if (!filling) filling = (async () => {
    const current = await caches.open(CACHE);
    let have = await count(current);
    if (have === PRECACHE.length && await correctVersion(current)) return have;
    // Fetch the entire release into a separate staging cache. Never fill a hole with assets from a different release.
    try {
      await caches.delete(STAGE);
      const staging = await caches.open(STAGE);
      await staging.addAll(PRECACHE.map(reqFor));
      await validate(staging);
      for (const u of PRECACHE) { const k = keyFor(u); await current.put(k, await staging.match(k)); }
      have = await count(current);
    } catch (e) { /* offline, missing asset, or another release on the host */ } finally { await caches.delete(STAGE); }
    return await correctVersion(current) ? have : 0;
  })().finally(() => { filling = null; });
  return filling;
}
self.addEventListener('install', event => event.waitUntil((async () => {
  if (await ensure() !== PRECACHE.length) throw Error('Release not fully cached');
  await validate(await caches.open(CACHE));
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim(); // Leave the previous release for rollback; never touch another app or local saves.
  const keys = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE && !k.endsWith('-staging'));
  for (const k of keys.slice(0, Math.max(0, keys.length - 1))) await caches.delete(k);
})()));
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') { event.waitUntil(self.skipWaiting()); return; }
  if (event.data === 'CHECK_OFFLINE') {
    const port = event.ports?.[0];
    event.waitUntil(ensure().then(have => port?.postMessage({ have, total: PRECACHE.length, version: VERSION })));
  }
});
const recovery = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Neuro Arcade recovery</title><body><h1>Offline files unavailable</h1><p>Connect to the internet, close every Neuro Arcade window, reopen the original app address, then reload. Your saved progress is separate from the offline files. Do not clear site data.</p><p><a href="./">Retry</a></p></body>';
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  url.search = ''; url.hash = '';
  const nav = req.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL('index.html', scope).pathname);
  const key = nav ? keyFor('index.html') : url.href;
  if (!nav && !urls.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit && await correctVersion(cache)) { if (nav) event.waitUntil(ensure()); return hit; }
    await ensure();
    const fresh = await cache.match(key);
    if (fresh && await correctVersion(cache)) return fresh;
    return new Response(nav ? recovery : 'App asset not available offline', { status: 503, headers: { 'Content-Type': nav ? 'text/html; charset=utf-8' : 'text/plain' } });
  })());
});
