/* ============================================================
   SCREENER — low-float / low-cap / mid-cap screening
   ------------------------------------------------------------
   Pure analysis on top of UNIVERSE + MODEL. Nothing here fetches
   data and nothing invents supply: every number is derived from
   the circulating/total supply pair, the daily price series and
   the public vesting schedule already used by the main terminal.

   Row = one asset:
     float      circulating ÷ total supply
     C1/C2/C3   daily-close return inside each halving cycle
     unlock     next event, 90d / 12m overhang
     price      listing, cycle-3 open, cycle high, ATH, now
     score      35% cycle performance + 30% float scarcity
                + 20% unlock safety + 15% holder distribution
   ============================================================ */
(function () {
  'use strict';

  var U = window.UNIVERSE, M = window.MODEL;
  var t = function (k, v) { return window.I18N.t(k, v); };
  var AS_OF = M.AS_OF;

  /* market-cap buckets, in USD */
  var CAPS = [
    { key: 'micro', max: 1e9 },
    { key: 'low', max: 5e9 },
    { key: 'mid', max: 2e10 },
    { key: 'large', max: Infinity }
  ];
  /* default direction per sort key */
  var SORT_DEF = { mcap: -1, score: -1, float: 1, c3: -1, d90: -1, unlock: 1, risk: 1 };

  var filters = { lf: 50, cap: 'all', sort: 'mcap' };
  var dirs = { mcap: -1, score: -1, float: 1, c3: -1, d90: -1, unlock: 1, risk: 1 };
  var profile = 'moderate';
  var openSym = null;
  var bound = false;
  var root = null;
  var hook = null;

  /* ============================================================
     helpers
     ============================================================ */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sum(arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return s; }
  function median(arr) {
    var v = arr.filter(function (x) { return x !== null && x !== undefined && isFinite(x); }).sort(function (a, b) { return a - b; });
    if (!v.length) return null;
    var m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }

  function priceFmt(p) {
    if (p === null || p === undefined || !isFinite(p)) return '—';
    if (p >= 1000) return '$' + Math.round(p).toLocaleString('en-US');
    if (p >= 1) return '$' + p.toFixed(2);
    if (p >= 0.01) return '$' + p.toFixed(4);
    if (p >= 0.0001) return '$' + p.toFixed(6);
    return '$' + p.toFixed(8);
  }
  function signed(v, dp) {
    if (v === null || v === undefined || !isFinite(v)) return null;
    return M.pct(v, dp === undefined ? 0 : dp);
  }

  function capKeyOf(mcap) {
    for (var i = 0; i < CAPS.length; i++) if (mcap < CAPS[i].max) return CAPS[i].key;
    return 'large';
  }
  function capLabel(key) {
    return t('scr.cap.' + key);
  }

  /* ============================================================
     model reads — cycles, peaks, unlocks
     ============================================================ */
  function phaseFor(cycle, phase) {
    for (var i = 0; i < M.PHASES.length; i++) {
      var p = M.PHASES[i];
      if (p.cycle === cycle && p.phase === phase) return p;
    }
    return null;
  }
  function phaseRet(tok, cycle, phase) {
    var p = phaseFor(cycle, phase);
    return p ? M.phaseReturn(tok, p) : null;
  }

  function cycleEnd(n) {
    var end = 0;
    M.PHASES.forEach(function (p) { if (p.cycle === n && p.e > end) end = p.e; });
    return end || AS_OF;
  }
  function cycleStart(n) {
    var start = null;
    M.PHASES.forEach(function (p) { if (p.cycle === n && (start === null || p.s < start)) start = p.s; });
    return start === null ? AS_OF : start;
  }

  function peakBetween(tok, d0, d1) {
    var s = M.series(tok);
    var a = Math.max(s.start, d0), b = Math.min(s.end, d1);
    if (b < a) return null;
    var hi = -Infinity, hiDay = a, step = Math.max(1, Math.round((b - a) / 900));
    for (var d = a; d <= b; d += step) {
      var v = M.priceAt(tok, d);
      if (v > hi) { hi = v; hiDay = d; }
    }
    return { v: hi, day: hiDay };
  }

  function seriesSample(tok, n) {
    var s = M.series(tok);
    var step = Math.max(1, Math.floor(s.n / n));
    var out = [];
    for (var i = 0; i < s.n; i += step) out.push(s.vals[i]);
    if (out[out.length - 1] !== s.vals[s.n - 1]) out.push(s.vals[s.n - 1]);
    return out;
  }

  function sparkSVG(vals, color, w, h) {
    w = w || 120; h = h || 26;
    if (!vals || vals.length < 2) return '';
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    var span = mx - mn || 1;
    var d = '';
    for (var i = 0; i < vals.length; i++) {
      var x = (i / (vals.length - 1)) * w;
      var y = h - 1.5 - ((vals[i] - mn) / span) * (h - 3);
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return '<svg class="scr-spark-svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }

  /* ============================================================
     row construction
     ============================================================ */
  function rowFor(tok) {
    var s = M.series(tok);
    var mcap = tok.price * tok.circ;
    var fdv = tok.price * tok.total;
    var float = tok.total > 0 ? (tok.circ / tok.total) * 100 : 100;

    var c1 = phaseRet(tok, 1, 'bull');
    var c2 = phaseRet(tok, 2, 'bull');
    var c3 = phaseRet(tok, 3, 'bull');

    var risk = M.riskOf(tok, profile);
    var next = M.nextUnlock(tok);
    var days = next ? Math.max(0, next.day - AS_OF) : null;
    var cum90 = M.cumulativeUnlock(tok, 90);
    var cum365 = M.cumulativeUnlock(tok, 365);
    var events = M.unlocks(tok).filter(function (u) { return u.day >= AS_OF; }).slice(0, 4);

    var c3start = Math.max(s.start, M.dayNum('2023-01-01'));
    var c3peak = peakBetween(tok, c3start, AS_OF);
    var ath = peakBetween(tok, s.start, AS_OF);
    var now = s.vals[s.n - 1];

    var d90 = M.retOver(tok, Math.max(s.start, AS_OF - 90), AS_OF);
    var d365 = M.retOver(tok, Math.max(s.start, AS_OF - 365), AS_OF);
    var since = s.vals[0] > 0 ? now / s.vals[0] - 1 : null;

    var row = {
      tok: tok, sym: tok.sym, name: U.name(tok), cat: tok.cat, launch: tok.launch,
      age: (AS_OF - M.dayNum(tok.launch + '-15')) / 365.25,
      price: now, mcap: mcap, fdv: fdv, float: float,
      capKey: capKeyOf(mcap),
      c1: c1, c2: c2, c3: c3,
      d90: d90, d365: d365, since: since,
      c3start: c3start, c3open: M.priceAt(tok, c3start), c3peak: c3peak, ath: ath,
      ddFromPeak: c3peak && c3peak.v > 0 ? now / c3peak.v - 1 : null,
      launchPrice: s.vals[0],
      next: next, days: days, cum90: cum90, cum365: cum365, events: events,
      top10: tok.top10, top50: tok.top50, funding: tok.funding,
      fundingApr: tok.funding * 3 * 365, beta: tok.beta, turnover: tok.turnover,
      risk: risk, score: 0, perfPct: null, rank: 0
    };
    return row;
  }

  /* percentile of cycle-3 performance across the whole universe, so the
     score does not move when the user changes a filter */
  function perfPercentiles() {
    var vals = [];
    U.tokens.forEach(function (tok) {
      var c = phaseRet(tok, 3, 'bull');
      if (c) vals.push(c.r);
    });
    vals.sort(function (a, b) { return a - b; });
    var out = {};
    U.tokens.forEach(function (tok) {
      var c = phaseRet(tok, 3, 'bull');
      if (!c) { out[tok.sym] = null; return; }
      var i = 0;
      while (i < vals.length && vals[i] < c.r) i++;
      out[tok.sym] = vals.length > 1 ? (i / (vals.length - 1)) * 100 : 100;
    });
    return out;
  }

  function scoreOf(r) {
    var perf = r.perfPct === null ? 50 : r.perfPct;          /* neutral for first-cycle assets */
    var floatS = clamp(100 - r.float, 0, 100);               /* thinner float → scarcer supply */
    var unlockS = clamp(100 - r.cum365 * 14, 0, 100);        /* 12-month overhang, in % of supply */
    var concS = clamp(100 - (r.top10 - 30) * 2.4, 0, 100);   /* holder distribution */
    return Math.round(0.35 * perf + 0.30 * floatS + 0.20 * unlockS + 0.15 * concS);
  }

  function compute() {
    var perf = perfPercentiles();
    var all = U.tokens.map(function (tok) {
      var r = rowFor(tok);
      r.perfPct = perf[tok.sym];
      r.score = scoreOf(r);
      return r;
    });

    var byFloat = all.filter(function (r) { return filters.lf >= 100 || r.float < filters.lf; });
    var counts = { all: byFloat.length, micro: 0, low: 0, mid: 0, large: 0 };
    byFloat.forEach(function (r) { counts[r.capKey]++; });

    var rows = byFloat.filter(function (r) { return filters.cap === 'all' || r.capKey === filters.cap; });
    var dir = dirs[filters.sort] || -1;
    rows.sort(function (a, b) {
      var x = sortVal(a), y = sortVal(b);
      if (x === y) return b.mcap - a.mcap;
      return (x - y) * dir;
    });
    rows.forEach(function (r, i) { r.rank = i + 1; });

    return { rows: rows, byFloat: byFloat, all: all, counts: counts };
  }

  function sortVal(r) {
    switch (filters.sort) {
      case 'score': return r.score;
      case 'float': return r.float;
      case 'c3': return r.c3 ? r.c3.r : -1e9;
      case 'd90': return r.d90 === null ? -1e9 : r.d90;
      case 'unlock': return r.days === null ? 1e9 : r.days;
      case 'risk': return r.risk.combined;
      default: return r.mcap;
    }
  }

  /* ============================================================
     markup
     ============================================================ */
  function shell(data) {
    return '' +
      '<div class="scr-top">' +
        '<div class="scr-id">' +
          '<span class="scr-kick">' + esc(t('scr.kicker')) + '</span>' +
          '<h2 id="scrTitle">' + esc(t('scr.title')) + '</h2>' +
          '<p>' + esc(t('scr.sub')) + '</p>' +
        '</div>' +
        '<div class="scr-filters">' +
          '<div class="scr-fg">' +
            '<span class="scr-fk">' + esc(t('scr.float')) + '</span>' +
            '<div class="seg scr-seg" role="group" aria-label="' + esc(t('scr.float')) + '">' +
              [50, 65, 100].map(function (v) {
                return '<button type="button" data-lf="' + v + '"' + (filters.lf === v ? ' class="active"' : '') + '>' +
                  esc(t('scr.lf.' + v)) + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="scr-fg">' +
            '<span class="scr-fk">' + esc(t('scr.cap')) + '</span>' +
            '<div class="seg scr-seg scr-cap" role="group" aria-label="' + esc(t('scr.cap')) + '">' +
              capButton('all', data.counts.all) +
              CAPS.map(function (c) { return capButton(c.key, data.counts[c.key]); }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="icon-btn scr-x" data-close aria-label="' + esc(t('scr.close')) + '">✕</button>' +
      '</div>' +
      '<div class="scr-scroll" id="scrScroll">' +
        '<div class="scr-wrap">' +
          statsHTML(data) + leaderHTML(data.rows) + tableHTML(data) +
          '<p class="scr-legend">' + esc(t('scr.legend')) + '</p>' +
          '<p class="scr-note">' + esc(t('scr.disclaimer')) + '</p>' +
        '</div>' +
      '</div>';
  }

  function capButton(key, n) {
    var label = key === 'all' ? t('scr.cap.all') : capLabel(key);
    var hint = key === 'all' ? '' : '<em>' + esc(t('scr.capHint.' + key)) + '</em>';
    return '<button type="button" data-cap="' + key + '"' + (filters.cap === key ? ' class="active"' : '') + '>' +
      esc(label) + hint + '<b>' + n + '</b></button>';
  }

  function statsHTML(data) {
    var rows = data.rows;
    var f = median(rows.map(function (r) { return r.float; }));
    var c3 = median(rows.filter(function (r) { return r.c3; }).map(function (r) { return r.c3.r; }));
    var mc = median(rows.map(function (r) { return r.mcap; }));
    var soon = rows.filter(function (r) { return r.days !== null && r.days <= 30; }).length;
    var cells = [
      [t('scr.stat.matching'), String(rows.length), t('scr.stat.of', { n: U.tokens.length })],
      [t('scr.stat.float'), f === null ? '—' : f.toFixed(1) + '%', t('scr.stat.floatSub')],
      [t('scr.stat.c3'), c3 === null ? '—' : M.pct(c3, 0), t('scr.col.c3')],
      [t('scr.stat.unlocks'), String(soon), t('scr.stat.unlocksSub')],
      [t('scr.stat.mcap'), M.money(mc), t('scr.stat.mcapSub', { n: rows.length })]
    ];
    return '<div class="scr-stats">' + cells.map(function (c) {
      return '<div class="scr-stat"><span class="scr-stat-k">' + esc(c[0]) + '</span>' +
        '<b class="scr-stat-v">' + esc(c[1]) + '</b><em class="scr-stat-s">' + esc(c[2]) + '</em></div>';
    }).join('') + '</div>';
  }

  function leaderHTML(rows) {
    function best(pick) {
      var win = null;
      rows.forEach(function (r) {
        var v = pick(r);
        if (v === null || v === undefined) return;
        if (!win || v > win.v) win = { r: r, v: v };
      });
      return win;
    }
    var l1 = best(function (r) { return r.c1 && r.c1.r; });
    var l2 = best(function (r) { return r.c2 && r.c2.r; });
    var l3 = best(function (r) { return r.c3 && r.c3.r; });
    var l90 = best(function (r) { return r.d90; });
    var cells = [
      [t('scr.leader.c1'), l1], [t('scr.leader.c2'), l2],
      [t('scr.leader.c3'), l3], [t('scr.leader.d90'), l90]
    ];
    return '<div class="scr-leaders">' + cells.map(function (c) {
      var win = c[1];
      var body = win
        ? '<span class="scr-l-sym">' + esc(win.r.sym) + '</span><b class="' + (win.v >= 0 ? 'pos' : 'neg') + '">' + esc(M.pct(win.v, 0)) + '</b>'
        : '<span class="scr-l-sym muted">—</span><b class="muted">' + esc(t('scr.na')) + '</b>';
      return '<div class="scr-l"><span class="scr-l-k">' + esc(c[0]) + '</span><div class="scr-l-v">' + body + '</div></div>';
    }).join('') + '</div>';
  }

  function tableHTML(data) {
    var rows = data.rows;
    if (!rows.length) {
      return '<div class="scr-empty"><b>' + esc(t('scr.empty.title')) + '</b><span>' + esc(t('scr.empty.sub')) + '</span></div>';
    }
    var cols = [
      ['asset', 'scr.col.asset', null],
      ['price', 'scr.col.price', null],
      ['mcap', 'scr.col.mcap', 'mcap'],
      ['float', 'scr.col.float', 'float'],
      ['c1', 'scr.col.c1', null],
      ['c2', 'scr.col.c2', null],
      ['c3', 'scr.col.c3', 'c3'],
      ['d90', 'scr.col.d90', 'd90'],
      ['unlock', 'scr.col.unlock', 'unlock'],
      ['score', 'scr.col.score', 'score'],
      ['spark', 'scr.col.history', null]
    ];
    var head = cols.map(function (c) {
      var label = esc(t(c[1]));
      if (!c[2]) {
        return '<div class="scr-h scr-c-' + c[0] + '"><span>' + label + '</span></div>';
      }
      var on = filters.sort === c[2];
      var mark = on ? (dirs[c[2]] === -1 ? '▾' : '▴') : '';
      return '<div class="scr-h scr-c-' + c[0] + '"><button type="button" data-sort="' + c[2] + '"' +
        (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + label +
        '<i class="scr-sortmark">' + mark + '</i></button></div>';
    }).join('');

    return '<div class="scr-table" role="table" aria-label="' + esc(t('scr.title')) + '">' +
      '<div class="scr-thead" role="row">' + head + '</div>' +
      rows.map(rowHTML).join('') +
      '</div>';
  }

  function rowHTML(r) {
    var isOpen = openSym === r.sym;
    var cls = 'scr-row' + (isOpen ? ' open' : '') + (r.rank <= 3 ? ' top' : '');
    return '<div class="' + cls + '" data-sym="' + r.sym + '" role="button" tabindex="0" aria-expanded="' + isOpen + '">' +
      '<div class="scr-c scr-c-asset">' +
        '<span class="scr-rank">' + r.rank + '</span>' +
        '<span class="scr-idcol"><b class="scr-sym">' + esc(r.sym) + '</b>' +
          '<em class="scr-name">' + esc(r.name) + ' · ' + r.launch.slice(0, 4) + '</em></span>' +
        '<span class="scr-cat">' + esc(r.cat.toUpperCase()) + '</span>' +
      '</div>' +
      '<div class="scr-c scr-c-price">' + lbl(t('scr.col.price')) + esc(priceFmt(r.price)) + '</div>' +
      '<div class="scr-c scr-c-mcap">' + lbl(t('scr.col.mcap')) + esc(M.money(r.mcap)) + '</div>' +
      floatCell(r) +
      perfCell(r.c1, 'scr-c-c1', 'C1') + perfCell(r.c2, 'scr-c-c2', 'C2') + perfCell(r.c3, 'scr-c-c3', 'C3') +
      deltaCell(r.d90, 'scr-c-d90', t('scr.col.d90')) +
      unlockCell(r) +
      scoreCell(r) +
      '<div class="scr-c scr-c-spark">' + sparkSVG(seriesSample(r.tok, 46), r.d90 !== null && r.d90 >= 0 ? '#3BE58B' : '#FF5C6C', 76, 20) + '</div>' +
      '</div>' +
      (isOpen ? detailHTML(r) : '');
  }

  function lbl(text) { return '<i class="scr-cl">' + esc(text) + '</i>'; }

  function floatCell(r) {
    return '<div class="scr-c scr-c-float">' + lbl(t('scr.col.float')) +
      '<span class="scr-fv">' + r.float.toFixed(1) + '%</span>' +
      '<span class="scr-bar"><i style="width:' + clamp(r.float, 2, 100).toFixed(1) + '%"></i><u class="scr-bar-50" title="50%"></u></span>' +
      '</div>';
  }

  function perfCell(c, cls, label) {
    if (!c) return '<div class="scr-c ' + cls + ' scr-na" title="' + esc(t('scr.na')) + '">' + lbl(label) + '—</div>';
    return '<div class="scr-c ' + cls + '">' + lbl(label) + '<span class="' + (c.r >= 0 ? 'pos' : 'neg') + '">' +
      esc(M.pct(c.r, 0)) + '</span>' + (c.partial ? '<i class="scr-tilde" title="' + esc(t('scr.partial')) + '">~</i>' : '') + '</div>';
  }

  function deltaCell(v, cls, label) {
    if (v === null || v === undefined) return '<div class="scr-c ' + cls + ' scr-na">' + lbl(label) + '—</div>';
    return '<div class="scr-c ' + cls + '">' + lbl(label) + '<span class="' + (v >= 0 ? 'pos' : 'neg') + '">' + esc(M.pct(v, 0)) + '</span></div>';
  }

  function unlockCell(r) {
    if (!r.next) return '<div class="scr-c scr-c-unlock scr-na">—</div>';
    var hot = r.days <= 30 && r.next.pct >= 1.5;
    return '<div class="scr-c scr-c-unlock' + (hot ? ' soon' : '') + '">' + lbl(t('scr.col.unlock')) +
      '<b>' + esc(M.fmtDayMonth(r.next.day)) + '</b>' +
      '<em>' + r.next.pct.toFixed(2) + '% · ' + esc(M.money(r.next.usd)) + '</em></div>';
  }

  function scoreCell(r) {
    var tone = r.score >= 70 ? 'hi' : r.score >= 50 ? 'mid' : 'lo';
    return '<div class="scr-c scr-c-score">' + lbl(t('scr.col.score')) + '<span class="scr-score-num ' + tone + '">' + r.score + '</span>' +
      '<span class="scr-score-bar"><i style="width:' + clamp(r.score, 3, 100) + '%"></i></span></div>';
  }

  /* ---------- expanded detail ---------- */
  function detailHTML(r) {
    return '<div class="scr-det">' +
      '<div class="scr-det-head">' +
        '<span class="scr-det-title">' + esc(r.sym) + ' <em>' + esc(r.name) + ' · ' + esc(capLabel(r.capKey)) + ' · ' + r.launch + '</em></span>' +
        '<button type="button" class="scr-add" data-add="' + r.sym + '">+ ' + esc(t('scr.add')) + '</button>' +
      '</div>' +
      '<div class="scr-det-grid">' +
        panel(t('scr.det.perf'), perfPanel(r)) +
        panel(t('scr.det.unlock'), unlockPanel(r), unlockBadge()) +
        panel(t('scr.det.price'), pricePanel(r)) +
        panel(t('scr.det.fund'), fundPanel(r)) +
      '</div>' +
      '</div>';
  }
  function panel(title, body, extra) {
    return '<section class="scr-panel"><h4>' + esc(title) + (extra || '') + '</h4>' + body + '</section>';
  }

  function unlockBadge() {
    var inf = window.UNLOCKS ? window.UNLOCKS.info() : { mode: 'model' };
    var live = inf.mode === 'live';
    var tip = live
      ? t('unlock.src.liveTip', { d: (inf.generatedAt || '').slice(0, 10) || '—' })
      : t('unlock.src.modelTip');
    return '<span class="src-state mini ' + (live ? 'is-live' : 'is-model') + '" title="' + esc(tip) + '">' +
      '<i class="src-dot"></i>' + esc(t(live ? 'unlock.src.live' : 'unlock.src.model')) + '</span>';
  }

  function retCell(x) {
    if (!x) return '<td class="scr-na">—</td>';
    return '<td class="' + (x.r >= 0 ? 'pos' : 'neg') + '">' + esc(M.pct(x.r, 0)) + (x.partial ? '<i class="scr-tilde">~</i>' : '') + '</td>';
  }

  function perfPanel(r) {
    var head = '<tr><th>' + esc(t('scr.th.cycle')) + '</th><th>' + esc(t('scr.th.accum')) + '</th><th>' + esc(t('scr.th.bull')) +
      '</th><th>' + esc(t('scr.th.bear')) + '</th><th>' + esc(t('scr.th.peak')) + '</th><th>' + esc(t('scr.th.nowPeak')) + '</th></tr>';
    var body = M.CYCLE_META.map(function (c) {
      var pk = peakBetween(r.tok, cycleStart(c.n), Math.min(cycleEnd(c.n), AS_OF));
      var vsPeak = pk && pk.v > 0 ? r.price / pk.v - 1 : null;
      return '<tr><td class="scr-cyc">C' + c.n + ' <em>' + c.label + '</em></td>' +
        retCell(phaseRet(r.tok, c.n, 'accumulation')) +
        retCell(phaseRet(r.tok, c.n, 'bull')) +
        retCell(phaseRet(r.tok, c.n, 'bear')) +
        '<td>' + (pk ? esc(priceFmt(pk.v)) : '<span class="scr-na">—</span>') + '</td>' +
        '<td class="' + (vsPeak === null ? 'scr-na' : vsPeak >= 0 ? 'pos' : 'neg') + '">' +
          (vsPeak === null ? '—' : esc(M.pct(vsPeak, 0))) + '</td></tr>';
    }).join('');
    return '<table class="scr-mini"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' + perfNote(r);
  }

  function perfNote(r) {
    var cycles = [1, 2, 3].map(function (n) {
      var x = phaseRet(r.tok, n, 'bull');
      return x ? { n: n, r: x.r } : null;
    }).filter(Boolean);
    var best = cycles.slice().sort(function (a, b) { return b.r - a.r; })[0];
    var bits = [t('scr.perf.listed', { d: M.fmtDateFull(M.dayNum(r.launch + '-15')) })];
    if (best) {
      bits.push(t('scr.perf.best', { c: 'C' + best.n, r: M.pct(best.r, 0) }));
      var btc = phaseRet(U.bySym.BTC, best.n, 'bull');
      if (btc && btc.r > -1) bits.push(t('scr.perf.vsBtc', { c: 'C' + best.n, m: (best.r / btc.r).toFixed(1) }));
    } else {
      bits.push(t('scr.perf.none'));
    }
    return '<p class="scr-perfnote">' + bits.map(esc).join(' · ') + '</p>';
  }

  function unlockPanel(r) {
    var head = '<tr><th>' + esc(t('scr.th.date')) + '</th><th>' + esc(t('scr.th.type')) + '</th><th>' + esc(t('scr.th.supply')) +
      '</th><th>' + esc(t('scr.th.usd')) + '</th></tr>';
    var body = r.events.length
      ? r.events.map(function (u) {
        return '<tr><td>' + esc(M.fmtDateFull(u.day)) + '</td>' +
          '<td class="scr-type">' + esc(t('scr.type.' + u.type)) + '</td>' +
          '<td>' + u.pct.toFixed(2) + '%</td>' +
          '<td>' + esc(M.money(u.usd)) + '</td></tr>';
      }).join('')
      : '<tr><td colspan="4" class="scr-na">' + esc(t('scr.unlock.none')) + '</td></tr>';
    var ofFloat = r.float > 0 ? (r.cum365 / r.float) * 100 : 0;
    var bar = '<div class="scr-overhang">' +
      '<div class="scr-oh-row"><span>' + esc(t('scr.unlock.overhang')) + '</span>' +
        '<b>' + r.cum365.toFixed(1) + '% <em>' + esc(t('scr.unlock.ofSupply')) + '</em></b></div>' +
      '<span class="scr-oh-bar"><i style="width:' + clamp(ofFloat, 1, 100).toFixed(1) + '%"></i></span>' +
      '<div class="scr-oh-meta">' + esc(t('scr.unlock.floatEq', { v: ofFloat.toFixed(0) })) +
      (r.next ? ' · ' + esc(t('scr.unlock.soon', { d: r.days })) + ' ' + r.next.pct.toFixed(2) + '%' : '') +
      ' · 90d ' + r.cum90.toFixed(1) + '%</div></div>';
    return '<table class="scr-mini"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' + bar;
  }

  function pricePanel(r) {
    var rows = [
      [t('scr.price.launch'), r.launchPrice, r.launch],
      [t('scr.price.c3open'), r.c3open, M.fmtDateFull(r.c3start)],
      [t('scr.price.c3high'), r.c3peak ? r.c3peak.v : null, r.c3peak ? M.fmtDateFull(r.c3peak.day) : '—'],
      [t('scr.price.ath'), r.ath ? r.ath.v : null, r.ath ? M.fmtDateFull(r.ath.day) : '—'],
      [t('scr.price.now'), r.price, '—']
    ];
    var body = rows.map(function (x) {
      return '<tr><td class="scr-pk">' + esc(x[0]) + '</td><td>' + esc(priceFmt(x[1])) + '</td><td class="scr-pd">' + esc(x[2]) + '</td></tr>';
    }).join('');
    var rets = '<div class="scr-rets">' +
      '<span><i>90D</i><b class="' + (r.d90 >= 0 ? 'pos' : 'neg') + '">' + (r.d90 === null ? '—' : esc(M.pct(r.d90, 0))) + '</b></span>' +
      '<span><i>' + esc(t('scr.price.ret1y')) + '</i><b class="' + (r.d365 >= 0 ? 'pos' : 'neg') + '">' + (r.d365 === null ? '—' : esc(M.pct(r.d365, 0))) + '</b></span>' +
      '<span><i>' + esc(t('scr.price.retAll')) + '</i><b class="' + (r.since >= 0 ? 'pos' : 'neg') + '">' + (r.since === null ? '—' : esc(M.pct(r.since, 0))) + '</b></span>' +
      '<span><i>' + esc(t('scr.price.dd')) + '</i><b class="' + (r.ddFromPeak >= 0 ? 'pos' : 'neg') + '">' + (r.ddFromPeak === null ? '—' : esc(M.pct(r.ddFromPeak, 0))) + '</b></span>' +
      '</div>';
    return '<table class="scr-mini scr-price-tbl"><tbody>' + body + '</tbody></table>' +
      '<div class="scr-sparkbox">' + sparkSVG(seriesSample(r.tok, 150), r.since >= 0 ? '#3BE58B' : '#FF5C6C', 320, 48) + '</div>' + rets;
  }

  function fundPanel(r) {
    var rows = [
      [t('scr.fund.cat'), r.cat],
      [t('scr.fund.age'), t('scr.fund.years', { n: r.age.toFixed(1) })],
      [t('scr.fund.mcap'), M.money(r.mcap)],
      [t('scr.fund.fdv'), M.money(r.fdv)],
      [t('scr.fund.float'), r.float.toFixed(1) + '%'],
      [t('scr.fund.top10'), r.top10.toFixed(1) + '%'],
      [t('scr.fund.funding'), r.funding.toFixed(4) + '% · ' + (r.fundingApr >= 0 ? '+' : '') + r.fundingApr.toFixed(1) + '% APR'],
      [t('scr.fund.beta'), r.beta.toFixed(2) + '×'],
      [t('scr.fund.turnover'), (r.turnover * 100).toFixed(1) + '%'],
      [t('scr.fund.risk'), r.risk.combined.toFixed(1) + ' · ' + t('risk.' + r.risk.level)]
    ];
    return '<div class="scr-funds">' + rows.map(function (x) {
      return '<div class="scr-fund"><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>';
    }).join('') + '</div>';
  }

  /* ============================================================
     interaction
     ============================================================ */
  function render() {
    root = root || document.getElementById('screener');
    if (!root) return;
    var scroll = document.getElementById('scrScroll');
    var top = scroll ? scroll.scrollTop : 0;
    var data = compute();
    root.innerHTML = shell(data);
    var next = document.getElementById('scrScroll');
    if (next) next.scrollTop = top;
  }

  function onClick(e) {
    var target = e.target;
    if (!target.closest) return;

    if (target.closest('[data-close]')) { close(); return; }
    if (target.closest('[data-add]')) return;              /* app.js owns [data-add] */

    var lf = target.closest('[data-lf]');
    if (lf) {
      filters.lf = +lf.getAttribute('data-lf');
      openSym = null;
      render();
      fire();
      return;
    }
    var cap = target.closest('[data-cap]');
    if (cap) {
      filters.cap = cap.getAttribute('data-cap');
      openSym = null;
      render();
      fire();
      return;
    }
    var sort = target.closest('[data-sort]');
    if (sort) {
      var key = sort.getAttribute('data-sort');
      if (filters.sort === key) dirs[key] = -dirs[key];
      filters.sort = key;
      render();
      fire();
      return;
    }
    var row = target.closest('.scr-row');
    if (row) toggleRow(row.getAttribute('data-sym'));
  }

  function toggleRow(sym) {
    openSym = openSym === sym ? null : sym;
    if (window.APP && window.APP.haptic) window.APP.haptic(8);
    render();
    if (!openSym) return;
    var det = root && root.querySelector('.scr-det');
    if (det && det.scrollIntoView && window.innerWidth < 760) {
      try { det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { det.scrollIntoView(); }
    }
  }

  function fire() {
    if (hook) { try { hook(isOpen(), filters); } catch (e) {} }
  }

  function init() {
    root = document.getElementById('screener');
    if (!root || bound) return;
    bound = true;
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var row = e.target.closest && e.target.closest('.scr-row');
      if (!row) return;
      e.preventDefault();
      toggleRow(row.getAttribute('data-sym'));
    });
  }

  function isOpen() { return !!(root && !root.hidden); }

  function open() {
    root = root || document.getElementById('screener');
    if (!root) return;
    if (!root.hidden) return;
    root.hidden = false;
    document.documentElement.setAttribute('data-scr', '1');
    if (window.APP && window.APP.haptic) window.APP.haptic(8);
    render();
    fire();
  }

  function close() {
    root = root || document.getElementById('screener');
    if (!root || root.hidden) return;
    root.hidden = true;
    document.documentElement.removeAttribute('data-scr');
    fire();
  }

  window.SCREENER = {
    init: init,
    render: render,
    open: open,
    close: close,
    isOpen: isOpen,
    filters: function () { return { lf: filters.lf, cap: filters.cap, sort: filters.sort }; },
    setFilters: function (f) {
      if (!f) return;
      if (f.lf === 50 || f.lf === 65 || f.lf === 100) filters.lf = f.lf;
      if (['all', 'micro', 'low', 'mid', 'large'].indexOf(f.cap) > -1) filters.cap = f.cap;
      if (Object.prototype.hasOwnProperty.call(SORT_DEF, f.sort)) filters.sort = f.sort;
    },
    setProfile: function (p) { if (p) profile = p; },
    setChangeHook: function (fn) { hook = fn; },
    /* test seam */
    rows: function () { return compute().rows; }
  };
})();
