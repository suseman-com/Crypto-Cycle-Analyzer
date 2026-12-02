#!/usr/bin/env node
/* ============================================================
   tests/unlocks.mjs — unlock snapshot builders
   ------------------------------------------------------------
   No network, no API keys: every provider payload arrives as a
   fixture, the way the build consumes it.
   ============================================================ */
import {
  normalizeEmission, normalizeTokenomist, normalizeCryptoRank, normalizeCoinMarketCap, normalizeCurated,
  loadCurated, pickProvider, generate, PROVIDERS
} from '../scripts/unlocks.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let fail = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? '  ok    ' : '  FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
  if (!cond) fail++;
};

const meta = { total: 10e9, circ: 4.3e9, asOfDay: 20803 };
const DAY = 86400000;
const dayOf = (iso) => Math.floor(Date.parse(iso) / DAY);

/* ------------------------------------------------------------ providers */
ok('registry exposes the four providers',
  ['tokenomist', 'cryptorank', 'coinmarketcap', 'llama'].every((k) => PROVIDERS[k]));
ok('tokenomist is preferred when every key is present',
  pickProvider({ TOKENOMIST_API_KEY: 'a', CRYPTORANK_API_KEY: 'b', LLAMA_API_KEY: 'c' }) === 'tokenomist');
ok('cryptorank wins when it is the only provider key', pickProvider({ CRYPTORANK_API_KEY: 'b' }) === 'cryptorank');
ok('no key → the keyless CoinMarketCap public endpoint is used', pickProvider({}) === 'coinmarketcap');
ok('a provider key beats the keyless endpoint', pickProvider({ LLAMA_API_KEY: 'x' }) === 'llama');
ok('UNLOCK_PROVIDER overrides auto-detection',
  pickProvider({ UNLOCK_PROVIDER: 'llama', TOKENOMIST_API_KEY: 'a' }) === 'llama');
ok('UNLOCK_PROVIDER=none disables the feed', pickProvider({ UNLOCK_PROVIDER: 'none', LLAMA_API_KEY: 'a' }) === null);
ok('coinmarketcap can be pinned explicitly', pickProvider({ UNLOCK_PROVIDER: 'coinmarketcap', TOKENOMIST_API_KEY: 'a' }) === 'coinmarketcap');

/* ------------------------------------------------------------ defillama */
const documented = {
  name: 'Arbitrum',
  events: [
    { timestamp: 1797465600, noOfTokens: 92600000, noOfTokensPct: 0.926, category: 'insiders',
      cliffAllocations: [{ unlockType: 'cliff', category: 'insiders', amount: 92600000, pct: 0.926 }] },
    { timestamp: 1800057600, noOfTokens: 42000000, category: 'privateSale' }
  ]
};
const a = normalizeEmission(documented, meta);
ok('llama: documented emissions payload', a.length === 2);
ok('llama: insider allocation → team', a[0].type === 'team');
ok('llama: provider percent preserved', a[0].pct === 0.926);
ok('llama: percent derived from tokens ÷ supply', Math.abs(a[1].pct - 0.42) < 1e-9, String(a[1].pct));
ok('llama: private sale → investor', a[1].type === 'investor');

/* ------------------------------------------------------------ tokenomist */
const tokenomist = {
  status: true,
  data: [
    {
      unlockDate: '2026-12-17T13:00:00Z',
      cliffUnlocks: {
        cliffAmount: 92600000,
        allocationBreakdown: [
          { allocationName: 'Team & Advisors', standardAllocationName: 'Founder/Team', cliffAmount: 60000000 },
          { allocationName: 'Investors', standardAllocationName: 'Private Investors', cliffAmount: 32600000 }
        ]
      }
    },
    { unlockDate: '2027-01-16T13:00:00Z', cliffUnlocks: { cliffAmount: 42000000 } }
  ]
};
const t = normalizeTokenomist(tokenomist, meta);
ok('tokenomist: reads v5 unlock events', t.length === 2);
ok('tokenomist: date parsed to a day number', t[0].d === dayOf('2026-12-17T13:00:00Z'));
ok('tokenomist: cliff amount kept', t[0].tokens === 92600000);
ok('tokenomist: percent derived from total supply', Math.abs(t[0].pct - 0.926) < 1e-9, String(t[0].pct));
ok('tokenomist: largest allocation names the event', t[0].type === 'team');
ok('tokenomist: unknown allocation defaults to ecosystem', t[1].type === 'ecosystem');

/* ------------------------------------------------------------ cryptorank */
const cryptorank = {
  data: [
    { time: 1797465600000, allocationName: 'Private Sale Investors', unlockTokens: '12500000', percentOfSupply: 0.125 },
    { time: 1800057600000, allocationName: 'Team', unlockTokens: '8300000', percentOfSupply: 0.083 }
  ]
};
const c = normalizeCryptoRank(cryptorank, meta);
ok('cryptorank: reads vesting events', c.length === 2);
ok('cryptorank: millisecond timestamps parsed', c[0].d === Math.floor(1797465600000 / DAY));
ok('cryptorank: percentOfSupply used as-is', c[0].pct === 0.125);
ok('cryptorank: string token amounts parsed', c[0].tokens === 12500000);
ok('cryptorank: "Private Sale Investors" → investor', c[0].type === 'investor');
ok('cryptorank: "Team" → team', c[1].type === 'team');

/* ------------------------------------------------------------ coinmarketcap */
const cmcPayload = {
  data: {
    tokenEvent: [
      { amount: 92645833, time: '2026-12-16T13:00:00.000Z', percentage: 0.93,
        allocations: [{ allocationName: 'Investors', amount: 52645833, vestingType: 'cliff' },
          { allocationName: 'Team and Advisors', amount: 40000000, vestingType: 'cliff' }] },
      { amount: 478781.65, time: '2027-01-02T19:36:00.000Z', percentage: 0,
        allocations: [{ allocationName: 'DAOs in Arbitrum ecosystem', amount: 478781.65, vestingType: 'linear' }] },
      { amount: 478781.65, time: '2027-01-03T19:36:00.000Z', percentage: 0,
        allocations: [{ allocationName: 'DAOs in Arbitrum ecosystem', amount: 478781.65, vestingType: 'linear' }] }
    ]
  }
};
const cmc = normalizeCoinMarketCap(cmcPayload, meta);
ok('coinmarketcap: reads the public tokenEvent feed', cmc.length === 2, cmc.length + ' buckets');
ok('coinmarketcap: cliff keeps its own month', cmc[0].d === dayOf('2026-12-16T13:00:00Z') && cmc[0].tokens === 92645833);
ok('coinmarketcap: percent derived from total supply', Math.abs(cmc[0].pct - 0.926) < 1e-9, String(cmc[0].pct));
ok('coinmarketcap: daily linear events roll up per month',
  cmc[1].tokens === 957563 && cmc[1].type === 'ecosystem', JSON.stringify(cmc[1]));
ok('coinmarketcap: allocations name the event type', cmc[0].type === 'investor');
const cmcFar = normalizeCoinMarketCap({ tokenEvent: [
  { amount: 1000, time: '2027-01-15T00:00:00.000Z', allocations: [{ allocationName: 'Team', amount: 1000 }] },
  { amount: 1000, time: '2031-01-15T00:00:00.000Z', allocations: [{ allocationName: 'Team', amount: 1000 }] }
] }, meta);
ok('coinmarketcap: events beyond the 18-month horizon are dropped',
  cmcFar.length === 1 && cmcFar[0].d < dayOf('2028-01-01T00:00:00Z'), cmcFar.length + ' kept');

/* ------------------------------------------------------------ curated */
const curated = normalizeCurated({ source: 'project docs', events: [
  { date: '2027-02-01', pct: 1.2, type: 'airdrop' },
  { date: '2027-03-01', tokens: 50000000, allocation: 'Ecosystem' }
] }, meta);
ok('curated: date + percent entry', curated[0].pct === 1.2 && curated[0].type === 'airdrop');
ok('curated: tokens entry derives the percent', Math.abs(curated[1].pct - 0.5) < 1e-9, String(curated[1].pct));

/* junk must be dropped, never guessed */
ok('drops events with no date', normalizeTokenomist({ data: [{ cliffUnlocks: { cliffAmount: 1000 } }] }, meta).length === 0);
ok('drops events with no amount or percent', normalizeCryptoRank({ data: [{ time: 1797465600000 }] }, meta).length === 0);
ok('drops stale events outside the 30-day lookback',
  normalizeEmission({ events: [{ timestamp: 1600000000, noOfTokens: 1000, pct: 1 }] }, meta).length === 0);

/* ------------------------------------------------------------ generate() */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unlocks-'));
const fx = path.join(dir, 'fixtures');
fs.mkdirSync(fx);
fs.writeFileSync(path.join(fx, 'token-list.json'), JSON.stringify({
  status: true, data: [{ id: 'arbitrum', symbol: 'ARB' }]
}));
fs.writeFileSync(path.join(fx, 'tokenomist__arbitrum.json'), JSON.stringify(tokenomist));
fs.writeFileSync(path.join(fx, 'currencies-map.json'), JSON.stringify({
  data: [{ id: 3148, symbol: 'ARB', slug: 'arbitrum' }]
}));
fs.writeFileSync(path.join(fx, 'cryptorank__3148.json'), JSON.stringify(cryptorank));
fs.writeFileSync(path.join(fx, 'cmc__listing-1.json'), JSON.stringify({
  data: { totalCount: '2', tokenUnlockList: [{ cryptoId: 11841, symbol: 'ARB' }, { cryptoId: 74, symbol: 'DOGE' }] }
}));
fs.writeFileSync(path.join(fx, 'cmc__events-11841.json'), JSON.stringify(cmcPayload));

const curatedFile = path.join(dir, 'curated.json');
fs.writeFileSync(curatedFile, JSON.stringify({
  schema: 1, source: 'whitepaper', tokens: {
    ARB: { source: 'docs.arbitrum.foundation', events: [{ date: '2027-04-01', pct: 0.4, type: 'team' }] },
    FET: { source: 'docs.fetch.ai', events: [{ date: '2027-05-01', pct: 0.9, type: 'ecosystem' }] }
  }
}));

const universe = [
  { sym: 'ARB', total: 10e9, circ: 4.3e9, asOfDay: meta.asOfDay },
  { sym: 'FET', total: 1.15e9, circ: 0.85e9, asOfDay: meta.asOfDay },
  { sym: 'BTC', total: 19.86e6, circ: 19.86e6, asOfDay: meta.asOfDay }
];

const curatedOnly = await generate({ out: path.join(dir, 'curated-only.json'), universe, env: { UNLOCK_PROVIDER: 'none' }, curated: curatedFile });
ok('curated only → mode curated', curatedOnly.mode === 'curated', curatedOnly.mode);
ok('curated only → assets listed as curated', curatedOnly.curated.join(',') === 'ARB,FET');
ok('curated only → nothing claims provider data', curatedOnly.resolved.length === 0);
ok('curated only → no provider named', curatedOnly.provider === null);

const none = await generate({ out: path.join(dir, 'none.json'), universe, env: { UNLOCK_PROVIDER: 'none' }, curated: path.join(dir, 'missing.json') });
ok('no provider and no overlay → mode model', none.mode === 'model' && none.reason === 'no-api-key');
ok('no provider → nothing is invented', Object.keys(none.tokens).length === 0);

const tm = await generate({ out: path.join(dir, 'tm.json'), universe, env: { UNLOCK_PROVIDER: 'tokenomist', UNLOCK_FIXTURES: fx }, curated: curatedFile });
ok('tokenomist fixtures → mode live', tm.mode === 'live' && tm.provider === 'Tokenomist');
ok('tokenomist wins over the curated entry for the same asset', tm.tokens.ARB.src === 'provider');
ok('tokenomist leaves untouched curated assets in place', tm.tokens.FET.src === 'curated' && tm.curated.includes('FET'));

const cm = await generate({ out: path.join(dir, 'cmc.json'), universe, env: { UNLOCK_PROVIDER: 'coinmarketcap', UNLOCK_FIXTURES: fx }, curated: curatedFile });
ok('coinmarketcap fixtures → mode live', cm.mode === 'live' && cm.provider === 'CoinMarketCap');
ok('coinmarketcap resolves the numeric crypto id', cm.tokens.ARB.id === '11841');
ok('coinmarketcap beats a curated entry for the same asset', cm.tokens.ARB.src === 'provider');

const cmcNoneFile = path.join(dir, 'cmc-none.json');
fs.writeFileSync(cmcNoneFile, JSON.stringify({
  schema: 1, source: 'test', tokens: { DOGE: { none: true, source: 'no vesting — block subsidy (dogecoin.com)' } }
}));
fs.writeFileSync(path.join(fx, 'cmc__events-74.json'), JSON.stringify({
  data: { totalCount: 1, tokenEvent: [{ amount: 1367118444, time: '2026-11-30T00:00:00.000Z',
    allocations: [{ allocationName: 'Block reward', amount: 1367118444 }] }] }
}));
const universeDoge = [{ sym: 'DOGE', total: 145e9, circ: 145e9, asOfDay: meta.asOfDay }];
const sm = await generate({ out: path.join(dir, 'cmc-none-out.json'), universe: universeDoge,
  env: { UNLOCK_PROVIDER: 'coinmarketcap', UNLOCK_FIXTURES: fx }, curated: cmcNoneFile });
ok('a sourced `none` outranks provider emission rows',
  sm.tokens.DOGE && sm.tokens.DOGE.src === 'curated' && sm.tokens.DOGE.none === true,
  JSON.stringify(sm.tokens.DOGE && sm.tokens.DOGE.src));
ok('the suppressed asset is reported', (sm.keptCurated || []).includes('DOGE'));

const cr = await generate({ out: path.join(dir, 'cr.json'), universe, env: { UNLOCK_PROVIDER: 'cryptorank', UNLOCK_FIXTURES: fx }, curated: curatedFile });
ok('cryptorank fixtures → mode live', cr.mode === 'live' && cr.provider === 'CryptoRank');
ok('cryptorank resolves the numeric coin id', cr.tokens.ARB.id === '3148');

/* `none: true` — a sourced statement that there is no vesting schedule */
const noneFile = path.join(dir, 'none-curated.json');
fs.writeFileSync(noneFile, JSON.stringify({
  schema: 1, tokens: {
    BTC: { none: true, source: 'bitcoin.org' },
    ARB: { source: 'docs', events: [{ date: '2027-04-01', pct: 0.4, type: 'team' }] }
  }
}));
const noneSnap = await generate({ out: path.join(dir, 'none-out.json'), universe, env: { UNLOCK_PROVIDER: 'none' }, curated: noneFile });
ok('curated `none` suppresses the modelled schedule',
  noneSnap.tokens.BTC.none === true && noneSnap.tokens.BTC.events.length === 0);
ok('curated `none` assets still count as sourced', noneSnap.mode === 'curated' && noneSnap.curated.includes('BTC'));
ok('curated events and `none` entries coexist',
  noneSnap.tokens.ARB.events.length === 1 && noneSnap.tokens.BTC.none === true);

const loader = loadCurated(curatedFile, universe);
ok('loadCurated reads the overlay without a provider', loader.applied.length === 2 && !!loader.tokens.ARB.source);

fs.rmSync(dir, { recursive: true, force: true });

console.log('\n' + (fail ? 'FAILURES (' + fail + ')' : 'ALL UNLOCK CHECKS PASSED'));
process.exit(fail ? 1 : 0);
