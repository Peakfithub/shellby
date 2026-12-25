// Shellby: where visitors came from, and the newsletter signup.
//
// 1. Source. When a visitor arrives from an ad or another site, remember how (Google Ads click id,
//    utm_ tags, Google free-listing click, referring site) in this browser's localStorage: the first
//    visit and the latest one. Checkout sends it along (window.ShellbySource()) so each order records
//    its source; Admin → Sales by source adds them up. Nothing is sent to any other company.
// 2. Newsletter. Fills every <div data-newsletter> with a signup form, and shows a small popup once
//    per visitor (after 12 seconds or half a page of scrolling), never again for 30 days after it is
//    closed, and never after they sign up. No popup on checkout, account or admin pages.
(() => {
  const KEY = 'shellby_src';
  const NEWS = 'shellby_news';
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  // ---------- source ----------
  const q = new URLSearchParams(location.search);
  const touch = {};
  ['gclid', 'gbraid', 'wbraid', 'srsltid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((k) => {
    const v = q.get(k); if (v) touch[k] = v.slice(0, 300);
  });
  let ref = '';
  try { const r = document.referrer && new URL(document.referrer); if (r && r.hostname !== location.hostname) ref = r.hostname; } catch { /* none */ }
  if (ref) touch.ref = ref;
  const saved = get(KEY) || {};
  if (Object.keys(touch).length) {
    touch.landing = location.pathname.slice(0, 150);
    touch.at = new Date().toISOString();
    if (!saved.first) saved.first = touch;
    saved.last = touch;
    put(KEY, saved);
  } else if (!saved.first) {
    saved.first = saved.last = { landing: location.pathname.slice(0, 150), at: new Date().toISOString() };
    put(KEY, saved);
  }
  window.ShellbySource = () => get(KEY) || null;

  // ---------- newsletter ----------
  const state = get(NEWS) || {};
  const done = () => state.subscribed;
  const css = document.createElement('style');
  css.textContent = `
.news-form{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.news-form input[type=email]{flex:1 1 220px;min-width:0;height:48px;padding:0 16px;border:1.5px solid #121212;border-radius:999px;font:400 16px/1 Inter,system-ui,sans-serif;background:#fff;color:#121212}
.news-form input[type=email]:focus-visible{outline:3px solid #FFC72C;outline-offset:2px}
.news-form button{height:48px;padding:0 22px;border:1.5px solid #121212;border-radius:999px;background:#FFC72C;color:#121212;font:700 16px/1 'Space Grotesk',Inter,sans-serif;cursor:pointer}
.news-form button:disabled{opacity:.6;cursor:wait}
.news-form .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.news-msg{margin:8px 0 0;font-size:14px}
.news-band{background:#fff;border:1.5px solid #121212;border-radius:24px;padding:24px;display:flex;flex-wrap:wrap;gap:16px 28px;align-items:center;margin:0 0 28px}
.news-band h2{margin:0 0 4px;font:700 24px/1.2 'Space Grotesk',Inter,sans-serif}
.news-band p{margin:0;color:#4A4A45}
.news-band .news-copy{flex:1 1 280px}.news-band .news-box{flex:1 1 340px}
.news-pop{position:fixed;inset:auto 16px 16px auto;z-index:90;width:min(380px,calc(100vw - 32px));background:#fff;border:1.5px solid #121212;border-radius:22px;box-shadow:0 20px 50px rgba(18,18,18,.25);padding:22px 22px 20px;font-family:Inter,system-ui,sans-serif;color:#121212}
.news-pop h2{margin:0 36px 6px 0;font:700 22px/1.2 'Space Grotesk',Inter,sans-serif}
.news-pop p{margin:0 0 14px;font-size:15px;line-height:1.45;color:#4A4A45}
.news-pop .x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:50%;background:transparent;cursor:pointer;font-size:24px;line-height:1;color:#121212}
.news-pop .x:hover{background:#F5F4EF}.news-pop .x:focus-visible{outline:3px solid #FFC72C}
.news-pop .stripe{height:6px;margin:-22px -22px 16px;border-radius:20px 20px 0 0;background:#FFC72C}
@media (prefers-reduced-motion:no-preference){.news-pop{animation:newsIn .25s ease-out}@keyframes newsIn{from{transform:translateY(16px);opacity:0}}}`;
  document.head.appendChild(css);

  function form(source, onDone) {
    const f = document.createElement('form');
    f.className = 'news-form'; f.noValidate = true;
    const id = 'news-' + source + '-' + Math.random().toString(36).slice(2, 7);
    f.innerHTML = `<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<label for="${id}" class="hp">Email address</label>
<input id="${id}" type="email" name="email" required autocomplete="email" placeholder="Your email address">
<button type="submit">Get 10% off</button>`;
    const msg = document.createElement('p'); msg.className = 'news-msg'; msg.setAttribute('role', 'status');
    const wrap = document.createElement('div'); wrap.append(f, msg);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg.textContent = 'Please enter a valid email address.'; f.email.focus(); return; }
      const btn = f.querySelector('button'); btn.disabled = true;
      try {
        const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, source, website: f.website.value, src: window.ShellbySource() }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
        state.subscribed = new Date().toISOString(); put(NEWS, state);
        f.hidden = true;
        msg.textContent = j.already ? "You're already on the list. Thanks!" : "You're in! Check your inbox for your 10% code.";
        if (onDone) onDone();
      } catch (err) { msg.textContent = err.message; btn.disabled = false; }
    });
    return wrap;
  }

  document.querySelectorAll('[data-newsletter]').forEach((el) => {
    el.classList.add('news-band');
    el.innerHTML = '<div class="news-copy"><h2>New designs every week</h2><p>Join the Shellby newsletter for new cases, seasonal picks and deals. Get 10% off your first case.</p></div>';
    const box = document.createElement('div'); box.className = 'news-box';
    if (done()) { const p = document.createElement('p'); p.textContent = "You're on the list. Thanks!"; box.appendChild(p); } else box.appendChild(form(el.dataset.newsletter || 'footer'));
    el.appendChild(box);
  });

  // ---------- popup ----------
  const noPop = /^\/(account|admin|success)(\.html)?$/.test(location.pathname) || q.has('session_id');
  const snoozed = state.closedAt && Date.now() - Date.parse(state.closedAt) < 30 * 86400000;
  if (done() || noPop || snoozed) return;
  let shown = false;
  function show() {
    if (shown || document.querySelector('dialog[open]')) return;
    // The page's own signup box is on screen: no need for the popup right now.
    const band = [...document.querySelectorAll('.news-band')].some((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
    if (band) return;
    shown = true; window.removeEventListener('scroll', onScroll);
    const pop = document.createElement('section');
    pop.className = 'news-pop'; pop.setAttribute('aria-label', 'Newsletter signup');
    pop.innerHTML = '<div class="stripe"></div><h2>10% off your first case</h2><p>Join our newsletter for new designs every week and members-only deals.</p>';
    const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
    const close = () => { pop.remove(); if (!done()) { state.closedAt = new Date().toISOString(); put(NEWS, state); } };
    x.addEventListener('click', close);
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    pop.append(x, form('popup', () => setTimeout(() => pop.remove(), 4000)));
    document.body.appendChild(pop);
  }
  const onScroll = () => { if (window.scrollY > (document.documentElement.scrollHeight - innerHeight) * 0.5) show(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(show, 12000);
})();
