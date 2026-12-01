// Complete, versioned offline releases. Only same-scope, listed app assets are cached.
// A release is promoted only when every file has been downloaded, has the expected MIME type and
// matches the SHA-256 digest recorded at build time, so a half-propagated deployment can never mix files.
const VERSION = '5af5210c66';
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
  './art/cards/plate-8.webp',
  './art/cards/plate-9.webp',
  './art/covers/atlas-night.webp',
  './art/covers/blockfit.webp',
  './art/covers/coast.webp',
  './art/covers/conquest.webp',
  './art/covers/cup.webp',
  './art/covers/echo.webp',
  './art/covers/estate.webp',
  './art/covers/jelly.webp',
  './art/covers/lagoon.webp',
  './art/covers/lakes.webp',
  './art/covers/memory.webp',
  './art/covers/reef.webp',
  './art/covers/relics.webp',
  './art/covers/survivor.webp',
  './art/duel.webp',
  './art/fish.webp',
  './art/horde.webp',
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
  './js/games/conclave-save.js',
  './js/games/conclave.js',
  './js/games/conquest-core.js',
  './js/games/conquest.js',
  './js/games/cup.js',
  './js/games/echo-core.js',
  './js/games/echo.js',
  './js/games/estate-chat.js',
  './js/games/estate-core.js',
  './js/games/estate.js',
  './js/games/farm-core.js',
  './js/games/memory.js',
  './js/games/orbit-core.js',
  './js/games/orbit-levels.js',
  './js/games/painted-art.js',
  './js/games/reef-core.js',
  './js/games/reef-tank.js',
  './js/games/reef.js',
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
  './art/cards/plate-8.webp': 'c1815df0a86f54f280aa2219eaf4708d5f655aa8c37fd3c687f4ddf79333e442',
  './art/cards/plate-9.webp': '694eba9729c2e0ee0ce9183ce3a6123bdcc83b3a42a3b2bbcde4262bbcd38ba7',
  './art/covers/atlas-night.webp': '916682195cd73ea8df5607e059c17942cb0a01505e4248ff3e8ba015cb9c290e',
  './art/covers/blockfit.webp': '815e58c0dd072c678852fcffb96111dc1a3976a5932f0cd97723f961f4165ce9',
  './art/covers/coast.webp': 'bb5b3d042afb3440be7c3c1e160ccaaa638896c5632f7c3f7e55da4d9548a8a5',
  './art/covers/conquest.webp': '1156ba315eb86b77315ae56f11666fe61c906c0ea45609da9ce4c249563bde6b',
  './art/covers/cup.webp': '690c61a09285356ae91c3601ece302e38896b6b58e4fb187a1e1602dda06cbd3',
  './art/covers/echo.webp': 'fb6aac097dd06ec67b731c8b509378b596737d54b29d1a890bf7c7fb6ad9191d',
  './art/covers/estate.webp': '4a880906686d103379f94f73c1b67865562a48c558cc4ae2ccb5ea7249f10cb0',
  './art/covers/jelly.webp': 'ae7c4d857246be45330894eb1a10a170adedcc36da82663b5dd0e5ec883b024c',
  './art/covers/lagoon.webp': '6797bb340910809c854af2d9c3232c1e59afc8880dc834e569c0024107211d05',
  './art/covers/lakes.webp': 'cf8820912424ebca25e4d2e827f2922fb978edab6f36e42f2594f31978ba1cec',
  './art/covers/memory.webp': '18ee5ea039c7ef32d9738baf8654ade7261111f6b201369e20478ca4612a192e',
  './art/covers/reef.webp': 'd2f72b74aa407a48ed9710dfe0af78bc774df5afff6bdd5cfea313d3d06d45df',
  './art/covers/relics.webp': 'd12797cd8ddd781dd9e949518aa5086a00f378e0af6ee113abd2dd2b9713e22e',
  './art/covers/survivor.webp': 'd1ac522e2916977bc8b6dd58412a76dc927c96022d828d310339e2c098335f05',
  './art/duel.webp': '2d41f3c466f8090cb586e9d25206f90107764596a57df4fadf80d829871de452',
  './art/fish.webp': '3f616c42fe1bf8ef5d1d7cdccbfdfd9e3131e4797c760eb38445d56cdf74ca84',
  './art/horde.webp': '0bca12d0b1116feca3e868b41774d1e23a421c2504207c9bfc7b986adda8b19b',
  './art/terrain/crypt.webp': 'eb51f162833328b76a7d8e69d4629a731356dd2fe8f4a06caa33258a6e85d442',
  './art/terrain/grain.webp': '242afbba78a34d677c2ccb52d0ef908d00fc1adba409497bb1992e29c3e074af',
  './art/terrain/meadow.webp': '707ae48fbcc9b86edf66a8f4d35f48136d1209be980fc50c3c2a98aea35559f2',
  './art/terrain/ore.webp': '8e8b8f58a4cd617f639f7a9bc808d971f73b33d638b7a86990d6e944f4f3fe35',
  './art/terrain/sea.webp': 'ab28bfbe46b6f4239436ea8abb0bf8e34a53c7923b2772b9aeedc8c0492001c3',
  './art/terrain/timber.webp': '6f984ca446df9117b9cf95d92c5472d389a8e13a0ab97fd8dde78e76dc68ac55',
  './css/arcade.css': '7e876b0e70838d8137bdd3ccf1df49edccb68d321d722c723ec214fad6667f01',
  './css/base.css': 'babb6fea42e424dff0e6518c3db29c91bb7536bb388ba29b5c814e69de7839e6',
  './css/brain.css': '6da18d0e4842e56818e9527fd35f22f5112acccbd735e4be4a1925e0e2bc3705',
  './css/gallery.css': '34dbc933a04d190a628621a083dc68fa351b73e717bd42cb9b198e5f2c1bfe14',
  './css/games.css': '66f887afce55a1aeb304a3ade9c506cffb439e0383ac4ed810d193be46548876',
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
  './js/art.js': '263a70822dd906d9ff78a61f865edd00e0f5927ea61e8849821c818159dea671',
  './js/audio.js': 'e89e972d2c030864d63b644296d273e3dd4051860a9784db036ddd714701ad16',
  './js/checkin.js': 'd8be18ed593cff544577fe34867ebe52b0c48acad26b865a6e69a53c4fc6ab1d',
  './js/games/blockfit-core.js': 'fc947e557f953dee97aaf863eb3d5785e465f27df35c3df428b1a2459ead5cc0',
  './js/games/blockfit-themes.js': 'b4270a4d872d40cbe83ebe51e16c3ae82aa9a9d931506fec88a90f501c8fcdf1',
  './js/games/blockfit.js': 'd15f7120941beb71edcdd6de9804358c7d78fc945de805ca5aa49e0b44353d83',
  './js/games/card-plates.js': 'b413f56c5311463fc6f9be56f7aacb121d769e247285173ac204ed959df395fd',
  './js/games/cards-ai.js': '0fb35a455f69470b8340879f8fee0e13bae99d8eaf14a169ca41f6ea6922375c',
  './js/games/cards-art.js': '4ccd49ff34e0840b721828a749036df269e4e0bee4c7fa051c727275f36dc905',
  './js/games/cards-core.js': '9a22e5da80ec7252b2a214b967b0ddb90117e80c725aab2273e39f196ec23b07',
  './js/games/cards-data.js': '01be7b69c97ec728cf4f0465937688899e4f4caadaef789272322b1cffa9204c',
  './js/games/cards-profile.js': '46b166006408054c7d05a122019609693ef626e561a999bd933fa871f62aff72',
  './js/games/cards-rules.js': 'd3199f1196ddc0ca2b0b5fe9297d488748a45980482296ded1d62450b7ab78bc',
  './js/games/cards.js': '3b97f068d0610d842960f4e52d8759691edf88cfec1ab66012de6fdd456b451f',
  './js/games/common.js': '0463cf4880b93b600b444a7b5e88aa301d5c9033cc1a61551e9a9c81df4782ee',
  './js/games/conclave-save.js': '8b3a847fb024cfe476d64bdf3bc4a9d69846ab058feeeb48b2d223055e69fa1f',
  './js/games/conclave.js': 'f63bcd5a310793a20b69ec548a8c0154d1f6c79ab78dfaf2717846019e759566',
  './js/games/conquest-core.js': '20bf052160bb77f6d49d797359a77c22831fbb42da7db91f2a6e265ec8c5e640',
  './js/games/conquest.js': '97fed0223364e35cf17f8102c23d00a4509def40c2f103576959a40b1d201dfe',
  './js/games/cup.js': 'c7045d7f09c436857d26f4d3b8b2a9e3b7a8f0e6a6aac210eb77f62e2c1fcf88',
  './js/games/echo-core.js': 'b6de4e221471fbfd7e5a9a5f4daa2d29283134d64fab54e797d4dde1e8dc56cc',
  './js/games/echo.js': 'fcaa38d09d89af186d443ef2824c6d9bf2782f8454c2df44e81bb614f27906ab',
  './js/games/estate-chat.js': 'a4eee98e01f7d5cab5eb3c315212192a081678efe6b428b772e9c7ab9106d184',
  './js/games/estate-core.js': 'babadb024bd420e09e015b14eb3ca891fb95c9581378e9b5cab291ba6df3445c',
  './js/games/estate.js': 'ffec360486472cd56eada9258396e0edcb1c0613719b2b934f5f0242b5db0f68',
  './js/games/farm-core.js': '736b623bd68aa33f7243a3607795afa8dcbb27a24423809bd104e5404686a2e5',
  './js/games/memory.js': '6ce6f673d99450d1d5ffc24c47fedacf8a1e4097dbe4e0dbbdb54aac67228990',
  './js/games/orbit-core.js': '699b07bb1e9cb4b8da182a566dae93a720cdca6c2f9db227041736f1a21267dd',
  './js/games/orbit-levels.js': 'ecdce9a812ed2acb60bb88467bbe440191d7725727a66b36bea75906c7047987',
  './js/games/painted-art.js': 'd3cbf0e248311c29ee4edb728f655be13829e09fc5c3d402076f184231d8eeb0',
  './js/games/reef-core.js': '87d4912bbc4458ee1f73e58bb24e19b6ce4306533909d59e14c163df9163e47d',
  './js/games/reef-tank.js': 'cbe2a42b80f6d0c4f590d24066877a8337a4ef066bdceedca589809444029d00',
  './js/games/reef.js': '1051cd448227b050299912741ec76e9e34fb681a1da351ca0b89d9c5d4a3f767',
  './js/games/rng.js': 'd9ea756d93548e2fe66dc60d56d41ca0f72a0ad4780ca7fda9a6fab53c787c96',
  './js/games/survivor-art.js': '2d9a34d85541e7633e6ddea15fef2186a304fb22026325a2b595e4d8c19e05af',
  './js/games/survivor-core.js': '3d93919516eb3252e18de15bd2a683006c2aeab5136e8ff904fecca2d9a093eb',
  './js/games/survivor-input.js': '893c5c8063782a6140e684cd0c67f4b69a61d2891cee90ceeccf08040ea359bb',
  './js/games/survivor-themes.js': 'd0530891062203e8333f69c30c4b158cf11574d79bb38dcddb2664e6e2299ee2',
  './js/games/survivor.js': '948ac460b95645e3647ef20c6eb4355cac24b44a83050e8e7b64b89ce6ee45a8',
  './js/games/vault-core.js': 'bf96a733c8392992d69aa6e5f5d642d12e4e9f892afb259e62b91725a55d04db',
  './js/hub.js': '36248c6197ee240b30ee826f8dc512f64dcbed0f70ac576a0542851b95a98b5a',
  './js/loop.js': 'af4954d5140e9d79ea34b9b76009c01b057ba3a22931335cd1627117e75e124c',
  './js/main.js': 'b0d7ab2d1102d85b9e5cdc4d4dabaea1bf23b1365a35ddf96acb0e27315202a0',
  './js/registry.js': '8485184f7bb4d80a2eb1f33858f1f96bdf34b0a6d00ab9028f932b146c736927',
  './js/settings.js': 'a2cb4b565cc60e3f36b606054d63eee846e65e5bded1bbc2c8a518639b74e489',
  './js/stats.js': '0af615791fa133756aae6f6f147ec9241dbed27777ddd1b72e4aac7a6648e73b',
  './js/store.js': '5b58efbc5aaa573a625e5b3f42cc849a31e5e78feea19ef9740196c441530234',
  './js/ui.js': 'd84cde2384e0ad0b6036f81978d6f9bbb46818e932b40040b802eb317bb38b7e',
  './js/version.js': '25fa69d35ca1d3eb2e8ffac7b972e0e7e30d7b47fdbdaefe244f341e2fd7210a',
  './js/weekly.js': '2e8f2d9c4f4e6077bb5ddceb79b0acc2a1d6af8f9d4d59256ce724d11d0a0503',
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
let servingOk = false;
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
    // The release check reads version.js; remember a pass so each module request is a single cache lookup.
    if (hit && (servingOk || (servingOk = await correctVersion(cache)))) { if (nav) event.waitUntil(ensure()); return hit; }
    servingOk = false; // a file is missing (eviction) or the cache is mixed: re-verify after refilling
    await ensure();
    const fresh = await cache.match(key);
    if (fresh && (servingOk = await correctVersion(cache))) return fresh;
    return new Response(nav ? recovery : 'App asset not available offline', { status: 503, headers: { 'Content-Type': nav ? 'text/html; charset=utf-8' : 'text/plain' } });
  })());
});
