/* ============================================================
   APP — state, rendering, interaction
   ============================================================ */
(function () {
  'use strict';

  var t = function (k, v) { return window.I18N.t(k, v); };
  var U = window.UNIVERSE, M = window.MODEL, C = window.CHARTS;
  var lang = function () { return window.I18N.lang; };
  /* the deploy stamps index.html with <meta name="build"> — surfaced in the
     drawer so you can tell which release the browser actually has */
  var BUILD = (function () {
    var m = document.querySelector('meta[name="build"]');
    return m && m.getAttribute('content') ? m.getAttribute('content') : 'dev';
  })();
  var PALETTE = ['#5AA9FF', '#3BE58B', '#FFB020', '#C084FC', '#FF6B9D', '#2DD4BF', '#FF8A5B', '#E8C766'];
  /* colour follows selection order so simultaneous series never collide */
  function tcolor(tk) {
    var i = state.tokens.indexOf(tk.sym);
    return i > -1 ? PALETTE[i % PALETTE.length] : tk.color;
  }

  var state = {
    tokens: [],
    capital: 100000,
    horizon: '12',
    risk: 'moderate',
    range: 'FULL',
    log: true,
    cycleView: 'all',
    sim: 'current',
    hidden: {},
    search: '',
    activeIdx: -1,
    open: false
  };

  /* ============================================================
     helpers
     ============================================================ */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  /* ------------------------------------------------------------
     column layout — each decision column can collapse to a rail
     or expand to a full-viewport focus mode
     ------------------------------------------------------------ */
  var LAYOUT_KEY = 'cci.layout.v1';
  var COLS = [
    { id: 'colLeft',   key: 'left',   ratio: 1,    n: '01', title: 'col.left' },
    { id: 'colCenter', key: 'center', ratio: 1.06, n: '02', title: 'col.center' },
    { id: 'colRight',  key: 'right',  ratio: .96,  n: '03', title: 'col.right' }
  ];
  var layout = { collapsed: {}, focus: null };
  var CI = {
    expand: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M6.1 2.4H2.4v3.7M9.9 13.6h3.7V9.9M13.6 6.1V2.4H9.9M2.4 9.9v3.7h3.7"/></svg>',
    restore: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M2.4 6.1h3.7V2.4M13.6 9.9H9.9v3.7M9.9 2.4v3.7h3.7M6.1 13.6V9.9H2.4"/></svg>',
    fold: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.3 8 2.7l4 3.6M4 9.7l4 3.6 4-3.6"/></svg>',
    unfold: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2.7 8 6.3l4-3.6M4 13.3 8 9.7l4 3.6"/></svg>'
  };
  function attr(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
  function colBody(id) {
    var col = document.getElementById(id);
    if (!col) return document.createElement('div');
    var body = col.querySelector('.col-body');
    if (!body) {
      body = document.createElement('div');
      body.className = 'col-body';
      col.appendChild(body);
    }
    return body;
  }
  function loadLayout() {
    try {
      var raw = window.localStorage.getItem(LAYOUT_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && d.collapsed) {
        COLS.forEach(function (c) { if (d.collapsed[c.key]) layout.collapsed[c.key] = true; });
      }
    } catch (err) { /* storage blocked or corrupt — default layout is fine */ }
  }
  function saveLayout() {
    try {
      window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ v: 1, collapsed: layout.collapsed }));
    } catch (err) { /* ignore */ }
  }
  function applyLayout() {
    var grid = document.getElementById('deck');
    COLS.forEach(function (c, i) {
      var col = document.getElementById(c.id);
      if (!col) return;
      var isCol = !!layout.collapsed[c.key];
      col.classList.toggle('is-collapsed', isCol);
      col.classList.toggle('is-focus', layout.focus === c.key);
      col.setAttribute('data-col', c.key);
      /* the track width lives on the grid, so the custom property must too */
      if (grid) {
        if (isCol) grid.style.setProperty('--c' + (i + 1), '58px');
        else grid.style.removeProperty('--c' + (i + 1));
      }
    });
    document.body.classList.toggle('is-focusing', !!layout.focus);
  }
  function buildColHeads() {
    COLS.forEach(function (c) {
      var col = document.getElementById(c.id);
      if (!col) return;
      var head = col.querySelector('.col-head');
      if (!head) {
        head = document.createElement('div');
        head.className = 'col-head';
        col.insertBefore(head, col.firstChild);
      }
      var isCol = !!layout.collapsed[c.key];
      var focused = layout.focus === c.key;
      var lbl = function (k) { return attr(t(k)); };
      head.innerHTML =
        '<span class="col-idx" aria-hidden="true">' + c.n + '</span>' +
        '<h2 class="col-title" title="' + attr(t(c.title)) + '">' + t(c.title) + '</h2>' +
        '<div class="col-tools">' +
          (focused ? '' :
            '<button type="button" class="col-btn" data-colact="collapse" data-col="' + c.key + '"' +
            ' aria-expanded="' + (!isCol) + '" aria-label="' + lbl(isCol ? 'col.unfold' : 'col.fold') + '"' +
            ' title="' + lbl(isCol ? 'col.unfold' : 'col.fold') + '">' + (isCol ? CI.unfold : CI.fold) + '</button>') +
          '<button type="button" class="col-btn' + (focused ? ' col-btn-text' : '') + '" data-colact="focus" data-col="' + c.key + '"' +
          ' aria-pressed="' + focused + '" aria-label="' + lbl(focused ? 'col.restore' : 'col.expand') + '"' +
          ' title="' + lbl(focused ? 'col.restore' : 'col.expand') + '">' + (focused ? CI.restore + '<span>' + t('col.back') + '</span>' : CI.expand) + '</button>' +
        '</div>';
    });
    applyLayout();
  }
  function toggleCol(act, key) {
    if (act === 'focus') {
      layout.focus = layout.focus === key ? null : key;
    } else if (act === 'collapse') {
      if (layout.collapsed[key]) delete layout.collapsed[key];
      else layout.collapsed[key] = true;
      if (layout.focus === key && layout.collapsed[key]) layout.focus = null;
      saveLayout();
    } else if (act === 'unfocus') {
      layout.focus = null;
    }
    applyLayout();
    render();
  }
  function cw(colId) {
    var el = document.getElementById(colId);
    var w = el ? el.clientWidth : 0;
    if (!w || w < 60) w = 460;
    return Math.max(300, w - 30);
  }
  function pick(list) { return list.filter(function (s) { return state.tokens.indexOf(s) > -1; }); }
  function toks() { return state.tokens.map(function (s) { return U.get(s); }).filter(Boolean); }
  function signCls(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : 'neutral'; }
  function tokCell(t, sub) {
    return '<div class="tk-cell"><span class="tk-dot" style="background:' + tcolor(t) + '"></span>' +
      '<div><div class="tk-sym">' + t.sym + '</div>' +
      (sub ? '<div class="tk-nm">' + (lang() === 'th' ? t.nameTh : t.name) + '</div>' : '') + '</div></div>';
  }
  function pill(txt, cls) { return '<span class="pill ' + cls + '">' + txt + '</span>'; }
  function levelPill(level) {
    var cls = level === 'low' ? 'g' : level === 'medium' ? 'a' : 'r';
    return '<span class="pill ' + cls + '">' + t('c.' + (level === 'medium' ? 'medium' : level)) + '</span>';
  }
  function cardHead(titleKey, sub, tools, dot) {
    return '<div class="card-head"><div class="card-title"><span class="dot ' + (dot || '') + '"></span>' +
      '<div><h2>' + t(titleKey) + '</h2>' + (sub ? '<div class="card-sub" title="' + String(sub).replace(/"/g, '&quot;') + '">' + sub + '</div>' : '') + '</div></div>' +
      '<div class="card-tools">' + (tools || '') + '</div></div>';
  }
  var ICON = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M16 16l5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10" width="15" height="10" rx="2.5" stroke="currentColor" stroke-width="1.7" fill="none"/><path d="M8 10V7a4 4 0 018 0v3" stroke="currentColor" stroke-width="1.7" fill="none"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M7 15l4-5 3 3 5-7" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function emptyCard(col, steps) {
    var key = 'empty.' + col;
    var s = '<div class="card empty-fill"><div class="empty">' +
      '<div class="empty-ico">' + ICON[col === 'left' ? 'chart' : col === 'center' ? 'shield' : 'lock'] + '</div>' +
      '<h3>' + t(key + '.title') + '</h3><p>' + t(key + '.body') + '</p>';
    if (steps) {
      s += '<div class="empty-steps">';
      [1, 2, 3].forEach(function (i) {
        s += '<div class="empty-step"><b>' + i + '</b><span>' + t(key + '.s' + i) + '</span></div>';
      });
      s += '</div>';
      s += '<div class="empty-sectors"><span class="empty-sectors-k">' + t('empty.browse') + '</span><div class="sector-pills">' +
        ['L1', 'L2', 'DeFi', 'Oracle', 'AI', 'Infra', 'Meme'].map(function (c) {
          return '<button data-cat="' + c + '">' + c + '</button>';
        }).join('') + '</div></div>' +
        '<button class="empty-cta" data-act="focus">' + ICON.search + t('empty.cta', { n: U.tokens.length }) + '</button>';
    } else {
      s += '<div class="empty-steps">';
      [1, 2, 3].forEach(function (i) {
        s += '<div class="empty-step"><b>' + i + '</b><span>' + t(key + '.s' + i) + '</span></div>';
      });
      s += '</div>';
    }
    return s + '</div></div>';
  }

  /* ============================================================
     SEARCH
     ============================================================ */
  function filtered() {
    var q = state.search.trim().toLowerCase();
    var list = U.tokens.filter(function (tk) {
      if (!q) return true;
      return tk.sym.toLowerCase().indexOf(q) > -1 ||
        tk.name.toLowerCase().indexOf(q) > -1 ||
        tk.nameTh.indexOf(q) > -1 ||
        tk.cat.toLowerCase().indexOf(q) > -1;
    });
    return list;
  }
  function renderDrop() {
    var drop = $('#searchDrop');
    if (!state.open) { drop.hidden = true; return; }
    var list = filtered();
    var groups = {};
    list.forEach(function (tk) {
      var g = tk.cat;
      (groups[g] = groups[g] || []).push(tk);
    });
    var order = ['L1', 'L2', 'DeFi', 'Oracle', 'AI', 'Infra', 'Meme'];
    var html = '', flat = [];
    order.forEach(function (g) {
      if (!groups[g]) return;
      html += '<div class="dd-group">' + g + ' · ' + groups[g].length + '</div>';
      groups[g].forEach(function (tk) {
        var sel = state.tokens.indexOf(tk.sym) > -1;
        var idx = flat.length; flat.push(tk.sym);
        html += '<button class="dd-item' + (sel ? ' active' : '') + (idx === state.activeIdx ? ' active' : '') + '" data-add="' + tk.sym + '"' + (sel ? ' disabled' : '') + '>' +
          '<span class="dd-sym" style="color:' + (sel ? tk.color : 'inherit') + '">' + tk.sym + '</span>' +
          '<span class="dd-name">' + (lang() === 'th' ? tk.nameTh : tk.name) + '</span>' +
          '<span class="dd-cat">' + tk.cat + '</span>' +
          (sel ? '<span class="dd-check">✓</span>' : '') + '</button>';
      });
    });
    if (!list.length) html = '<div class="dd-empty">' + t('ctrl.noResults') + '</div>';
    html += '<div class="dd-hint">' + ICON.search + ' ' + t('ctrl.kbdHint') + '</div>';
    drop.innerHTML = html;
    drop.hidden = false;
    state._flat = flat;
  }

  function addToken(sym) {
    if (state.tokens.indexOf(sym) > -1) return;
    if (state.tokens.length >= 8) {
      state.tokens.shift();
    }
    state.tokens.push(sym);
    haptic(10);
    state.search = '';
    var inp = $('#tokenSearch'); if (inp) inp.value = '';
    renderChips();
    render();
    renderDrop();
    window.LIVE.schedule(state.tokens);
  }
  function removeToken(sym) {
    state.tokens = state.tokens.filter(function (s) { return s !== sym; });
    renderChips();
    render();
    renderDrop();
  }
  function renderChips() {
    var box = $('#chips');
    if (!state.tokens.length) {
      box.innerHTML = '<span class="chips-empty">' + t('ctrl.chipsEmpty') + '</span>';
      return;
    }
    box.innerHTML = state.tokens.map(function (s) {
      var tk = U.get(s);
      return '<span class="chip"><span class="chip-dot" style="background:' + tcolor(tk) + '"></span>' + tk.sym +
        '<button class="chip-x" data-rm="' + s + '" aria-label="remove">×</button></span>';
    }).join('');
  }

  /* ============================================================
     MOBILE SHELL — single-column flow, thumb-first navigation
     ============================================================ */
  var uiMode = 'desktop';
  var mobileTab = 'left';
  var TAB_ORDER = ['left', 'center', 'right'];

  var forceUI = null;   /* test / preview seam */
  function mobileUIWanted() {
    if (forceUI !== null) return forceUI;
    var w = window.innerWidth || 0;
    return handheld() || w < 760;
  }
  function navButtons() {
    return Array.prototype.slice.call(document.querySelectorAll('#mbNav [data-tab]'));
  }
  function paintTabs() {
    var setupActive = !document.getElementById('mbSheet').hidden;
    navButtons().forEach(function (b) {
      var tab = b.getAttribute('data-tab');
      var on = setupActive ? tab === 'setup' : tab === mobileTab;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    COLS.forEach(function (c) {
      var col = document.getElementById(c.id);
      if (col) col.classList.toggle('is-active', c.key === mobileTab && !setupActive);
    });
  }
  function setTab(tab, silent) {
    if (tab === 'setup') { openSheet(); return; }
    if (tab === 'screener') {
      mobileTab = 'screener';
      haptic(8);
      paintTabs();
      if (window.SCREENER) window.SCREENER.open();
      return;
    }
    if (window.SCREENER && window.SCREENER.isOpen()) window.SCREENER.close();
    if (TAB_ORDER.indexOf(tab) === -1) tab = 'left';
    mobileTab = tab;
    haptic(8);
    paintTabs();
    if (!silent && uiMode === 'mobile') {
      render();
      var deck = document.getElementById('deck');
      if (deck && deck.scrollIntoView) {
        try { deck.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { deck.scrollIntoView(); }
      }
    }
  }
  function openSheet() {
    var sheet = document.getElementById('mbSheet');
    var scrim = document.getElementById('mbSheetScrim');
    if (!sheet) return;
    haptic(8);
    sheet.hidden = false;
    if (scrim) scrim.hidden = false;
    document.body.classList.add('sheet-open');
    paintTabs();
    renderDrop();
  }
  function closeSheet() {
    var sheet = document.getElementById('mbSheet');
    var scrim = document.getElementById('mbSheetScrim');
    if (sheet) sheet.hidden = true;
    if (scrim) scrim.hidden = true;
    document.body.classList.remove('sheet-open');
    if (uiMode === 'mobile') paintTabs();
  }
  function applyUIMode() {
    var mode = mobileUIWanted() ? 'mobile' : 'desktop';
    var changed = mode !== uiMode;
    uiMode = mode;
    document.documentElement.setAttribute('data-ui', mode);
    var controls = document.getElementById('controlsBar');
    var sheetBody = document.getElementById('mbSheetBody');
    var deck = document.getElementById('deck');
    var langSwitch = document.getElementById('langSwitch');
    var topRight = document.querySelector('.topbar-right');
    if (mode === 'mobile') {
      if (controls && sheetBody && controls.parentNode !== sheetBody) sheetBody.appendChild(controls);
      if (langSwitch && sheetBody && !langSwitch.closest('.mbsheet')) {
        var row = document.createElement('div');
        row.className = 'sheet-lang';
        row.id = 'sheetLangRow';
        row.innerHTML = '<span class="sl-k">' + t('mb.lang') + '</span>';
        sheetBody.insertBefore(row, sheetBody.firstChild);
        row.appendChild(langSwitch);
      }
      paintTabs();
      if (changed) render();
    } else {
      if (controls && deck && controls.parentNode !== deck.parentNode) deck.parentNode.insertBefore(controls, deck.previousElementSibling || deck);
      var lr = document.getElementById('sheetLangRow');
      var ls = document.getElementById('langSwitch');
      if (lr && ls && topRight) {
        topRight.insertBefore(ls, document.getElementById('methodBtn'));
        lr.parentNode.removeChild(lr);
      }
      closeSheet();
      COLS.forEach(function (c) {
        var col = document.getElementById(c.id);
        if (col) col.classList.remove('is-active');
      });
      if (changed) render();
    }
  }

  /* ============================================================
     MOBILE NOTICE — push phones toward desktop mode
     ------------------------------------------------------------
     A handheld is decided by physical screen size + pointer type,
     never by innerWidth: the 1180px layout widens the layout
     viewport, so innerWidth lies on phones. When the notice is
     pending, <html data-mb-boot> hides the app before first paint
     so the card renders at true device width.
     ============================================================ */
  var MOBILE_KEY = 'cci.mobile.notice.v1';
  var MOBILE_QUIET_DAYS = 30;
  var bootNotice = document.documentElement.hasAttribute('data-mb-boot');

  function handheld() {
    var ua = /Android|iPhone|iPod|iPad|Mobile|Silk|Opera Mini/i.test(navigator.userAgent || '');
    var mq = function (q) { try { return !!(window.matchMedia && window.matchMedia(q).matches); } catch (e) { return false; } };
    var coarse = mq('(pointer: coarse)'), noHover = mq('(hover: none)');
    var sw = Math.min((window.screen && window.screen.width) || 0, (window.screen && window.screen.height) || 0);
    var w = window.innerWidth || 0;
    if (coarse && noHover && (sw < 900 || w < 900)) return true;
    if (ua && sw > 0 && sw < 1000) return true;
    if (!coarse && w > 0 && w < 720) return true;
    return false;
  }
  function mobileDismissedRecently() {
    try {
      var raw = window.localStorage.getItem(MOBILE_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d || typeof d.ts !== 'number') return false;
      return Date.now() - d.ts < MOBILE_QUIET_DAYS * 24 * 3600 * 1000;
    } catch (e) { return false; }
  }
  function rememberMobileDismiss() {
    try { window.localStorage.setItem(MOBILE_KEY, JSON.stringify({ v: 1, ts: Date.now() })); } catch (e) { /* ignore */ }
  }
  function mobileOpen() {
    var ov = document.getElementById('mbOverlay');
    return !!ov && ov.classList.contains('is-open');
  }
  function showMobileNotice() {
    var ov = document.getElementById('mbOverlay');
    if (!ov) return;
    document.documentElement.setAttribute('data-mb-boot', '1');
    ov.classList.add('is-open');
    var pill = document.getElementById('mbReopen');
    if (pill) pill.hidden = true;
    var btn = document.getElementById('mbGo');
    if (btn && btn.focus) { try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); } }
  }
  function hideMobileNotice(remember) {
    var ov = document.getElementById('mbOverlay');
    if (ov) ov.classList.remove('is-open');
    document.documentElement.removeAttribute('data-mb-boot');
    if (remember) rememberMobileDismiss();
    syncMobileChrome();
    /* no reload needed any more: the dashboard has a real mobile layout, so the
       1180px desktop canvas never has to be scaled down to the device */
    bootNotice = false;
    applyUIMode();
    if (uiMode === 'mobile') render();
  }
  /* the floating "desktop mode" pill only exists for handhelds that dismissed it */
  function syncMobileChrome() {
    var pill = document.getElementById('mbReopen');
    var hand = handheld();
    if (pill) pill.hidden = !hand || mobileOpen();
    if (!hand && mobileOpen()) hideMobileNotice(false);
  }
  function bootMobileNotice() {
    var hand = handheld();
    if (hand && !mobileDismissedRecently()) showMobileNotice();
    else if (mobileOpen()) hideMobileNotice(false);
    syncMobileChrome();
  }

  /* ============================================================
     NATIVE FEEL — haptics, toast, share, install, URL state
     ============================================================ */
  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 10); } catch (e) { /* unsupported */ }
  }
  var toastTimer = null;
  function toast(msg, ms) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('on');
      setTimeout(function () { el.hidden = true; }, 220);
    }, ms || 2400);
  }

  /* ---------- shareable state in the URL ---------- */
  var lastURL = '';
  function buildURL() {
    var q = [];
    if (state.tokens.length) q.push('t=' + state.tokens.join(','));
    if (Math.round(state.capital) !== 100000) q.push('c=' + Math.round(state.capital));
    if (state.horizon !== '12') q.push('h=' + state.horizon);
    if (state.risk !== 'moderate') q.push('r=' + state.risk);
    if (lang() !== 'en') q.push('l=' + lang());
    if (uiMode === 'mobile' && mobileTab !== 'left') q.push('tab=' + mobileTab);
    if (window.SCREENER && window.SCREENER.isOpen()) {
      var f = window.SCREENER.filters();
      q.push('view=screener');
      if (f.lf !== 50) q.push('lf=' + f.lf);
      if (f.cap !== 'all') q.push('cap=' + f.cap);
      if (f.sort !== 'mcap') q.push('sc=' + f.sort);
    }
    return location.pathname + (q.length ? '?' + q.join('&') : '');
  }
  function syncURL() {
    if (!history.replaceState) return;
    var url = buildURL();
    if (url === lastURL) return;
    lastURL = url;
    try { history.replaceState(null, '', url); } catch (e) { /* ignore */ }
  }
  function applyURL(search) {
    var q;
    try { q = new URLSearchParams(search == null ? location.search : search); } catch (e) { return; }
    var l = q.get('l');
    if (l === 'th' || l === 'en') window.I18N.set(l);
    var t = (q.get('t') || '').split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(function (x) { return !!U.get(x); });
    if (t.length) {
      state.tokens = [];
      t.slice(0, 8).forEach(function (sym) { if (state.tokens.indexOf(sym) === -1) state.tokens.push(sym); });
    }
    var c = parseFloat(q.get('c'));
    if (isFinite(c) && c >= 100) state.capital = Math.round(c);
    var h = (q.get('h') || '').toLowerCase();
    if (['6', '12', '24', '36', 'full'].indexOf(h) > -1) state.horizon = h;
    var r = q.get('r');
    if (r && ['conservative', 'moderate', 'aggressive'].indexOf(r) > -1) state.risk = r;
    var tab = q.get('tab');
    if (tab && TAB_ORDER.indexOf(tab) > -1) mobileTab = tab;
    if (tab === 'screener') bootScreen = true;
    if (q.get('view') === 'screener') bootScreen = true;
    if (window.SCREENER) {
      window.SCREENER.setFilters({
        lf: parseInt(q.get('lf'), 10),
        cap: q.get('cap') || '',
        sort: q.get('sc') || ''
      });
    }
    lastURL = '';   /* force the next sync to normalise */
  }
  function shareLink() {
    syncURL();
    var url = location.origin + location.pathname + (buildURL().split('?')[1] ? '?' + buildURL().split('?')[1] : '');
    var payload = { title: t('share.title'), text: t('share.title'), url: url };
    if (navigator.share) {
      navigator.share(payload).then(function () { haptic(12); }).catch(function () { /* cancelled */ });
      return;
    }
    var done = function () { haptic(14); toast(t('share.copied'), 3200); };
    var legacyCopy = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, url.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    };
    var fallback = function () {
      if (legacyCopy()) done();
      else { toast(t('share.fail')); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(fallback);
      return;
    }
    fallback();
  }

  var bootScreen = false;   /* ?view=screener asked for the screener at boot */

  /* ---------- unlock source badge ---------- */
  function unlockSourceBadge(syms) {
    var lb = window.UNLOCKS && window.UNLOCKS.label ? window.UNLOCKS.label(syms)
      : { cls: 'is-model', text: t('unlock.src.model'), tip: t('unlock.src.modelTip') };
    return '<span class="src-state ' + lb.cls + '" title="' + attr(lb.tip) + '">' +
      '<i class="src-dot"></i>' + lb.text + '</span>';
  }

  /* ---------- install prompt ---------- */
  var installEvent = null;
  function revealInstall() {
    ['installBtn', 'mbInstallBtn'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.hidden = !installEvent;
    });
  }
  function installApp() {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent.userChoice.then(function (res) {
      if (res && res.outcome === 'accepted') toast(t('install.done'));
      installEvent = null;
      revealInstall();
    }).catch(function () { });
  }

  /* ---------- pull to refresh (mobile) ---------- */
  var pull = { y: 0, dy: 0, active: false, armed: false, busy: false };
  var PULL_TRIGGER = 72;
  function ptrEl() { return document.getElementById('ptr'); }
  function ptrSet(dy) {
    var el = ptrEl();
    if (!el) return;
    var p = Math.min(1, dy / PULL_TRIGGER);
    el.classList.add('on');
    el.style.transform = 'translate3d(-50%,' + Math.round(Math.min(dy * 0.6, 86)) + 'px,0)';
    el.style.opacity = String(Math.min(1, 0.25 + p));
    var ring = document.getElementById('ptrRing');
    if (ring) ring.style.transform = 'rotate(' + Math.round(p * 300) + 'deg)';
    var txt = document.getElementById('ptrTxt');
    if (txt) txt.textContent = p >= 1 ? t('ptr.release') : t('ptr.pull');
    pull.armed = p >= 1;
    if (p >= 1 && !pull.hapticDone) { haptic(12); pull.hapticDone = true; }
  }
  function ptrHide() {
    var el = ptrEl();
    if (!el) return;
    el.classList.remove('on');
    el.style.transform = '';
    el.style.opacity = '';
    pull.armed = false;
    pull.hapticDone = false;
  }
  function needleRefresh() {
    var txt = document.getElementById('ptrTxt');
    var el = ptrEl();
    if (!el) return;
    pull.busy = true;
    el.classList.add('on', 'busy');
    el.style.transform = 'translate3d(-50%,64px,0)';
    el.style.opacity = '1';
    if (txt) txt.textContent = t('ptr.loading');
    haptic(18);
    Promise.resolve(window.LIVE.sync(state.tokens, { force: true })).then(function () {
      if (txt) txt.textContent = t('ptr.done');
      setTimeout(function () {
        el.classList.remove('busy');
        ptrHide();
        pull.busy = false;
      }, 550);
    });
  }
  function bindPullToRefresh() {
    document.addEventListener('touchstart', function (e) {
      if (uiMode !== 'mobile' || pull.busy || e.touches.length !== 1) return;
      if (!document.getElementById('mbSheet').hidden || mobileOpen()) return;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      pull.active = y <= 2;
      pull.y = e.touches[0].clientY;
      pull.dy = 0;
      pull.hapticDone = false;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!pull.active || pull.busy || e.touches.length !== 1) return;
      var dy = e.touches[0].clientY - pull.y;
      if (dy <= 0) { pull.dy = 0; ptrHide(); return; }
      var dx = Math.abs(e.touches[0].clientX - (pull.x || e.touches[0].clientX));
      pull.dy = dy;
      if (dy > 8 && dy > dx) {
        if (e.cancelable) e.preventDefault();
        ptrSet(dy);
      }
    }, { passive: false });
    document.addEventListener('touchend', function () {
      if (!pull.active) return;
      pull.active = false;
      if (pull.busy) return;
      if (pull.armed) needleRefresh();
      else ptrHide();
    }, { passive: true });
  }

  /* ---------- service worker ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    try {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is optional */ });
    } catch (e) { /* ignore */ }
  }

  /* ============================================================
     MARKET PRICE STRIP — the current price of every selected asset
     ============================================================ */
  function priceTxt(p) {
    if (!p && p !== 0) return '—';
    if (p >= 1000) return '$' + p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p >= 1) return '$' + p.toFixed(2);
    if (p >= 0.01) return '$' + p.toFixed(4);
    if (p >= 0.0001) return '$' + p.toFixed(6);
    return '$' + p.toFixed(8);
  }
  function capTxt(v) {
    if (!v) return '—';
    if (v >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    return '$' + Math.round(v).toLocaleString('en-US');
  }
  function renderPrices() {
    var bar = document.getElementById('priceBar');
    if (!bar) return;
    var list = toks();
    if (!list.length) { bar.hidden = true; bar.innerHTML = ''; return; }
    var inf = window.LIVE.info();
    var modeTxt = inf.mode === 'live' ? (lang() === 'th' ? 'เรียลไทม์' : 'LIVE') + ' · ' + inf.source.toUpperCase()
      : inf.mode === 'snapshot' ? (lang() === 'th' ? 'สแนปช็อต' : 'SNAPSHOT') + ' · ' + inf.age
      : (lang() === 'th' ? 'ราคาโมเดล' : 'MODEL PRICES');
    bar.hidden = false;
    bar.innerHTML =
      '<div class="px-cap"><b>' + t('px.title') + '</b><i>' + t('px.sub') + '</i></div>' +
      '<div class="px-list">' + list.map(function (tk) {
        var chg = typeof tk.chg24 === 'number' ? tk.chg24 : null;
        var cls = chg === null ? 'na' : (chg > 0 ? 'pos' : chg < 0 ? 'neg' : 'muted');
        var arrow = chg === null ? '—' : (chg > 0 ? '▲ ' : chg < 0 ? '▼ ' : '') + Math.abs(chg).toFixed(2) + '%';
        var unit = chg === null ? '' : '<span class="px-unit">24H</span>';
        return '<div class="px" title="' + attr(tk.sym + ' · ' + (lang() === 'th' ? tk.nameTh : tk.name) +
            ' · ' + t('px.mcap') + ' ' + capTxt(tk.mcap) + ' · ' + t('px.src') + ' ' + inf.mode.toUpperCase()) + '">' +
          '<span class="px-dot" style="background:' + tcolor(tk) + ';color:' + tcolor(tk) + '"></span>' +
          '<span class="px-sym">' + tk.sym + '</span>' +
          '<span class="px-v">' + priceTxt(tk.price) + '</span>' +
          '<span class="px-chg ' + cls + '">' + arrow + '</span>' + unit +
        '</div>';
      }).join('') + '</div>' +
      '<div class="px-meta" data-mode="' + inf.mode + '"><span class="led"></span>' + modeTxt + '</div>';
  }

  /* ============================================================
     LEFT COLUMN
     ============================================================ */
  function renderLeft() {
    var col = document.getElementById('colLeft');
    var list = toks();
    if (!list.length) { colBody('colLeft').innerHTML = emptyCard('left', true); return; }
    var W = cw('colLeft');
    var pf = M.portfolio(list, state.capital, state.horizon);
    var html = '';

    /* ---- 1. portfolio ---- */
    if (pf) {
      var span = pf.days;
      var rangeLbl = pf.label === 'cycle 3' ? t('cyc.c3') + ' ' + t('cyc.c3y') : pf.label;
      html += '<div class="card">' +
        cardHead('left.pf.title', M.fmtDateFull(pf.start) + ' → ' + M.fmtDateFull(pf.end) + ' · ' +
          (pf.tokens.length === list.length ? list.length : pf.tokens.length + '/' + list.length) + ' ' +
          (lang() === 'th' ? 'สินทรัพย์' : list.length > 1 ? 'assets' : 'asset'),
          '<span class="tag">' + rangeLbl + '</span><span class="tag blue">' + (lang() === 'th' ? 'น้ำหนักเท่ากัน' : 'EQUAL-WT') + '</span>') +
        '<div class="pf-summary">' +
        '<div class="pf-cell init"><div class="pf-k">' + t('pf.initial') + '</div><div class="pf-v">' + M.money(pf.initial) + '</div><div class="pf-d muted">' + M.fmtDayMonth(pf.start) + '</div></div>' +
        '<div class="pf-cell peak"><div class="pf-k">' + t('pf.peak') + '</div><div class="pf-v">' + M.money(pf.peakValue) + '</div><div class="pf-d"><span class="pos">' + M.pct(pf.peakValue / pf.initial - 1, 1) + '</span><span class="muted">' + M.fmtDayMonth(pf.peakDay) + '</span></div></div>' +
        '<div class="pf-cell now ' + (pf.totalRet < 0 ? 'neg' : '') + '"><div class="pf-k">' + t('pf.current') + '</div><div class="pf-v">' + M.money(pf.currentValue) + '</div><div class="pf-d"><span class="' + signCls(pf.totalRet) + '">' + M.pct(pf.totalRet, 1) + '</span><span class="muted">' + t('pf.fromPeak') + ' ' + M.pct(pf.fromPeak, 1) + '</span></div></div>' +
        '</div>';

      /* equity curve */
      var pts = [], step = Math.max(1, Math.floor(pf.days / 240));
      for (var i = 0; i < pf.days; i += step) pts.push([pf.start + i, pf.path[i] * pf.capital]);
      pts.push([pf.end, pf.currentValue]);
      var svg = C.priceChart({
        w: W, h: 132, d0: pf.start, d1: pf.end, series: [{ sym: 'PORTFOLIO', color: '#5AA9FF', pts: pts, width: 1.7 }],
        area: true, money: true, bands: true, bandLabels: true, log: false, markers: true
      });
      html += '<div class="chart-wrap">' + svg + '</div>';

      /* key metrics */
      var crs = M.cycleRelativeStrength(pf.tokens[0]);
      var idx = 0, ratioSum = 0, n = 0;
      pf.tokens.forEach(function (tk) {
        var r = M.cycleRelativeStrength(tk);
        if (r.index !== null) { idx += r.index; ratioSum += r.ratio; n++; }
      });
      idx = n ? idx / n : null; ratioSum = n ? ratioSum / n : null;
      html += '<div class="metric-grid">' +
        metric('left.m.cagr', pf.cagr === null ? '—' : M.pct(pf.cagr, 1), t('left.m.cagr.s'), pf.cagr > 0 ? 'pos' : 'neg') +
        metric('left.m.vol', (pf.vol * 100).toFixed(0) + '%', t('left.m.vol.s'), pf.vol > 0.95 ? 'neg' : pf.vol > 0.7 ? 'warn' : 'neutral') +
        metric('left.m.mdd', M.pct(pf.mdd, 1), t('left.m.mdd.s'), pf.mdd < -0.7 ? 'neg' : 'warn') +
        metric('left.m.crs', idx === null ? '—' : (idx).toFixed(0), ratioSum === null ? '—' : (ratioSum.toFixed(2) + '× BTC'), idx !== null && idx > 50 ? 'pos' : 'neg') +
        '</div></div>';
    }

    /* ---- 2. bull vs bear ---- */
    var bbRows = '', nBear = 0, nBull = 0, bSum = 0, rSum = 0;
    list.forEach(function (tk) {
      var s = M.bullBearStats(tk);
      if (s.bull !== null) { nBull++; bSum += Math.log(1 + s.bull); }
      if (s.bear !== null) { nBear++; rSum += Math.log(1 + s.bear); }
      var prof, pc;
      if (s.nBear === 0) { prof = t('bb.prof.thin'); pc = 'n'; }
      else if (s.asym === null) { prof = t('bb.prof.thin'); pc = 'n'; }
      else if (s.asym > 12) { prof = t('bb.prof.high'); pc = 'a'; }
      else if (s.asym > 6) { prof = t('bb.prof.bal'); pc = 'g'; }
      else { prof = t('bb.prof.def'); pc = 'b'; }
      bbRows += '<tr><td>' + tokCell(tk, true) + '</td>' +
        '<td class="' + (s.bull !== null ? 'pos' : 'muted') + '">' + (s.bull !== null ? M.pct(s.bull, 0) : '—') + '</td>' +
        '<td class="' + (s.bear !== null ? 'neg' : 'muted') + '">' + (s.bear !== null ? M.pct(s.bear, 0) : '—') + '</td>' +
        '<td class="neutral">' + (s.asym !== null ? s.asym.toFixed(1) + '×' : '—') + '</td>' +
        '<td>' + pill(prof, pc) + '</td></tr>';
    });
    var basketBull = nBull ? Math.exp(bSum / nBull) - 1 : null;
    var basketBear = nBear ? Math.exp(rSum / nBear) - 1 : null;
    html += '<div class="card">' +
      cardHead('left.bb.title', t('left.bb.sub'), '<span class="tag">' + t('bb.asym') + '</span>', 'blue') +
      '<table class="tbl"><thead><tr><th>' + t('bb.th.asset') + '</th><th>' + t('bb.th.bull') + '</th><th>' + t('bb.th.bear') + '</th><th>' + t('bb.th.asym') + '</th><th>' + t('bb.th.verdict') + '</th></tr></thead><tbody>' +
      bbRows +
      '<tr style="border-top:1px solid var(--line-hi)"><td><div class="tk-cell"><span class="tk-dot" style="background:#9DB2CE"></span><b style="font-size:10px;letter-spacing:.4px">' + (lang() === 'th' ? 'กลุ่ม' : 'BASKET') + '</b></div></td>' +
      '<td class="pos">' + (basketBull !== null ? M.pct(basketBull, 0) : '—') + '</td>' +
      '<td class="neg">' + (basketBear !== null ? M.pct(basketBear, 0) : '—') + '</td>' +
      '<td class="muted">' + (basketBull !== null && basketBear !== null ? Math.abs(basketBull / basketBear).toFixed(1) + '×' : '—') + '</td>' +
      '<td></td></tr>' +
      '</tbody></table></div>';

    /* ---- 3. cycle matrix ---- */
    var views = [['all', lang() === 'th' ? 'ทุกรอบ' : 'ALL'], ['1', 'C1'], ['2', 'C2'], ['3', 'C3']];
    var tabs = '<div class="mini-tabs">' + views.map(function (v) {
      return '<button data-cyc="' + v[0] + '" class="' + (state.cycleView === v[0] ? 'active' : '') + '">' + v[1] + '</button>';
    }).join('') + '</div>';
    var phases = ['bull', 'distribution', 'bear', 'accumulation'];
    var viewCycles = state.cycleView === 'all' ? [1, 2, 3] : [+state.cycleView];
    var mRows = '';
    list.forEach(function (tk) {
      var cm = M.cycleMatrix(tk);
      mRows += '<tr><td>' + tokCell(tk, false) + '</td>';
      phases.forEach(function (ph) {
        var rs = [];
        cm.forEach(function (c) {
          if (viewCycles.indexOf(c.cycle) === -1) return;
          var x = c.phases[ph];
          if (x) rs.push(x.r);
        });
        var v = null;
        if (rs.length) {
          var sl = 0;
          rs.forEach(function (r) { sl += Math.log(1 + r); });
          v = Math.exp(sl / rs.length) - 1;
        }
        mRows += '<td style="padding:2px 3px"><span class="heat" style="background:' + M.heatColor(v) + ';color:' + (v === null ? 'var(--txt-4)' : v >= 0 ? 'rgba(59,229,139,.95)' : 'rgba(255,140,150,.95)') + '">' + (v === null ? '·' : M.pct(v, 0)) + '</span></td>';
      });
      mRows += '</tr>';
    });
    var headCells = phases.map(function (ph) {
      var col = ph === 'bull' ? 'var(--green)' : ph === 'bear' ? 'var(--red)' : ph === 'distribution' ? 'var(--amber)' : 'var(--blue)';
      return '<th class="cycle-hdr" style="color:' + col + '">' + t('phase.' + ph) + '</th>';
    }).join('');
    html += '<div class="card">' +
      cardHead('left.cyc.title', t('left.cyc.sub'), tabs, 'amber') +
      '<table class="tbl"><thead><tr><th style="width:62px">' + t('bb.th.asset') + '</th>' + headCells + '</tr></thead><tbody>' + mRows + '</tbody></table>' +
      '<div class="card-sub" style="margin-top:7px;line-height:1.4">' + t('cyc.legend') + '</div>' +
      '</div>';

    /* ---- 4. price chart ---- */
    var ranges = [['1Y', '1Y'], ['3Y', '3Y'], ['FULL', t('ctrl.fullCycle')]];
    var rTabs = '<div class="mini-tabs">' + ranges.map(function (r) {
      return '<button data-range="' + r[0] + '" class="' + (state.range === r[0] ? 'active' : '') + '">' + r[1] + '</button>';
    }).join('') + '</div>' +
      '<button class="tag ' + (state.log ? 'blue' : '') + '" data-log="1" style="cursor:pointer;margin-left:3px">' + (state.log ? 'LOG' : 'LIN') + '</button>';

    var d1 = M.AS_OF;
    var d0 = state.range === '1Y' ? d1 - 365 : state.range === '3Y' ? d1 - 1095 : M.dayNum('2016-01-01');
    var earliest = Math.min.apply(null, list.map(function (tk) { return M.series(tk).start; }));
    d0 = Math.max(d0, earliest);
    var chartW = cw('colLeft');
    var series = list.filter(function (tk) { return !state.hidden[tk.sym]; }).map(function (tk) {
      var s = M.series(tk);
      var a = Math.max(d0, s.start);
      var pts = [], step2 = Math.max(1, Math.floor((d1 - a) / 180));
      var base = M.priceAt(tk, a);
      for (var d = a; d <= d1; d += step2) pts.push([d, M.priceAt(tk, d) / base * 100]);
      pts.push([d1, M.priceAt(tk, d1) / base * 100]);
      return { sym: tk.sym, color: tcolor(tk), pts: pts };
    });
    var priceSvg = series.length ? C.priceChart({
      w: chartW, h: 200, d0: d0, d1: d1, series: series, log: state.log, bands: true, markers: true, baseline: 100
    }) : '<div class="empty" style="min-height:160px;padding:20px"><p>' + t('ctrl.chipsEmpty') + '</p></div>';

    var legend = '<div class="chart-legend">' + list.map(function (tk) {
      return '<span class="lg-item ' + (state.hidden[tk.sym] ? 'off' : '') + '" data-leg="' + tk.sym + '"><i class="lg-line" style="background:' + tcolor(tk) + '"></i>' + tk.sym + '</span>';
    }).join('') + '</div>';

    html += '<div class="card">' +
      cardHead('left.chart.title', t('left.chart.sub'), rTabs, '') +
      '<div class="chart-wrap">' + priceSvg + '</div>' + legend +
      '<div class="card-sub" style="margin-top:5px;font-size:8.4px">' + t('chart.hint') + '</div>' +
      '</div>';

    colBody(col.id).innerHTML = html;
    C.bind(col);
  }

  function metric(k, v, sub, cls) {
    return '<div class="metric"><div class="metric-k">' + t(k) + '</div><div class="metric-v ' + (cls || '') + '">' + v + '</div><div class="metric-s">' + (sub || '') + '</div></div>';
  }

  /* ============================================================
     CENTER COLUMN
     ============================================================ */
  function renderCenter() {
    var col = document.getElementById('colCenter');
    var list = toks();
    if (!list.length) { colBody('colCenter').innerHTML = emptyCard('center'); return; }
    var W = cw('colCenter');
    var risk = M.aggregateRisk(list, state.risk);
    var html = '';

    /* ---- combined risk ---- */
    var lvl = risk.level;
    var verdictTxt = t('risk.' + (lvl === 'medium' ? 'med' : lvl) + '.txt');
    html += '<div class="card">' +
      cardHead('center.risk.title', t('center.risk.sub'), '<span class="tag ' + (lvl === 'low' ? 'green' : lvl === 'medium' ? 'amber' : 'red') + '">' + t('risk.score') + '</span>', lvl === 'low' ? '' : lvl === 'medium' ? 'amber' : 'red') +
      '<div class="risk-hero"><div class="gauge-box">' +
      C.gauge({ score: risk.combined, low: risk.thresholds.low, high: risk.thresholds.high }) +
      '<div class="gauge-sub">0–100 SCALE</div>' +
      '</div><div class="risk-verdict">' +
      '<span class="verdict-badge ' + (lvl === 'low' ? 'low' : lvl === 'medium' ? 'med' : 'high') + '">' + t('risk.' + (lvl === 'medium' ? 'medium' : lvl)) + '</span>' +
      '<div class="verdict-txt">' + verdictTxt + '</div>' +
      '<div class="verdict-meta"><span>' + t('risk.thresholds') + ': <b>&lt;' + risk.thresholds.low + ' / ' + risk.thresholds.low + '–' + risk.thresholds.high + ' / &gt;' + risk.thresholds.high + '</b></span></div>' +
      '</div></div>' +
      '<div class="comp-list">' +
      comp(t('risk.unlock'), '40%', risk.unlock, '#FFB020') +
      comp(t('risk.conc'), '35%', risk.conc, '#B98CFF') +
      comp(t('risk.fund'), '25%', risk.fund, '#FF6B9D') +
      '</div>' +
      '<div class="formula"><div class="formula-title"><span>' + t('risk.formulaTitle') + '</span><span class="formula-toggle" data-formula="1">' + t('risk.detail') + ' +</span></div>' +
      '<div><span class="hl-a">0.40</span> × ' + t('risk.unlock') + ' <span class="dim">+</span> <span class="hl">0.35</span> × ' + t('risk.conc') + ' <span class="dim">+</span> <span class="hl-r">0.25</span> × ' + t('risk.fund') + ' = <b style="color:#fff">' + risk.combined.toFixed(1) + '</b></div>' +
      '<div class="formula-extra">' +
      '<div>Unlock = ' + (risk.perToken[0].r.calc.unlock || 'n/a') + '</div>' +
      '<div>Conc = ' + risk.perToken[0].r.calc.conc + ' <span class="dim">(capped 100)</span></div>' +
      '<div>Fund = ' + risk.perToken[0].r.calc.fund + ' <span class="dim">(normaliser 17)</span></div>' +
      '<div class="dim" style="margin-top:3px">' + (lang() === 'th' ? 'ตัวเลขด้านบนคำนวณจาก' : 'Shown for') + ' ' + risk.perToken[0].tok.sym + ' · ' + (lang() === 'th' ? 'ค่าเฉลี่ยทั้งพอร์ต' : 'basket average') + ' = ' + risk.combined.toFixed(1) + '</div>' +
      '</div></div></div>';

    /* ---- concentration ---- */
    var top10 = risk.conc / 1.5, top50 = list.reduce(function (a, tk) { return a + tk.top50; }, 0) / list.length;
    var worst = risk.maxConcToken;
    var concLvl = top10 < 30 ? 'low' : top10 < 45 ? 'medium' : 'high';
    var worstLvl = worst.top10 < 30 ? 'low' : worst.top10 < 45 ? 'medium' : 'high';
    var concCol = concLvl === 'low' ? 'var(--green)' : concLvl === 'medium' ? 'var(--amber)' : 'var(--red)';
    html += '<div class="card">' +
      cardHead('center.conc.title', t('center.conc.sub'), levelPill(concLvl), 'blue') +
      '<div class="split-2">' +
      '<div><div class="conc-big"><span class="v" style="color:' + concCol + '">' + top10.toFixed(1) + '<span style="font-size:12px">%</span></span><span class="l">' + t('conc.top10') + '</span></div>' +
      '<div class="conc-track"><span class="conc-seg" style="width:' + top10 + '%;background:' + concCol + '"></span><span class="conc-seg" style="width:' + (top50 - top10) + '%;background:rgba(255,255,255,.22)"></span></div>' +
      '<div class="conc-scale"><span>0</span><span>50%</span><span>100%</span></div></div>' +
      '<div><div class="conc-big"><span class="v" style="color:var(--txt)">' + top50.toFixed(1) + '<span style="font-size:12px">%</span></span><span class="l">' + t('conc.top50') + '</span></div>' +
      '<div class="conc-track"><span class="conc-seg" style="width:' + top50 + '%;background:rgba(255,255,255,.34)"></span></div>' +
      '<div class="conc-scale"><span>' + t('conc.retail') + ' ' + (100 - top50).toFixed(0) + '%</span></div></div>' +
      '</div>' +
      '<div class="whale-row"><span class="k">' + t('conc.whale') + ' · ' + worst.sym + ' <span class="muted">(' + worst.top10.toFixed(1) + '%)</span></span>' +
      '<span class="v ' + (worstLvl === 'low' ? 'pos' : worstLvl === 'medium' ? 'warn' : 'neg') + '">' + t('conc.risk' + (worstLvl === 'low' ? 'Low' : worstLvl === 'medium' ? 'Med' : 'High')) + '</span></div>' +
      '<div class="card-sub" style="margin-top:6px;line-height:1.4;font-size:8.6px">' + t('conc.note') + '</div>' +
      '</div>';

    /* ---- funding ---- */
    var avgF = list.reduce(function (a, tk) { return a + tk.funding; }, 0) / list.length;
    var hist = [];
    for (var i = 0; i < 180; i++) {
      var sum = 0;
      list.forEach(function (tk) { sum += M.fundingHistory(tk)[i].v; });
      hist.push({ day: M.AS_OF - 179 + i, v: sum / list.length });
    }
    var senti = M.fundingSentiment(avgF);
    var sCls = senti === 'negative' ? 'r' : senti === 'neutral' ? 'b' : senti === 'mild' ? 'g' : 'a';
    var sTxt = t('fund.' + senti);
    var fundRows = list.slice().sort(function (a, b) { return b.funding - a.funding; }).slice(0, 4).map(function (tk) {
      var s2 = M.fundingSentiment(tk.funding);
      return '<div class="dca-row" style="margin-top:2px"><span><i class="tt-dot" style="display:inline-block;background:' + tcolor(tk) + ';margin-right:4px"></i>' + tk.sym + '</span>' +
        '<b class="' + (tk.funding >= 0 ? 'pos' : 'neg') + '">' + M.pctRaw(tk.funding, 4) + '</b></div>';
    }).join('');
    html += '<div class="card">' +
      cardHead('center.fund.title', t('center.fund.sub'), '<span class="tag ' + (senti === 'negative' ? 'red' : senti === 'greed' ? 'red' : senti === 'elevated' ? 'amber' : 'green') + '">8H</span>', 'amber') +
      '<div class="fund-hero"><div>' +
      '<div class="fund-val" style="color:' + (avgF >= 0 ? 'var(--green)' : 'var(--red)') + '">' + M.pctRaw(avgF, 4) + '<small>8h</small></div>' +
      '<div class="fund-meta">' + t('fund.apr') + ' ' + M.pctRaw(avgF * 3 * 365, 1) + ' · ' + t('fund.avg') + ' ' + M.pctRaw(hist.reduce(function (a, x) { return a + x.v; }, 0) / hist.length, 4) + '</div>' +
      '</div><span class="sentiment ' + sCls + '"><span class="sdot"></span>' + sTxt + '</span></div>' +
      '<div class="chart-wrap" style="margin-top:2px">' + C.fundingBars({ w: W, h: 84, vals: hist }) + '</div>' +
      '<div class="card-sub" style="margin-top:4px;line-height:1.45;font-size:8.8px">' + t(avgF >= 0 ? 'fund.pos.txt' : 'fund.neg.txt') + '</div>' +
      '<div class="split-2" style="margin-top:6px"><div>' + fundRows + '</div>' +
      '<div style="display:flex;flex-direction:column;justify-content:center;gap:3px;border-left:1px solid var(--line);padding-left:9px">' +
      '<div class="dca-row"><span>' + t('risk.fund') + '</span><b class="' + (risk.fund > 40 ? 'neg' : risk.fund > 20 ? 'warn' : 'pos') + '">' + risk.fund.toFixed(0) + '/100</b></div>' +
      '<div class="dca-row"><span>' + t('risk.conc') + '</span><b class="' + (risk.conc > 60 ? 'neg' : risk.conc > 40 ? 'warn' : 'pos') + '">' + risk.conc.toFixed(0) + '/100</b></div>' +
      '<div class="dca-row"><span>' + t('risk.unlock') + '</span><b class="' + (risk.unlock > 55 ? 'neg' : risk.unlock > 30 ? 'warn' : 'pos') + '">' + risk.unlock.toFixed(0) + '/100</b></div>' +
      '</div></div>' +
      '</div>';

    /* ---- unlocks ---- */
    var allEvents = [];
    list.forEach(function (tk) {
      M.unlocks(tk).forEach(function (e) { if (e.day >= M.AS_OF) allEvents.push(Object.assign({ tok: tk }, e)); });
    });
    allEvents.sort(function (a, b) { return a.day - b.day; });
    var nextEv = allEvents[0];
    var ev12 = allEvents.filter(function (e) { return e.day <= M.AS_OF + 365; });
    var timelineSvg = ev12.length ? C.unlockTimeline({ w: W, h: 72, events: ev12 }) : '';
    var evList = allEvents.slice(0, 4).map(function (e) {
      var dleft = e.day - M.AS_OF;
      return '<div class="dca-row" style="margin-top:3px"><span><i class="tt-dot" style="display:inline-block;background:' + e.tok.color + ';margin-right:4px"></i><b style="color:var(--txt-2);font-weight:600">' + e.tok.sym + '</b> · ' + M.fmtDateFull(e.day) + ' · ' + t('unlock.type.' + e.type) + '</span>' +
        '<b class="' + (e.pct > 2 ? 'neg' : e.pct > 1 ? 'warn' : 'neutral') + '">' + e.pct.toFixed(2) + '% · ' + dleft + t('c.d') + '</b></div>';
    }).join('');

    html += '<div class="card">' +
      cardHead('center.unlock.title', t('center.unlock.sub'),
        (ev12.length ? '<span class="tag amber">' + ev12.length + ' ' + t('unlock.events') + '</span>' : '<span class="tag green">' + t('unlock.none') + '</span>') +
        unlockSourceBadge(list.map(function (tk) { return tk.sym; })), 'amber') +
      (ev12.length ? '<div class="chart-wrap">' + timelineSvg + '</div>' +
        '<div class="unlock-strip">' +
        usCell(t('unlock.next'), nextEv ? (nextEv.day - M.AS_OF) + t('c.d') : '—', nextEv ? nextEv.tok.sym + ' · ' + M.fmtDayMonth(nextEv.day) : '') +
        usCell(t('unlock.size'), nextEv ? nextEv.pct.toFixed(2) + '%' : '—', nextEv ? M.money(nextEv.usd, 0) : '') +
        usCell(t('unlock.12m'), (ev12.reduce(function (a, e) { return a + e.pct; }, 0) / list.length).toFixed(1) + '%', t('unlock.avgAsset')) +
        usCell(t('risk.unlock'), risk.unlock.toFixed(0), '/100') +
        '</div>' +
        '<div style="margin-top:8px">' + evList + '</div>'
        : '<div class="empty" style="min-height:120px;padding:16px"><p style="color:var(--txt-2)"><b>' + t('unlock.none') + '</b><br>' + t('unlock.none.txt') + '</p></div>') +
      '</div>';

    /* ---- cumulative impact + liquidity ---- */
    var cum3 = 0, cum6 = 0, cum12 = 0;
    list.forEach(function (tk) {
      cum3 += M.cumulativeUnlock(tk, 91);
      cum6 += M.cumulativeUnlock(tk, 182);
      cum12 += M.cumulativeUnlock(tk, 365);
    });
    cum3 /= list.length; cum6 /= list.length; cum12 /= list.length;
    var vol24 = list.reduce(function (a, tk) { return a + tk.mcap * tk.turnover; }, 0);
    var mcapSum = list.reduce(function (a, tk) { return a + tk.mcap; }, 0);
    var usd12 = cum12 / 100 * mcapSum;
    var daysVol = vol24 > 0 ? usd12 / vol24 : 0;
    var participation = vol24 > 0 ? state.capital / vol24 : 1;
    var slip = Math.min(6, participation * 100 * 0.9 + 0.006);
    var liqTier = participation < 0.0005 ? 'deep' : participation < 0.005 ? 'ok' : 'thin';
    var liqCol = liqTier === 'deep' ? 'pos' : liqTier === 'ok' ? 'warn' : 'neg';

    html += '<div class="card">' +
      cardHead('center.impact.title', t('center.impact.sub'), '<span class="tag">' + list.length + ' ' + (lang() === 'th' ? 'สินทรัพย์' : 'ASSETS') + '</span>', 'red') +
      '<div class="split-2"><div>' +
      '<div class="subhead"><span>' + t('unlock.12m') + '</span><span class="muted">' + t('impact.ofCirc') + '</span></div>' +
      '<div class="chart-wrap">' + C.overhangBars({ w: Math.floor(W / 2) - 12, h: 62, vals: [{ label: '3M', v: cum3 }, { label: '6M', v: cum6 }, { label: '12M', v: cum12 }] }) + '</div>' +
      '<div class="dca-row" style="margin-top:2px"><span>' + M.money(usd12) + ' ' + (lang() === 'th' ? 'มูลค่าปลดล็อก' : 'unlock value') + '</span><b>' + daysVol.toFixed(1) + ' ' + t('impact.daysVol') + '</b></div>' +
      '</div><div>' +
      '<div class="subhead"><span>' + t('liq.title') + '</span><span class="muted ' + liqCol + '">' + t('liq.' + liqTier) + '</span></div>' +
      '<div class="dca-row"><span>' + t('liq.vol24') + '</span><b>' + M.money(vol24) + '</b></div>' +
      '<div class="dca-row"><span>' + t('liq.turnover') + '</span><b>' + (vol24 / mcapSum * 100).toFixed(2) + '%</b></div>' +
      '<div class="dca-row"><span>' + t('liq.depth') + '</span><b>' + (participation * 100).toFixed(3) + '%</b></div>' +
      '<div class="dca-row"><span>' + t('liq.exit') + '</span><b class="' + (slip > 0.5 ? 'neg' : slip > 0.1 ? 'warn' : 'pos') + '">' + slip.toFixed(3) + '%</b></div>' +
      (liqTier === 'thin' ? '<div class="card-sub" style="color:var(--amber);margin-top:4px;font-size:8.4px;line-height:1.35">' + t('liq.exitWarn') + '</div>' : '') +
      '</div></div></div>';

    colBody(col.id).innerHTML = html;
    C.bind(col);
  }
  function comp(name, w, val, color) {
    var col = val > 65 ? 'var(--red)' : val > 35 ? 'var(--amber)' : 'var(--green)';
    return '<div class="comp"><div class="comp-name">' + name + ' <b>' + w + '</b></div>' +
      '<div class="comp-bar"><div class="comp-fill" style="width:' + Math.min(100, val).toFixed(1) + '%;background:' + color + '"></div></div>' +
      '<div class="comp-val" style="color:' + col + '">' + val.toFixed(0) + '</div></div>';
  }
  function usCell(k, v, s) {
    return '<div class="us-cell"><div class="us-k">' + k + '</div><div class="us-v">' + v + '</div><div class="us-s">' + s + '</div></div>';
  }

  /* ============================================================
     RIGHT COLUMN
     ============================================================ */
  function renderRight() {
    var col = document.getElementById('colRight');
    var list = toks();
    if (!list.length) { colBody('colRight').innerHTML = emptyCard('right'); return; }
    var W = cw('colRight');
    var html = '';

    /* ---- DCA vs lump ---- */
    var simW;
    if (state.sim === 'bear22') simW = { start: M.dayNum('2021-11-15'), end: M.AS_OF };
    else if (state.sim === 'bear18') simW = { start: M.dayNum('2018-01-07'), end: M.dayNum('2021-11-15') };
    else simW = M.windowFor(state.horizon);

    var sim = M.dcaSim(list, state.capital, simW.start, simW.end);
    var simTabs = '<div class="mini-tabs">' +
      '<button data-sim="current" class="' + (state.sim === 'current' ? 'active' : '') + '">' + t('dca.cur') + '</button>' +
      '<button data-sim="bear22" class="' + (state.sim === 'bear22' ? 'active' : '') + '">' + t('dca.prevbear') + '</button>' +
      '<button data-sim="bear18" class="' + (state.sim === 'bear18' ? 'active' : '') + '">' + t('dca.cyc18') + '</button>' +
      '</div>';

    html += '<div class="card">' + cardHead('right.dca.title', t('right.dca.sub'), simTabs, '') ;
    if (!sim) {
      html += '<div class="empty" style="min-height:150px;padding:18px"><p>' + t('scen.empty') + '</p></div></div>';
    } else {
      var dcaWin = sim.dca.final >= sim.lump.final;
      var diff = sim.dca.final - sim.lump.final;
      html += '<div class="chart-wrap">' + C.dcaChart({ w: W, h: 148, sim: sim }) + '</div>' +
        '<div class="chart-legend"><span class="lg-item"><i class="lg-line" style="background:#5AA9FF"></i>' + t('dca.lump') + '</span>' +
        '<span class="lg-item"><i class="lg-line" style="background:#3BE58B"></i>' + t('dca.dca') + '</span>' +
        '<span class="lg-item" style="opacity:.7"><i class="lg-line" style="background:rgba(255,255,255,.3)"></i>' + t('dca.curve') + '</span></div>' +
        '<div class="dca-cmp">' +
        '<div class="dca-card ' + (!dcaWin ? 'win' : '') + '"><div class="dca-t">' + t('dca.lump') + '</div>' +
        '<div class="dca-v ' + signCls(sim.lump.ret) + '">' + M.money(sim.lump.final, 0) + '</div>' +
        '<div class="dca-rows">' +
        '<div class="dca-row"><span>' + t('dca.final') + '</span><b class="' + signCls(sim.lump.ret) + '">' + M.pct(sim.lump.ret, 1) + '</b></div>' +
        '<div class="dca-row"><span>' + t('dca.avgCost') + '</span><b class="' + (sim.lump.avgCost > sim.idx[sim.days-1] ? 'neg' : 'pos') + '">' + M.pct(sim.lump.avgCost / sim.idx[sim.days-1] - 1, 0) + '</b></div>' +
        '<div class="dca-row"><span>' + t('dca.mdd') + '</span><b class="neg">' + M.pct(sim.lump.mdd, 1) + '</b></div>' +
        '</div></div>' +
        '<div class="dca-card ' + (dcaWin ? 'win' : '') + '"><div class="dca-t">' + t('dca.dca') + '</div>' +
        '<div class="dca-v ' + signCls(sim.dca.ret) + '">' + M.money(sim.dca.final, 0) + '</div>' +
        '<div class="dca-rows">' +
        '<div class="dca-row"><span>' + t('dca.final') + '</span><b class="' + signCls(sim.dca.ret) + '">' + M.pct(sim.dca.ret, 1) + '</b></div>' +
        '<div class="dca-row"><span>' + t('dca.avgCost') + '</span><b class="' + (sim.dca.avgCost > sim.idx[sim.days-1] ? 'neg' : 'pos') + '">' + M.pct(sim.dca.avgCost / sim.idx[sim.days-1] - 1, 0) + '</b></div>' +
        '<div class="dca-row"><span>' + t('dca.mdd') + '</span><b class="neg">' + M.pct(sim.dca.mdd, 1) + '</b></div>' +
        '</div></div></div>' +
        '<div class="whale-row" style="margin-top:7px"><span class="k">' + t('dca.protection') + '</span>' +
        '<span class="v pos">' + (sim.lump.mdd !== 0 ? (100 - sim.dca.mdd / sim.lump.mdd * 100).toFixed(0) : '0') + '% ' + (lang() === 'th' ? 'น้อยกว่า' : 'less DD') + '</span></div>' +
        '<div class="whale-row" style="margin-top:4px"><span class="k">' + t('dca.opp') + '</span>' +
        '<span class="v ' + (diff >= 0 ? 'pos' : 'neg') + '">' + M.money(Math.abs(diff), 0) + ' · ' + t(dcaWin ? 'dca.winDca' : 'dca.winLump') + '</span></div>' +
        '</div>';
    }

    /* ---- scenario through bear markets ---- */
    var scen = M.scenarioResults(list, state.capital);
    var scenHtml = '', sb = 0;
    scen.forEach(function (s) {
      if (!s.sim) return;
      sb++;
      var maxV = Math.max(s.sim.dca.final, s.sim.lump.final);
      var y = s.meta.years;
      scenHtml += '<div style="margin-top:' + (sb > 1 ? '8' : '0') + 'px">' +
        '<div class="subhead"><span>' + (lang() === 'th' ? 'ผ่านหมี ' : 'Through ') + y + ' ' + (lang() === 'th' ? 'ขาดทุน' : 'bear') + '</span>' +
        '<span class="muted">' + M.fmtDate(s.sim.start, true) + ' → ' + M.fmtDate(s.sim.end, true) + '</span></div>' +
        scenRow(t('dca.dcaShort'), s.sim.dca.final, maxV, '#3BE58B', M.pct(s.sim.dca.ret, 0)) +
        scenRow(t('dca.lumpShort'), s.sim.lump.final, maxV, '#5AA9FF', M.pct(s.sim.lump.ret, 0)) +
        '</div>';
    });
    html += '<div class="card">' +
      cardHead('right.scen.title', t('right.scen.sub'), '<span class="tag blue">' + t('c.simulated') + '</span>', 'blue') +
      (scenHtml || '<div class="empty" style="min-height:110px;padding:14px"><p>' + t('scen.empty') + '</p></div>') +
      (sb ? '<div class="card-sub" style="margin-top:7px;line-height:1.45;font-size:8.8px">' + t('scen.txt.dca') + '</div>' : '') +
      '</div>';

    /* ---- checklist ---- */
    var risk2 = M.aggregateRisk(list, state.risk);
    var gates = buildGates(list, risk2, sim);
    var lvl = risk2.level;
    var fails = gates.filter(function (g) { return g.status === 'fail'; }).length;
    var watch = gates.filter(function (g) { return g.status === 'watch'; }).length;
    var reco = (fails >= 2 || lvl === 'high') ? 'avoid' : (fails >= 1 || watch >= 2 || lvl === 'medium') ? 'caution' : 'favorable';
    var passCount = gates.filter(function (g) { return g.status === 'pass'; }).length;

    var sizeBase = reco === 'favorable' ? 1 : reco === 'caution' ? 0.55 : 0.30;
    var sizeMul = risk2.thresholds.sizeMul;
    var suggested = state.capital * sizeBase * sizeMul;
    var nextDays = list.reduce(function (a, tk) {
      var n = M.nextUnlock(tk); return n ? Math.min(a, n.day - M.AS_OF) : a;
    }, 999);

    html += '<div class="card">' +
      cardHead('right.check.title', t('right.check.sub'), '<span class="tag ' + (reco === 'favorable' ? 'green' : reco === 'caution' ? 'amber' : 'red') + '">' + passCount + '/5 ' + t('reco.gates') + '</span>', 'red') +
      '<div class="check-list">' +
      gates.map(function (g) {
        var c = g.status === 'pass' ? 'g' : g.status === 'watch' ? 'a' : 'r';
        var ic = g.status === 'pass' ? '✓' : g.status === 'watch' ? '!' : '✕';
        return '<div class="check"><div class="check-ico ' + c + '">' + ic + '</div>' +
          '<div class="check-body"><div class="check-k">' + g.label + '</div><div class="check-s">' + g.detail + '</div></div>' +
          '<div class="check-v ' + (c === 'g' ? 'pos' : c === 'a' ? 'warn' : 'neg') + '">' + g.value + '</div></div>';
      }).join('') +
      '</div>' +
      '<div class="reco ' + (reco === 'favorable' ? 'low' : reco === 'caution' ? 'med' : 'high') + '">' +
      '<div class="reco-k">' + t('chk.reco') + '</div>' +
      '<div class="reco-v" style="color:' + (reco === 'favorable' ? 'var(--green)' : reco === 'caution' ? 'var(--amber)' : 'var(--red)') + '">' + t('reco.' + reco) + '</div>' +
      '<div class="reco-d">' + t('reco.' + reco + '.txt') + '</div>' +
      '<div class="reco-size">' +
      '<div><div class="k">' + t('reco.suggested') + '</div><div class="v" style="color:var(--txt)">' + M.money(suggested) + '</div></div>' +
      '<div><div class="k">' + t('reco.ofIntended') + '</div><div class="v muted">' + (sizeBase * sizeMul * 100).toFixed(0) + '%</div></div>' +
      '<div><div class="k">' + t('reco.maxPos') + '</div><div class="v muted">' + (risk2.thresholds.sizeCap * 100).toFixed(1) + '%</div></div>' +
      '<div><div class="k">' + t('reco.review') + '</div><div class="v warn">' + (nextDays < 999 ? nextDays + t('c.d') : '90' + t('c.d')) + '</div></div>' +
      '</div></div></div>';

    colBody(col.id).innerHTML = html;
    C.bind(col);
  }

  function scenRow(label, val, max, color, pctTxt) {
    return '<div class="scen"><span class="scen-y">' + label + '</span>' +
      '<div class="scen-bar"><span style="width:' + (val / max * 100).toFixed(1) + '%;background:' + color + ';display:block;height:100%;border-radius:3px"></span></div>' +
      '<span class="scen-r ' + signCls(val - 0) + '">' + pctTxt + '</span></div>';
  }

  function buildGates(list, risk, sim) {
    var g = [];
    var lvl = risk.level;
    g.push({
      id: 'combined',
      label: t('chk.combined'),
      status: lvl === 'low' ? 'pass' : lvl === 'medium' ? 'watch' : 'fail',
      value: risk.combined.toFixed(1),
      detail: t('risk.' + (lvl === 'medium' ? 'medium' : lvl)) + ' · ' + (lang() === 'th' ? 'เกณฑ์ <' : 'band <') + risk.thresholds.low + '/' + risk.thresholds.high
    });

    var top10 = risk.conc / 1.5;
    g.push({
      id: 'conc',
      label: t('chk.conc'),
      status: top10 < 30 ? 'pass' : top10 < 45 ? 'watch' : 'fail',
      value: top10.toFixed(1) + '%',
      detail: t('r.conc.' + (top10 < 30 ? 'low' : top10 < 45 ? 'med' : 'high'), { v: top10.toFixed(1) })
    });

    var avgF = list.reduce(function (a, tk) { return a + tk.funding; }, 0) / list.length;
    var af = Math.abs(avgF);
    g.push({
      id: 'fund',
      label: t('chk.fund'),
      status: af < 0.01 ? 'pass' : af < 0.025 ? 'watch' : 'fail',
      value: M.pctRaw(avgF, 4),
      detail: t(avgF >= 0 ? 'r.fund.pos' : 'r.fund.neg', { v: Math.abs(avgF).toFixed(4) })
    });

    var bearVals = [], thin = 0;
    list.forEach(function (tk) {
      var s = M.bullBearStats(tk);
      if (s.bear === null) thin++; else bearVals.push(s.bear);
    });
    var bearAvg = bearVals.length ? bearVals.reduce(function (a, b) { return a + b; }, 0) / bearVals.length : null;
    var cycStatus = bearAvg === null ? 'watch' : bearAvg > -0.62 ? 'pass' : bearAvg > -0.78 ? 'watch' : 'fail';
    g.push({
      id: 'cyc',
      label: t('chk.cyc'),
      status: cycStatus,
      value: bearAvg === null ? t('c.na') : M.pct(bearAvg, 0),
      detail: bearAvg === null
        ? t('r.cyc.thin', { y: Math.min.apply(null, list.map(function (x) { return x.launchYear; })) })
        : (lang() === 'th' ? 'ขาลงเฉลี่ย ' + bearVals.length + ' รอบ · ประวัติสั้น ' + thin + ' ตัว' : 'avg of ' + bearVals.length + ' bear cycles · ' + thin + ' without history')
    });

    var dcaStatus = 'watch', dcaVal = t('c.na'), dcaDetail = t('c.na');
    var sc22 = M.dcaSim(list, state.capital, M.dayNum('2021-11-15'), M.AS_OF);
    var useSim = sc22 || sim;
    if (useSim) {
      var ratio = useSim.dca.final / useSim.lump.final;
      dcaStatus = ratio >= 0.98 ? 'pass' : ratio >= 0.88 ? 'watch' : 'fail';
      dcaVal = M.pct(useSim.dca.ret - useSim.lump.ret, 1);
      dcaDetail = t(ratio >= 1 ? 'r.dca.ok' : 'r.dca.bad', { v: M.pct(Math.abs(useSim.dca.ret - useSim.lump.ret), 1) });
    }
    g.push({ id: 'dca', label: t('chk.dca'), status: dcaStatus, value: dcaVal, detail: dcaDetail });

    return g;
  }

  /* ============================================================
     FOOTER
     ============================================================ */
  function renderFooter() {
    var list = toks();
    var box = $('#footerRisk');
    if (!list.length) {
      box.innerHTML = '<span class="ib-risk-val muted">—</span><span class="ib-risk-lbl muted">' + t('c.await') + '</span>';
      $('#biasList').innerHTML = '<span class="muted">' + t('foot.biasEmpty') + '</span>';
      return;
    }
    var risk = M.aggregateRisk(list, state.risk);
    var lvl = risk.level;
    var col = lvl === 'low' ? 'var(--green)' : lvl === 'medium' ? 'var(--amber)' : 'var(--red)';
    var pf = M.portfolio(list, state.capital, state.horizon);
    var sparkVals = [];
    if (pf) {
      var step = Math.max(1, Math.floor(pf.days / 40));
      for (var i = 0; i < pf.days; i += step) sparkVals.push(pf.path[i]);
    }
    box.innerHTML = '<span class="ib-risk-val" style="color:' + col + '">' + risk.combined.toFixed(1) + '</span>' +
      '<span class="ib-risk-lbl" style="color:' + col + '">' + t('risk.' + (lvl === 'medium' ? 'medium' : lvl)) + '</span>' +
      (sparkVals.length ? C.spark(sparkVals, pf && pf.totalRet >= 0 ? '#3BE58B' : '#FF5C6C') : '');

    /* behavioural bias detection */
    var biases = [];
    if (pf) {
      if (pf.totalRet > 1.2) biases.push(['recency', 'a'], ['fomo', 'a']);
      if (pf.mdd < -0.55) biases.push(['loss', 'b']);
      if (pf.fromPeak < -0.3) biases.push(['anchor', 'a']);
    }
    if (risk.maxCat && risk.catShare >= 0.75 && list.length >= 3) biases.push(['conc', 'a']);
    if (list.some(function (tk) { return tk.launchYear >= 2023; })) biases.push(['survivor', 'b']);
    if (risk.unlock > 45) biases.push(['unlock', 'a']);
    var crs = M.cycleRelativeStrength(list[0]);
    if (crs && crs.ratio && crs.ratio > 2) biases.push(['overconf', 'a']);
    var seen = {};
    biases = biases.filter(function (b) { if (seen[b[0]]) return false; seen[b[0]] = 1; return true; }).slice(0, 4);
    if (!biases.length) biases.push(['dispos', 'b']);
    $('#biasList').innerHTML = biases.map(function (b) {
      return '<span class="bias ' + b[1] + '">' + t('bias.' + b[0]) + '</span>';
    }).join('');
  }

  function renderChrome() {
    var st = window.LIVE.state;
    var inf = window.LIVE.info();
    var pill = $('#livePill'), lbl = $('#liveLabel');

    pill.setAttribute('data-state', st.mode);
    var mobile = uiMode === 'mobile';
    if (st.mode === 'live') {
      lbl.textContent = mobile ? 'LIVE' : t('c.live') + ' · COINGECKO';
    } else if (st.mode === 'snapshot') {
      lbl.textContent = mobile ? 'SNAP · ' + inf.age : t('c.snapshot') + ' · ' + inf.age;
    } else {
      lbl.textContent = mobile ? (st.attempts ? 'MODEL' : 'MODEL') : t('c.model') + (st.attempts ? ' · FALLBACK' : '');
    }

    var syncTxt = inf.ts ? new Date(inf.ts).toLocaleTimeString() : '—';
    pill.title = (st.mode === 'live'
      ? 'Live public API · CoinGecko · synced ' + syncTxt
      : st.mode === 'snapshot'
        ? 'Snapshot of public API data · captured ' + inf.age + ' ago · TTL ' + inf.ttlMin + 'm' +
          (st.error ? ' · last refresh failed (' + st.error + ')' : '')
        : 'No public feed reachable (' + (st.error || 'offline') + ') — deterministic model in use')
      + ' · ' + t('c.retry');

    var d = M.dateOf(M.AS_OF);
    $('#asOf').textContent = d.getUTCDate() + ' ' + d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }) + ' ' + d.getUTCFullYear();

    syncProvBadge();
  }
  /* the provenance badge lives inside the drawer now — refresh it wherever it is */
  function syncProvBadge() {
    var st = window.LIVE.state, inf = window.LIVE.info();
    var badge = $('#dsBadge');
    if (badge) {
      badge.textContent = st.mode === 'live' ? 'LIVE · PUBLIC API'
        : st.mode === 'snapshot' ? 'SNAPSHOT · PUBLIC API'
        : 'PUBLIC API · MODEL FALLBACK';
      badge.title = st.mode === 'snapshot' ? t('snap.badge', { age: inf.age, ttl: inf.ttlMin }) : '';
    }
  }

  /* ============================================================
     RENDER
     ============================================================ */
  function render() {
    buildColHeads();
    syncURL();
    renderChrome();
    renderPrices();
    renderLeft();
    renderCenter();
    renderRight();
    renderFooter();
    if (window.SCREENER) {
      window.SCREENER.setProfile(state.risk);
      if (window.SCREENER.isOpen()) window.SCREENER.render();
    }
  }

  /* ============================================================
     METHODOLOGY DRAWER
     ============================================================ */
  function drawerHTML() {
    var t2 = t;
    var rows = [
      ['conservative', 15, 35], ['moderate', 20, 40], ['aggressive', 26, 48]
    ];
    return '' +
      '<h3>' + t2('method.prov') + '</h3>' +
      '<div class="prov-note"><p class="prov-statement">' + t2('ds.statement') + '</p>' +
      '<span class="ds-badge" id="dsBadge">' + t2('ds.badge') + '</span></div>' +
      '<p>' + t2('method.provP') + '</p>' +
      (function () {
        var inf = window.UNLOCKS ? window.UNLOCKS.info() : { mode: 'model', count: 0, generatedAt: null };
        var liveUnlock = inf.mode === 'live' || inf.mode === 'curated';
        var priceMode = window.LIVE.info().mode;   /* live | snapshot | model */
        var priceLabel = priceMode === 'live' ? t2('method.src.live')
          : priceMode === 'snapshot' ? t2('method.src.snapshot') : t2('method.src.model');
        var rows = [
          [t2('method.src.prices'), priceLabel, priceMode === 'live' ? 'ok' : 'warn'],
          [t2('method.src.unlocks'), (function () {
            if (inf.mode === 'model') return t2('method.src.model');
            var src = inf.sources || {};
            var prov = 0, cur = 0, non = 0;
            Object.keys(src).forEach(function (k) {
              if (src[k] === 'provider') prov++;
              else if (src[k] === 'none') non++;
              else if (src[k] === 'curated') cur++;
            });
            var bits = [];
            if (prov) bits.push((inf.provider || t2('method.src.live')) + ' · ' + prov);
            if (cur) bits.push(t2('method.src.curated') + ' · ' + cur);
            if (non) bits.push(t2('method.src.noVesting') + ' · ' + non);
            return bits.length ? bits.join(' + ') : t2('method.src.model');
          })(), liveUnlock ? 'ok' : 'warn'],
          [t2('method.src.history'), t2('method.src.model'), 'warn'],
          [t2('method.src.supply'), t2('method.src.snapshot'), 'dim']
        ];
        return '<h3>' + t2('method.src') + '</h3><p>' + t2('method.srcP') + '</p>' +
          '<table class="drawer-table src-table">' + rows.map(function (r) {
            return '<tr><td>' + r[0] + '</td><td><span class="src-state mini is-' + (r[2] === 'ok' ? 'live' : r[2] === 'warn' ? 'model' : 'dim') + '">' + r[1] + '</span></td></tr>';
          }).join('') + '</table>' +
          (liveUnlock && inf.generatedAt ? '<p class="dim">' + t2('method.src.snapNote', { d: inf.generatedAt.slice(0, 10) }) + '</p>' : '');
      })() +
      '<p class="dim src-caption">' + t2('method.srcBadges') + '</p>' +
      '<div class="badge-row">' + ['CoinGecko', 'Tokenomist', 'CryptoRank', 'DefiLlama', 'Vesting contracts', 'On-chain holders', 'Perp funding feeds'].map(function (s) { return '<span class="src-badge">' + s + '</span>'; }).join('') +
      '<span class="src-badge build">build ' + BUILD + '</span></div>' +
      (function () {
        var inf = window.LIVE.info();
        var rows = [
          [t2('snap.mode'), inf.mode.toUpperCase()],
          [t2('snap.captured'), inf.ts ? t2('snap.ago', { v: inf.age }) : '—'],
          [t2('snap.entries'), String(inf.count)],
          [t2('snap.size'), (inf.bytes / 1024).toFixed(1) + ' kB'],
          [t2('snap.ttl'), inf.ttlMin + ' min'],
          [t2('snap.key'), '<code>' + inf.key + '</code>']
        ];
        return '<h3>' + t2('method.snap') + '</h3><p>' + t2('method.snapP') + '</p>' +
          '<table class="drawer-table">' + rows.map(function (r) {
            return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>';
          }).join('') + '</table>';
      })() +
      '<h3>' + t2('method.risk') + '</h3>' +
      '<p>' + t2('method.riskP') + '</p>' +
      '<div class="formula"><div class="hl-a">' + t2('method.c1') + ' · 0.40</div><div class="dim">' + t2('method.c1f') + '</div>' +
      '<div style="margin-top:6px" class="hl">' + t2('method.c2') + ' · 0.35</div><div class="dim">' + t2('method.c2f') + '</div>' +
      '<div style="margin-top:6px" class="hl-r">' + t2('method.c3') + ' · 0.25</div><div class="dim">' + t2('method.c3f') + '</div></div>' +
      '<h3>' + t2('method.norm') + '</h3><p>' + t2('method.normP') + '</p>' +
      '<h3>' + t2('method.thr') + '</h3><p>' + t2('method.thrP') + '</p>' +
      '<table class="drawer-table">' + rows.map(function (r) {
        return '<tr><td>' + t2('risk.' + r[0]) + '</td><td>&lt;' + r[1] + ' / ' + r[1] + '–' + r[2] + ' / &gt;' + r[2] + '</td></tr>';
      }).join('') + '</table>' +
      '<h3>' + t2('method.metrics') + '</h3><p>' + t2('method.metricsP') + '</p>' +
      '<h3>' + t2('method.dca') + '</h3><p>' + t2('method.dcaP') + '</p>' +
      '<h3>' + t2('method.cyc') + '</h3><p>' + t2('method.cycP') + '</p>' +
      '<table class="drawer-table">' + M.PHASES.map(function (p) {
        return '<tr><td>' + t2('cyc.c' + p.cycle) + ' · ' + t2('phase.' + p.phase) + '</td><td class="muted">' + p.start + ' → ' + p.end + '</td></tr>';
      }).join('') + '</table>' +
      '<h3>' + t2('method.limits') + '</h3><p>' + t2('method.limitsP') + '</p>' +
      '<h3>' + t2('method.credits') + '</h3><p class="credit-line">' + t2('credit.line') + '</p>' +
      '<h3>' + t2('method.disclaimer') + '</h3><p class="muted">' + t2('method.disclaimerP') + '</p>';
  }
  function openDrawer() {
    $('#drawerBody').innerHTML = drawerHTML();
    syncProvBadge();
    $('#drawer').hidden = false;
    $('#drawerScrim').hidden = false;
  }
  function closeDrawer() {
    $('#drawer').hidden = true;
    $('#drawerScrim').hidden = true;
  }

  /* ============================================================
     EVENTS
     ============================================================ */
  function bindEvents() {
    /* search */
    var input = $('#tokenSearch');
    input.addEventListener('focus', function () { state.open = true; state.activeIdx = -1; renderDrop(); });
    input.addEventListener('input', function () {
      state.search = input.value;
      state.open = true;
      state.activeIdx = -1;
      renderDrop();
    });
    input.addEventListener('keydown', function (e) {
      var flat = state._flat || [];
      if (e.key === 'ArrowDown') { e.preventDefault(); state.activeIdx = Math.min(flat.length - 1, state.activeIdx + 1); renderDrop(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); state.activeIdx = Math.max(0, state.activeIdx - 1); renderDrop(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var sym = flat[state.activeIdx] || flat[0];
        if (sym) addToken(sym);
      } else if (e.key === 'Escape') { state.open = false; renderDrop(); input.blur(); }
    });

    document.addEventListener('click', function (e) {
      /* dropdown item */
      var add = e.target.closest && e.target.closest('[data-add]');
      if (add) { addToken(add.getAttribute('data-add')); return; }
      var foc = e.target.closest && e.target.closest('[data-act="focus"]');
      if (foc) { state.open = true; state.search = ''; renderDrop(); $('#tokenSearch').focus(); return; }
      var cat = e.target.closest && e.target.closest('[data-cat]');
      if (cat) {
        var c = cat.getAttribute('data-cat');
        state.search = c; state.open = true;
        var inp2 = $('#tokenSearch'); if (inp2) inp2.value = c;
        renderDrop();
        var first = document.querySelector('#searchDrop [data-add]');
        if (first) addToken(first.getAttribute('data-add'));
        return;
      }
      var rm = e.target.closest && e.target.closest('[data-rm]');
      if (rm) { removeToken(rm.getAttribute('data-rm')); return; }
      if (!e.target.closest || !e.target.closest('#searchWrap')) { state.open = false; renderDrop(); }

      /* chips outside */
      var leg = e.target.closest && e.target.closest('[data-leg]');
      if (leg) {
        var s = leg.getAttribute('data-leg');
        state.hidden[s] = !state.hidden[s];
        renderLeft(); return;
      }
      var cyc = e.target.closest && e.target.closest('[data-cyc]');
      if (cyc) { state.cycleView = cyc.getAttribute('data-cyc'); renderLeft(); return; }
      var rng = e.target.closest && e.target.closest('[data-range]');
      if (rng) { state.range = rng.getAttribute('data-range'); renderLeft(); return; }
      if (e.target.closest && e.target.closest('[data-log]')) { state.log = !state.log; renderLeft(); return; }
      var simBtn = e.target.closest && e.target.closest('[data-sim]');
      if (simBtn) { state.sim = simBtn.getAttribute('data-sim'); renderRight(); return; }
      var f = e.target.closest && e.target.closest('[data-formula]');
      if (f) {
        var ex = document.querySelector('.formula-extra');
        if (ex) ex.classList.toggle('show');
        f.textContent = t('risk.detail') + (ex && ex.classList.contains('show') ? ' −' : ' +');
        return;
      }
      var hb = e.target.closest && e.target.closest('[data-h]');
      if (hb) { state.horizon = hb.getAttribute('data-h'); segSet('#horizonSeg', 'h', state.horizon); render(); return; }
      var rb = e.target.closest && e.target.closest('[data-r]');
      if (rb) { state.risk = rb.getAttribute('data-r'); segSet('#riskSeg', 'r', state.risk); render(); return; }
      var pb = e.target.closest && e.target.closest('[data-amt]');
      if (pb) {
        state.capital = +pb.getAttribute('data-amt');
        $('#capital').value = state.capital.toLocaleString('en-US');
        document.querySelectorAll('#sizePresets button').forEach(function (b) { b.classList.toggle('active', +b.getAttribute('data-amt') === state.capital); });
        render(); return;
      }
    });

    /* capital */
    var cap = $('#capital');
    cap.addEventListener('input', function () {
      var v = +cap.value.replace(/[^0-9.]/g, '');
      if (!isNaN(v) && v > 0) { state.capital = v; render(); }
      document.querySelectorAll('#sizePresets button').forEach(function (b) {
        b.classList.toggle('active', +b.getAttribute('data-amt') === state.capital);
      });
    });
    cap.addEventListener('blur', function () {
      cap.value = Math.round(state.capital).toLocaleString('en-US');
    });

    /* language */
    $('#langSwitch').addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (!b) return;
      var l = b.getAttribute('data-lang');
      document.querySelectorAll('#langSwitch button').forEach(function (x) { x.classList.toggle('active', x === b); });
      window.I18N.set(l);
      renderChips(); render(); renderDrop();
      if (!$('#drawer').hidden) openDrawer();
    });

    /* live retry */
    $('#livePill').addEventListener('click', function () {
      window.LIVE.sync(state.tokens, { force: true });
    });

    /* share + install */
    ['#shareBtn', '#mbShareBtn'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.addEventListener('click', shareLink);
    });
    ['#installBtn', '#mbInstallBtn'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.addEventListener('click', installApp);
    });

    /* mobile navigation + setup sheet */
    navButtons().forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });
    ['#mbSheetClose', '#mbSheetDone'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.addEventListener('click', function () { closeSheet(); });
    });
    var deskBtn = $('#mbDeskBtn');
    if (deskBtn) deskBtn.addEventListener('click', function () { closeSheet(); showMobileNotice(); });
    var sheetScrim = $('#mbSheetScrim');
    if (sheetScrim) sheetScrim.addEventListener('click', closeSheet);

    /* native-feeling horizontal swipe between the three panels */
    var sw = { x: 0, y: 0, t: 0 };
    var deckEl = document.getElementById('deck');
    if (deckEl) {
      deckEl.addEventListener('touchstart', function (e) {
        if (uiMode !== 'mobile' || e.touches.length !== 1) return;
        sw.x = e.touches[0].clientX; sw.y = e.touches[0].clientY; sw.t = Date.now();
      }, { passive: true });
      deckEl.addEventListener('touchend', function (e) {
        if (uiMode !== 'mobile' || !sw.x) return;
        var t = e.changedTouches[0];
        var dx = t.clientX - sw.x, dy = t.clientY - sw.y;
        sw.x = 0;
        if (Date.now() - sw.t > 900) return;
        if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        var i = TAB_ORDER.indexOf(mobileTab);
        if (dx < 0 && i < TAB_ORDER.length - 1) setTab(TAB_ORDER[i + 1]);
        else if (dx > 0 && i > 0) setTab(TAB_ORDER[i - 1]);
      }, { passive: true });
    }

    /* mobile notice */
    var mbOv = $('#mbOverlay');
    if (mbOv) {
      mbOv.addEventListener('click', function (e) { if (e.target === mbOv) hideMobileNotice(true); });
    }
    var mbGo = $('#mbGo');
    if (mbGo) mbGo.addEventListener('click', function () { hideMobileNotice(true); });
    var mbPill = $('#mbReopen');
    if (mbPill) mbPill.addEventListener('click', function () { showMobileNotice(); });

    /* column rails — collapse / full-width focus */
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-colact]') : null;
      if (!b) return;
      e.preventDefault();
      toggleCol(b.getAttribute('data-colact'), b.getAttribute('data-col'));
    });

    /* drawer */
    var scrBtn = $('#scrBtn');
    if (scrBtn) scrBtn.addEventListener('click', function () { if (window.SCREENER) window.SCREENER.open(); });
    $('#methodBtn').addEventListener('click', openDrawer);
    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#drawerScrim').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (mobileOpen()) { hideMobileNotice(true); return; }
        if (window.SCREENER && window.SCREENER.isOpen()) { window.SCREENER.close(); return; }
        if (!$('#mbSheet').hidden) { closeSheet(); return; }
        if (layout.focus) { toggleCol('unfocus'); return; }
        closeDrawer();
      }
      if (e.key === '/' && document.activeElement !== input && !e.metaKey && !e.ctrlKey) {
        e.preventDefault(); input.focus();
      }
    });

    /* resize */
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { applyUIMode(); render(); syncMobileChrome(); }, 160);
    });

    window.LIVE.onChange(function () {
      renderChrome();
      if (window.LIVE.state.mode === 'live') render();
      if (!$('#drawer').hidden) openDrawer();
    });

    window.I18N.onChange(function () { render(); });
  }
  function segSet(sel, attr, val) {
    document.querySelectorAll(sel + ' button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-' + attr) === val);
    });
  }

  /* reflect the current state in the control bar (boot, share links, deep links) */
  function syncControls() {
    var cap = $('#capital');
    if (cap) cap.value = Math.round(state.capital).toLocaleString('en-US');
    segSet('#horizonSeg', 'h', state.horizon);
    segSet('#riskSeg', 'r', state.risk);
    document.querySelectorAll('#sizePresets button').forEach(function (b) {
      b.classList.toggle('active', +b.getAttribute('data-amt') === state.capital);
    });
    document.querySelectorAll('#langSwitch button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-lang') === lang());
    });
  }

  /* ============================================================
     BOOT
     ============================================================ */
  function boot() {
    window.I18N.apply();
    loadLayout();
    applyURL();
    window.I18N.apply();
    uiMode = mobileUIWanted() ? 'mobile' : 'desktop';
    document.documentElement.setAttribute('data-ui', uiMode);
    syncControls();
    registerSW();
    if (window.SCREENER) {
      window.SCREENER.setProfile(state.risk);
      window.SCREENER.init();
      window.SCREENER.setChangeHook(function (open) {
        syncURL();
        if (uiMode === 'mobile') {
          if (open) mobileTab = 'screener';
          else if (mobileTab === 'screener') mobileTab = 'left';
          paintTabs();
        }
      });
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installEvent = e;
      revealInstall();
    });
    window.addEventListener('appinstalled', function () { installEvent = null; revealInstall(); toast(t('install.done')); });
    bindPullToRefresh();
    if (window.UNLOCKS) {
      window.UNLOCKS.load(function () {
        window.MODEL.resetUnlocks();
        render();
      });
    }
    if (bootScreen && window.SCREENER) window.SCREENER.open();
    /* paint from the snapshot first — a re-open shows data instantly
       and skips the network entirely while the snapshot is fresh */
    window.LIVE.hydrate();
    renderChips();
    render();
    bindEvents();
    applyUIMode();
    bootMobileNotice();
    if (uiMode === 'mobile') { paintTabs(); render(); }
    window.LIVE.sync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.APP = { state: state, render: render, add: addToken, remove: removeToken, openDrawer: openDrawer, prices: renderPrices,
    share: shareLink, url: buildURL, toast: toast, haptic: haptic,
    applyParams: function (search) { applyURL(search); syncControls(); renderChips(); render(); },
    refresh: function () { return needleRefresh(); },
    mobile: {
      show: showMobileNotice, hide: hideMobileNotice, handheld: handheld, open: mobileOpen,
      tab: setTab, sheet: openSheet, closeSheet: closeSheet, mode: function () { return uiMode; },
      force: function (on) { forceUI = !!on; applyUIMode(); if (uiMode === 'mobile') { paintTabs(); render(); } }
    } };
})();
