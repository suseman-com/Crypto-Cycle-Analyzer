#!/usr/bin/env node
/* ============================================================
   unlocks.mjs — build-time unlock-schedule snapshot
   ------------------------------------------------------------
   The browser never holds an API key. Instead the deploy build
   asks one provider for the vesting schedules, normalises them
   to one small JSON file (dist/data/unlocks.json) and the app
   reads that file at runtime.

   Providers (pick with UNLOCK_PROVIDER, else the first key set):
     tokenomist   TOKENOMIST_API_KEY   /v5/unlock/events/{id}
     cryptorank   CRYPTORANK_API_KEY   /v3/currencies/{id}/vesting/events
     llama        LLAMA_API_KEY        /api/emission/{slug}

   A hand-maintained overlay, data/unlocks.curated.json, always
   applies first so real dates can be published without buying an
   API plan. Provider data overrides the overlay per asset; the
   snapshot records which one every asset came from.

   No key and no overlay → mode:"model" and every unlock surface
   is labelled MODELLED. Nothing is invented to look live.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/* ------------------------------------------------------------
   provider registry
   ------------------------------------------------------------ */
export const PROVIDERS = {
  tokenomist: {
    label: 'Tokenomist',
    keyEnv: 'TOKENOMIST_API_KEY',
    base: 'https://api.tokenomist.ai',
    docs: 'https://docs.tokenomist.ai',
    auth: (key) => ({ 'x-api-key': key }),
    note: 'unlock events, ±1 year on Pro (1,000 calls/month)'
  },
  cryptorank: {
    label: 'CryptoRank',
    keyEnv: 'CRYPTORANK_API_KEY',
    base: 'https://api.cryptorank.io',
    docs: 'https://docs.cryptorank.io',
    auth: (key) => ({ 'X-Api-Key': key }),
    note: 'vesting events, Pro plan'
  },
  coinmarketcap: {
    label: 'CoinMarketCap',
    keyEnv: null,                            /* keyless public web endpoint */
    base: 'https://api.coinmarketcap.com/data-api/v3',
    docs: 'https://coinmarketcap.com/token-unlocks/',
    auth: () => ({}),
    publicEndpoint: true,
    note: 'public /token-unlocks data (no key, unofficial web endpoint)'
  },
  llama: {
    label: 'DefiLlama Emissions',
    keyEnv: 'LLAMA_API_KEY',
    base: 'https://pro-api.llama.fi',
    docs: 'https://api-docs.defillama.com',
    auth: (key) => ({ 'x-api-key': key }),
    note: 'emissions endpoint, API plan'
  }
};

const PROVIDER_ORDER = ['tokenomist', 'cryptorank', 'coinmarketcap', 'llama'];

/* our ticker → provider token id / slug. A missing id, a 404 or an
   unsupported asset simply falls back to the modelled schedule. */
export const SYMBOL_SLUGS = {
  BTC: null, ETH: null, BNB: 'binance', XRP: null, ADA: 'cardano',
  SOL: 'solana', AVAX: 'avalanche', DOGE: null, LINK: 'chainlink',
  DOT: 'polkadot', ATOM: 'cosmos', NEAR: 'near', APT: 'aptos',
  ARB: 'arbitrum', OP: 'optimism', TIA: 'celestia', SUI: 'sui',
  SEI: 'sei', INJ: 'injective', RENDER: 'render', FET: 'fetch-ai',
  WLD: 'worldcoin', JUP: 'jupiter', PYTH: 'pyth', ENA: 'ethena',
  JTO: 'jito', PEPE: null, WIF: null, BONK: null, POL: 'polygon'
};

/* allocation vocabulary → the four buckets the risk model uses */
const CATEGORY = {
  insiders: 'team', team: 'team', founders: 'team', founder: 'team', advisors: 'team',
  'core contributors': 'team', contributors: 'team', employees: 'team',
  investors: 'investor', 'private investors': 'investor', 'private sale': 'investor',
  privateSale: 'investor', 'public investors': 'investor', 'public sale': 'investor',
  publicSale: 'investor', seed: 'investor', 'seed round': 'investor',
  strategic: 'investor', 'strategic round': 'investor', 'pre-seed': 'investor',
  'series a': 'investor', 'series b': 'investor', 'venture capital': 'investor',
  ecosystem: 'ecosystem', community: 'ecosystem', rewards: 'ecosystem',
  'community rewards': 'ecosystem', marketing: 'ecosystem', liquidity: 'ecosystem',
  staking: 'ecosystem', 'ecosystem & community': 'ecosystem', mining: 'ecosystem',
  foundation: 'foundation', treasury: 'foundation', reserve: 'foundation',
  'protocol treasury': 'foundation', dao: 'foundation',
  airdrop: 'airdrop', 'retroactive airdrop': 'airdrop'
};

function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[,\s]/g, ''));
    return isFinite(n) ? n : null;
  }
  return null;
}

/* allocation names differ per provider ("Founder/Team", "Private Sale
   Investors", "Community Rewards"), so fall back to keyword rules after
   the exact table. Order matters: the first rule that matches wins. */
const TYPE_RULES = [
  ['escrow', /escrow|lock-?up release|monthly release/],
  ['airdrop', /airdrop|retroactive|genesis drop/],
  ['team', /team|founder|advis|insider|contributor|employee|core\b/],
  ['investor', /investor|private|public sale|pre-?sale|seed|strategic|venture|series|angel|round/],
  ['foundation', /foundation|treasury|reserve|dao\b/],
  ['ecosystem', /ecosystem|community|reward|marketing|liquidity|staking|mining|incentive|grant/]
];

function pickType(raw) {
  if (!raw) return null;
  const text = String(raw).trim().toLowerCase();
  if (CATEGORY[text]) return CATEGORY[text];
  const flat = text.replace(/[^a-z0-9]+/g, ' ').trim();
  if (CATEGORY[flat]) return CATEGORY[flat];
  for (const [bucket, re] of TYPE_RULES) if (re.test(flat)) return bucket;
  return null;
}

/* unix seconds | milliseconds | ISO string → whole days since epoch */
function dayOf(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' && isFinite(v)) {
    const ms = v > 1e11 ? v : v * 1000;          /* ms if clearly ms */
    return Math.floor(ms / 86400000);
  }
  const parsed = Date.parse(String(v));
  return isFinite(parsed) ? Math.floor(parsed / 86400000) : null;
}

/* shared cleanup: derive missing percents, drop empties, sort, cap */
function finalize(rows, meta) {
  const asOf = meta.asOfDay || 0;
  return rows
    .filter((e) => e && e.d !== null && (e.tokens !== null || e.pct !== null))
    .map((e) => {
      let pct = e.pct;
      if (pct === null && e.tokens !== null && meta.total) pct = (e.tokens / meta.total) * 100;
      if (pct === null && e.tokens !== null && meta.circ) pct = (e.tokens / meta.circ) * 100;
      return {
        d: e.d,
        pct: pct === null ? null : Math.round(pct * 1000) / 1000,
        tokens: e.tokens === null ? null : Math.round(e.tokens),
        type: e.type || 'ecosystem'
      };
    })
    .filter((e) => e.pct !== null || e.tokens !== null)
    .filter((e) => e.d >= asOf - 30)
    .sort((a, b) => a.d - b.d)
    .slice(0, 60);
}

/* ------------------------------------------------------------
   normalisers — one per provider, same output shape
   ------------------------------------------------------------ */

/* DefiLlama emissions: documented fields plus long-standing aliases */
export function normalizeEmission(json, meta) {
  const events = (json && (json.events || json.unlocks || (json.data && json.data.events))) || [];
  const out = [];
  for (const e of events) {
    const d = dayOf(num(e.timestamp) ?? num(e.ts) ?? e.date);
    const allocations = []
      .concat(e.cliffAllocations || [], e.linearAllocations || [], e.allocations || []);
    let tokens = num(e.noOfTokens) ?? num(e.tokens) ?? num(e.amount);
    if (tokens === null && allocations.length) {
      tokens = allocations.reduce((a, x) => a + (num(x.amount) ?? num(x.tokens) ?? 0), 0) || null;
    }
    const pct = num(e.noOfTokensPct) ?? num(e.pct) ?? num(e.percent);
    const rawType = e.category
      || (allocations[0] && (allocations[0].category || allocations[0].unlockType))
      || null;
    out.push({ d, pct, tokens, type: pickType(rawType) });
  }
  return finalize(out, meta);
}

/* Tokenomist v5 unlock events:
   { data:[{ unlockDate, cliffUnlocks:{ cliffAmount, cliffValue,
     allocationBreakdown:[{ allocationName, standardAllocationName, cliffAmount }] } }] } */
export function normalizeTokenomist(json, meta) {
  const rows = Array.isArray(json) ? json : (json && (json.data || [])) || [];
  const out = [];
  for (const r of rows) {
    if (!r) continue;
    const d = dayOf(r.unlockDate ?? r.eventDate ?? num(r.timestamp) ?? num(r.ts) ?? r.date);
    const cliff = r.cliffUnlocks || r.cliff || null;
    const breakdown = []
      .concat((cliff && cliff.allocationBreakdown) || r.allocationBreakdown || [], []);
    let tokens = num(cliff && cliff.cliffAmount) ?? num(r.cliffAmount)
      ?? num(r.totalCliffAmount) ?? num(r.amount) ?? num(r.tokens);
    if (tokens === null && breakdown.length) {
      tokens = breakdown.reduce((a, x) => a + (num(x.cliffAmount) ?? num(x.amount) ?? 0), 0) || null;
    }
    const pct = num(r.percentOfSupply) ?? num(r.noOfTokensPct) ?? num(r.pct) ?? num(r.percent);
    /* the largest allocation names the event */
    let type = null;
    if (breakdown.length) {
      const top = breakdown.slice().sort((a, b) =>
        (num(b.cliffAmount) || 0) - (num(a.cliffAmount) || 0))[0];
      type = pickType(top.standardAllocationName || top.allocationName);
    }
    out.push({ d, pct, tokens, type });
  }
  return finalize(out, meta);
}

/* CryptoRank v3 vesting events:
   { data:[{ time(ms), allocationName, unlockTokens:"123", percentOfSupply }] } */
export function normalizeCryptoRank(json, meta) {
  const rows = (json && (json.data || json.events)) || [];
  const out = [];
  for (const r of rows) {
    if (!r) continue;
    out.push({
      d: dayOf(num(r.time) ?? num(r.timestamp) ?? r.date),
      pct: num(r.percentOfSupply) ?? num(r.pct) ?? num(r.percent),
      tokens: num(r.unlockTokens) ?? num(r.tokens) ?? num(r.amount),
      type: pickType(r.allocationName || r.category || r.type)
    });
  }
  return finalize(out, meta);
}

/* CoinMarketCap public token-unlock feed:
   { data:{ tokenEvent:[{ time, amount, percentage,
     allocations:[{ allocationName, amount, vestingType }] }] } }
   The endpoint is daily-granular, so events are rolled up per calendar
   month to keep the calendar readable and the payload small. */
export function normalizeCoinMarketCap(json, meta) {
  const events = (json && (json.tokenEvent || (json.data && json.data.tokenEvent))) || [];
  const buckets = new Map();
  for (const ev of events) {
    if (!ev) continue;
    const ts = Date.parse(ev.time);
    if (!isFinite(ts)) continue;
    const allocations = ev.allocations || [];
    const amount = num(ev.amount) ?? allocations.reduce((a, x) => a + (num(x.amount) || 0), 0);
    if (!amount || amount <= 0) continue;
    const key = new Date(ts).toISOString().slice(0, 7);
    const bucket = buckets.get(key) || { d: null, amount: 0, types: {} };
    if (bucket.d === null) bucket.d = Math.floor(ts / 86400000);
    bucket.amount += amount;
    const top = allocations.slice().sort((a, b) => (num(b.amount) || 0) - (num(a.amount) || 0))[0];
    const type = pickType(top && (top.allocationName || top.standardAllocationName)) || 'ecosystem';
    bucket.types[type] = (bucket.types[type] || 0) + amount;
    buckets.set(key, bucket);
  }
  const horizon = (meta.asOfDay || 0) + 550;   /* ~18 months of calendar */
  const rows = [...buckets.values()]
    .filter((b) => b.d !== null && b.d <= horizon)
    .sort((a, b) => a.d - b.d)
    .slice(0, 24)
    .map((b) => ({
      d: b.d,
      pct: null,
      tokens: b.amount,
      type: Object.entries(b.types).sort((x, y) => y[1] - x[1])[0][0]
    }));
  return finalize(rows, meta);
}

/* ------------------------------------------------------------
   curated overlay — hand-maintained, no key required
   ------------------------------------------------------------ */
export function normalizeCurated(entry, meta) {
  const rows = (entry && (entry.events || entry.unlocks)) || [];
  const out = [];
  for (const e of rows) {
    out.push({
      d: dayOf(num(e.timestamp) ?? num(e.ts) ?? e.date ?? e.day),
      pct: num(e.pct) ?? num(e.percent),
      tokens: num(e.tokens) ?? num(e.amount) ?? num(e.noOfTokens),
      type: pickType(e.type || e.category || e.allocation)
    });
  }
  return finalize(out, meta);
}

export function loadCurated(file, universe) {
  if (!file || !fs.existsSync(file)) return { file: null, tokens: {}, applied: [] };
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const tokens = {};
  const applied = [];
  for (const tok of universe) {
    const entry = raw.tokens && raw.tokens[tok.sym];
    if (!entry) continue;
    const source = entry.source || raw.source || 'curated';
    /* `none: true` is a sourced statement that the asset has no vesting
       schedule at all — not a gap to be filled by the model. */
    if (entry.none) {
      tokens[tok.sym] = { events: [], src: 'curated', none: true, source };
      applied.push(tok.sym);
      continue;
    }
    const events = normalizeCurated(entry, { total: tok.total, circ: tok.circ, asOfDay: tok.asOfDay });
    if (!events.length) continue;
    tokens[tok.sym] = { events, src: 'curated', source };
    applied.push(tok.sym);
  }
  return { file, tokens, applied };
}

/* ------------------------------------------------------------
   provider selection + fetch plumbing
   ------------------------------------------------------------ */
export function pickProvider(env = {}) {
  const forced = String(env.UNLOCK_PROVIDER || '').trim().toLowerCase();
  if (forced === 'none' || forced === 'off') return null;
  if (forced) return PROVIDERS[forced] ? forced : null;
  for (const id of PROVIDER_ORDER) {
    const spec = PROVIDERS[id];
    if (spec.keyEnv && env[spec.keyEnv]) return id;
  }
  /* no key anywhere: the keyless public endpoint is the default source,
     unless the build opts out with UNLOCK_PROVIDER=none */
  return PROVIDERS.coinmarketcap ? 'coinmarketcap' : null;
}

function makeCtx({ providerId, env, fixtures }) {
  const spec = PROVIDERS[providerId];
  const key = env[spec.keyEnv] || '';
  const base = (env.UNLOCK_BASE || spec.base).replace(/\/$/, '');
  return {
    providerId,
    spec,
    key,
    base,
    fixtures,
    async get(url, fixtureNames) {
      if (fixtures) {
        for (const name of [].concat(fixtureNames)) {
          const f = path.join(fixtures, name + '.json');
          if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
        }
        throw new Error('no fixture for ' + [].concat(fixtureNames)[0]);
      }
      if (spec.keyEnv && !key) throw new Error('missing ' + spec.keyEnv);
      const res = await fetch(url, {
        headers: { accept: 'application/json', 'user-agent': 'crypto-cycle-build/1.0', ...spec.auth(key) },
        signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined
      });
      if (!res.ok) throw new Error(new URL(url).pathname + ' → HTTP ' + res.status);
      const json = await res.json();
      if (json && json.status === false) {
        throw new Error(new URL(url).pathname + ' → ' + (json.errorMessage || 'provider error'));
      }
      if (json && json.status && json.status.error_code && String(json.status.error_code) !== '0') {
        throw new Error(new URL(url).pathname + ' → ' + (json.status.error_message || 'provider error'));
      }
      return json;
    }
  };
}

async function idsFor(providerId, ctx, universe) {
  const map = {};
  const fixtures = ctx.fixtures;
  try {
    if (providerId === 'tokenomist') {
      const list = await ctx.get(ctx.base + '/v5/token/list', ['token-list', 'tokenomist__token-list']);
      const rows = Array.isArray(list) ? list : (list && list.data) || [];
      for (const r of rows) if (r && r.symbol && r.id) map[String(r.symbol).toUpperCase()] = r.id;
    } else if (providerId === 'coinmarketcap') {
      const want = new Set(universe.map((t) => t.sym));
      const useFixtures = !!fixtures;

      /* 1 — symbol → cryptoId from the public map (ranked, so a couple of
         pages cover the whole universe regardless of unlock-table order) */
      for (let page = 1; page <= 3 && !useFixtures; page++) {
        let j;
        try {
          j = await ctx.get(
            ctx.base + '/map/all?listing_status=active&start=' + page + '&limit=500',
            ['cmc__map-' + page, 'cmc__map']
          );
        } catch (e) {
          if (page === 1) throw e;
          break;
        }
        const rows = (j && j.data && j.data.cryptoCurrencyMap) || [];
        if (!rows.length) break;
        for (const r of rows) {
          if (r && r.symbol && !map[String(r.symbol).toUpperCase()]) {
            map[String(r.symbol).toUpperCase()] = r.id;
          }
        }
        if (universe.every((t) => map[t.sym])) break;
        if (rows.length < 500) break;
      }

      /* 2 — anything the map missed: walk the unlock table itself */
      let listingPages = 0, listingRows = 0, listingTotal = 0;
      if (!universe.every((t) => map[t.sym])) {
        const LIMIT = 100;
        for (let page = 1; page <= 14; page++) {
          let j;
          try {
            j = await ctx.get(
              ctx.base + '/token-unlock/listing?start=' + page + '&limit=' + LIMIT +
              '&enableSmallUnlocks=true',
              ['cmc__listing-' + page, 'cmc__listing']
            );
          } catch (e) {
            if (!listingPages) { ctx.listError = String(e.message || e); }
            break;
          }
          const rows = (j && j.data && j.data.tokenUnlockList) || [];
          if (!rows.length) break;
          listingPages += 1;
          listingRows += rows.length;
          listingTotal = Number(j && j.data && j.data.totalCount) || listingTotal;
          for (const r of rows) {
            if (r && r.symbol && !map[String(r.symbol).toUpperCase()]) {
              map[String(r.symbol).toUpperCase()] = r.cryptoId;
            }
          }
          if (universe.every((t) => map[t.sym])) break;
          if (listingTotal && page * LIMIT >= listingTotal) break;
        }
      }
      ctx.diag = {
        symbolsFound: universe.filter((t) => map[t.sym]).length + '/' + want.size,
        listingPages, listingRows, listingTotal
      };
      if (Object.keys(map).length) ctx.listError = null;
    } else if (providerId === 'cryptorank') {
      const j = await ctx.get(ctx.base + '/v3/currencies/map', ['currencies-map', 'cryptorank__currencies-map']);
      const rows = (j && (j.data || j)) || [];
      for (const r of rows) if (r && r.symbol && r.id !== undefined) map[String(r.symbol).toUpperCase()] = r.id;
    }
  } catch (e) {
    ctx.listError = String(e.message || e);
  }
  /* static fallback keeps a single failed lookup from killing every asset */
  if (providerId !== 'coinmarketcap') {
    for (const t of universe) if (map[t.sym] === undefined && SYMBOL_SLUGS[t.sym]) map[t.sym] = SYMBOL_SLUGS[t.sym];
  }
  return map;
}

async function fetchToken(providerId, ctx, tok, id) {
  const meta = { total: tok.total, circ: tok.circ, asOfDay: tok.asOfDay };
  if (providerId === 'tokenomist') {
    const payload = await ctx.get(
      ctx.base + '/v5/unlock/events/' + encodeURIComponent(id) + '?page=1&pageSize=50',
      ['tokenomist__' + id, id]
    );
    return normalizeTokenomist(payload, meta);
  }
  if (providerId === 'coinmarketcap') {
    const events = [];
    for (let page = 1; page <= 4; page++) {
      const j = await ctx.get(
        ctx.base + '/token-unlock/event?type=upcoming&cryptoId=' + id +
        '&start=' + page + '&limit=100&enableSmallUnlocks=true',
        page === 1 ? ['cmc__events-' + id, 'cmc__events', tok.sym] : ['cmc__events-' + id + '-' + page]
      );
      const batch = (j && j.data && j.data.tokenEvent) || [];
      events.push(...batch);
      const total = Number(j && j.data && j.data.totalCount) || 0;
      if (!batch.length || page * 100 >= total) break;
    }
    return normalizeCoinMarketCap({ tokenEvent: events }, meta);
  }
  if (providerId === 'cryptorank') {
    const payload = await ctx.get(
      ctx.base + '/v3/currencies/' + encodeURIComponent(id) +
      '/vesting/events?filter=upcoming&page=1&sortBy=time&sortOrder=asc',
      ['cryptorank__' + id, String(id), tok.sym]
    );
    return normalizeCryptoRank(payload, meta);
  }
  const payload = await ctx.get(
    ctx.base + '/api/emission/' + encodeURIComponent(id),
    [id, tok.sym]
  );
  return normalizeEmission(payload, meta);
}

/* ------------------------------------------------------------
   generate()
   ------------------------------------------------------------ */
export async function generate(opts = {}) {
  const env = opts.env || process.env;
  const outFile = opts.out || null;
  const universe = opts.universe || [];
  const root = opts.root || process.cwd();
  const fixtures = env.UNLOCK_FIXTURES || env.LLAMA_FIXTURES || '';

  const snap = {
    mode: 'model',
    provider: null,
    providerId: null,
    generatedAt: new Date().toISOString(),
    reason: null,
    tokens: {},
    resolved: [],
    curated: [],
    missing: []
  };

  /* 1 — curated overlay, always first */
  const curatedPath = opts.curated || env.UNLOCK_CURATED || path.join(root, 'data', 'unlocks.curated.json');
  let curated = { applied: [] };
  try {
    curated = loadCurated(curatedPath, universe);
  } catch (e) {
    snap.curatedError = String(e.message || e);
  }
  for (const sym of curated.applied) {
    snap.tokens[sym] = curated.tokens[sym];
    snap.curated.push(sym);
  }

  /* 2 — provider */
  const providerId = opts.provider || pickProvider(env);
  if (!providerId) {
    snap.reason = 'no-api-key';
  } else {
    const spec = PROVIDERS[providerId];
    snap.providerId = providerId;
    snap.provider = spec.label;
    const ctx = makeCtx({ providerId, env, fixtures });
    const ids = await idsFor(providerId, ctx, universe);

    /* bounded work: a provider that hangs or throttles must never stall the
       deploy, so requests run 3-at-a-time inside a time budget */
    const budget = Number(env.UNLOCK_BUDGET_MS) || 90000;
    const deadline = Date.now() + budget;
    const queue = universe.slice();
    const settled = (tok) => { if (!snap.tokens[tok.sym]) snap.missing.push(tok.sym); };

    const worker = async () => {
      while (queue.length) {
        if (Date.now() > deadline) { snap.budgetHit = true; return; }
        const tok = queue.shift();
        const id = ids[tok.sym];
        if (!id) { settled(tok); continue; }
        try {
          const events = await fetchToken(providerId, ctx, tok, id);
          if (!events.length) { settled(tok); continue; }
          /* a hand-sourced "this asset has no vesting" beats emission rows
             that providers model as unlocks (block subsidies, staking
             inflation). Never let a provider relabel a sourced absence. */
          if (snap.tokens[tok.sym] && snap.tokens[tok.sym].none) {
            snap.keptCurated = snap.keptCurated || [];
            snap.keptCurated.push(tok.sym);
            continue;
          }
          snap.tokens[tok.sym] = { events, src: 'provider', id: String(id) };
          snap.resolved.push(tok.sym);
        } catch (e) {
          settled(tok);
          snap.lastError = String(e.message || e);
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (snap.budgetHit) snap.lastError = snap.lastError || 'time budget exhausted';
    if (ctx.listError) snap.listError = ctx.listError;
    if (ctx.diag) snap.diag = ctx.diag;
  }

  /* 3 — state */
  if (snap.resolved.length) {
    snap.mode = 'live';
    snap.reason = null;
  } else if (snap.curated.length) {
    snap.mode = 'curated';
    if (!snap.reason) snap.reason = 'provider-empty';
  } else {
    snap.mode = 'model';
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
  generate({ out, universe, root }).then((s) => {
    console.log('unlocks snapshot →', out);
    console.log('  mode:', s.mode, '| provider:', s.provider || '—',
      '| live:', s.resolved.length, '| curated:', s.curated.length,
      '| modelled:', s.missing.length,
      s.lastError ? '| last error: ' + s.lastError : '');
    if (!s.provider) {
      console.log('  set TOKENOMIST_API_KEY (or CRYPTORANK_API_KEY / LLAMA_API_KEY),');
      console.log('  or fill data/unlocks.curated.json, to switch the schedule to real data.');
    }
  });
}
