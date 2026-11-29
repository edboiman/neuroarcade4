// Stamps a content hash into sw.js and js/version.js, regenerates the offline file list and
// records a SHA-256 digest for every offline file so the worker can refuse a mixed or partial release.
// Run after any change:  node tools/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { root, appFiles, digestBytes } from './files.mjs';

const files = appFiles();
const hash = createHash('sha256');
for (const f of files.filter(f => f !== 'js/version.js')) {
  hash.update(f);
  hash.update(readFileSync(join(root, f)));
}
// Include the worker's own code (minus its stamped lines) so a change to sw.js also renames the cache.
const stripStamps = (text) => text
  .replace(/const VERSION = '[^']*';/, '')
  .replace(/\/\*PRECACHE_START\*\/[\s\S]*?\/\*PRECACHE_END\*\//, '')
  .replace(/\/\*DIGESTS_START\*\/[\s\S]*?\/\*DIGESTS_END\*\//, '');
hash.update(stripStamps(readFileSync(join(root, 'sw.js'), 'utf8')));
const version = hash.digest('hex').slice(0, 10);

// version.js must be written before digests are taken, because its digest is part of the release.
writeFileSync(join(root, 'js/version.js'), `export const VERSION = '${version}';\n`);

const list = files.map((f) => './' + f).map((f) => `  '${f}'`).join(',\n');
const digests = files.map((f) => `  './${f}': '${digestBytes(f, readFileSync(join(root, f)))}'`).join(',\n');
let sw = readFileSync(join(root, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
sw = sw.replace(/\/\*PRECACHE_START\*\/[\s\S]*?\/\*PRECACHE_END\*\//, `/*PRECACHE_START*/\n${list}\n  /*PRECACHE_END*/`);
sw = sw.replace(/\/\*DIGESTS_START\*\/[\s\S]*?\/\*DIGESTS_END\*\//, `/*DIGESTS_START*/\n${digests}\n  /*DIGESTS_END*/`);
writeFileSync(join(root, 'sw.js'), sw);
console.log(`Built version ${version} with ${files.length} offline files.`);
