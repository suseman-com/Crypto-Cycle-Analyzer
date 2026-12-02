#!/usr/bin/env node
/* ============================================================
   tests/unlocks.mjs — unlock-snapshot normaliser
   ------------------------------------------------------------
   Runs without a network or an API key: the provider payload is
   supplied as fixtures, the way the build consumes it.
   ============================================================ */
import { normalizeEmission, generate } from '../scripts/unlocks.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let fail = 0;
const ok = (name, cond, extra) => {
  console.log((cond ? '  ok    ' : '  FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
  if (!cond) fail++;
};

const meta = { total: 10e9, circ: 4.3e9, asOfDay: 20803 };

/* --- documented DefiLlama shape ------------------------------------ */
const documented = {
  name: 'Arbitrum',
  events: [
    {
      timestamp: 1797465600, noOfTokens: 92600000, noOfTokensPct: 0.926, category: 'insiders',
      cliffAllocations: [{ unlockType: 'cliff', category: 'insiders', amount: 92600000, pct: 0.926 }],
      linearAllocations: []
    },
    { timestamp: 1800057600, noOfTokens: 42000000, category: 'privateSale' }
  ]
};
const a = normalizeEmission(documented, meta);
ok('reads the documented emissions payload', a.length === 2);
ok('maps insider allocations to the team bucket', a[0].type === 'team');
ok('keeps a provider-supplied supply percent', a[0].pct === 0.926);
ok('derives a missing percent from tokens ÷ total supply', Math.abs(a[1].pct - 0.42) < 1e-9, String(a[1].pct));
ok('maps private sale to the investor bucket', a[1].type === 'investor');
ok('sorts events by date', a[0].d <= a[1].d);

/* --- alias shape ---------------------------------------------------- */
const alias = { unlocks: [{ date: '2027-01-31T00:00:00.000Z', tokens: 24000000, pct: 0.55, category: 'team' }] };
const b = normalizeEmission(alias, meta);
ok('reads the alias payload (unlocks + date + tokens)', b.length === 1 && b[0].type === 'team');
ok('converts an ISO date to a day number', b[0].d === Math.floor(Date.parse('2027-01-31T00:00:00Z') / 86400000));

/* --- nested shape + percent alias ----------------------------------- */
const nested = { data: { events: [{ ts: 1797552000, tokens: 61000000, percent: 0.61 }] } };
const c = normalizeEmission(nested, meta);
ok('reads the nested payload (data.events + ts + percent)', c.length === 1 && c[0].pct === 0.61);
ok('defaults an unknown category to ecosystem', c[0].type === 'ecosystem');

/* --- junk is dropped, never guessed --------------------------------- */
ok('drops events with neither tokens nor percent',
  normalizeEmission({ events: [{ timestamp: 1797465600, category: 'team' }] }, meta).length === 0);
ok('drops events without a date',
  normalizeEmission({ events: [{ noOfTokens: 1000, pct: 1 }] }, meta).length === 0);
ok('ignores past events outside the 30-day lookback',
  normalizeEmission({ events: [{ timestamp: 1600000000, noOfTokens: 1000, pct: 1 }] }, meta).length === 0);

/* --- generate(): no key, fixtures, and partial coverage -------------- */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unlocks-'));
fs.writeFileSync(path.join(dir, 'arbitrum.json'), JSON.stringify(documented));
const universe = [
  { sym: 'ARB', total: 10e9, circ: 4.3e9, asOfDay: meta.asOfDay },
  { sym: 'BTC', total: 19.86e6, circ: 19.86e6, asOfDay: meta.asOfDay }
];

const noKey = await generate({ out: path.join(dir, 'none.json'), universe, env: {} });
ok('no key → mode stays model', noKey.mode === 'model' && noKey.reason === 'no-api-key');
ok('no key → nothing is invented', Object.keys(noKey.tokens).length === 0);

const withKey = await generate({
  out: path.join(dir, 'live.json'), universe,
  env: { LLAMA_API_KEY: 'test', LLAMA_FIXTURES: dir }
});
ok('provider payloads → mode live', withKey.mode === 'live' && withKey.resolved.includes('ARB'));
ok('assets without a feed stay out of the live set', !withKey.resolved.includes('BTC'));
fs.rmSync(dir, { recursive: true, force: true });

console.log('\n' + (fail ? 'FAILURES (' + fail + ')' : 'ALL UNLOCK CHECKS PASSED'));
process.exit(fail ? 1 : 0);
