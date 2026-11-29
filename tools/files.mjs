// Shared helpers for the build and audit scripts.
import { readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['.git', '.github', 'tools', 'node_modules']);
const SKIP_FILES = new Set(['sw.js', 'README.md', 'RELEASE_NOTES.md', 'SECURITY.md', 'package.json', '.nojekyll', '.gitignore', '.gitattributes', 'LICENSE', 'CLAUDE.md', 'AGENTS.md', 'fonts/OFL.txt']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(relative(root, p).split('\\').join('/'));
  }
  return out;
}

// Text assets are digested with CRLF folded to LF so a Windows checkout cannot produce digests that
// disagree with what GitHub Pages serves. The worker applies the same rule (see sw.js `norm`).
export const TEXT_EXT = /\.(js|css|html|webmanifest|json|svg|txt)$/;
export function normalizeBytes(path, buf) {
  if (!TEXT_EXT.test(path)) return buf;
  const out = [];
  for (let i = 0; i < buf.length; i++) if (!(buf[i] === 13 && buf[i + 1] === 10)) out.push(buf[i]);
  return Buffer.from(out);
}
export const digestBytes = (path, buf) => createHash('sha256').update(normalizeBytes(path, buf)).digest('hex');

// project/ is reserved for developer-only tracking, never runtime assets.
// Every file that must be available offline (including the generated version.js; the worker itself is managed by the browser).
export const appFiles = () => walk(root).filter((f) => !SKIP_FILES.has(f) && !f.startsWith('project/') && !f.endsWith('.zip'));
// Everything that ships to the phone and so must be audited.
export const shippedFiles = () => [...appFiles(), 'sw.js'];
