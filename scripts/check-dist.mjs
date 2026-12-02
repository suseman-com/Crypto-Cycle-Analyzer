#!/usr/bin/env node
/* ============================================================
   check-dist.mjs — fail the deploy if the built bundle is broken
   Verifies file presence, that every local reference in
   index.html resolves inside dist/, and that no build junk or
   absolute/localhost paths leaked into the artifact.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const problems = [];

function must(rel) {
  const p = path.join(DIST, rel);
  if (!fs.existsSync(p)) { problems.push('missing: ' + rel); return null; }
  const s = fs.statSync(p);
  if (!s.size) problems.push('empty: ' + rel);
  return p;
}

const htmlPath = must('index.html');
must('styles.css');
must('js/app.js');
must('js/model.js');
must('js/charts.js');
must('js/i18n.js');
must('js/tokens.js');
must('js/live.js');
must('js/unlocks.js');
must('js/screener.js');
must('sw.js');
must('manifest.webmanifest');
must('icons/icon-192.png');
must('icons/icon-512.png');
must('icons/icon-maskable-512.png');
must('icons/apple-touch-icon.png');

if (htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');

  /* every <script src> / <link href> that is not remote must exist */
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  refs
    .filter((r) => !/^(https?:|data:|\/\/|#)/.test(r))
    .forEach((r) => {
      const rel = r.replace(/^\.?\//, '').split('?')[0];
      if (!fs.existsSync(path.join(DIST, rel))) problems.push('unresolved local reference in index.html: ' + r);
      if (/^\.\.\//.test(r)) problems.push('reference escapes bundle root: ' + r);
    });

  /* cache-busting: every local asset must carry the build hash, otherwise a
     stale browser cache can keep serving the previous release */
  const build = (html.match(/<meta name="build" content="([^"]+)"/) || [])[1];
  if (!build) problems.push('index.html has no <meta name="build"> stamp');
  else {
    [...html.matchAll(/(?:src|href)="([^"]+?)"/g)]
      .map((m) => m[1])
      .filter((r) => !/^(https?:|data:|\/\/|#)/.test(r))
      .forEach((r) => {
        if (!r.endsWith('?v=' + build)) problems.push('asset is not cache-busted with ?v=' + build + ': ' + r);
      });
  }

  /* artifact must not point at the dev machine or node_modules */
  [/localhost/i, /127\.0\.0\.1/, /file:\/\//, /node_modules/].forEach((re) => {
    if (re.test(html) && !/fonts\.(googleapis|gstatic)/.test(String(re))) {
      const line = html.split('\n').find((l) => re.test(l)) || '';
      if (!/fonts\.googleapis|http:\/\/www\.w3\.org/.test(line)) {
        problems.push('suspicious reference in index.html: ' + line.trim().slice(0, 120));
      }
    }
  });
}

/* fail on leftovers that would be published by mistake */
['node_modules', 'tests', 'package.json', '.git', 'shots'].forEach((junk) => {
  if (fs.existsSync(path.join(DIST, junk))) problems.push('unexpected artifact: ' + junk);
});

/* the unlock snapshot must exist and be readable, whatever its mode */
const unlockPath = must('data/unlocks.json');
if (unlockPath) {
  try {
    const snap = JSON.parse(fs.readFileSync(unlockPath, 'utf8'));
    if (!snap || typeof snap !== 'object') problems.push('data/unlocks.json is not an object');
    else {
      if (!['live', 'curated', 'model'].includes(snap.mode)) problems.push('data/unlocks.json has no valid mode');
      if (snap.mode === 'live' && (!snap.tokens || !Object.keys(snap.tokens).length)) {
        problems.push('data/unlocks.json says live but carries no events');
      }
      if (snap.mode === 'live' && !snap.provider) problems.push('data/unlocks.json is live but names no provider');
      if (snap.mode === 'curated' && !(snap.curated || []).length) {
        problems.push('data/unlocks.json says curated but lists no curated assets');
      }
      if (snap.mode !== 'model' && !(snap.resolved || []).length && !(snap.curated || []).length) {
        problems.push('data/unlocks.json claims sourced data but resolved nothing');
      }
      Object.entries(snap.tokens || {}).forEach(([sym, entry]) => {
        if (entry.none) return;                    /* sourced: no vesting schedule */
        if (!entry.events || !entry.events.length) problems.push('unlock events missing for ' + sym);
        entry.events.forEach((e) => {
          if (typeof e.d !== 'number' || !isFinite(e.pct) || e.pct <= 0) {
            problems.push('malformed unlock event for ' + sym + ': ' + JSON.stringify(e));
          }
        });
      });
    }
  } catch (e) {
    problems.push('data/unlocks.json is not valid JSON: ' + e.message);
  }
}

if (problems.length) {
  console.error('✖ dist check failed');
  problems.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}
console.log('✔ dist check passed — references resolve, artifact is clean');
