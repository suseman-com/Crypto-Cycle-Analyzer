#!/usr/bin/env node
/* ============================================================
   unlocks.mjs — build-time unlock-schedule snapshot
   ------------------------------------------------------------
   The browser never holds an API key. Instead the deploy build
   asks a provider for the vesting schedules, normalises them to
   one small JSON file (dist/data/unlocks.json) and the app reads
   that file at runtime.

   Provider: DefiLlama Emissions  (requires an API-plan key)
     LLAMA_API_KEY  – key from https://defillama.com/subscription
     LLAMA_BASE     – optional: override the API host (tests)
     LLAMA_FIXTURES – optional: directory of <slug>.json fixtures

   No key → the file records mode:"model" and the UI labels the
   schedule MODELLED. Nothing is ever invented to look live.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/* our ticker → DefiLlama unlocks slug. A slug that is missing or
   404s simply falls back to the modelled schedule for that asset. */
export const SYMBOL_SLUGS = {
  BTC: null, ETH: null, BNB: 'binance', XRP: null, ADA: 'cardano',
  SOL: 'solana', AVAX: 'avalanche', DOGE: null, LINK: 'chainlink',
  DOT: 'polkadot', ATOM: 'cosmos', NEAR: 'near', APT: 'aptos',
  ARB: 'arbitrum', OP: 'optimism', TIA: 'celestia', SUI: 'sui',
  SEI: 'sei', INJ: 'injective', RENDER: 'render', FET: 'fetch-ai',
  WLD: 'worldcoin', JUP: 'jupiter', PYTH: 'pyth', ENA: 'ethena',
  JTO: 'jito', PEPE: null, WIF: null, BONK: null, POL: 'polygon'
};

const CATEGORY = {
  insiders: 'team', team: 'team', advisors: 'team',
  investors: 'investor', privateSale: 'investor', publicSale: 'investor',
  'private sale': 'investor', 'public sale': 'investor',
  ecosystem: 'ecosystem', community: 'ecosystem', rewards: 'ecosystem',
  foundation: 'foundation', treasury: 'foundation',
  airdrop: 'airdrop'
};

function num(v) {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return typeof n === 'number' && isFinite(n) ? n : null;
}

function pickType(raw) {
  if (!raw) return 'ecosystem';
  const key = String(raw).trim();
  return CATEGORY[key] || CATEGORY[key.toLowerCase()] || 'ecosystem';
}

/* The emissions payload has changed shape over time, so accept the
   documented fields plus their common aliases; anything we cannot
   read is dropped rather than guessed. */
export function normalizeEmission(json, meta) {
  const events = json && (json.events || json.unlocks || (json.data && json.data.events)) || [];
  const out = [];
  for (const e of events) {
    let ts = num(e.timestamp) || num(e.ts);
    if (!ts && e.date) {
      const parsed = Date.parse(e.date);
      if (isFinite(parsed)) ts = Math.floor(parsed / 1000);
    }
    if (!ts) continue;
    const day = Math.floor(ts / 86400);

    const allocations = []
      .concat(e.cliffAllocations || [], e.linearAllocations || [], e.allocations || []);
    let tokens = num(e.noOfTokens) ?? num(e.tokens) ?? num(e.amount);
    if (tokens === null && allocations.length) {
      tokens = allocations.reduce((a, x) => a + (num(x.amount) ?? num(x.tokens) ?? 0), 0) || null;
    }
    let pct = num(e.noOfTokensPct) ?? num(e.pct) ?? num(e.percent);
    if (pct === null && tokens !== null && meta.total) pct = (tokens / meta.total) * 100;
    if (pct === null && tokens !== null && meta.circ) pct = (tokens / meta.circ) * 100;
    if (pct === null && tokens === null) continue;

    const rawType = e.category
      || (allocations[0] && (allocations[0].category || allocations[0].unlockType))
      || null;

    out.push({
      d: day,
      pct: Math.round(pct * 1000) / 1000,
      tokens: tokens === null ? null : Math.round(tokens),
      type: pickType(rawType)
    });
  }
  out.sort((a, b) => a.d - b.d);
  /* keep it small: events from the last 30 days onward, capped */
  const asOf = meta.asOfDay;
  return out.filter((e) => e.d >= asOf - 30).slice(0, 60);
}

function json(url, key) {
  const headers = { accept: 'application/json' };
  if (key) headers['x-api-key'] = key;
  return fetch(url, { headers }).then(async (r) => {
    if (!r.ok) throw new Error(url + ' → HTTP ' + r.status);
    return r.json();
  });
}

export async function generate(opts = {}) {
  const env = opts.env || process.env;
  const outFile = opts.out || null;
  const key = env.LLAMA_API_KEY || '';
  const base = (env.LLAMA_BASE || 'https://pro-api.llama.fi').replace(/\/$/, '');
  const fixtures = env.LLAMA_FIXTURES || '';
  const universe = opts.universe || [];

  const snap = {
    mode: 'model',
    provider: 'DefiLlama Emissions',
    generatedAt: new Date().toISOString(),
    reason: key || fixtures ? null : 'no-api-key',
    tokens: {},
    resolved: [],
    missing: []
  };

  for (const tok of universe) {
    const slug = SYMBOL_SLUGS[tok.sym];
    if (!slug) { snap.missing.push(tok.sym); continue; }
    try {
      let payload;
      if (fixtures) {
        const f = path.join(fixtures, slug + '.json');
        payload = JSON.parse(fs.readFileSync(f, 'utf8'));
      } else if (key) {
        payload = await json(base + '/api/emission/' + slug, key);
      } else {
        snap.missing.push(tok.sym);
        continue;
      }
      const events = normalizeEmission(payload, {
        total: tok.total, circ: tok.circ, asOfDay: tok.asOfDay
      });
      if (!events.length) { snap.missing.push(tok.sym); continue; }
      snap.tokens[tok.sym] = { slug, events };
      snap.resolved.push(tok.sym);
    } catch (e) {
      snap.missing.push(tok.sym);
      snap.lastError = String(e.message || e);
    }
  }

  if (snap.resolved.length) {
    snap.mode = 'live';
    snap.reason = null;
  }

  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(snap));
  }
  return snap;
}

/* the browser universe, evaluated in a sandbox so the build uses the
   exact same supply numbers the UI shows */
export function loadUniverse(root) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'tokens.js'), 'utf8'), ctx);
  const DAY = 86400000, EPOCH = Date.UTC(1970, 0, 1);
  const now = new Date();
  const today = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / DAY);
  const asOfDay = Math.min(today, Math.round((Date.UTC(2026, 11, 31) - EPOCH) / DAY));
  return ctx.window.UNIVERSE.tokens.map((t) => ({
    sym: t.sym, total: t.total, circ: t.circ, asOfDay
  }));
}

/* CLI: node scripts/unlocks.mjs [outfile] */
if (process.argv[1] && import.meta.url === 'file://' + process.argv[1]) {
  const root = path.resolve(import.meta.dirname, '..');
  const out = process.argv[2] || path.join(root, 'dist', 'data', 'unlocks.json');
  const universe = loadUniverse(root);
  generate({ out, universe }).then((s) => {
    console.log('unlocks snapshot →', out);
    console.log('  mode:', s.mode, '| live:', s.resolved.length, '| modelled:', s.missing.length,
      s.lastError ? '| last error: ' + s.lastError : '');
  });
}
