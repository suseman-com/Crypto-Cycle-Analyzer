import jsdomPkg from 'jsdom';
const { JSDOM, VirtualConsole } = jsdomPkg;
import fs from 'fs';
import path from 'path';

const root = path.resolve(process.cwd());
const errors = [];
const logs = [];

// strip remote font links so the harness stays offline; local js/css still load
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<link[^>]*fonts\.(googleapis|gstatic)[^>]*>/g, '');
const tmp = path.join(root, '.smoke.html');
fs.writeFileSync(tmp, html);

const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
vc.on('warn', (...a) => logs.push('warn: ' + a.join(' ')));
vc.on('log', (...a) => logs.push('log: ' + a.join(' ')));

const dom = await JSDOM.fromFile(tmp, {
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  virtualConsole: vc,
  url: 'file://' + root + '/.smoke.html'
});

const { window } = dom;
await new Promise((r) => {
  if (window.document.readyState === 'complete') r();
  else window.addEventListener('load', r);
});
// give scripts a tick
await new Promise((r) => setTimeout(r, 120));

const doc = window.document;
const state = window.APP.state;
const fail = [];
function check(name, cond, extra) {
  if (!cond) fail.push(name + (extra ? ' → ' + extra : ''));
  console.log((cond ? '  ok  ' : '  FAIL') + '  ' + name + (extra ? '  [' + extra + ']' : ''));
}

check('boot: no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
check('title: Crypto Cycle Intelligence', /Crypto Cycle Intelligence/.test(doc.querySelector('h1').textContent) && /Crypto Cycle Intelligence/.test(doc.title));
check('empty state rendered (no preloaded tokens)', state.tokens.length === 0);
check('left column has empty state', /empty/.test(doc.getElementById('colLeft').innerHTML));
const appEl = doc.getElementById('app');
check('front page: no data-source block outside the drawer', doc.querySelector('.app .datasource') === null);
check('order: credits are the last block on the page',
  appEl.lastElementChild.classList.contains('footbar') && !!doc.querySelector('.footbar .credit'),
  appEl.lastElementChild.className);
check('credits: suseman team + $T0XHOOD',
  /suseman team/i.test(doc.querySelector('.credit').textContent) && /\$T0XHOOD/.test(doc.querySelector('.credit').textContent),
  doc.querySelector('.credit').textContent.trim());
check('credits: $T0XHOOD links to the Uniswap market',
  (() => {
    const a = doc.querySelector('.credit a.credit-link');
    return !!a
      && a.getAttribute('href') === 'https://app.uniswap.org/explore/tokens/robinhood/0x9C1C2565AE99e12F0662834D17bA36ecD096D3aC'
      && a.getAttribute('target') === '_blank'
      && /noopener/.test(a.getAttribute('rel') || '')
      && /\$T0XHOOD/.test(a.textContent);
  })(), doc.querySelector('.credit a.credit-link') ? 'link ok' : 'missing');
check('3 columns exist', !!doc.getElementById('colLeft') && !!doc.getElementById('colCenter') && !!doc.getElementById('colRight'));
check('footer disclaimer', /Not financial advice/.test(doc.querySelector('.insightbar').textContent));
check('prices: strip hidden in empty state', doc.getElementById('priceBar').hidden === true);

// ---- select tokens
['BTC', 'ETH', 'SOL', 'TIA', 'ARB', 'PEPE'].forEach((s) => window.APP.add(s));
await new Promise((r) => setTimeout(r, 60));

const L = doc.getElementById('colLeft').innerHTML;
const Cc = doc.getElementById('colCenter').innerHTML;
const R = doc.getElementById('colRight').innerHTML;

check('6 chips rendered', doc.querySelectorAll('.chip').length === 6, String(doc.querySelectorAll('.chip').length));
check('left: portfolio summary', /INITIAL CAPITAL/.test(L));
check('left: bull vs bear table', /BEAR AVG/.test(L) || /Bear/.test(L));
check('left: cycle matrix heat cells', (L.match(/class="heat"/g) || []).length >= 18, String((L.match(/class="heat"/g) || []).length));
check('left: key metrics', /CAGR/.test(L) && /MAX DRAWDOWN/.test(L));
check('left: price svg', (L.match(/<svg/g) || []).length >= 2);
check('center: risk gauge', /gauge-svg/.test(Cc));
check('center: components', /0\.40/.test(Cc) && /0\.35/.test(Cc) && /0\.25/.test(Cc));
check('center: concentration', /TOP 10 HOLDERS/.test(Cc));
check('center: funding', /FUNDING|Funding/.test(Cc));
check('center: unlock timeline', /unlock-strip/.test(Cc));
check('center: liquidity', /LIQUIDITY/.test(Cc));
check('right: dca cards', doc.querySelectorAll('.dca-card').length === 2);
check('right: checklist rows', doc.querySelectorAll('.check').length === 5, String(doc.querySelectorAll('.check').length));
check('right: recommendation', doc.querySelectorAll('.reco').length === 1);
const pxBar = doc.getElementById('priceBar');
const btcTok = window.UNIVERSE.get('BTC');
check('prices: strip shows every selected asset', !pxBar.hidden && pxBar.querySelectorAll('.px').length === 6,
  String(pxBar.querySelectorAll('.px').length));
check('prices: current BTC price rendered',
  pxBar.textContent.indexOf('$' + btcTok.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) > -1,
  pxBar.textContent.slice(0, 90));
check('prices: unknowns are dashed, not faked', /—/.test(pxBar.textContent));
window.UNIVERSE.get('ETH').chg24 = -1.87;
window.APP.prices();
check('prices: 24h change rendered with direction', /▼\s*1\.87%/.test(doc.getElementById('priceBar').textContent),
  doc.getElementById('priceBar').querySelector('.px-chg').textContent);
check('prices: source mode labelled', /MODEL PRICES|SNAPSHOT|LIVE/.test(doc.getElementById('priceBar').textContent));
check('footer risk populated', !/Awaiting selection/.test(doc.getElementById('footerRisk').innerHTML));
check('biases rendered', doc.querySelectorAll('.bias').length > 0);

const all = L + Cc + R + doc.body.innerHTML;
check('no NaN', !/NaN/.test(all));
check('no Infinity', !/Infinity/.test(all));
check('no [object Object]', !/\[object Object\]/.test(all));
check('no undefined', !/undefined/.test(all));

// ---- interactions
doc.querySelector('#horizonSeg [data-h="24"]').click();
check('horizon switch', state.horizon === '24');
doc.querySelector('#riskSeg [data-r="aggressive"]').click();
check('risk switch', state.risk === 'aggressive');
doc.querySelector('[data-amt="500000"]').click();
check('capital preset', state.capital === 500000);
doc.querySelector('[data-sim="bear22"]').click();
check('sim window switch', state.sim === 'bear22');
doc.querySelector('[data-cyc="2"]').click();
check('cycle view switch', state.cycleView === '2');
doc.querySelector('[data-range="1Y"]').click();
check('range switch', state.range === '1Y');
doc.querySelector('[data-log]').click();
check('log toggle', state.log === false);
doc.querySelector('.chip-x').click();
check('chip removal', state.tokens.length === 5, state.tokens.join(','));

// language
doc.querySelector('#langSwitch [data-lang="th"]').click();
await new Promise((r) => setTimeout(r, 40));
const th = doc.body.innerHTML;
check('thai applied', doc.documentElement.lang === 'th' && /ผลตอบแทน/.test(doc.getElementById('colLeft').textContent));
check('thai keeps numbers', /\$/.test(doc.getElementById('colLeft').textContent));
doc.querySelector('#langSwitch [data-lang="en"]').click();
check('english restored', doc.documentElement.lang === 'en');

// drawer
doc.getElementById('methodBtn').click();
check('drawer opens', !doc.getElementById('drawer').hidden && /0\.40/.test(doc.getElementById('drawerBody').innerHTML));
doc.getElementById('drawerClose').click();
check('drawer closes', doc.getElementById('drawer').hidden);

// empty again
while (state.tokens.length) window.APP.remove(state.tokens[0]);
check('empty state restores', /empty/.test(doc.getElementById('colCenter').innerHTML));

// ---- numeric sanity via model
const M = window.MODEL, U = window.UNIVERSE;
let bad = 0;
U.tokens.forEach((tk) => {
  const s = M.series(tk);
  for (let i = 0; i < s.n; i += 37) { if (!isFinite(s.vals[i]) || s.vals[i] <= 0) bad++; }
  const r = M.riskOf(tk, 'moderate');
  if (!isFinite(r.combined) || r.combined < 0 || r.combined > 100) { bad++; console.log('risk out of range', tk.sym, r.combined); }
  [r.unlock, r.conc, r.fund].forEach((v) => { if (v < -0.001 || v > 100.001) { bad++; console.log('component out of range', tk.sym, v); } });
});
check('series + risk in range', bad === 0, String(bad));

const btcR = M.riskOf(U.get('BTC'), 'moderate');
const tiaR = M.riskOf(U.get('TIA'), 'moderate');
console.log('  info  BTC risk', btcR.combined.toFixed(1), btcR.level, '| TIA risk', tiaR.combined.toFixed(1), tiaR.level);
check('risk ordering BTC < TIA', btcR.combined < tiaR.combined);

const sim = M.dcaSim([U.get('BTC'), U.get('ETH')], 100000, M.dayNum('2021-11-15'), M.AS_OF);
check('dca sim finite', !!sim && isFinite(sim.dca.final) && isFinite(sim.lump.final));
console.log('  info  DCA 2022-bear: lump', Math.round(sim.lump.final), 'dca', Math.round(sim.dca.final), 'inv', Math.round(sim.dca.invested));

const pf = M.portfolio([U.get('BTC'), U.get('ETH')], 100000, '12');
check('portfolio finite', isFinite(pf.currentValue) && pf.currentValue > 0);

// ---- snapshot cache ----
const LIVE = window.LIVE;
const mem = (() => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; })();
LIVE._storage(mem);
check('snapshot: empty cache → hydrate false', LIVE.hydrate() === false);

const btc = U.get('BTC');
const sentinel = 123456.78;
mem.setItem(LIVE._key, JSON.stringify({
  v: 1, ts: Date.now(), source: 'CoinGecko', prices: { bitcoin: { usd: sentinel, mcap: 2.4e12 } }
}));
check('snapshot: hydrate returns true', LIVE.hydrate() === true);
check('snapshot: prices applied from cache', Math.abs(btc.price - sentinel) < 0.01, String(btc.price));
check('snapshot: mode is snapshot', LIVE.state.mode === 'snapshot', LIVE.state.mode);
check('snapshot: series rebuilt on cached price', Math.abs(window.MODEL.priceAt(btc, window.MODEL.AS_OF) - sentinel) < 0.5);
const inf = LIVE.info();
check('snapshot: info reports age + size', inf.count === 1 && inf.bytes > 40 && /^[0-9]+[smh]$/.test(inf.age), JSON.stringify({ c: inf.count, b: inf.bytes, a: inf.age }));

// fresh + covered → no network attempt (fetch is unavailable in jsdom, so any
// attempt would have recorded an error)
LIVE.sync(['BTC']);
check('snapshot: fresh cache skips the network', !LIVE.state.error, String(LIVE.state.error));

// stale cache → tries to refresh, fails, keeps showing cached data
mem.setItem(LIVE._key, JSON.stringify({ v: 1, ts: Date.now() - 60 * 60 * 1000, prices: { bitcoin: { usd: sentinel } } }));
LIVE._storage(mem);
LIVE.hydrate();
await LIVE.sync(['BTC'], { force: true });
check('snapshot: failed refresh keeps cached data', LIVE.state.mode === 'snapshot' && Math.abs(btc.price - sentinel) < 0.01, LIVE.state.mode + '/' + LIVE.state.error);

// corrupted cache must not throw
mem.setItem(LIVE._key, '{not json');
LIVE._storage(mem);
check('snapshot: corrupted cache degrades safely', LIVE.hydrate() === false);
LIVE._storage(mem);
window.MODEL.reset();

// ---- build stamp (cache-busting contract)
window.APP.openDrawer();
const drawerTxt = doc.getElementById('drawerBody').textContent;
check('drawer: data-source statement lives in TRANSPARENCY',
  /Data source statement/.test(drawerTxt) && /No proprietary or delayed data/.test(drawerTxt));
check('drawer: provenance badge present', !!doc.getElementById('dsBadge'));
check('drawer: credits rendered', /\$T0XHOOD/.test(drawerTxt));
check('drawer: build stamp surfaced', /build (dev|[0-9a-f]{10})/.test(doc.getElementById('drawerBody').textContent));
doc.getElementById('drawerClose').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

// ---- column rails: collapse / full-screen focus
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const deck = doc.getElementById('deck');
check('layout: three column rails', doc.querySelectorAll('.col-head').length === 3);
check('layout: fold + focus controls on every column', doc.querySelectorAll('[data-colact="collapse"]').length === 3 && doc.querySelectorAll('[data-colact="focus"]').length === 3);

click(doc.querySelector('#colLeft [data-colact="collapse"]'));
check('layout: column collapses to a rail',
  doc.getElementById('colLeft').classList.contains('is-collapsed') && deck.style.getPropertyValue('--c1') === '58px',
  deck.style.getPropertyValue('--c1'));

click(doc.querySelector('#colLeft [data-colact="collapse"]'));
check('layout: column restores from the rail',
  !doc.getElementById('colLeft').classList.contains('is-collapsed') && deck.style.getPropertyValue('--c1') === '',
  deck.style.getPropertyValue('--c1'));

click(doc.querySelector('#colCenter [data-colact="focus"]'));
check('layout: focus fills the viewport',
  doc.getElementById('colCenter').classList.contains('is-focus') && doc.body.classList.contains('is-focusing'));
check('layout: focus offers a labelled way back',
  /3-column/i.test(doc.querySelector('#colCenter [data-colact="focus"]').textContent) ||
  doc.querySelector('#colCenter [data-colact="focus"]').getAttribute('aria-pressed') === 'true');
check('layout: content still rendered while focused', doc.querySelectorAll('#colCenter svg').length > 0);

doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
check('layout: Esc returns to the 3-column view',
  !doc.body.classList.contains('is-focusing') && !doc.getElementById('colCenter').classList.contains('is-focus'));
check('layout: no runtime errors after toggling', errors.length === 0, errors.slice(0, 2).join(' | '));

// ---- mobile UI shell (single-column flow + bottom nav)
check('mobile ui: default mode is desktop on a desktop viewport', window.APP.mobile.mode() === 'desktop');
check('mobile ui: bottom nav has five thumb targets', doc.querySelectorAll('#mbNav [data-tab]').length === 5);
window.APP.mobile.force(true);
check('mobile ui: forcing mobile flips the shell', window.APP.mobile.mode() === 'mobile' && doc.documentElement.getAttribute('data-ui') === 'mobile');
check('mobile ui: control bar moves into the setup sheet',
  !!doc.querySelector('#mbSheetBody #controlsBar') && !!doc.querySelector('.mbsheet #langSwitch'));
window.APP.mobile.tab('center');
check('mobile ui: one panel at a time',
  doc.querySelectorAll('.col.is-active').length === 1 && doc.getElementById('colCenter').classList.contains('is-active'));
window.APP.mobile.tab('left');
check('mobile ui: tab back to the first panel', doc.getElementById('colLeft').classList.contains('is-active'));
window.APP.mobile.sheet();
check('mobile ui: setup sheet opens', !doc.getElementById('mbSheet').hidden);
window.APP.mobile.closeSheet();
check('mobile ui: setup sheet closes', doc.getElementById('mbSheet').hidden);
window.APP.mobile.force(false);
check('mobile ui: desktop restored with the control bar back in the deck',
  window.APP.mobile.mode() === 'desktop' && !doc.querySelector('#mbSheetBody #controlsBar') &&
  doc.getElementById('controlsBar').parentNode === doc.getElementById('app'));

// ---- mobile / desktop-mode notice
check('mobile: silent on a desktop viewport', !window.APP.mobile.open());
window.APP.mobile.show();
check('mobile: notice opens with device-width layout',
  window.APP.mobile.open() && doc.documentElement.getAttribute('data-mb-boot') === '1');
check('mobile: recommends desktop mode', /desktop/i.test(doc.getElementById('mbTitle').textContent));
check('mobile: gives per-platform instructions',
  /Desktop Website/i.test(doc.getElementById('mbOverlay').textContent) &&
  /Desktop site/i.test(doc.getElementById('mbOverlay').textContent));
check('mobile: single continue action', doc.querySelectorAll('#mbOverlay .mb-actions button').length === 1);
window.APP.mobile.hide(false);
check('mobile: dismisses and restores the app',
  !window.APP.mobile.open() && doc.documentElement.getAttribute('data-mb-boot') === null);

// ---- PWA shell, share links, pull-to-refresh
check('pwa: manifest is linked', (doc.querySelector('link[rel="manifest"]') || {}).getAttribute &&
  doc.querySelector('link[rel="manifest"]').getAttribute('href') === 'manifest.webmanifest');
check('pwa: theme colour is the terminal background',
  (doc.querySelector('meta[name="theme-color"]') || {}).content === '#0B0F19');
check('pwa: apple touch icon declared', !!doc.querySelector('link[rel="apple-touch-icon"]'));
check('pwa: install button stays hidden until the browser offers an install',
  doc.getElementById('installBtn').hidden !== false && !!doc.getElementById('mbInstallBtn'));
check('share: header button and mobile-sheet share button both exist',
  !!doc.getElementById('shareBtn') && !!doc.querySelector('#mbSheet .mbsheet-extras #mbShareBtn'));
check('share: the sheet keeps a switch-to-desktop action', !!doc.getElementById('mbDeskBtn'));
check('pull-to-refresh: indicator markup present',
  !!doc.getElementById('ptr') && !!doc.getElementById('ptrRing') && !!doc.getElementById('ptrTxt'));
check('pull-to-refresh: idle until a gesture starts', !doc.getElementById('ptr').classList.contains('on'));
check('toast: hidden at rest, shows a message on demand',
  doc.getElementById('toast').hidden === true && (function () {
    window.APP.toast('hello');
    var el = doc.getElementById('toast');
    var on = el.hidden === false && el.classList.contains('on') && /hello/.test(el.textContent);
    el.classList.remove('on');
    el.hidden = true;
    return on;
  })());

// ---- shareable / saved links carry the whole setup
window.APP.add('BTC');
window.APP.add('ETH');
check('share: url encodes the selection', /\?t=BTC,ETH(&|$)/.test(window.APP.url()), window.APP.url());
doc.querySelector('[data-h="full"]').click();
check('share: url encodes a non-default horizon', /h=full/.test(window.APP.url()), window.APP.url());
doc.querySelector('#riskSeg [data-r="aggressive"]').click();
check('share: url encodes a non-default risk profile', /r=aggressive/.test(window.APP.url()), window.APP.url());
window.APP.applyParams('?t=SOL,LINK&c=250000&h=36&r=conservative');
check('share: a link restores tokens, size, horizon and risk',
  state.tokens.join(',') === 'SOL,LINK' && state.capital === 250000 &&
  state.horizon === '36' && state.risk === 'conservative',
  JSON.stringify({ t: state.tokens, c: state.capital, h: state.horizon, r: state.risk }));
check('share: restoring a link repaints the chips and the control bar',
  doc.querySelectorAll('#chips .chip').length === 2 &&
  doc.querySelector('#horizonSeg [data-h="36"]').classList.contains('active') &&
  doc.querySelector('#riskSeg [data-r="conservative"]').classList.contains('active'));
window.APP.applyParams('?t=full&h=full');
check('share: unknown symbols and horizons are ignored safely',
  state.tokens.join(',') === 'SOL,LINK' && state.horizon === 'full',
  state.tokens.join(',') + ' / ' + state.horizon);

// ---- low-float screener
const scr = window.SCREENER;
check('screener: header entry point and a fifth nav destination exist',
  !!doc.getElementById('scrBtn') && !!doc.querySelector('#mbNav [data-tab="screener"]'));
check('screener: closed and unpainted at rest',
  scr.isOpen() === false && doc.getElementById('screener').hidden === true &&
  doc.getElementById('screener').innerHTML === '');
const base = scr.rows();
check('screener: default filter keeps only <50% float assets',
  base.length === 9 && base.every((r) => r.float < 50), base.map((r) => r.sym).join(','));
check('screener: sorted by market cap by default',
  base.every((r, i) => i === 0 || base[i - 1].mcap >= r.mcap) && base[0].sym === 'SUI',
  base.slice(0, 4).map((r) => r.sym).join(','));
check('screener: every row carries float, cycles, unlocks, risk and a score',
  base.every((r) => typeof r.float === 'number' && r.risk && typeof r.score === 'number' &&
    r.score >= 0 && r.score <= 100 && r.c3 !== undefined));
check('screener: cycle performance uses the shared phase model',
  base.every((r) => [r.c1, r.c2, r.c3].every((c) => c === null || (isFinite(c.r) && typeof c.partial === 'boolean'))));
check('screener: unlock schedule resolves a next event with a supply percent',
  base.every((r) => r.next === null || (r.next.pct > 0 && r.next.usd > 0 && r.days >= 0)));

scr.open();
check('screener: opens as a full-screen layer', scr.isOpen() && doc.documentElement.getAttribute('data-scr') === '1');
check('screener: paints one row per match', doc.querySelectorAll('#screener .scr-row').length === 9);
check('screener: headline stats render', doc.querySelectorAll('#screener .scr-stat').length === 5);
check('screener: cycle leaderboard renders', doc.querySelectorAll('#screener .scr-l').length === 4);
check('screener: table exposes market cap and float columns',
  /MKT CAP/i.test(doc.getElementById('screener').textContent) && /FLOAT/.test(doc.getElementById('screener').textContent));

doc.querySelector('#screener [data-cap="mid"]').click();
check('screener: mid-cap filter narrows the list', scr.rows().every((r) => r.capKey === 'mid') && scr.rows().length === 1);
doc.querySelector('#screener [data-cap="low"]').click();
check('screener: low-cap filter returns the low-cap bucket', scr.rows().length === 4 && scr.rows().every((r) => r.capKey === 'low'));
doc.querySelector('#screener [data-cap="all"]').click();
doc.querySelector('#screener [data-lf="65"]').click();
check('screener: widening float to 65% admits cycle-2 assets',
  scr.rows().length > 9 && scr.rows().every((r) => r.float < 65) &&
  scr.rows().some((r) => r.c2 !== null), scr.rows().length + ' rows');
doc.querySelector('#screener [data-sort="c3"]').click();
check('screener: sorting by cycle-3 return puts the best cycle first',
  scr.rows()[0].c3.r >= scr.rows()[1].c3.r);
doc.querySelector('#screener [data-lf="50"]').click();
doc.querySelector('#screener [data-cap="all"]').click();
doc.querySelector('#screener [data-sort="mcap"]').click();

const firstRow = doc.querySelector('#screener .scr-row');
firstRow.click();
const det = doc.querySelector('#screener .scr-det');
check('screener: a row expands into four analysis panels',
  !!det && det.querySelectorAll('.scr-panel').length === 4 &&
  /PERFORMANCE|ผลตอบแทน/.test(det.textContent));
check('screener: the detail shows unlock dates and a price-history snapshot',
  det.querySelectorAll('.scr-panel table tbody tr').length >= 4 && !!det.querySelector('.scr-spark-svg'));
const addSym = det.querySelector('[data-add]').getAttribute('data-add');
det.querySelector('[data-add]').click();
check('screener: adding from the detail feeds the main analysis',
  window.APP.state.tokens.indexOf(addSym) > -1, addSym);
check('screener: the view and its filters ride along in the share link',
  /view=screener/.test(window.APP.url()), window.APP.url());
check('screener: no NaN / undefined / Infinity in the rendered screen',
  !/NaN|undefined|Infinity/.test(doc.getElementById('screener').textContent));
window.APP.remove(addSym);
window.APP.applyParams('?t=BTC&view=screener&lf=65&cap=mid&sc=score');
check('screener: a deep link restores the view and its filters',
  scr.isOpen() && scr.filters().lf === 65 && scr.filters().cap === 'mid' && scr.filters().sort === 'score');
check('screener: the restored filter is applied to the rows',
  scr.rows().every((r) => r.capKey === 'mid' && r.float < 65), scr.rows().map((r) => r.sym).join(','));
scr.close();
check('screener: closes back to the dashboard', !scr.isOpen() && doc.documentElement.getAttribute('data-scr') === null);

// ---- unlock schedule: modelled by default, live when a provider snapshot exists
const UL = window.UNLOCKS, MU = window.MODEL, UN = window.UNIVERSE;
check('unlocks: no provider snapshot in the test bundle → modelled feed',
  UL.info().mode === 'model' && UL.info().count === 0);
window.APP.add('ARB');
const unlockBadge = () => {
  const card = [...doc.querySelectorAll('#colCenter .card')]
    .find((c) => c.querySelector('.card-tools .src-state'));
  return card ? card.querySelector('.src-state').textContent : null;
};
check('unlocks: the schedule is labelled MODELLED when nothing is configured',
  /MODELLED/.test(unlockBadge() || ''), unlockBadge());
const modelledCount = MU.unlocks(UN.get('ARB')).length;
check('unlocks: the modelled schedule still renders', modelledCount > 0, modelledCount + ' events');

UL._apply({
  mode: 'live',
  provider: 'DefiLlama Emissions',
  generatedAt: '2026-12-02T00:00:00.000Z',
  tokens: {
    ARB: {
      slug: 'arbitrum',
      events: [
        { d: 20804, pct: 0.926, tokens: 92600000, type: 'team' },
        { d: 20834, pct: 0.42, tokens: 42000000, type: 'investor' }
      ]
    }
  },
  resolved: ['ARB'],
  missing: []
});
MU.resetUnlocks();
window.APP.render();
const liveEvents = MU.unlocks(UN.get('ARB'));
check('unlocks: a provider snapshot replaces the modelled dates',
  liveEvents.length === 2 && liveEvents[0].live === true && liveEvents[0].day === 20804,
  liveEvents.map((e) => e.day).join(','));
check('unlocks: live token amounts convert to USD at the current price',
  Math.abs(liveEvents[0].usd - 92600000 * UN.get('ARB').price) < 1);
check('unlocks: the risk model reads the live next event',
  MU.riskOf(UN.get('ARB'), 'moderate').daysTo === 20804 - MU.AS_OF);
check('unlocks: the badge reflects the selected assets (LIVE when all are sourced)',
  /LIVE|MIXED/.test(unlockBadge() || '') && UL.src('ARB') === 'provider',
  (unlockBadge() || '') + ' · ARB src=' + UL.src('ARB'));
window.APP.openDrawer();
const srcTable = (doc.querySelector('.src-table') || {}).textContent || '';
check('unlocks: the transparency drawer names the unlock provider',
  /DefiLlama/.test(srcTable) && /Unlock/i.test(srcTable),
  srcTable.replace(/\s+/g, ' ').slice(0, 80));
check('unlocks: the badge is scoped to the assets on screen',
  UL.label(['ARB']).mode === 'live' &&
  UL.label(['ARB', 'ETH']).mode === 'mixed' &&
  UL.label(['ETH']).mode === 'model',
  [UL.label(['ARB']).text, UL.label(['ARB', 'ETH']).text, UL.label(['ETH']).text].join(' | '));
doc.getElementById('drawerClose').click();
UL._apply(null);           /* back to modelled for anything downstream */
MU.resetUnlocks();
window.APP.remove('ARB');
window.APP.render();
check('unlocks: dropping the snapshot returns the app to modelled data',
  UL.info().mode === 'model' && !MU.unlocks(UN.get('ARB')).some((e) => e.live));

// ---- curated overlay: real dates without a subscription, labelled CURATED
window.APP.add('ARB');
UL._apply({
  mode: 'curated',
  provider: null,
  generatedAt: '2026-12-02T00:00:00.000Z',
  tokens: { ARB: { src: 'curated', source: 'docs.arbitrum.foundation', events: [{ d: 20890, pct: 0.4, tokens: 40000000, type: 'team' }] } },
  resolved: [],
  curated: ['ARB'],
  missing: []
});
MU.resetUnlocks();
window.APP.render();
const curatedLabel = unlockBadge();
check('unlocks: a curated overlay is used but never called live',
  MU.unlocks(UN.get('ARB'))[0].day === 20890 &&
  UL.label(['ARB']).mode === 'curated' && !/LIVE|CURATED/.test(curatedLabel || 'LIVE'),
  curatedLabel + ' · ' + UL.label(['ARB']).text);
check('unlocks: curated events carry their provenance',
  MU.unlocks(UN.get('ARB'))[0].src === 'curated');
window.APP.openDrawer();
const curatedTable = (doc.querySelector('.src-table') || {}).textContent || '';
check('unlocks: the drawer separates curated from live feeds',
  /CURATED/.test(curatedTable), curatedTable.replace(/\s+/g, ' ').slice(0, 90));
doc.getElementById('drawerClose').click();
UL._apply(null);
MU.resetUnlocks();
window.APP.remove('ARB');
window.APP.render();
check('unlocks: the feed reports its own label for any surface to reuse',
  typeof window.UNLOCKS.label === 'function' && window.UNLOCKS.label().mode === 'model');

// ---- `none` entries: sourced statement that an asset has no vesting at all
// ETH carries a "low" unlock profile, so it has modelled events by default.
window.APP.add('ETH');
const ethModelled = MU.unlocks(UN.get('ETH')).length;
check('unlocks: ETH has modelled events before the overlay', ethModelled > 0, ethModelled + ' events');
UL._apply({
  mode: 'curated',
  generatedAt: '2026-12-02T00:00:00.000Z',
  tokens: { ETH: { src: 'curated', none: true, events: [], source: 'ethereum.org' } },
  resolved: [],
  curated: ['ETH'],
  missing: []
});
MU.resetUnlocks();
window.APP.render();
check('unlocks: a sourced "no vesting" asset drops the modelled schedule',
  UL.src('ETH') === 'none' && MU.unlocks(UN.get('ETH')).length === 0);
check('unlocks: no-vesting assets score zero unlock risk',
  MU.riskOf(UN.get('ETH'), 'moderate').unlock === 0);
check('unlocks: a no-vesting asset is labelled CURATED; a mixed selection is MIXED',
  UL.label(['ETH']).mode === 'curated' && UL.label(['ETH', 'SOL']).mode === 'mixed',
  UL.label(['ETH']).text + ' | ' + UL.label(['ETH', 'SOL']).text);
UL._apply(null);
MU.resetUnlocks();
window.APP.remove('ETH');
window.APP.render();

console.log('\n--- console output captured ---');
logs.slice(0, 8).forEach((l) => console.log('   ' + l));
if (errors.length) { console.log('\nERRORS:'); errors.slice(0, 10).forEach((e) => console.log('  ' + e)); }
console.log('\n' + (fail.length ? 'FAILURES (' + fail.length + '):\n - ' + fail.join('\n - ') : 'ALL CHECKS PASSED'));
process.exit(fail.length ? 1 : 0);

try { fs.unlinkSync(tmp); } catch (e) {}
