#!/usr/bin/env node
/* ============================================================
   build.mjs — assemble the deployable static bundle into ./dist
   No dependencies; safe to run in a bare CI container.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { generate as generateUnlocks, loadUniverse } from './unlocks.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

/* explicit allowlist — nothing else from the repo is published */
const FILES = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js'];
const DIRS = ['js', 'icons'];

const HEADERS = `# Cloudflare Workers static assets
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=(), interest-cohort=()
  X-DNS-Prefetch-Control: off

/
  Cache-Control: public, max-age=0, must-revalidate

/index.html
  Cache-Control: public, max-age=0, must-revalidate

/styles.css
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: public, max-age=0, must-revalidate

/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: public, max-age=3600

/js/*
  Cache-Control: public, max-age=31536000, immutable

/data/*
  Cache-Control: public, max-age=0, must-revalidate
`;

function copyFile(rel) {
  const from = path.join(ROOT, rel);
  const to = path.join(DIST, rel);
  if (!fs.existsSync(from)) throw new Error('missing source file: ' + rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  const size = fs.statSync(to).size;
  if (!size) throw new Error('empty file: ' + rel);
  return { rel, size };
}

function copyDir(rel) {
  const from = path.join(ROOT, rel);
  if (!fs.existsSync(from)) throw new Error('missing source dir: ' + rel);
  return fs.readdirSync(from)
    .filter((f) => /\.(js|png|webmanifest|svg)$/.test(f))
    .map((f) => copyFile(path.join(rel, f)));
}

/* ---- clean ---- */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

/* ---- copy ---- */
const copied = [];
FILES.forEach((f) => copied.push(copyFile(f)));
DIRS.forEach((d) => copied.push(...copyDir(d)));

/* ---- unlock schedule snapshot (provider key lives in CI, never in the browser) ---- */
const unlockSnapshot = await generateUnlocks({
  out: path.join(DIST, 'data', 'unlocks.json'),
  universe: loadUniverse(ROOT),
  root: ROOT
});
copied.push({ rel: 'data/unlocks.json', size: fs.statSync(path.join(DIST, 'data', 'unlocks.json')).size });
console.log('  unlocks           ' + (unlockSnapshot.mode === 'live'
  ? 'LIVE · ' + unlockSnapshot.provider + ' (' + unlockSnapshot.resolved.length + ' assets)'
  : unlockSnapshot.mode === 'curated'
    ? 'CURATED (' + unlockSnapshot.curated.length + ' assets)' +
      (unlockSnapshot.providerId && !unlockSnapshot.resolved.length
        ? ' · ' + unlockSnapshot.providerId + ' returned nothing (' + (unlockSnapshot.lastError || unlockSnapshot.listError || 'no data') + ')'
        : '')
    : 'MODELLED · ' + (unlockSnapshot.reason || 'no feed') +
      ' — coinmarketcap needs no key; set TOKENOMIST_API_KEY / CRYPTORANK_API_KEY for paid feeds'));

/* ---- content hash: assets are referenced as ?v=<hash> so a deploy can never
   be shadowed by a previously cached copy of app.js / styles.css ---- */
const hash = crypto.createHash('sha256');
copied
  .slice()
  .sort((a, b) => a.rel.localeCompare(b.rel))
  .forEach((f) => hash.update(f.rel + '\0' + fs.readFileSync(path.join(DIST, f.rel))));
const BUILD = hash.digest('hex').slice(0, 10);

const htmlPath = path.join(DIST, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const versioned = [];
html = html.replace(/(src|href)="((?!https?:|data:|\/\/|#)[^"]+?)"/g, (m, attr, ref) => {
  if (/^index\.html$/.test(ref)) return m;
  versioned.push(ref);
  return attr + '="' + ref + '?v=' + BUILD + '"';
});
html = html.replace('</head>', '  <meta name="build" content="' + BUILD + '" />\n</head>');
fs.writeFileSync(htmlPath, html);

/* ---- headers ---- */
fs.writeFileSync(path.join(DIST, '_headers'), HEADERS);

/* ---- report ---- */
const total = copied.reduce((a, f) => a + f.size, 0);
copied
  .sort((a, b) => a.rel.localeCompare(b.rel))
  .forEach((f) => console.log('  ' + f.rel.padEnd(18) + (f.size / 1024).toFixed(1).padStart(8) + ' kB'));
console.log('  ' + 'build'.padEnd(18) + BUILD.padStart(8) + '  (asset cache key: ?v=' + BUILD + ')');
console.log(`\n✔ dist/ built — ${copied.length} files, ${(total / 1024).toFixed(1)} kB total`);
