/* ============================================================
   LIVE — public API layer with a local snapshot cache
   ------------------------------------------------------------
   Prices are pulled from public provider endpoints in the
   browser. Every successful pull is written to a versioned
   snapshot in localStorage so a re-open paints instantly and
   does not hit the network until the snapshot is stale.
   ============================================================ */
(function () {
  'use strict';

  var ENDPOINT = 'https://api.coingecko.com/api/v3/simple/price';
  var CACHE_KEY = 'cci.market.snapshot.v1';
  var TTL_MS = 10 * 60 * 1000;        /* 10 minutes */
  var DEBOUNCE_MS = 700;

  var state = {
    mode: 'model',        /* live | snapshot | model */
    lastSync: null,       /* timestamp of the data on screen */
    error: null,
    attempts: 0,
    cachedIds: [],
    source: 'CoinGecko',
    bytes: 0
  };
  var listeners = [];
  var pendingTimer = null;

  /* ---------- storage (localStorage, memory fallback) ---------- */
  function memoryStore() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }
  var store = (function () {
    try {
      var ls = window.localStorage;
      ls.setItem('__cci_probe__', '1');
      ls.removeItem('__cci_probe__');
      return ls;
    } catch (e) {
      return memoryStore();
    }
  })();

  function notify() {
    var snapshot = listeners.slice();
    for (var i = 0; i < snapshot.length; i++) {
      try { snapshot[i](state); } catch (e) { /* listener must not break the layer */ }
    }
  }

  /* ---------- snapshot ---------- */
  function readSnapshot() {
    try {
      var raw = store.getItem(CACHE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || o.v !== 1 || typeof o.ts !== 'number' || !o.prices) return null;
      state.bytes = raw.length;
      return o;
    } catch (e) {
      return null;
    }
  }

  function writeSnapshot(payload) {
    try {
      var raw = JSON.stringify(payload);
      store.setItem(CACHE_KEY, raw);
      state.bytes = raw.length;
      return true;
    } catch (e) {
      state.error = 'snapshot write failed (' + (e && e.name || 'error') + ')';
      return false;
    }
  }

  function ageMs() {
    return state.lastSync ? Date.now() - state.lastSync.getTime() : null;
  }

  function ageLabel(ms) {
    if (ms === null || ms === undefined) return '—';
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + 's';
    var m = Math.round(s / 60);
    if (m < 60) return m + 'm';
    var h = Math.round(m / 60);
    if (h < 48) return h + 'h';
    return Math.round(h / 24) + 'd';
  }

  /* ---------- apply ---------- */
  function applyPrices(prices) {
    var hits = 0;
    Object.keys(prices).forEach(function (id) {
      var row = prices[id];
      if (!row || !row.usd) return;
      var tok = null;
      for (var i = 0; i < window.UNIVERSE.tokens.length; i++) {
        if (window.UNIVERSE.tokens[i].id === id) { tok = window.UNIVERSE.tokens[i]; break; }
      }
      if (!tok) return;
      tok.price = row.usd;
      tok.displayPrice = row.usd >= 1 ? '$' + row.usd.toFixed(2) : '$' + row.usd.toPrecision(4);
      if (row.mcap) tok.mcap = row.mcap;
      if (typeof row.chg === 'number') tok.chg24 = row.chg;
      hits++;
    });
    if (hits) window.MODEL.reset();
    return hits;
  }

  /* paint from cache before the first render */
  function hydrate() {
    var snap = readSnapshot();
    if (!snap) return false;
    var hits = applyPrices(snap.prices);
    if (!hits) return false;
    state.mode = 'snapshot';
    state.lastSync = new Date(snap.ts);
    state.cachedIds = Object.keys(snap.prices);
    state.source = snap.source || 'CoinGecko';
    notify();
    return true;
  }

  function covers(ids) {
    if (!state.cachedIds.length) return false;
    for (var i = 0; i < ids.length; i++) {
      if (state.cachedIds.indexOf(ids[i]) === -1) return false;
    }
    return true;
  }

  function resolveIds(syms) {
    var out = [];
    (syms || []).forEach(function (s) {
      var t = window.UNIVERSE.get(s);
      if (t && out.indexOf(t.id) === -1) out.push(t.id);
    });
    return out;
  }

  /* ---------- network ---------- */
  function pull(ids) {
    var url = ENDPOINT + '?ids=' + encodeURIComponent(ids.join(',')) +
      '&vs_currencies=usd&include_24hr_vol=true&include_market_cap=true&include_24hr_change=true';

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);

    state.attempts++;
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var prices = {}, hits = 0;
        Object.keys(data).forEach(function (id) {
          var row = data[id];
          if (!row || !row.usd) return;
          prices[id] = {
            usd: row.usd,
            mcap: row.usd_market_cap || null,
            chg: typeof row.usd_24h_change === 'number' ? row.usd_24h_change : null
          };
          hits++;
        });
        if (!hits) throw new Error('empty payload');

        var snap = { v: 1, ts: Date.now(), source: 'CoinGecko', prices: prices };
        writeSnapshot(snap);
        applyPrices(prices);

        state.mode = 'live';
        state.lastSync = new Date(snap.ts);
        state.cachedIds = Object.keys(prices);
        state.error = null;
        notify();
        return state;
      })
      .catch(function (e) {
        state.error = (e && e.name === 'AbortError') ? 'timeout' : (e && e.message || 'unreachable');
        /* keep showing cached values when we have them */
        state.mode = state.cachedIds.length ? 'snapshot' : 'model';
        notify();
        return state;
      })
      .then(function (s) { clearTimeout(timer); return s; });
  }

  /* ---------- public ---------- */
  function sync(syms, opts) {
    opts = opts || {};
    var ids = resolveIds(syms && syms.length ? syms : state.cachedIds.map(function (id) {
      var t = null;
      window.UNIVERSE.tokens.forEach(function (k) { if (k.id === id) t = k.sym; });
      return t;
    }).filter(Boolean));
    if (!ids.length) return Promise.resolve(state);

    var age = ageMs();
    var fresh = age !== null && age < TTL_MS && covers(ids);
    if (fresh && !opts.force) return Promise.resolve(state);   /* cache hit → no request */

    if (typeof fetch !== 'function') {
      state.error = 'fetch unavailable';
      state.mode = state.cachedIds.length ? 'snapshot' : 'model';
      notify();
      return Promise.resolve(state);
    }
    return pull(ids);
  }

  function schedule(syms) {
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(function () { pendingTimer = null; sync(syms); }, DEBOUNCE_MS);
  }

  function info() {
    return {
      mode: state.mode,
      ageMs: ageMs(),
      age: ageLabel(ageMs()),
      ts: state.lastSync,
      count: state.cachedIds.length,
      bytes: state.bytes,
      ttlMin: Math.round(TTL_MS / 60000),
      key: CACHE_KEY,
      source: state.source,
      error: state.error
    };
  }

  window.LIVE = {
    state: state,
    hydrate: hydrate,
    sync: sync,
    schedule: schedule,
    info: info,
    ageLabel: ageLabel,
    onChange: function (f) { listeners.push(f); },
    /* test seam: swap the storage adapter and reset derived state */
    _storage: function (stub) {
      if (stub) store = stub;
      state.cachedIds = [];
      state.lastSync = null;
      state.mode = 'model';
      state.bytes = 0;
      return store;
    },
    _key: CACHE_KEY,
    _ttl: TTL_MS
  };
})();
