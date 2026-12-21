(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const params = new URLSearchParams(location.search);
  const money = (c) => '$' + (Number(c || 0) / 100).toFixed(2);
  const when = (iso) => iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const time = (iso) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function api(url, body) {
    const res = await fetch(url, body === undefined ? { headers: { 'X-Shellby': '1' } } : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shellby': '1' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }
  function note(form, msg, ok) { const n = $('.notice', form); n.textContent = msg || ''; n.hidden = !msg; n.classList.toggle('ok', !!ok); n.classList.toggle('error', !ok); }

  let me = null;
  let pollTimer = null;

  // ---------- signed-out views ----------
  function showAuth(which) {
    $('#authView').hidden = false; $('#memberView').hidden = true;
    ['signIn', 'register', 'forgot', 'reset'].forEach((id) => { $('#' + id).hidden = id !== which; });
    const first = $(`#${which} input`); if (first) first.focus();
  }
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => showAuth(b.dataset.show)));

  function bindForm(id, fn) {
    const form = $(id);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', form); btn.disabled = true; note(form, '');
      try { await fn(Object.fromEntries(new FormData(form)), form); } catch (err) { note(form, err.message); }
      btn.disabled = false;
    });
  }
  bindForm('#signInForm', async (d) => { me = (await api('/api/auth/login', d)).user; enter(); });
  bindForm('#registerForm', async (d) => { me = (await api('/api/auth/register', d)).user; enter(); });
  bindForm('#forgotForm', async (d, f) => { const r = await api('/api/auth/forgot', d); note(f, r.message, true); });
  bindForm('#resetForm', async (d) => {
    me = (await api('/api/auth/reset', { token: params.get('reset'), password: d.password })).user;
    history.replaceState(null, '', '/account.html'); enter();
  });

  // ---------- signed-in views ----------
  function enter() {
    $('#authView').hidden = true; $('#memberView').hidden = false;
    $('#hello').textContent = `Hi ${me.name ? me.name.split(' ')[0] : 'there'}!`;
    $('#adminLink').hidden = !me.isAdmin;
    $('#profileForm [name=name]').value = me.name || '';
    $('#profileForm [name=email]').value = me.email;
    const want = params.get('tab');
    openTab(['orders', 'tracking', 'support', 'account'].includes(want) ? want : 'orders');
    loadOrders();
    checkSupportDot();
  }

  function openTab(tab) {
    $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.panel-tab').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    const u = new URL(location.href); u.searchParams.set('tab', tab); u.searchParams.delete('reset'); history.replaceState(null, '', u);
    clearInterval(pollTimer);
    if (tab === 'support') { loadChat(true); pollTimer = setInterval(() => loadChat(false), 6000); }
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

  $('#signOut').addEventListener('click', async () => { await api('/api/auth/logout', {}); location.href = '/account.html'; });

  // ---------- orders & tracking ----------
  async function loadOrders() {
    try {
      const { orders } = await api('/api/my/orders');
      if (!orders.length) {
        const empty = `<div class="empty"><h3 style="margin-top:0">No orders yet</h3><p class="muted">Orders placed with <strong>${esc(me.email)}</strong> show up here automatically.</p><a class="btn volt" href="/design.html">Design your case →</a></div>`;
        $('#ordersList').innerHTML = empty; $('#trackingList').innerHTML = empty; return;
      }
      $('#ordersList').innerHTML = orders.map((o) => `
        <article class="order-card">
          ${o.designUrl ? `<img src="${esc(o.designUrl)}" alt="Your design for order ${esc(o.number)}">` : ''}
          <div class="order-main">
            <span class="badge ${o.status === 'Canceled' ? 'grey' : ''}">${esc(o.status)}</span>
            <h3>Order ${esc(o.number)}</h3>
            <span>${esc(o.caseType)} · ${esc(o.model)}${o.quantity > 1 ? ` · ×${o.quantity}` : ''}</span>
            <span class="muted small">Placed ${when(o.createdAt)} · ${money(o.amountPaid)}</span>
          </div>
          <button class="btn ghost" data-track="${esc(o.number)}">Track</button>
        </article>`).join('');
      $$('[data-track]').forEach((b) => b.addEventListener('click', () => openTab('tracking')));
      $('#trackingList').innerHTML = orders.map((o) => `
        <article class="order-card">
          <div class="order-main">
            <h3>Order ${esc(o.number)} <span class="badge" style="margin-left:6px;vertical-align:middle">${esc(o.status)}</span></h3>
            <div class="steps">${o.steps.map((s, i) => `<span class="${i <= o.step ? 'done' : ''}">${esc(s)}</span>`).join('')}</div>
            ${o.shipments.length ? o.shipments.map((s) => `
              <p style="margin:12px 0 0"><strong>${esc(String(s.carrier || 'Carrier').toUpperCase())}</strong> · ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.number)}</a>` : esc(s.number)}
              ${s.deliveredAt ? `<br><span class="muted small">Delivered ${when(s.deliveredAt)}</span>` : s.shippedAt ? `<br><span class="muted small">Shipped ${when(s.shippedAt)}</span>` : ''}</p>`).join('')
              : `<p class="muted small" style="margin:12px 0 0">Your tracking number appears here (and in your inbox) as soon as your case ships. Most cases ship within 2–5 business days.</p>`}
          </div>
        </article>`).join('');
    } catch (e) {
      $('#ordersList').innerHTML = `<p class="notice error">${esc(e.message)}</p>`;
    }
  }

  // ---------- support chat ----------
  let lastId = 0;
  function renderMessages(list, reset) {
    const log = $('#chatLog');
    if (reset) { log.innerHTML = ''; lastId = 0; }
    for (const m of list) {
      if (m.id <= lastId) continue;
      lastId = m.id;
      const div = document.createElement('div');
      div.className = 'msg ' + (m.from === 'customer' ? 'me' : 'them');
      div.textContent = m.body;
      const t = document.createElement('time'); t.textContent = (m.from === 'customer' ? 'You' : 'Shellby') + ' · ' + time(m.at);
      div.appendChild(t); log.appendChild(div);
    }
    if (list.length) log.scrollTop = log.scrollHeight;
  }
  async function loadChat(reset) {
    try {
      const { messages } = await api('/api/support?after=' + (reset ? 0 : lastId));
      renderMessages(messages, reset);
      $('#supportDot').hidden = true;
    } catch { /* try again on next poll */ }
  }
  async function checkSupportDot() {
    // a red dot on the tab when the team has replied since the customer last looked
    try { const { messages } = await api('/api/support?after=0'); const last = messages.at(-1); $('#supportDot').hidden = !(last && last.from === 'admin' && !last.auto && params.get('tab') !== 'support'); } catch { /* ignore */ }
  }
  $('#chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#chatInput'); const body = box.value.trim(); if (!body) return;
    box.value = ''; box.disabled = true;
    try { await api('/api/support', { body }); await loadChat(false); } catch (err) { box.value = body; alert(err.message); }
    box.disabled = false; box.focus();
  });
  $('#chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
  fetch('/support-templates.json').then((r) => r.json()).then((t) => {
    $('#chips').innerHTML = '';
    (t.customer || []).forEach((q) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = q.label;
      b.addEventListener('click', () => { const box = $('#chatInput'); box.value = q.text; box.focus(); box.setSelectionRange(box.value.length, box.value.length); });
      $('#chips').appendChild(b);
    });
  }).catch(() => {});

  // ---------- profile ----------
  bindForm('#profileForm', async (d, f) => {
    const body = { name: d.name };
    if (d.newPassword) { body.currentPassword = d.currentPassword; body.newPassword = d.newPassword; }
    me = (await api('/api/me', body)).user;
    f.currentPassword.value = ''; f.newPassword.value = '';
    $('#hello').textContent = `Hi ${me.name ? me.name.split(' ')[0] : 'there'}!`;
    note(f, body.newPassword ? 'Saved. Your password was changed.' : 'Saved.', true);
  });

  // ---------- start ----------
  (async () => {
    if (params.get('reset')) return showAuth('reset');
    try { me = (await api('/api/me')).user; } catch { me = null; }
    if (me) enter(); else showAuth(params.get('new') ? 'register' : 'signIn');
  })();
})();
