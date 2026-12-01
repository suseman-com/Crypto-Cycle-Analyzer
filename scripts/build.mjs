#!/usr/bin/env node
/* ============================================================
   build.mjs — assemble the deployable static bundle into ./dist
   No dependencies; safe to run in a bare CI container.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

/* explicit allowlist — nothing else from the repo is published */
const FILES = ['index.html', 'styles.css'];
const DIRS = ['js'];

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
  Cache-Control: public, max-age=600, stale-while-revalidate=86400

/js/*
  Cache-Control: public, max-age=600, stale-while-revalidate=86400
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
    .filter((f) => f.endsWith('.js'))
    .map((f) => copyFile(path.join(rel, f)));
}

/* ---- clean ---- */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

/* ---- copy ---- */
const copied = [];
FILES.forEach((f) => copied.push(copyFile(f)));
DIRS.forEach((d) => copied.push(...copyDir(d)));

/* ---- headers ---- */
fs.writeFileSync(path.join(DIST, '_headers'), HEADERS);

/* ---- report ---- */
const total = copied.reduce((a, f) => a + f.size, 0);
copied
  .sort((a, b) => a.rel.localeCompare(b.rel))
  .forEach((f) => console.log('  ' + f.rel.padEnd(18) + (f.size / 1024).toFixed(1).padStart(8) + ' kB'));
console.log(`\n✔ dist/ built — ${copied.length} files, ${(total / 1024).toFixed(1)} kB total`);
