/* ============================================================
   UNLOCKS — sourced vesting schedule feed
   ------------------------------------------------------------
   The deploy build writes data/unlocks.json from one provider
   (Tokenomist / CryptoRank / DefiLlama — key held in CI, never
   in the browser) and/or from the hand-maintained overlay
   data/unlocks.curated.json. This module loads that snapshot
   once and answers "what is scheduled for this symbol?".

   Three states, each labelled in the UI:
     live    – a provider answered during the build
     curated – real dates entered by hand (no subscription)
     model   – deterministic analytical schedule

   Nothing is presented as sourced without a provider response or
   an explicit curated entry behind it.
   ============================================================ */
(function () {
  'use strict';

  var URL_ = 'data/unlocks.json';
  var DAY = 86400000;
  var snapshot = null;
  var state = {
    mode: 'model',
    provider: null,
    providerId: null,
    generatedAt: null,
    reason: 'loading',
    resolved: [],
    curated: [],
    missing: [],
    sources: {}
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
        provider: (snapshot && snapshot.provider) || null,
        providerId: (snapshot && snapshot.providerId) || null,
        generatedAt: (snapshot && snapshot.generatedAt) || null,
        reason: (snapshot && snapshot.reason) || 'empty-snapshot',
        resolved: [],
        curated: [],
        missing: [],
        sources: {}
      };
    } else {
      var mode = snapshot.mode === 'live' ? 'live' : snapshot.mode === 'curated' ? 'curated' : 'model';
      var resolved = snapshot.resolved || Object.keys(snapshot.tokens);
      var curated = snapshot.curated || [];
      if (mode === 'model') { resolved = []; }
      var sources = {};
      var fallback = mode === 'curated' ? 'curated' : 'provider';
      Object.keys(snapshot.tokens).forEach(function (sym) {
        var entry = snapshot.tokens[sym] || {};
        sources[sym] = entry.none ? 'none'
          : entry.src === 'curated' ? 'curated'
            : entry.src === 'provider' ? 'provider'
              : fallback;
      });
      state = {
        mode: mode,
        provider: snapshot.provider || null,
        providerId: snapshot.providerId || null,
        generatedAt: snapshot.generatedAt || null,
        reason: snapshot.reason || null,
        resolved: resolved,
        curated: curated,
        missing: snapshot.missing || [],
        sources: mode === 'model' ? {} : sources
      };
    }
    loaded = true;
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
    return state;
  }

  /* the build stamps <meta name="build"> — asking for a versioned URL means a
     CDN or service worker can never hand back last deploy's snapshot */
  function url() {
    var meta = document.querySelector('meta[name="build"]');
    var v = meta && meta.getAttribute('content');
    return v ? URL_ + '?v=' + v : URL_;
  }

  function load(cb) {
    if (loaded) { if (cb) cb(state); return Promise.resolve(state); }
    if (cb) listeners.push(cb);
    if (typeof fetch !== 'function') return Promise.resolve(apply(null));
    return fetch(url(), { cache: 'no-cache', headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(apply)
      .catch(function () { return apply(null); });
  }

  /* → [{ day, date, pct, tokens, type, src }] or null when unmapped */
  function events(sym) {
    if (!snapshot || state.mode === 'model') return null;
    var entry = snapshot.tokens[String(sym).toUpperCase()];
    if (!entry || !entry.events || !entry.events.length) return entry && entry.none ? [] : null;
    return entry.events.map(function (e) {
      return {
        day: typeof e.d === 'number' ? e.d : dayOf(e.date),
        pct: e.pct,
        tokens: e.tokens,
        type: e.type || 'ecosystem',
        src: entry.src || state.mode
      };
    });
  }

  function has(sym) {
    return !!(snapshot && state.mode !== 'model' && snapshot.tokens[String(sym).toUpperCase()]);
  }

  /* per-asset provenance: 'provider' | 'curated' | 'none' | undefined */
  function srcOf(sym) {
    return state.sources[String(sym).toUpperCase()];
  }

  function info() {
    return {
      mode: state.mode,
      provider: state.provider,
      providerId: state.providerId,
      generatedAt: state.generatedAt,
      reason: state.reason,
      resolved: state.resolved.slice(),
      curated: state.curated.slice(),
      missing: state.missing.slice(),
      sources: state.sources, 
      count: state.resolved.length + state.curated.filter(function (s) {
        return state.resolved.indexOf(s) < 0;
      }).length
    };
  }

  /* one source of truth for the provenance label, so the card, the
     screener and the drawer can never disagree. Pass the assets on
     screen and the label describes exactly those. */
  function baseLabel(kind, i) {
    var tr = function (k, v) {
      return (window.I18N && window.I18N.t) ? window.I18N.t(k, v) : k;
    };
    if (kind === 'live') {
      var name = i.provider || tr('unlock.src.providerGeneric');
      return { mode: 'live', cls: 'is-live', text: tr('unlock.src.live', { p: name }), tip: tr('unlock.src.liveTip', { p: name, d: (i.generatedAt || '').slice(0, 10) || '—' }) };
    }
    if (kind === 'curated') {
      return { mode: 'curated', cls: 'is-curated', text: tr('unlock.src.curated'), tip: tr('unlock.src.curatedTip', { d: (i.generatedAt || '').slice(0, 10) || '—' }) };
    }
    if (kind === 'mixed') {
      return { mode: 'mixed', cls: 'is-mixed', text: tr('unlock.src.mixed'), tip: tr('unlock.src.mixedTip', {
        p: (i._kinds && i._kinds.provider) || 0,
        c: (i._kinds && i._kinds.curated) || 0,
        n: (i._kinds && i._kinds.none) || 0,
        b: i._modelled || 0
      }) };
    }
    return { mode: 'model', cls: 'is-model', text: tr('unlock.src.model'), tip: tr('unlock.src.modelTip') };
  }

  function label(syms) {
    var i = info();
    var tr = function (k, v) {
      return (window.I18N && window.I18N.t) ? window.I18N.t(k, v) : k;
    };
    if (!syms || !syms.length || i.mode === 'model') return baseLabel('model', i);

    var kinds = {}, sourced = 0, modelled = 0;
    syms.forEach(function (sym) {
      var k = srcOf(sym);
      if (k === 'provider' || k === 'curated' || k === 'none') { sourced++; kinds[k] = (kinds[k] || 0) + 1; }
      else modelled++;
    });
    if (!sourced) return baseLabel('model', i);
    if (modelled) {
      i._kinds = kinds; i._modelled = modelled;
      return baseLabel('mixed', i);
    }
    if (kinds.provider && Object.keys(kinds).length === 1) return baseLabel('live', i);
    if ((kinds.curated || kinds.none) && !kinds.provider) return baseLabel('curated', i);
    i._kinds = kinds; i._modelled = 0;
    return baseLabel('mixed', i);
  }

  window.UNLOCKS = {
    load: load,
    events: events,
    has: has,
    info: info,
    label: label,
    src: srcOf,
    onChange: function (fn) { listeners.push(fn); },
    /* test seam — feed a snapshot without a network round-trip */
    _apply: function (snap) { return apply(snap); }
  };
})();
