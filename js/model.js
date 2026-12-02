/* ============================================================
   MODEL — deterministic analytical engine
   Cycle- calibrated price paths, unlock schedules, funding,
   risk scoring, portfolio metrics and DCA simulation.
   ============================================================ */
(function () {
  'use strict';

  var DAY = 86400000;
  var EPOCH = Date.UTC(1970, 0, 1);

  /* ---------- date helpers (UTC day numbers) ---------- */
  function dayNum(str) {
    if (typeof str === 'number') return str;
    var p = str.split('-');
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - EPOCH) / DAY);
  }
  function dateOf(day) { return new Date(EPOCH + day * DAY); }
  function isoDate(day) {
    var d = dateOf(day);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var AS_OF = (function () {
    var now = new Date();
    var d = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / DAY);
    return Math.min(d, dayNum('2026-12-31'));
  })();

  /* ============================================================
     MARKET CYCLES
     ============================================================ */
  var PHASES = [
    { cycle: 0, phase: 'accumulation', start: '2013-01-01', end: '2015-12-31', r: 0.58, v: 0.68 },
    { cycle: 1, phase: 'accumulation', start: '2016-01-01', end: '2016-12-31', r: 0.77, v: 0.55 },
    { cycle: 1, phase: 'bull', start: '2017-01-01', end: '2017-12-31', r: 3.41, v: 0.80 },
    { cycle: 1, phase: 'distribution', start: '2018-01-01', end: '2018-03-31', r: -3.33, v: 0.85 },
    { cycle: 1, phase: 'bear', start: '2018-04-01', end: '2018-12-31', r: -1.47, v: 0.85 },

    { cycle: 2, phase: 'accumulation', start: '2019-01-01', end: '2020-09-30', r: 0.76, v: 0.65 },
    { cycle: 2, phase: 'bull', start: '2020-10-01', end: '2021-11-15', r: 1.98, v: 0.75 },
    { cycle: 2, phase: 'distribution', start: '2021-11-16', end: '2022-01-31', r: -2.16, v: 0.80 },
    { cycle: 2, phase: 'bear', start: '2022-02-01', end: '2022-12-31', r: -1.10, v: 0.85 },

    { cycle: 3, phase: 'accumulation', start: '2023-01-01', end: '2023-10-31', r: 1.08, v: 0.65 },
    { cycle: 3, phase: 'bull', start: '2023-11-01', end: '2025-10-31', r: 0.69, v: 0.62 },
    { cycle: 3, phase: 'distribution', start: '2025-11-01', end: '2026-12-31', r: -0.46, v: 0.58 }
  ];
  PHASES.forEach(function (p) { p.s = dayNum(p.start); p.e = dayNum(p.end); });

  var CYCLE_META = [
    { n: 1, label: '2016–18', halving: '2016' },
    { n: 2, label: '2019–22', halving: '2020' },
    { n: 3, label: '2023–26', halving: '2024' }
  ];

  /* phase-specific late-cycle tilt (alt season) */
  var TILT = { bull: 0.55, accumulation: 0.10, distribution: 0, bear: 0 };
  var RHO = 0.62;           /* share of variance explained by the market factor */

  var SHOCKS = [
    { start: '2020-03-11', days: 5, g: -0.26 },
    { start: '2021-05-18', days: 7, g: -0.15 },
    { start: '2021-09-06', days: 4, g: -0.10 },
    { start: '2022-11-07', days: 6, g: -0.15 },
    { start: '2024-08-04', days: 3, g: -0.10 },
    { start: '2025-02-02', days: 5, g: -0.12 }
  ].map(function (s) { return { s: dayNum(s.start), n: s.days, g: s.g }; });

  /* ---------- deterministic PRNG ---------- */
  function hash(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) {
    var u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function phaseAt(day) {
    for (var i = 0; i < PHASES.length; i++) {
      if (day >= PHASES[i].s && day <= PHASES[i].e) return PHASES[i];
    }
    return day < PHASES[0].s ? PHASES[0] : PHASES[PHASES.length - 1];
  }

  /* ============================================================
     PRICE SERIES
     ============================================================ */
  var seriesCache = {};

  /* one shared market-factor path for every asset (cross-sectional coherence) */
  var mkt = null;
  function market() {
    if (mkt) return mkt;
    var s0 = dayNum('2013-01-01'), s1 = dayNum('2026-12-31');
    var rand = rng(hash('MARKET|factor|v4'));
    var z = new Float64Array(s1 - s0 + 1);
    for (var i = 0; i < z.length; i++) z[i] = gauss(rand);
    mkt = { start: s0, z: z };
    return mkt;
  }
  function marketZ(day) {
    var m = market();
    var i = day - m.start;
    return (i >= 0 && i < m.z.length) ? m.z[i] : 0;
  }

  function buildSeries(tok) {
    var launchDay = dayNum(tok.launch + '-15');
    var start = launchDay;
    if (start > AS_OF) start = AS_OF - 30;
    var n = AS_OF - start + 1;
    var rand = rng(hash(tok.sym + '|idio|v6'));
    var beta = tok.beta;
    var rScale = Math.pow(beta, 0.85);
    var vScale = Math.pow(beta, 0.55);
    var vals = new Float64Array(n);
    var rw = new Float64Array(n);
    var det = 0, rwAcc = 0;
    var sqrtYear = Math.sqrt(365);
    var PHI = 0.97, INV = Math.sqrt(1 - PHI * PHI);

    /* mean-reverting component: adds realistic daily volatility without
       letting random drift overwhelm the calibrated cycle amplitude */
    var h = 0;

    for (var i = 0; i < n; i++) {
      var day = start + i;
      var ph = phaseAt(day);

      var r = ph.r, v = ph.v;
      var tilt = TILT[ph.phase] || 0;
      if (tilt > 0) {
        var u = clamp((day - ph.s) / (ph.e - ph.s), 0, 1);
        r = r * (1 + tilt * Math.max(0, u - 0.50) * 1.7);
      }
      det += r * rScale / 365;

      var vv = v * vScale;
      var sD = vv / sqrtYear;
      var zM = marketZ(day), zI = gauss(rand);

      /* OU level (bounded) → return contribution is its increment */
      var hPrev = h;
      h = PHI * h + 0.22 * vv * INV * gauss(rand);

      /* small random-walk component, bridged to zero at the endpoint */
      rwAcc += 0.32 * sD * (Math.sqrt(RHO) * zM + Math.sqrt(1 - RHO) * zI);

      var sh = 0;
      for (var k = 0; k < SHOCKS.length; k++) {
        var sk = SHOCKS[k];
        if (day >= sk.s && day < sk.s + sk.n) sh += (sk.g / sk.n) * Math.pow(beta, 0.7);
      }
      rw[i] = rwAcc + sh;

      vals[i] = det + (h - 0) + rw[i];
    }

    var endNoise = rw[n - 1];
    var last = vals[n - 1];
    var out = new Float64Array(n);
    for (var j = 0; j < n; j++) {
      out[j] = tok.price * Math.exp(vals[j] - (j / (n - 1)) * endNoise - last);
    }
    var lastOut = out[n - 1];
    for (var m = 0; m < n; m++) out[m] *= tok.price / lastOut;

    return { start: start, end: AS_OF, vals: out, n: n };
  }

  function series(tok) {
    if (!seriesCache[tok.sym]) seriesCache[tok.sym] = buildSeries(tok);
    return seriesCache[tok.sym];
  }

  function priceAt(tok, day) {
    var s = series(tok);
    if (day <= s.start) return s.vals[0];
    if (day >= s.end) return s.vals[s.n - 1];
    return s.vals[Math.round(day - s.start)];
  }

  function retOver(tok, d0, d1) {
    var a = priceAt(tok, d0), b = priceAt(tok, d1);
    if (!a || !b) return null;
    return b / a - 1;
  }

  /* ---------- per-phase returns ---------- */
  function phaseReturn(tok, ph, clampToToday) {
    var s = series(tok);
    var launchDay = s.start;
    if (launchDay > ph.s + 20) return null;                    /* not listed yet */
    var d0 = Math.max(ph.s, launchDay);
    var d1 = Math.min(ph.e, AS_OF);
    if (d1 <= d0) return null;
    var r = retOver(tok, d0, d1);
    return r === null ? null : { r: r, partial: ph.e > AS_OF, days: d1 - d0 };
  }

  function cycleMatrix(tok) {
    return CYCLE_META.map(function (c) {
      var out = { cycle: c.n, label: c.label, phases: {} };
      PHASES.filter(function (p) { return p.cycle === c.n; }).forEach(function (p) {
        out.phases[p.phase] = phaseReturn(tok, p);
      });
      return out;
    });
  }

  function bullBearStats(tok) {
    var bulls = [], bears = [];
    PHASES.forEach(function (p) {
      if (p.phase !== 'bull' && p.phase !== 'bear') return;
      var x = phaseReturn(tok, p);
      if (x && x.days > 40) (p.phase === 'bull' ? bulls : bears).push(x.r);
    });
    function avg(arr) {
      if (!arr.length) return null;
      var s = 0;
      for (var i = 0; i < arr.length; i++) s += Math.log(1 + arr[i]);
      return Math.exp(s / arr.length) - 1;
    }
    var b = avg(bulls), r = avg(bears);
    return {
      bull: b, bear: r,
      asym: (b !== null && r !== null && r < 0) ? Math.abs(b / r) : null,
      nBull: bulls.length, nBear: bears.length
    };
  }

  /* ---------- metrics ---------- */
  function stdevVol(vals) {
    if (vals.length < 3) return 0;
    var rets = [];
    for (var i = 1; i < vals.length; i++) rets.push(Math.log(vals[i] / vals[i - 1]));
    var m = 0;
    for (var j = 0; j < rets.length; j++) m += rets[j];
    m /= rets.length;
    var s = 0;
    for (var k = 0; k < rets.length; k++) s += (rets[k] - m) * (rets[k] - m);
    return Math.sqrt(s / (rets.length - 1)) * Math.sqrt(365);
  }

  function maxDrawdown(vals) {
    var peak = -Infinity, mdd = 0, at = 0, peakAt = 0, curPeak = 0;
    for (var i = 0; i < vals.length; i++) {
      if (vals[i] > peak) { peak = vals[i]; curPeak = i; }
      var dd = vals[i] / peak - 1;
      if (dd < mdd) { mdd = dd; at = i; peakAt = curPeak; }
    }
    return { mdd: mdd, peakIdx: peakAt, troughIdx: at };
  }

  /* ============================================================
     PORTFOLIO
     ============================================================ */
  var HORIZONS = { '6': 182, '12': 365, '24': 730, '36': 1095, full: null };

  function cycleStartDay() { return dayNum('2023-01-01'); }

  function windowFor(horizon) {
    if (horizon === 'full') return { start: cycleStartDay(), end: AS_OF, label: 'cycle 3' };
    var days = HORIZONS[horizon] || 365;
    return { start: AS_OF - days, end: AS_OF, label: horizon + 'M' };
  }

  function portfolio(tokens, capital, horizon) {
    if (!tokens.length) return null;
    var w = windowFor(horizon);
    /* only assets live at window start can be bought then */
    var eligible = tokens.filter(function (t) { return series(t).start <= w.start + 5; });
    if (!eligible.length) {
      var latest = tokens.reduce(function (a, t) { return Math.max(a, series(t).start); }, 0);
      w = { start: Math.min(latest + 5, AS_OF - 30), end: AS_OF, label: w.label };
      eligible = tokens.filter(function (t) { return series(t).start <= w.start + 5; });
      if (!eligible.length) return null;
    }
    var n = w.end - w.start + 1;
    var path = new Float64Array(n);
    var bases = eligible.map(function (t) { return priceAt(t, w.start); });
    for (var i = 0; i < n; i++) {
      var sum = 0;
      for (var k = 0; k < eligible.length; k++) sum += priceAt(eligible[k], w.start + i) / bases[k];
      path[i] = sum / eligible.length;
    }
    var peak = 0, peakIdx = 0;
    for (var p = 0; p < n; p++) if (path[p] > peak) { peak = path[p]; peakIdx = p; }

    var current = path[n - 1];
    var md = maxDrawdown(path);
    var years = n / 365;
    var cagr = years > 0.08 ? Math.pow(current / path[0], 1 / years) - 1 : null;

    /* realised vol of the basket */
    var vol = stdevVol(Array.prototype.slice.call(path));

    return {
      start: w.start, end: w.end, label: w.label,
      days: n, path: path,
      tokens: eligible, skipped: tokens.length - eligible.length,
      capital: capital,
      initial: capital * path[0],
      peakValue: capital * peak,
      currentValue: capital * current,
      peakDay: w.start + peakIdx,
      totalRet: current / path[0] - 1,
      fromPeak: current / peak - 1,
      cagr: cagr,
      vol: vol,
      mdd: md.mdd,
      mddPeakDay: w.start + md.peakIdx,
      mddTroughDay: w.start + md.troughIdx
    };
  }

  function cycleRelativeStrength(tok) {
    var btc = window.UNIVERSE.bySym.BTC;
    var s0 = cycleStartDay();
    var rTok = retOver(tok, s0, AS_OF);
    var rBtc = retOver(btc, s0, AS_OF);
    if (rTok === null || !rBtc || rBtc <= -0.95) return { ratio: null, index: null };
    var ratio = (1 + rTok) / (1 + rBtc);
    var idx = 50 + 50 * Math.log(ratio) / Math.log(4);
    return { ratio: ratio, index: Math.max(0, Math.min(100, idx)) };
  }

  /* ============================================================
     UNLOCKS
     ============================================================ */
  var unlockCache = {};

  function buildUnlocks(tok) {
    /* a provider response always wins over the modelled schedule */
    if (window.UNLOCKS && window.UNLOCKS.has(tok.sym)) {
      var live = window.UNLOCKS.events(tok.sym) || [];
      return live.map(function (e) {
        var usd = e.tokens ? e.tokens * tok.price : (e.pct / 100) * tok.circ * tok.price;
        return {
          day: e.day, date: isoDate(e.day), pct: e.pct,
          type: e.type, usd: usd, live: true, src: e.src || 'provider'
        };
      }).sort(function (a, b) { return a.day - b.day; });
    }
    if (tok.unlock === 'none') return [];
    var rand = rng(hash(tok.sym + '|unlock|v3'));
    var list = [];
    var profiles = {
      low: { gap: [80, 100], pct: [0.25, 0.6], cliff: 0.15 },
      med: { gap: [30, 34], pct: [0.55, 1.15], cliff: 0.20 },
      high: { gap: [30, 34], pct: [1.25, 2.35], cliff: 0.28 }
    };
    var pr = profiles[tok.unlock] || profiles.med;
    var types = ['investor', 'team', 'ecosystem', 'foundation', 'airdrop'];
    var tWeights = [0.34, 0.24, 0.22, 0.12, 0.08];

    var cursor = AS_OF + Math.round(4 + rand() * 26);
    for (var i = 0; i < 13; i++) {
      if (cursor > AS_OF + 400) break;
      var pct = (pr.pct[0] + rand() * (pr.pct[1] - pr.pct[0]));
      if (rand() < pr.cliff) pct *= 1.9;
      if (i === 0) pct *= 1.15;
      /* weighted type pick */
      var x = rand(), acc = 0, type = 'investor';
      for (var k = 0; k < types.length; k++) { acc += tWeights[k]; if (x <= acc) { type = types[k]; break; } }
      list.push({
        day: cursor,
        date: isoDate(cursor),
        pct: Math.min(pct, 3.9),
        type: type,
        usd: pct / 100 * tok.circ * tok.price
      });
      cursor += Math.round(pr.gap[0] + rand() * (pr.gap[1] - pr.gap[0]));
    }
    return list;
  }

  function unlocks(tok) {
    if (!unlockCache[tok.sym]) unlockCache[tok.sym] = buildUnlocks(tok);
    return unlockCache[tok.sym];
  }

  function nextUnlock(tok) {
    var u = unlocks(tok);
    for (var i = 0; i < u.length; i++) if (u[i].day >= AS_OF) return u[i];
    return null;
  }

  function cumulativeUnlock(tok, days) {
    var u = unlocks(tok), s = 0;
    for (var i = 0; i < u.length; i++) if (u[i].day <= AS_OF + days) s += u[i].pct;
    return s;
  }

  /* ============================================================
     FUNDING
     ============================================================ */
  var fundCache = {};

  function fundingHistory(tok) {
    if (fundCache[tok.sym]) return fundCache[tok.sym];
    var rand = rng(hash(tok.sym + '|fund|v2'));
    var ph = phaseAt(AS_OF);
    var bias = ph.phase === 'bear' ? -0.75 : ph.phase === 'bull' ? 0.45 : ph.phase === 'distribution' ? -0.1 : 0.15;
    var n = 180, out = [], val = tok.funding;
    for (var i = 0; i < n; i++) {
      var target = tok.funding * (1 + bias * (0.35 + 0.65 * rand()));
      val += (target - val) * 0.18 + gauss(rand) * tok.funding * 0.42;
      val = Math.max(-0.055, Math.min(0.14, val));
      out.push({
        day: AS_OF - (n - 1 - i),
        v: val,
        phase: phaseAt(AS_OF - (n - 1 - i)).phase
      });
    }
    /* anchor the last point to the quoted rate */
    out[n - 1].v = tok.funding;
    fundCache[tok.sym] = out;
    return out;
  }

  function fundingSentiment(rate) {
    var a = Math.abs(rate);
    if (rate < 0) return 'negative';
    if (rate < 0.005) return 'neutral';
    if (rate < 0.02) return 'mild';
    if (rate < 0.035) return 'elevated';
    return 'greed';
  }

  /* ============================================================
     RISK SCORE
     ============================================================ */
  var NORM = { unlock: 8, funding: 1700 };
  var WEIGHTS = { unlock: 0.40, conc: 0.35, fund: 0.25 };

  var THRESHOLDS = {
    conservative: { low: 15, high: 35, sizeCap: 0.02, sizeMul: 0.60 },
    moderate: { low: 20, high: 40, sizeCap: 0.035, sizeMul: 1.00 },
    aggressive: { low: 26, high: 48, sizeCap: 0.06, sizeMul: 1.30 }
  };

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  function riskOf(tok, profile) {
    var th = THRESHOLDS[profile] || THRESHOLDS.moderate;

    /* realized 90d vol → volatility multiplier 1.0–2.0 */
    var s = series(tok);
    var from = Math.max(s.start, AS_OF - 90);
    var slice = [];
    for (var i = from; i <= s.end; i++) slice.push(priceAt(tok, i));
    var vol90 = stdevVol(slice);
    var volMult = clamp(1 + (vol90 - 0.45) / 0.55, 1.0, 2.0);

    /* 1 — unlock */
    var nu = nextUnlock(tok);
    var unlockScore = 0, daysTo = null, unlockPct = 0, unlockUsd = 0;
    if (nu) {
      daysTo = Math.max(0, nu.day - AS_OF);
      unlockPct = nu.pct;
      unlockUsd = nu.usd;
      var dEff = clamp(daysTo, 7, 180);
      unlockScore = clamp(unlockPct * (30 / dEff) * volMult * NORM.unlock, 0, 100);
    }

    /* 2 — concentration */
    var concScore = clamp(tok.top10 * 1.5, 0, 100);

    /* 3 — funding */
    var f = tok.funding;
    var dirMult = f > 0.03 ? 1.30 : f > 0.02 ? 1.15 : f > 0 ? 1.00 : f > -0.01 ? 0.92 : 0.80;
    var fundScore = clamp(Math.abs(f) * 100 * (NORM.funding / 100) * dirMult, 0, 100);

    var combined = WEIGHTS.unlock * unlockScore + WEIGHTS.conc * concScore + WEIGHTS.fund * fundScore;
    var level = combined < th.low ? 'low' : combined < th.high ? 'medium' : 'high';

    return {
      unlock: unlockScore, conc: concScore, fund: fundScore,
      combined: combined, level: level,
      vol90: vol90, volMult: volMult,
      daysTo: daysTo, unlockPct: unlockPct, unlockUsd: unlockUsd,
      dirMult: dirMult, thresholds: th,
      /* transparency arithmetic */
      calc: {
        unlock: nu ? (unlockPct.toFixed(2) + '% × (30/' + clamp(daysTo, 7, 180) + ') × ' + volMult.toFixed(2) + ' × ' + NORM.unlock) : null,
        conc: (tok.top10.toFixed(1) + '% × 1.5'),
        fund: (Math.abs(f).toFixed(4) + '% × 100 × ' + (NORM.funding / 100) + ' × ' + dirMult)
      }
    };
  }

  function aggregateRisk(tokens, profile) {
    if (!tokens.length) return null;
    var rs = tokens.map(function (t) { return riskOf(t, profile); });
    var avg = function (k) { return rs.reduce(function (a, r) { return a + r[k]; }, 0) / rs.length; };
    var combined = WEIGHTS.unlock * avg('unlock') + WEIGHTS.conc * avg('conc') + WEIGHTS.fund * avg('fund');
    var th = THRESHOLDS[profile] || THRESHOLDS.moderate;
    var level = combined < th.low ? 'low' : combined < th.high ? 'medium' : 'high';
    /* portfolio-level concentration: how much of the basket sits in the single
       most concentrated asset, and in the largest category */
    var sorted = tokens.slice().sort(function (a, b) { return b.top10 - a.top10; });
    var cats = {};
    tokens.forEach(function (t) { cats[t.cat] = (cats[t.cat] || 0) + 1; });
    var maxCat = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; })[0];
    return {
      perToken: tokens.map(function (t, i) { return { tok: t, r: rs[i] }; }),
      unlock: avg('unlock'), conc: avg('conc'), fund: avg('fund'),
      combined: combined, level: level, thresholds: th,
      maxConcToken: sorted[0],
      catShare: cats[maxCat] / tokens.length,
      maxCat: maxCat,
      count: tokens.length
    };
  }

  /* ============================================================
     DCA SIMULATION
     ============================================================ */
  function dcaSim(tokens, capital, start, end) {
    if (!tokens.length) return null;
    var eligible = tokens.filter(function (t) {
      var s = series(t);
      return s.start <= start + 5 && end <= AS_OF;
    });
    if (!eligible.length) return null;
    start = Math.max(start, Math.max.apply(null, eligible.map(function (t) { return series(t).start; })));
    var n = end - start + 1;
    if (n < 20) return null;

    /* basket price index (equal weight) */
    var bases = eligible.map(function (t) { return priceAt(t, start); });
    var idx = new Float64Array(n);
    for (var i = 0; i < n; i++) {
      var sum = 0;
      for (var k = 0; k < eligible.length; k++) sum += priceAt(eligible[k], start + i) / bases[k];
      idx[i] = sum / eligible.length;
    }

    var months = Math.max(1, Math.round(n / 30.44));
    var tranche = capital / months;

    /* --- lump sum --- */
    var lumpUnits = capital / idx[0];
    var lumpCurve = new Float64Array(n);
    for (var a = 0; a < n; a++) lumpCurve[a] = lumpUnits * idx[a];

    /* --- monthly DCA --- */
    var dcaUnits = 0, invested = 0, dcaCurve = new Float64Array(n);
    var nextBuy = 0;
    for (var d = 0; d < n; d++) {
      if (d >= nextBuy && invested < capital - 1e-9) {
        var amt = Math.min(tranche, capital - invested);
        dcaUnits += amt / idx[d];
        invested += amt;
        nextBuy += Math.round(n / months);
      }
      dcaCurve[d] = dcaUnits * idx[d] + (capital - invested);
    }

    var lumpMdd = maxDrawdown(Array.prototype.slice.call(lumpCurve)).mdd;
    var dcaMdd = maxDrawdown(Array.prototype.slice.call(dcaCurve)).mdd;

    return {
      start: start, end: end, days: n, months: months,
      idx: idx, lumpCurve: lumpCurve, dcaCurve: dcaCurve,
      capital: capital,
      lump: {
        final: lumpCurve[n - 1],
        ret: lumpCurve[n - 1] / capital - 1,
        avgCost: idx[0],
        units: lumpUnits,
        mdd: lumpMdd
      },
      dca: {
        final: dcaCurve[n - 1],
        ret: dcaCurve[n - 1] / capital - 1,
        avgCost: invested > 0 ? invested / dcaUnits : 0,
        units: dcaUnits,
        mdd: dcaMdd,
        invested: invested,
        tranche: tranche
      },
      tokens: eligible
    };
  }

  var SCENARIOS = [
    { id: 'bear22', start: '2021-11-15', end: '2026-12-01', years: '2022' },
    { id: 'bear18', start: '2018-01-07', end: '2021-11-15', years: '2018' }
  ];

  function scenarioResults(tokens, capital) {
    return SCENARIOS.map(function (sc) {
      var sim = dcaSim(tokens, capital, dayNum(sc.start), dayNum(sc.end));
      return { meta: sc, sim: sim };
    });
  }

  /* ============================================================
     FORMATTERS
     ============================================================ */
  function money(v, dp) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var neg = v < 0, a = Math.abs(v);
    var s;
    if (a >= 1e9) s = '$' + (a / 1e9).toFixed(2) + 'B';
    else if (a >= 1e6) s = '$' + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
    else if (a >= 1e4) s = '$' + Math.round(a).toLocaleString('en-US');
    else s = '$' + a.toLocaleString('en-US', { maximumFractionDigits: dp === undefined ? 0 : dp });
    return (neg ? '−' : '') + s;
  }
  function pct(v, dp) {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    var s = (v * 100).toFixed(dp === undefined ? 1 : dp);
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(s) + '%';
  }
  function pctRaw(v, dp) { /* value already in % */
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dp === undefined ? 3 : dp) + '%';
  }
  function compact(v) {
    var a = Math.abs(v);
    if (a >= 1e12) return (v / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return v.toFixed(2);
  }
  function fmtDate(day, withYear) {
    var d = dateOf(day);
    return MONTHS[d.getUTCMonth()] + ' ' + (withYear ? d.getUTCFullYear() : pad(d.getUTCDate()));
  }
  function fmtDateFull(day) {
    var d = dateOf(day);
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function fmtDayMonth(day) {
    var d = dateOf(day);
    return pad(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()];
  }

  /* ---------- heat colour for cycle matrix ---------- */
  function heatColor(r) {
    if (r === null || r === undefined) return 'rgba(255,255,255,.03)';
    var a = Math.min(1, Math.abs(r) / 1.6);
    var alpha = 0.10 + a * 0.55;
    if (r >= 0) return 'rgba(59,229,139,' + alpha.toFixed(2) + ')';
    return 'rgba(255,92,108,' + alpha.toFixed(2) + ')';
  }

  window.MODEL = {
    AS_OF: AS_OF, DAY: DAY, PHASES: PHASES, CYCLE_META: CYCLE_META, TILT: TILT, RHO: RHO,
    THRESHOLDS: THRESHOLDS, WEIGHTS: WEIGHTS, NORM: NORM, SCENARIOS: SCENARIOS,
    dayNum: dayNum, dateOf: dateOf, isoDate: isoDate,
    series: series, priceAt: priceAt, retOver: retOver,
    phaseReturn: phaseReturn, cycleMatrix: cycleMatrix, bullBearStats: bullBearStats,
    windowFor: windowFor, portfolio: portfolio, cycleStartDay: cycleStartDay,
    cycleRelativeStrength: cycleRelativeStrength,
    unlocks: unlocks, nextUnlock: nextUnlock, cumulativeUnlock: cumulativeUnlock,
    fundingHistory: fundingHistory, fundingSentiment: fundingSentiment,
    riskOf: riskOf, aggregateRisk: aggregateRisk,
    dcaSim: dcaSim, scenarioResults: scenarioResults,
    stdevVol: stdevVol, maxDrawdown: maxDrawdown,
    money: money, pct: pct, pctRaw: pctRaw, compact: compact,
    fmtDate: fmtDate, fmtDateFull: fmtDateFull, fmtDayMonth: fmtDayMonth,
    heatColor: heatColor, clamp: clamp,
    reset: function () { seriesCache = {}; },
    resetUnlocks: function () { unlockCache = {}; }
  };
})();
