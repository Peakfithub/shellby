// Shellby site translation.
// English is the site's own text. Spanish comes from /i18n/es.js, a dictionary written for Shellby
// (exact English text -> Spanish), applied to the page after it loads and to anything the page adds later.
// Other languages open the page through Google Translate's website proxy (automatic translation).
// The choice is kept in localStorage; ?lang=es or ?lang=en in a link sets it.
(function () {
  var host = location.hostname;
  if (/translate\.goog$/.test(host)) return; // already inside Google's translated copy
  var KEY = 'shellby_lang';
  var SUPPORTED = { en: 'English', es: 'Español' };
  var AUTO = [['fr', 'Français'], ['pt', 'Português'], ['vi', 'Tiếng Việt'], ['zh-CN', '中文'], ['ko', '한국어'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['tl', 'Tagalog']];

  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var q = new URLSearchParams(location.search).get('lang');
  var lang = SUPPORTED[q] ? q : stored();
  if (SUPPORTED[q]) store(q);
  if (!SUPPORTED[lang]) {
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
    lang = /^es\b/i.test(nav) ? 'es' : 'en';
  }
  window.ShellbyLang = lang;
  var root = document.documentElement;

  var css = document.createElement('style');
  css.textContent = 'html.i18n-wait body{opacity:0}' +
    '.lang-switch{position:relative;flex:none;z-index:80}' +
    '.lang-btn{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border:1.5px solid var(--ink,#121212);border-radius:999px;background:var(--panel,#fff);color:var(--ink,#121212);font:600 14px/1 Inter,system-ui,sans-serif;cursor:pointer}' +
    '.lang-btn:hover{background:#ebe9e1}.lang-btn:focus-visible{outline:3px solid #FFC72C;outline-offset:2px}' +
    '.lang-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:60;min-width:220px;padding:8px;background:var(--panel,#fff);border:1.5px solid var(--ink,#121212);border-radius:16px;box-shadow:0 18px 40px rgba(18,18,18,.18)}' +
    '.lang-menu a{display:block;padding:9px 12px;border-radius:10px;color:var(--ink,#121212);text-decoration:none;font-size:15px}' +
    '.lang-menu a:hover,.lang-menu a:focus-visible{background:#F5F4EF}.lang-menu a[aria-current]{font-weight:700;background:#FFF3CC}' +
    '.lang-menu p{margin:8px 12px 4px;font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:var(--muted,#4A4A45)}' +
    '.topbar.has-lang{position:relative;padding-right:120px;padding-left:120px}.topbar .lang-switch{position:absolute;z-index:80;right:16px;top:50%;transform:translateY(-50%);text-align:left;font-weight:400}.topbar .lang-btn{height:30px;padding:0 12px;font-size:13px;background:transparent}.topbar .lang-btn:hover{background:rgba(255,255,255,.45)}' +
    '.i18n-note{margin:0 0 20px;padding:12px 16px;border-radius:12px;background:#FFF3CC;font-size:14px}' +
    '.lang-btn .lang-word{display:none}@media (max-width:860px){.lang-btn{height:48px;padding:0 12px}}';
  document.head.appendChild(css);

  var D = null, PATTERNS = [];
  if (lang === 'es') {
    root.classList.add('i18n-wait');
    setTimeout(function () { root.classList.remove('i18n-wait'); }, 2500);
    var s = document.createElement('script');
    s.src = '/i18n/es.js?v=2';
    s.onload = function () { D = window.SHELLBY_ES || {}; PATTERNS = (D.p || []).map(function (p) { return [new RegExp(p[0]), p[1]]; }); start(); };
    s.onerror = function () { root.classList.remove('i18n-wait'); };
    document.head.appendChild(s);
  }

  // ---------- translating ----------
  function norm(t) { return t.replace(/\s+/g, ' ').trim(); }
  function tr(text) {
    var k = norm(text);
    if (!k || !/[A-Za-z]/.test(k)) return null;
    var t = D.t[k];
    if (t != null) return t;
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = k.match(PATTERNS[i][0]);
      if (m) return PATTERNS[i][1].replace(/\$(\d)/g, function (_, n) { var v = m[+n] || ''; return D.t[v] != null ? D.t[v] : v; });
    }
    if (k.indexOf(' · ') > 0) { // "Style · detail · detail": translate each part
      var parts = k.split(' · '), hit = false;
      var out = parts.map(function (p) { var x = tr(p); if (x != null) { hit = true; return x; } return p; });
      if (hit) return out.join(' · ');
    }
    return null;
  }
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 };
  function skipped(el) {
    for (; el && el !== document.body; el = el.parentNode) {
      if (el.nodeType === 1 && (SKIP[el.nodeName] || el.hasAttribute('data-no-i18n'))) return true;
    }
    return false;
  }
  function doText(node) {
    var v = node.nodeValue;
    var t = tr(v);
    if (t == null || t === norm(v)) return;
    var lead = /^[.,:;!?)]/.test(t) ? '' : v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
    node.nodeValue = lead + t + trail;
  }
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v) { var t = tr(v); if (t != null && t !== v) el.setAttribute(ATTRS[i], t); }
    }
  }
  function walk(rootEl) {
    if (!rootEl || skipped(rootEl.nodeType === 1 ? rootEl : rootEl.parentNode)) return;
    if (rootEl.nodeType === 3) { doText(rootEl); return; }
    if (rootEl.nodeType !== 1) return;
    doAttrs(rootEl);
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { if (n.nodeType === 1 && (SKIP[n.nodeName] || n.hasAttribute('data-no-i18n'))) { if (n.nodeName === 'TEXTAREA') doAttrs(n); return NodeFilter.FILTER_REJECT; } return NodeFilter.FILTER_ACCEPT; }
    });
    var n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function head() {
    var t = tr(document.title); if (t) document.title = t;
    ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]'].forEach(function (sel) {
      var m = document.querySelector(sel); if (m) { var x = tr(m.getAttribute('content') || ''); if (x) m.setAttribute('content', x); }
    });
  }
  function legalNote() {
    if (!/\/(terms|privacy|returns|shipping)(\.html)?$/.test(location.pathname)) return;
    var h1 = document.querySelector('main h1, h1'); if (!h1 || document.querySelector('.i18n-note')) return;
    var p = document.createElement('p'); p.className = 'i18n-note'; p.setAttribute('data-no-i18n', '');
    p.innerHTML = 'Esta es una traducción de cortesía. Si hay alguna diferencia, la versión en inglés es la que aplica. <a href="?lang=en">Ver en inglés</a>';
    h1.insertAdjacentElement('afterend', p);
  }
  var started = false;
  function start() {
    if (started || !D) return;
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); return; }
    started = true;
    root.lang = 'es';
    head(); walk(document.body); legalNote();
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'characterData') { if (!skipped(m.target.parentNode)) doText(m.target); }
        else if (m.type === 'attributes') { if (!skipped(m.target)) doAttrs(m.target); }
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var tt = new MutationObserver(function () { var t = tr(document.title); if (t && t !== document.title) document.title = t; });
    if (document.querySelector('title')) tt.observe(document.querySelector('title'), { childList: true });
    root.classList.remove('i18n-wait');
  }

  // ---------- language switcher ----------
  function withLang(l) { var u = new URL(location.href); u.searchParams.set('lang', l); return u.pathname + u.search + u.hash; }
  function autoUrl(code) {
    var u = new URL(location.href); u.searchParams.delete('lang');
    return 'https://' + host.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog' + u.pathname + (u.search ? u.search + '&' : '?') +
      '_x_tr_sl=en&_x_tr_tl=' + code + '&_x_tr_hl=' + code + '&_x_tr_pto=wapp' + u.hash;
  }
  function switcher() {
    var header = document.querySelector('header.nav');
    if (!header || header.querySelector('.lang-switch')) return;
    var es = lang === 'es';
    var box = document.createElement('div'); box.className = 'lang-switch'; box.setAttribute('data-no-i18n', '');
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lang-btn';
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', es ? 'Idioma: Español. Cambiar idioma' : 'Language: English. Change language');
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>' +
      '<span>' + (es ? 'ES' : 'EN') + '</span><span class="lang-word">' + (es ? 'Español' : 'English') + '</span>';
    var menu = document.createElement('div'); menu.className = 'lang-menu'; menu.hidden = true;
    var html = '';
    Object.keys(SUPPORTED).forEach(function (l) { html += '<a href="' + withLang(l) + '" data-lang="' + l + '" lang="' + l + '"' + (l === lang ? ' aria-current="true"' : '') + '>' + SUPPORTED[l] + '</a>'; });
    html += '<p>' + (es ? 'Otros idiomas (automático)' : 'Other languages (automatic)') + '</p>';
    AUTO.forEach(function (a) { html += '<a href="' + autoUrl(a[0]) + '" lang="' + a[0] + '" rel="nofollow">' + a[1] + '</a>'; });
    menu.innerHTML = html;
    box.appendChild(btn); box.appendChild(menu);
    // Wide screens: in the yellow top bar when the page has one (the home header is full);
    // otherwise, and on phones, in the header next to the menu button.
    var bar = document.querySelector('.topbar'), wide = matchMedia('(min-width: 861px)');
    function place() {
      if (bar && wide.matches) { bar.classList.add('has-lang'); bar.appendChild(box); return; }
      if (bar) bar.classList.remove('has-lang');
      var toggle = header.querySelector('.nav-toggle');
      if (toggle) header.insertBefore(box, toggle); else header.appendChild(box);
    }
    place();
    if (wide.addEventListener) wide.addEventListener('change', place);
    function open(v) { menu.hidden = !v; btn.setAttribute('aria-expanded', String(v)); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); open(menu.hidden); });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
    menu.addEventListener('click', function (e) { var a = e.target.closest('a[data-lang]'); if (a) store(a.getAttribute('data-lang')); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', switcher); else switcher();
})();
