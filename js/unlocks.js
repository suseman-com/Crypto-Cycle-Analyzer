/* ============================================================
   UNLOCKS — live vesting schedule feed
   ------------------------------------------------------------
   The deploy build writes data/unlocks.json from a provider
   (DefiLlama Emissions, API key held in CI — never in the
   browser). This module loads that snapshot once and answers
   "what is scheduled for this symbol?".

   If the snapshot is missing, empty or says mode:"model", the
   app keeps its modelled schedule and every unlock surface is
   labelled MODELLED. Nothing is presented as live without a
   provider response behind it.
   ============================================================ */
(function () {
  'use strict';

  var URL_ = 'data/unlocks.json';
  var DAY = 86400000;
  var snapshot = null;
  var state = {
    mode: 'model',
    provider: null,
    generatedAt: null,
    reason: 'loading',
    resolved: [],
    missing: []
  };
  var listeners = [];
  var loaded = false;

  function dayOf(iso) {
    var p = String(iso).split('-');
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(1970, 0, 1)) / DAY);
  }

  function apply(snap) {
    snapshot = snap && typeof snap === 'object' ? snap : null;
    if (!snapshot || !snapshot.tokens || !Object.keys(snapshot.tokens).length) {
      state = {
        mode: 'model',
        provider: (snapshot && snapshot.provider) || 'DefiLlama Emissions',
        generatedAt: (snapshot && snapshot.generatedAt) || null,
        reason: (snapshot && snapshot.reason) || 'empty-snapshot',
        resolved: [],
        missing: []
      };
    } else {
      state = {
        mode: snapshot.mode === 'live' ? 'live' : 'model',
        provider: snapshot.provider || 'DefiLlama Emissions',
        generatedAt: snapshot.generatedAt || null,
        reason: snapshot.reason || null,
        resolved: snapshot.resolved || Object.keys(snapshot.tokens),
        missing: snapshot.missing || []
      };
    }
    loaded = true;
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
    return state;
  }

  function load(cb) {
    if (loaded) { if (cb) cb(state); return Promise.resolve(state); }
    if (cb) listeners.push(cb);
    if (typeof fetch !== 'function') return Promise.resolve(apply(null));
    return fetch(URL_, { cache: 'no-cache', headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(apply)
      .catch(function () { return apply(null); });
  }

  /* → [{ day, date, pct, tokens, type }] or null when unmapped */
  function events(sym) {
    if (!snapshot || state.mode !== 'live') return null;
    var entry = snapshot.tokens[String(sym).toUpperCase()];
    if (!entry || !entry.events || !entry.events.length) return null;
    return entry.events.map(function (e) {
      return {
        day: typeof e.d === 'number' ? e.d : dayOf(e.date),
        pct: e.pct,
        tokens: e.tokens,
        type: e.type || 'ecosystem'
      };
    });
  }

  function has(sym) {
    return !!(snapshot && state.mode === 'live' && snapshot.tokens[String(sym).toUpperCase()]);
  }

  function info() {
    return {
      mode: state.mode, provider: state.provider, generatedAt: state.generatedAt,
      reason: state.reason, resolved: state.resolved.slice(), missing: state.missing.slice(),
      count: state.resolved.length
    };
  }

  window.UNLOCKS = {
    load: load,
    events: events,
    has: has,
    info: info,
    onChange: function (fn) { listeners.push(fn); },
    /* test seam — feed a snapshot without a network round-trip */
    _apply: function (snap) { return apply(snap); }
  };
})();
