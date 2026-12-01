/* ============================================================
   LIVE — public API layer (browser side)
   Attempts CoinGecko public endpoints; degrades transparently
   to the deterministic model when endpoints are unreachable.
   ============================================================ */
(function () {
  'use strict';

  var ENDPOINT = 'https://api.coingecko.com/api/v3/simple/price';
  var state = {
    mode: 'model',       /* model | live | error */
    lastSync: null,
    error: null,
    sources: ['CoinGecko'],
    attempts: 0
  };
  var listeners = [];

  function notify() { listeners.forEach(function (f) { try { f(state); } catch (e) {} }); }

  function setMode(m) { state.mode = m; notify(); }

  function refresh() {
    var syms = Array.prototype.slice.call(arguments);
    if (!syms.length) return Promise.resolve(state);
    var ids = syms.map(function (s) { var t = window.UNIVERSE.get(s); return t ? t.id : null; }).filter(Boolean);
    if (!ids.length) return Promise.resolve(state);

    if (typeof fetch !== 'function') {
      state.mode = 'model'; state.error = 'fetch unavailable'; notify();
      return Promise.resolve(state);
    }
    state.attempts++;
    var url = ENDPOINT + '?ids=' + encodeURIComponent(ids.join(',')) +
      '&vs_currencies=usd&include_24hr_vol=true&include_market_cap=true';
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);

    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var hits = 0;
        Object.keys(data).forEach(function (id) {
          var row = data[id];
          if (!row || !row.usd) return;
          var tok = window.UNIVERSE.tokens.filter(function (t) { return t.id === id; })[0];
          if (!tok) return;
          tok.price = row.usd;
          tok.displayPrice = row.usd >= 1 ? '$' + row.usd.toFixed(2) : '$' + row.usd.toPrecision(4);
          if (row.usd_market_cap) tok.mcap = row.usd_market_cap;
          hits++;
        });
        if (!hits) throw new Error('empty payload');
        window.MODEL.reset();
        state.mode = 'live'; state.lastSync = new Date(); state.error = null;
        notify();
        return state;
      })
      .catch(function (e) {
        state.mode = 'model';
        state.error = e && e.name === 'AbortError' ? 'timeout' : (e.message || 'unreachable');
        notify();
        return state;
      })
      .then(function (s) { clearTimeout(timer); return s; });
  }

  window.LIVE = {
    state: state,
    refresh: refresh,
    onChange: function (f) { listeners.push(f); },
    setMode: setMode
  };
})();
