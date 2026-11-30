// Complete, versioned offline releases. Only same-scope, listed app assets are cached.
// A release is promoted only when every file has been downloaded, has the expected MIME type and
// matches the SHA-256 digest recorded at build time, so a half-propagated deployment can never mix files.
const VERSION = 'ce39253036';
const scope = new URL(self.registration.scope);
const PREFIX = 'neuroarcade-release-' + encodeURIComponent(scope.pathname) + '-';
const CACHE = PREFIX + VERSION;
const STAGE = CACHE + '-staging';
const PRECACHE = [
  /*PRECACHE_START*/
  './art/cards/plate-0.webp',
  './art/cards/plate-1.webp',
  './art/cards/plate-2.webp',
  './art/cards/plate-3.webp',
  './art/cards/plate-4.webp',
  './art/cards/plate-5.webp',
  './art/cards/plate-6.webp',
  './art/cards/plate-7.webp',
  './art/covers/blockfit.webp',
  './art/covers/conquest.webp',
  './art/covers/cup.webp',
  './art/covers/echo.webp',
  './art/covers/estate.webp',
  './art/covers/memory.webp',
  './art/covers/ranch.webp',
  './art/covers/relics.webp',
  './art/covers/survivor.webp',
  './art/duel.webp',
  './art/horde.webp',
  './art/ranchprops.webp',
  './art/terrain/crypt.webp',
  './art/terrain/grain.webp',
  './art/terrain/meadow.webp',
  './art/terrain/ore.webp',
  './art/terrain/sea.webp',
  './art/terrain/timber.webp',
  './css/arcade.css',
  './css/base.css',
  './css/brain.css',
  './css/gallery.css',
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
  './js/games/blockfit-themes.js',
  './js/games/blockfit.js',
  './js/games/card-plates.js',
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
  './js/games/echo-core.js',
  './js/games/echo.js',
  './js/games/estate-chat.js',
  './js/games/estate-core.js',
  './js/games/estate.js',
  './js/games/memory.js',
  './js/games/orbit-core.js',
  './js/games/orbit-levels.js',
  './js/games/painted-art.js',
  './js/games/ranch-core.js',
  './js/games/ranch.js',
  './js/games/rng.js',
  './js/games/survivor-art.js',
  './js/games/survivor-core.js',
  './js/games/survivor-input.js',
  './js/games/survivor-themes.js',
  './js/games/survivor.js',
  './js/games/vault-core.js',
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
  './art/cards/plate-0.webp': 'cb612bc71c85f2531ad2fb5bf69a7c8966e42dd335655247d6f6a8ceeee7db1b',
  './art/cards/plate-1.webp': '837acb0ea0f8d1106f8158c0f553918c6a42ff258afb2a5f108082cb101c1b99',
  './art/cards/plate-2.webp': 'affc7b80b523d40136f2f294ac69141a3c2f5e5cb5aa6a4b6f53d295491d9018',
  './art/cards/plate-3.webp': '870094862fc99572bd15ecba3fdd6ee8b3fbb57f1939dad59e6879f8be63b634',
  './art/cards/plate-4.webp': '527117c84c0f862d0b120e0abcd2e5a24a1a125828a1d7637484d80a4ce10085',
  './art/cards/plate-5.webp': '6b20c9ffb9c586cc4aa4f2217ce9114b6bb511e7f57ee202fd95457c0aaab742',
  './art/cards/plate-6.webp': 'e7636fb72ff07a0126451ed67969fbdf6aed67043004db106596562b53790479',
  './art/cards/plate-7.webp': 'd7a52d14c8f49b7f98e7709c8d7de5006320dc10eafac292fd0285074c09faf9',
  './art/covers/blockfit.webp': '815e58c0dd072c678852fcffb96111dc1a3976a5932f0cd97723f961f4165ce9',
  './art/covers/conquest.webp': '1156ba315eb86b77315ae56f11666fe61c906c0ea45609da9ce4c249563bde6b',
  './art/covers/cup.webp': '690c61a09285356ae91c3601ece302e38896b6b58e4fb187a1e1602dda06cbd3',
  './art/covers/echo.webp': 'fb6aac097dd06ec67b731c8b509378b596737d54b29d1a890bf7c7fb6ad9191d',
  './art/covers/estate.webp': '4a880906686d103379f94f73c1b67865562a48c558cc4ae2ccb5ea7249f10cb0',
  './art/covers/memory.webp': '18ee5ea039c7ef32d9738baf8654ade7261111f6b201369e20478ca4612a192e',
  './art/covers/ranch.webp': '51661400cccda07918fbfa0881bcb8293675f15447acc89db0c05f6f54efab85',
  './art/covers/relics.webp': 'd12797cd8ddd781dd9e949518aa5086a00f378e0af6ee113abd2dd2b9713e22e',
  './art/covers/survivor.webp': '5642a01d27060e5e50e9434bc892e1b85d0f6db740d78521502e16d16ab55293',
  './art/duel.webp': '2d41f3c466f8090cb586e9d25206f90107764596a57df4fadf80d829871de452',
  './art/horde.webp': '24ccfaecfe7a2bc9d728f28d964e45dca90b1b24aeaf400ef904221d0e176e59',
  './art/ranchprops.webp': '36b6b86c5f33e787817b05791da5ec84a9af77641a6a2f3a5bf31cb4c90a7359',
  './art/terrain/crypt.webp': '50421b00fe17d245744db835903a3975e6ac0a85824eacbe2c44493ab14ae3a4',
  './art/terrain/grain.webp': '242afbba78a34d677c2ccb52d0ef908d00fc1adba409497bb1992e29c3e074af',
  './art/terrain/meadow.webp': '707ae48fbcc9b86edf66a8f4d35f48136d1209be980fc50c3c2a98aea35559f2',
  './art/terrain/ore.webp': '8e8b8f58a4cd617f639f7a9bc808d971f73b33d638b7a86990d6e944f4f3fe35',
  './art/terrain/sea.webp': 'ab28bfbe46b6f4239436ea8abb0bf8e34a53c7923b2772b9aeedc8c0492001c3',
  './art/terrain/timber.webp': '6f984ca446df9117b9cf95d92c5472d389a8e13a0ab97fd8dde78e76dc68ac55',
  './css/arcade.css': '7e876b0e70838d8137bdd3ccf1df49edccb68d321d722c723ec214fad6667f01',
  './css/base.css': 'babb6fea42e424dff0e6518c3db29c91bb7536bb388ba29b5c814e69de7839e6',
  './css/brain.css': '6da18d0e4842e56818e9527fd35f22f5112acccbd735e4be4a1925e0e2bc3705',
  './css/gallery.css': '7a29131417be424017fa83dd48961b64c71e59c0e32c8f56efc1eee08af04746',
  './css/games.css': '746ab97d8ed8817b575f9beace992a8ed51d9186fe711caf016bb56667502017',
  './css/hub.css': '2de1638e50da807165ed6dab9b96aee5e2bf7e64285f50f2e012ba966f6e2a10',
  './css/relics.css': '4051bcae9228153e232b3bd2804284fc7d2b0d3a55ad66677cdd463d688b1330',
  './css/screens.css': '2d45769e347a5781cd81cfaea75f00b65ce35e71462941c84730191675500c92',
  './css/theme.css': '40c09fe27df260296f955e3ffb861c39bf26eee156dec4699ac8ccd6e4be8465',
  './fonts/poppins-400.woff': 'f033a8aa94ff828079c141453b1ebd55b7316c4e8e17deb166c10f943a7bb34e',
  './fonts/poppins-500.woff': '6108f5b41215d07c63706c8c75a2369fa8ad2afbf8adfec13b96721dbc240ddf',
  './fonts/poppins-700.woff': '7f2695376ac8491f3636c7fac2a6f6ea8c50d9237e843dda4ba832e9ffddd72b',
  './icons/icon-192.png': 'c07bc066b31de74960ae43c861827e1f4023254d22d05c5c8d54da3ec28cfedd',
  './icons/icon-512.png': '7bc56a5c8c9c202188bb2e9f5d38c647ad449256b0c6778feafdb14ee87d8a43',
  './icons/maskable-512.png': '7bc56a5c8c9c202188bb2e9f5d38c647ad449256b0c6778feafdb14ee87d8a43',
  './index.html': '5f9779b6dc68c4c3c4559562d364d0be88e96c9696a5c731f13b7601651bd22b',
  './js/art.js': '8c7d2aecb930abb9cfdc95471e586bc8668dc79f3eb4077793313329e5d23f8c',
  './js/audio.js': 'e89e972d2c030864d63b644296d273e3dd4051860a9784db036ddd714701ad16',
  './js/checkin.js': 'd8be18ed593cff544577fe34867ebe52b0c48acad26b865a6e69a53c4fc6ab1d',
  './js/games/blockfit-core.js': 'fc947e557f953dee97aaf863eb3d5785e465f27df35c3df428b1a2459ead5cc0',
  './js/games/blockfit-themes.js': 'b4270a4d872d40cbe83ebe51e16c3ae82aa9a9d931506fec88a90f501c8fcdf1',
  './js/games/blockfit.js': 'f6bf24ca51c027c6f05397222d3b25f395ebaa712fb966d4f75de64a243d0cbd',
  './js/games/card-plates.js': 'df6d8004878ffc588baa2334dc9601e5f8902aa151c5c711d62ef719102d9ef3',
  './js/games/cards-ai.js': '0fb35a455f69470b8340879f8fee0e13bae99d8eaf14a169ca41f6ea6922375c',
  './js/games/cards-art.js': '13f47aab80990cfdf39da86b5edd9f0bd49ac437b26cc8511d4320a986d336ea',
  './js/games/cards-core.js': '9a22e5da80ec7252b2a214b967b0ddb90117e80c725aab2273e39f196ec23b07',
  './js/games/cards-data.js': '37a677d9c3cb4f6237d9fce400b2db2baf369cc46679579fa30563c368ab3ae8',
  './js/games/cards-profile.js': '61563c0e1536ba8a80473fe489050612d82df5b9ebeced6b392911b6fe7387b4',
  './js/games/cards-rules.js': '0273b12112c4cfeb5d451522cddeb34f5277ba9767d5a30483bf7af22dfad9c2',
  './js/games/cards.js': 'afd5aa9c535eb082c575ddcd36f7bd80706b57fd8ec4617e4b3ae7d2a3f0e92c',
  './js/games/common.js': '420f6d26b19f227a041ccd9d7ab1cc7285653e37f0323b2b8957383553c15e9a',
  './js/games/conquest-core.js': '20bf052160bb77f6d49d797359a77c22831fbb42da7db91f2a6e265ec8c5e640',
  './js/games/conquest.js': '97fed0223364e35cf17f8102c23d00a4509def40c2f103576959a40b1d201dfe',
  './js/games/cup.js': 'ecabe04444cdaa76fd0b21e69a6465380f1a79720e9ec12a5219eb4cfc5bd7d4',
  './js/games/echo-core.js': 'b6de4e221471fbfd7e5a9a5f4daa2d29283134d64fab54e797d4dde1e8dc56cc',
  './js/games/echo.js': 'fcaa38d09d89af186d443ef2824c6d9bf2782f8454c2df44e81bb614f27906ab',
  './js/games/estate-chat.js': '783c2a5232c5ec20dae7407e20035686732bc877632acd8980b930900dd442de',
  './js/games/estate-core.js': 'ec8553a1df85b5155048bfcdc3bfcaa970d58a2f2085ef2f4357b4b93b34d8a3',
  './js/games/estate.js': '41cd4b310cf8023f20a7bbf66d4c03283721408d04c50c75d9299d850aa3f6f6',
  './js/games/memory.js': '6ce6f673d99450d1d5ffc24c47fedacf8a1e4097dbe4e0dbbdb54aac67228990',
  './js/games/orbit-core.js': '699b07bb1e9cb4b8da182a566dae93a720cdca6c2f9db227041736f1a21267dd',
  './js/games/orbit-levels.js': 'a22a37a889f3392b80ee8fb497176cdf0f08d8f473fe7b2c6a23cb3037aa9457',
  './js/games/painted-art.js': 'd3cbf0e248311c29ee4edb728f655be13829e09fc5c3d402076f184231d8eeb0',
  './js/games/ranch-core.js': '0ed70ede6fd96d96ea5083967b1ca903caa94f5ab542079064f091212b84727d',
  './js/games/ranch.js': 'baa090af2cd624b20cfcbcb6eec5aea649c6d81df62329b9ca7dcd94941c4740',
  './js/games/rng.js': 'd9ea756d93548e2fe66dc60d56d41ca0f72a0ad4780ca7fda9a6fab53c787c96',
  './js/games/survivor-art.js': '2d9a34d85541e7633e6ddea15fef2186a304fb22026325a2b595e4d8c19e05af',
  './js/games/survivor-core.js': '7a6edaeafd46153bf741106799289c34802b85d391400e3439e2a5266ebabc8e',
  './js/games/survivor-input.js': 'ef520a84acad1f9add4aca6303afc37c921dead51d589abd21b08efdc8e8dd63',
  './js/games/survivor-themes.js': 'd0530891062203e8333f69c30c4b158cf11574d79bb38dcddb2664e6e2299ee2',
  './js/games/survivor.js': 'd90bb50f87bc5b2bb794118eecf8ce50ea5d1d18c89ebf0665611300a7751d86',
  './js/games/vault-core.js': 'bf96a733c8392992d69aa6e5f5d642d12e4e9f892afb259e62b91725a55d04db',
  './js/hub.js': '36248c6197ee240b30ee826f8dc512f64dcbed0f70ac576a0542851b95a98b5a',
  './js/loop.js': 'af4954d5140e9d79ea34b9b76009c01b057ba3a22931335cd1627117e75e124c',
  './js/main.js': '08901c0d63b80396c1e05ffa25b91852c3161a8f475e528cbbdc45049485d7da',
  './js/registry.js': '180a0357252c5be764c910ed025986c030b6ceb08322b47f4eccb29bbd0fd5df',
  './js/settings.js': 'a2cb4b565cc60e3f36b606054d63eee846e65e5bded1bbc2c8a518639b74e489',
  './js/stats.js': '0af615791fa133756aae6f6f147ec9241dbed27777ddd1b72e4aac7a6648e73b',
  './js/store.js': '86e0ca949223e29733e4f84999f448224bfd7a81aa8c8011c4dee80503e321ef',
  './js/ui.js': 'd84cde2384e0ad0b6036f81978d6f9bbb46818e932b40040b802eb317bb38b7e',
  './js/version.js': '1206d944d549695ee0e9e4b3c9a5c4063d25356f18cb2132872b1e882b11a3e2',
  './js/weekly.js': '6b007d34787fc994014777eda749feeb406f13a6763c5244c02fc9a5375451ef',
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
