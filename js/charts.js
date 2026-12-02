/* ============================================================
   CHARTS — dependency-free SVG primitives
   ============================================================ */
(function () {
  'use strict';

  var M = window.MODEL;
  var seq = 0;
  var meta = {};

  function el(tag, attrs, kids) {
    var s = '<' + tag;
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) return;
      s += ' ' + k + '="' + attrs[k] + '"';
    });
    if (kids === undefined || kids === null) return s + '/>';
    return s + '>' + (Array.isArray(kids) ? kids.join('') : kids) + '</' + tag + '>';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var PHASE_FILL = {
    bull: 'rgba(59,229,139,.075)',
    bear: 'rgba(255,92,108,.075)',
    distribution: 'rgba(255,176,32,.07)',
    accumulation: 'rgba(90,169,255,.07)'
  };
  var PHASE_TEXT = {
    bull: 'rgba(59,229,139,.62)',
    bear: 'rgba(255,92,108,.62)',
    distribution: 'rgba(255,176,32,.62)',
    accumulation: 'rgba(90,169,255,.62)'
  };

  function niceTicks(min, max, count) {
    if (!(isFinite(min) && isFinite(max)) || min === max) return [min];
    var span = max - min;
    var step = Math.pow(10, Math.floor(Math.log10(span / count)));
    var err = span / count / step;
    if (err >= 7.07) step *= 10; else if (err >= 3.16) step *= 5; else if (err >= 1.41) step *= 2;
    var t = [], v = Math.ceil(min / step) * step;
    for (; v <= max + step * .001; v += step) t.push(v);
    return t;
  }

  /* ============================================================
     1. MULTI-SERIES PRICE CHART with cycle bands
     ============================================================ */
  function priceChart(cfg) {
    var id = 'pc' + (++seq);
    var w = cfg.w || 420, h = cfg.h || 190;
    var pl = cfg.money ? 50 : 44, pr = 8, pt = 10, pb = 16;
    var iw = w - pl - pr, ih = h - pt - pb;

    var all = [];
    cfg.series.forEach(function (s) { s.pts.forEach(function (p) { all.push(p[1]); }); });
    if (!all.length) return '';
    var d0 = cfg.d0, d1 = cfg.d1;
    var log = !!cfg.log;
    var vmin = Math.min.apply(null, all), vmax = Math.max.apply(null, all);
    if (log) { vmin = Math.max(vmin, 0.0001); }
    var padL = Math.log(vmin), padH = Math.log(vmax);
    var pad = (padH - padL) * 0.12 || 0.1;
    vmin = Math.exp(padL - pad);
    vmax = Math.exp(padH + pad);

    function X(d) { return pl + (d - d0) / (d1 - d0) * iw; }
    function Y(v) {
      v = Math.max(v, log ? 0.0001 : -Infinity);
      var t = log ? (Math.log(v) - Math.log(vmin)) / (Math.log(vmax) - Math.log(vmin))
                  : (v - vmin) / (vmax - vmin);
      return pt + ih * (1 - t);
    }

    var out = [];
    var defs = [];

    /* --- cycle phase bands --- */
    if (cfg.bands !== false) {
      var lr = [-9999, -9999];
      function freeRow(x0, x1) {
        for (var r = 0; r < 2; r++) { if (x0 > lr[r] + 5) { lr[r] = x1; return r; } }
        return -1;
      }
      M.PHASES.forEach(function (ph) {
        var s = Math.max(ph.s, d0), e = Math.min(ph.e, d1);
        if (e <= s) return;
        var wBand = X(e) - X(s);
        out.push(el('rect', { x: X(s).toFixed(1), y: pt, width: Math.max(0, wBand).toFixed(1), height: ih, fill: PHASE_FILL[ph.phase] }));
        if (wBand > 46 && cfg.bandLabels !== false) {
          var label = window.I18N.t('phase.' + ph.phase).toUpperCase();
          var estW = label.length * 4.6;
          if (wBand < estW) return;
          var cx = (X(s) + X(e)) / 2;
          var row = freeRow(cx - estW / 2, cx + estW / 2);
          if (row < 0) return;
          out.push(el('text', {
            x: cx.toFixed(1), y: pt + 9 + row * 9,
            'text-anchor': 'middle', fill: PHASE_TEXT[ph.phase], class: 'band-label', 'font-size': 7.2
          }, esc(label)));
        }
      });
    }

    /* --- y grid --- */
    var ticks = [];
    if (log) {
      for (var e = Math.floor(Math.log10(vmin)); e <= Math.ceil(Math.log10(vmax)); e++) {
        [1, 2, 5].forEach(function (mm) {
          var v = mm * Math.pow(10, e);
          if (v >= vmin && v <= vmax) ticks.push(v);
        });
      }
      if (ticks.length > 7) {
        var step = Math.ceil(ticks.length / 6);
        ticks = ticks.filter(function (_, i) { return i % step === 0; });
      }
    } else {
      ticks = niceTicks(vmin, vmax, 4);
    }
    ticks.forEach(function (v) {
      var y = Y(v);
      if (y < pt - 1 || y > pt + ih + 1) return;
      out.push(el('line', { x1: pl, x2: w - pr, y1: y.toFixed(1), y2: y.toFixed(1), class: 'grid-line' }));
      out.push(el('text', { x: pl - 5, y: (y + 3).toFixed(1), 'text-anchor': 'end', class: 'axis-label' },
        esc(cfg.money ? M.money(v, 0) : v >= 1000 ? M.compact(v) : v.toFixed(v < 10 ? 1 : 0))));
    });

    /* --- x ticks --- */
    var spanDays = d1 - d0;
    var xStep = spanDays > 3000 ? 730 : spanDays > 1100 ? 365 : spanDays > 520 ? 182 : spanDays > 300 ? 91 : spanDays > 130 ? 61 : 30;
    var first = Math.ceil(d0 / xStep) * xStep;
    for (var d = first; d <= d1; d += xStep) {
      var dd = M.dateOf(d), x = X(d);
      out.push(el('line', { x1: x.toFixed(1), x2: x.toFixed(1), y1: pt, y2: pt + ih, class: 'grid-line', 'stroke-dasharray': '2 5', opacity: .55 }));
      var lbl;
      if (xStep >= 300) lbl = String(dd.getUTCFullYear());
      else if (xStep >= 61) lbl = MONTHS_SHORT[dd.getUTCMonth()] + ' ' + String(dd.getUTCFullYear()).slice(2);
      else lbl = M.fmtDate(d);
      out.push(el('text', { x: x.toFixed(1), y: h - 4, 'text-anchor': 'middle', class: 'axis-label' }, esc(lbl)));
    }

    /* --- series --- */
    cfg.series.forEach(function (s) {
      var pts = s.pts;
      if (!pts.length) return;
      var dstr = '', area = '';
      for (var i = 0; i < pts.length; i++) {
        var px = X(pts[i][0]), py = Y(pts[i][1]);
        dstr += (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1);
      }
      if (cfg.area && cfg.series.length === 1) {
        var gid = id + 'g';
        defs.push(el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 },
          [el('stop', { offset: 0, 'stop-color': s.color, 'stop-opacity': .30 }),
           el('stop', { offset: 1, 'stop-color': s.color, 'stop-opacity': 0 })]));
        area = el('path', { d: dstr + 'L' + X(pts[pts.length - 1][0]).toFixed(1) + ' ' + (pt + ih) + 'L' + X(pts[0][0]).toFixed(1) + ' ' + (pt + ih) + 'Z', fill: 'url(#' + gid + ')' });
      }
      out.push(area);
      out.push(el('path', {
        d: dstr, fill: 'none', stroke: s.color, 'stroke-width': s.width || 1.5,
        'stroke-linejoin': 'round', 'stroke-linecap': 'round',
        opacity: s.dim ? .35 : 1,
        'stroke-dasharray': s.dash || null
      }));
      /* endpoint dot */
      var last = pts[pts.length - 1];
      out.push(el('circle', { cx: X(last[0]).toFixed(1), cy: Y(last[1]).toFixed(1), r: 2.1, fill: s.color }));
    });

    /* --- cycle boundary markers --- */
    if (cfg.markers !== false) {
      var seen = {};
      M.PHASES.forEach(function (ph) {
        if (ph.e >= d0 && ph.s <= d1 && !seen[ph.phase + ph.cycle]) {
          seen[ph.phase + ph.cycle] = 1;
        }
      });
      M.PHASES.forEach(function (ph, i) {
        if (i === 0) return;
        if (ph.s < d0 || ph.s > d1) return;
        var prev = M.PHASES[i - 1];
        if (prev.cycle === ph.cycle) return;              /* cycle boundaries only */
        out.push(el('line', { x1: X(ph.s).toFixed(1), x2: X(ph.s).toFixed(1), y1: pt, y2: pt + ih, stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      });
      /* current phase marker */
      var cur = M.PHASES.filter(function (p) { return M.AS_OF >= p.s && M.AS_OF <= p.e; })[0];
      if (cur) {
        out.push(el('line', { x1: X(M.AS_OF).toFixed(1), x2: X(M.AS_OF).toFixed(1), y1: pt, y2: pt + ih, stroke: 'rgba(255,255,255,.32)', 'stroke-width': 1 }));
      }
    }

    out.push(el('line', { x1: pl, x2: w - pr, y1: pt + ih, y2: pt + ih, stroke: 'rgba(255,255,255,.13)' }));
    out.push(el('rect', { x: pl, y: pt, width: iw, height: ih, fill: 'transparent', id: id + 'hit', style: 'cursor:crosshair' }));
    out.push(el('g', { id: id + 'hov', style: 'pointer-events:none' }));

    var svg = el('svg', {
      viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, 'data-cid': id,
      preserveAspectRatio: 'none', style: 'display:block'
    }, (defs.length ? el('defs', null, defs) : '') + out.join(''));

    meta[id] = {
      type: 'price', w: w, h: h, pl: pl, pr: pr, pt: pt, pb: pb, ih: ih, iw: iw,
      d0: d0, d1: d1, X: X, Y: Y, series: cfg.series, log: log,
      money: cfg.money, baseline: cfg.baseline
    };
    return svg;
  }

  /* ============================================================
     2. DIVERGING BARS (funding)
     ============================================================ */
  function fundingBars(cfg) {
    var w = cfg.w || 380, h = cfg.h || 92;
    var pl = 30, pr = 6, pt = 8, pb = 14;
    var iw = w - pl - pr, ih = h - pt - pb;
    var vals = cfg.vals;
    var mx = Math.max.apply(null, vals.map(function (x) { return Math.abs(x.v); }));
    mx = Math.max(mx, 0.01);
    var zero = pt + ih / 2;
    var bw = Math.max(1, iw / vals.length - 0.9);
    var out = [];

    out.push(el('line', { x1: pl, x2: w - pr, y1: zero, y2: zero, class: 'zero-line' }));
    /* threshold guides ±0.01% */
    [0.01, -0.01].forEach(function (v) {
      var y = zero - (v / mx) * (ih / 2);
      if (y > pt && y < pt + ih) out.push(el('line', { x1: pl, x2: w - pr, y1: y, y2: y, class: 'grid-line', 'stroke-dasharray': '2 4' }));
    });
    vals.forEach(function (x, i) {
      var hh = Math.min(ih / 2, Math.abs(x.v) / mx * (ih / 2));
      var y = x.v >= 0 ? zero - hh : zero;
      out.push(el('rect', {
        x: (pl + i * (iw / vals.length)).toFixed(1), y: y.toFixed(1),
        width: bw.toFixed(1), height: Math.max(0.6, hh).toFixed(1),
        fill: x.v >= 0 ? 'rgba(59,229,139,.62)' : 'rgba(255,92,108,.62)', rx: .6
      }));
    });
    /* labels */
    out.push(el('text', { x: pl - 4, y: pt + 6, 'text-anchor': 'end', class: 'axis-label' }, '+' + mx.toFixed(3)));
    out.push(el('text', { x: pl - 4, y: pt + ih - 1, 'text-anchor': 'end', class: 'axis-label' }, '−' + mx.toFixed(3)));
    out.push(el('text', { x: pl - 4, y: zero + 3, 'text-anchor': 'end', class: 'axis-label' }, '0'));
    out.push(el('text', { x: pl, y: h - 2, class: 'axis-label' }, esc(M.fmtDate(vals[0].day))));
    out.push(el('text', { x: w - pr, y: h - 2, 'text-anchor': 'end', class: 'axis-label' }, esc(M.fmtDate(vals[vals.length - 1].day)) + ' · ' + window.I18N.t('fund.now')));

    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, preserveAspectRatio: 'none', style: 'display:block' }, out.join(''));
  }

  /* ============================================================
     3. RISK GAUGE
     ============================================================ */
  function gauge(cfg) {
    var w = 210, h = 122;
    var cx = w / 2, cy = 104, R = 78, r0 = 62;
    var score = Math.max(0, Math.min(100, cfg.score));
    var lo = cfg.low, hi = cfg.high;

    function ang(v) { return Math.PI * (1 - v / 100); }
    function ptAt(v, rad) { var a = ang(v); return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)]; }
    function arc(a0, a1, rad) {
      var p0 = ptAt(a0, rad), p1 = ptAt(a1, rad);
      var large = Math.abs(a1 - a0) > 50 ? 1 : 0;
      return 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A' + rad + ' ' + rad + ' 0 ' + large + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2);
    }
    var zones = [
      { a: 0, b: lo, c: '#3BE58B' },
      { a: lo, b: hi, c: '#FFB020' },
      { a: hi, b: 100, c: '#FF5C6C' }
    ];
    var out = [];
    out.push(el('path', { d: arc(0, 100, R), fill: 'none', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 11, 'stroke-linecap': 'round' }));
    zones.forEach(function (z, i) {
      if (z.b - z.a < 0.4) return;
      out.push(el('path', {
        d: arc(z.a + 0.6, z.b - 0.6, R), fill: 'none', stroke: z.c, 'stroke-width': 9,
        'stroke-linecap': 'butt', opacity: score >= z.b ? .95 : .35
      }));
    });
    /* tick labels */
    [0, lo, hi, 100].forEach(function (v) {
      var p = ptAt(v, R + 12);
      out.push(el('text', {
        x: p[0].toFixed(1), y: (p[1] + 3).toFixed(1), 'text-anchor': 'middle',
        class: 'axis-label', fill: 'rgba(255,255,255,.35)'
      }, v));
    });
    /* needle */
    var np = ptAt(score, r0 - 4), bp = ptAt(score, -8);
    var col = score < lo ? '#3BE58B' : score < hi ? '#FFB020' : '#FF5C6C';
    out.push(el('line', { x1: bp[0].toFixed(1), y1: bp[1].toFixed(1), x2: np[0].toFixed(1), y2: np[1].toFixed(1), stroke: col, 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    out.push(el('circle', { cx: cx, cy: cy, r: 4.2, fill: col }));
    out.push(el('circle', { cx: cx, cy: cy, r: 7.5, fill: 'none', stroke: col, 'stroke-width': 1, opacity: .4 }));
    out.push(el('text', {
      x: cx, y: cy - 20, 'text-anchor': 'middle', fill: col,
      'font-family': 'JetBrains Mono, monospace', 'font-size': 25, 'font-weight': 700, 'letter-spacing': -1
    }, score.toFixed(1)));
    out.push(el('text', {
      x: cx, y: cy - 6, 'text-anchor': 'middle', fill: 'rgba(255,255,255,.35)',
      'font-family': 'JetBrains Mono, monospace', 'font-size': 7.4, 'letter-spacing': 1
    }, '/ 100'));

    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'gauge-svg', width: '100%', height: h }, out.join(''));
  }

  /* ============================================================
     4. UNLOCK TIMELINE
     ============================================================ */
  function unlockTimeline(cfg) {
    var w = cfg.w || 400, h = cfg.h || 74;
    var pl = 6, pr = 6, pt = 22, pb = 16;
    var iw = w - pl - pr;
    var events = cfg.events;
    var horizon = 365;
    var out = [];
    function X(d) { return pl + (d / horizon) * iw; }

    /* month ticks */
    var t0 = M.AS_OF;
    for (var d = 0; d <= horizon; d += 30) {
      var x = X(d);
      out.push(el('line', { x1: x.toFixed(1), x2: x.toFixed(1), y1: pt - 6, y2: pt + 4, stroke: 'rgba(255,255,255,.13)' }));
      var dt = M.dateOf(t0 + d);
      out.push(el('text', { x: x.toFixed(1), y: h - 4, 'text-anchor': 'middle', class: 'axis-label' },
        esc(MONTHS_SHORT[dt.getUTCMonth()]) + (dt.getUTCMonth() === 0 ? ' ' + String(dt.getUTCFullYear()).slice(2) : '')));
    }
    out.push(el('line', { x1: pl, x2: w - pr, y1: pt, y2: pt, stroke: 'rgba(255,255,255,.10)' }));

    /* cumulative overhang area */
    var cum = 0, cumPts = [[0, 0]];
    events.forEach(function (e) { if (e.day <= t0 + horizon) { cum += e.pct; cumPts.push([e.day - t0, cum]); } });
    var maxCum = Math.max(0.1, cum);
    if (cumPts.length > 1) {
      var dstr = 'M' + X(0) + ' ' + (pt - 2);
      for (var i = 0; i < cumPts.length; i++) dstr += 'L' + X(cumPts[i][0]).toFixed(1) + ' ' + (pt - 2 - (cumPts[i][1] / maxCum) * 13).toFixed(1);
      dstr += 'L' + X(cumPts[cumPts.length - 1][0]).toFixed(1) + ' ' + (pt - 2) + 'Z';
      out.push(el('path', { d: dstr, fill: 'rgba(255,176,32,.16)', stroke: 'rgba(255,176,32,.5)', 'stroke-width': 1 }));
    }

    /* today */
    out.push(el('line', { x1: X(0), x2: X(0), y1: pt - 10, y2: pt + 16, stroke: 'rgba(255,255,255,.4)', 'stroke-dasharray': '2 2' }));

    /* event markers */
    events.forEach(function (e) {
      var dd = e.day - t0;
      if (dd > horizon || dd < 0) return;
      var x = X(dd), r = 2.6 + Math.min(4.2, e.pct / 1.6);
      var col = e.type === 'team' ? '#B98CFF' : e.type === 'investor' ? '#FF5C6C' :
                e.type === 'ecosystem' ? '#3BE58B' : e.type === 'airdrop' ? '#5AA9FF' :
                e.type === 'escrow' ? '#41D6E0' : '#FFB020';
      out.push(el('circle', { cx: x.toFixed(1), cy: pt, r: r.toFixed(1), fill: col, opacity: .85, stroke: '#0B0F19', 'stroke-width': 1 }));
    });

    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, preserveAspectRatio: 'none', style: 'display:block' }, out.join(''));
  }
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ============================================================
     5. DCA vs LUMP SUM
     ============================================================ */
  function dcaChart(cfg) {
    var sim = cfg.sim;
    var w = cfg.w || 420, h = cfg.h || 150;
    var pl = cfg.money ? 50 : 44, pr = 8, pt = 10, pb = 16;
    var iw = w - pl - pr, ih = h - pt - pb;
    var n = sim.days;
    var allV = [];
    for (var i = 0; i < n; i++) { allV.push(sim.lumpCurve[i], sim.dcaCurve[i]); }
    var vmax = Math.max.apply(null, allV), vmin = Math.min.apply(null, allV);
    var pad = (vmax - vmin) * .12 || 1;
    vmin = Math.max(0, vmin - pad); vmax += pad;
    function X(i) { return pl + (i / (n - 1)) * iw; }
    function Y(v) { return pt + ih * (1 - (v - vmin) / (vmax - vmin)); }
    var out = [], defs = [];
    out.push(el('rect', { x: pl, y: Y(sim.capital).toFixed(1), width: iw, height: Math.max(0, pt + ih - Y(sim.capital)).toFixed(1), fill: 'rgba(255,255,255,.02)' }));

    niceTicks(vmin, vmax, 3).forEach(function (v) {
      if (v < 0) return;
      var y = Y(v);
      out.push(el('line', { x1: pl, x2: w - pr, y1: y.toFixed(1), y2: y.toFixed(1), class: 'grid-line' }));
      out.push(el('text', { x: pl - 4, y: (y + 3).toFixed(1), 'text-anchor': 'end', class: 'axis-label' }, esc(M.money(v, 0))));
    });
    /* cost basis baseline */
    out.push(el('line', {
      x1: pl, x2: w - pr, y1: Y(sim.capital).toFixed(1), y2: Y(sim.capital).toFixed(1),
      stroke: 'rgba(255,255,255,.32)', 'stroke-dasharray': '4 3', 'stroke-width': 1
    }));
    out.push(el('text', { x: w - pr - 2, y: Y(sim.capital) - 3, 'text-anchor': 'end', class: 'chart-note' }, esc(window.I18N.t('pf.initial'))));

    /* DCA deployed capital step */
    var step = 'M' + X(0) + ' ' + Y(sim.capital);
    var deployed = sim.capital;
    var months = sim.months;
    for (var m = 1; m <= months; m++) {
      var idx = Math.min(n - 1, Math.round(m * (n - 1) / months));
      var dep = sim.capital * (1 - m / months);
      step += 'L' + X(idx).toFixed(1) + ' ' + Y(deployed).toFixed(1) + 'L' + X(idx).toFixed(1) + ' ' + Y(dep).toFixed(1);
      deployed = dep;
    }
    out.push(el('path', { d: step, fill: 'none', stroke: 'rgba(255,255,255,.18)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));

    function line(curve, color, width, fill) {
      var d = '';
      for (var i = 0; i < n; i += Math.max(1, Math.floor(n / 260))) d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(curve[i]).toFixed(1);
      d += 'L' + X(n - 1).toFixed(1) + ' ' + Y(curve[n - 1]).toFixed(1);
      var s = '';
      if (fill) {
        var gid = 'dca' + (++seq);
        defs.push(el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, [
          el('stop', { offset: 0, 'stop-color': color, 'stop-opacity': .18 }),
          el('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 })]));
        s = el('path', { d: d + 'L' + X(n - 1).toFixed(1) + ' ' + Y(vmin).toFixed(1) + 'L' + X(0).toFixed(1) + ' ' + Y(vmin).toFixed(1) + 'Z', fill: 'url(#' + gid + ')' });
      }
      return s + el('path', { d: d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round' });
    }
    out.push(line(sim.lumpCurve, '#5AA9FF', 1.5, true));
    out.push(line(sim.dcaCurve, '#3BE58B', 1.7, false));

    /* x labels */
    [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i) {
      out.push(el('text', {
        x: X(i).toFixed(1), y: h - 4, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', class: 'axis-label'
      }, esc(M.fmtDate(sim.start + i, true))));
    });
    out.push(el('rect', { x: pl, y: pt, width: iw, height: ih, fill: 'transparent', id: 'dcahit' + seq }));

    var id = 'dca' + seq;
    meta[id] = { type: 'dca', sim: sim, X: X, Y: Y, n: n, w: w, h: h, pl: pl, ih: ih, pt: pt };
    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, preserveAspectRatio: 'none', 'data-cid': id, style: 'display:block' },
      (defs.length ? el('defs', null, defs) : '') + out.join(''));
  }

  /* ============================================================
     6. CUMULATIVE OVERHANG BARS (3/6/12m)
     ============================================================ */
  function overhangBars(cfg) {
    var w = cfg.w || 360, h = cfg.h || 58;
    var pl = 0, pr = 0, pt = 4, pb = 12;
    var iw = w - pl - pr, ih = h - pt - pb;
    var vals = cfg.vals; /* [{label, v, usd}] */
    var mx = Math.max.apply(null, vals.map(function (x) { return x.v; })) || 1;
    var bw = iw / vals.length;
    var out = [];
    vals.forEach(function (x, i) {
      var bh = (x.v / mx) * ih;
      var gid = 'ov' + (++seq);
      out.push(el('rect', { x: (pl + i * bw + 3).toFixed(1), y: (pt + ih - bh).toFixed(1), width: (bw - 6).toFixed(1), height: Math.max(1, bh).toFixed(1), rx: 2, fill: 'rgba(255,176,32,.30)' }));
      out.push(el('rect', { x: (pl + i * bw + 3).toFixed(1), y: (pt + ih - bh).toFixed(1), width: (bw - 6).toFixed(1), height: Math.max(1, bh * .28).toFixed(1), rx: 2, fill: 'rgba(255,176,32,.85)' }));
      out.push(el('text', { x: (pl + i * bw + bw / 2).toFixed(1), y: (pt + ih - bh - 3).toFixed(1), 'text-anchor': 'middle', class: 'axis-label', fill: 'rgba(255,220,160,.9)' }, x.v.toFixed(1) + '%'));
      out.push(el('text', { x: (pl + i * bw + bw / 2).toFixed(1), y: h - 3, 'text-anchor': 'middle', class: 'axis-label' }, esc(x.label)));
    });
    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: '100%', height: h, preserveAspectRatio: 'none', style: 'display:block' }, out.join(''));
  }

  /* ============================================================
     7. SPARKLINE
     ============================================================ */
  function spark(vals, color) {
    var w = 64, h = 15;
    if (!vals.length) return '';
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    var d = '';
    for (var i = 0; i < vals.length; i++) {
      var x = (i / (vals.length - 1)) * w;
      var y = h - ((vals[i] - mn) / (mx - mn || 1)) * h;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return el('svg', { viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, class: 'ib-spark' },
      el('path', { d: d, fill: 'none', stroke: color, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }));
  }

  /* ============================================================
     INTERACTION — hover crosshair + tooltip
     ============================================================ */
  var tipEl = null;
  function tipElGet() { return tipEl || (tipEl = document.getElementById('tooltip')); }

  function showTip(html, x, y) {
    var el2 = tipElGet();
    if (!el2) return;
    el2.innerHTML = html;
    el2.hidden = false;
    var r = el2.getBoundingClientRect();
    var px = x + 14, py = y - r.height / 2;
    if (px + r.width > window.innerWidth - 8) px = x - r.width - 14;
    if (py < 8) py = 8;
    if (py + r.height > window.innerHeight - 8) py = window.innerHeight - r.height - 8;
    el2.style.left = px + 'px';
    el2.style.top = py + 'px';
  }
  function hideTip() { var e = tipElGet(); if (e) e.hidden = true; }

  function bindSVG(root) {
    if (!root) return;
    var svgs = root.querySelectorAll('svg[data-cid]');
    for (var i = 0; i < svgs.length; i++) bindOne(svgs[i]);
  }

  function bindOne(svg) {
    if (svg.__bound) return;
    svg.__bound = true;
    var id = svg.getAttribute('data-cid');
    var m = meta[id];
    if (!m) return;
    if (m.type === 'price') bindPrice(svg, m);
    if (m.type === 'dca') bindDca(svg, m);
  }

  function bindPrice(svg, m) {
    var hov = svg.querySelector('#' + svg.getAttribute('data-cid') + 'hov');
    var hit = svg.querySelector('#' + svg.getAttribute('data-cid') + 'hit');
    if (!hit) return;

    function onMove(ev) {
      var rect = svg.getBoundingClientRect();
      var sx = (ev.clientX - rect.left) / rect.width * m.w;
      var day = m.d0 + (sx - m.pl) / m.iw * (m.d1 - m.d0);
      day = Math.max(m.d0, Math.min(m.d1, day));
      var x = m.X(day);
      var rows = [];
      m.series.forEach(function (s) {
        if (!s.pts.length) return;
        if (s.pts.length && s.pts[0][0] > day + 10) return;   /* not listed yet */
        var best = null, bd = Infinity;
        for (var i = 0; i < s.pts.length; i++) {
          var dd = Math.abs(s.pts[i][0] - day);
          if (dd < bd) { bd = dd; best = s.pts[i]; }
        }
        if (!best || bd > 12) return;
        var v = best[1];
        var base = s.pts[0][1];
        rows.push({
          sym: s.sym, color: s.color, v: v,
          chg: base ? v / base - 1 : null, y: m.Y(v)
        });
      });
      if (!rows.length) return;
      var g = [];
      g.push(el('line', { x1: x.toFixed(1), x2: x.toFixed(1), y1: m.pt, y2: m.pt + m.ih, stroke: 'rgba(255,255,255,.28)', 'stroke-width': 1 }));
      rows.forEach(function (r) {
        g.push(el('circle', { cx: x.toFixed(1), cy: r.y.toFixed(1), r: 2.4, fill: r.color, stroke: '#0B0F19', 'stroke-width': 1 }));
      });
      if (hov) hov.innerHTML = g.join('');

      var html = '<div class="tt-h">' + esc(M.fmtDateFull(Math.round(day))) + '</div>';
      rows.sort(function (a, b) { return b.v - a.v; });
      rows.forEach(function (r) {
        var valStr = m.money ? esc(M.money(r.v, 2))
          : (m.baseline ? '×' + (r.v / m.baseline).toFixed(r.v / m.baseline >= 100 ? 0 : 2) : r.v.toFixed(1));
        html += '<div class="tt-row"><span class="tt-k"><i class="tt-dot" style="background:' + r.color + '"></i>' + esc(r.sym) + '</span>' +
          '<span class="tt-v">' + valStr +
          (r.chg !== null ? ' <span style="color:' + (r.chg >= 0 ? 'var(--green)' : 'var(--red)') + ';font-size:9px">' + M.pct(r.chg, 0) + '</span>' : '') +
          '</span></div>';
      });
      showTip(html, ev.clientX, ev.clientY);
    }
    hit.addEventListener('mousemove', onMove);
    hit.addEventListener('mouseleave', function () {
      hideTip();
      if (hov) hov.innerHTML = '';
    });
  }

  function bindDca(svg, m) {
    var hit = svg.querySelector('[id^="dcahit"]');
    if (!hit) return;
    var sim = m.sim;
    hit.addEventListener('mousemove', function (ev) {
      var rect = svg.getBoundingClientRect();
      var sx = (ev.clientX - rect.left) / rect.width * m.w;
      var i = Math.round((sx - m.pl) / (m.w - m.pl - 8) * (m.n - 1));
      i = Math.max(0, Math.min(m.n - 1, i));
      var html = '<div class="tt-h">' + esc(M.fmtDateFull(sim.start + i)) + '</div>';
      html += '<div class="tt-row"><span class="tt-k"><i class="tt-dot" style="background:#5AA9FF"></i>' + esc(window.I18N.t('dca.lump')) + '</span><span class="tt-v">' + esc(M.money(sim.lumpCurve[i], 0)) + '</span></div>';
      html += '<div class="tt-row"><span class="tt-k"><i class="tt-dot" style="background:#3BE58B"></i>' + esc(window.I18N.t('dca.dca')) + '</span><span class="tt-v">' + esc(M.money(sim.dcaCurve[i], 0)) + '</span></div>';
      showTip(html, ev.clientX, ev.clientY);
    });
    hit.addEventListener('mouseleave', hideTip);
  }

  window.CHARTS = {
    priceChart: priceChart, fundingBars: fundingBars, gauge: gauge,
    unlockTimeline: unlockTimeline, dcaChart: dcaChart, overhangBars: overhangBars,
    spark: spark, bind: bindSVG, hideTip: hideTip, el: el, esc: esc, meta: meta
  };
})();
