(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (c) => '$' + (Number(c || 0) / 100).toFixed(2);
  const time = (iso) => iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

  async function api(url, body) {
    const res = await fetch(url, body === undefined ? { headers: { 'X-Shellby': '1' } } : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shellby': '1' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  }

  let current = null; let lastId = 0; let customer = null; let replies = []; let poll = null;

  function openTab(tab) {
    $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.panel-tab').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    if (tab === 'orders') loadOrders();
    if (tab === 'designs') loadDesigns();
    if (tab === 'sources') loadSources();
    if (tab === 'notify') loadNotify();
  }
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

  async function loadInbox() {
    const { conversations } = await api('/api/admin/conversations');
    $('#inboxDot').hidden = !conversations.some((c) => c.unread);
    $('#inbox').innerHTML = conversations.length ? '' : '<p class="muted" style="padding:16px">No conversations yet.</p>';
    conversations.forEach((c) => {
      const b = document.createElement('button');
      b.setAttribute('aria-current', String(c.id === current));
      b.innerHTML = `<strong>${esc(c.name || c.email)} ${c.unread ? `<span class="unread">${c.unread}</span>` : ''}</strong><span>${c.lastFrom === 'admin' ? 'You: ' : ''}${esc(c.last)}</span><span>${time(c.updatedAt)}</span>`;
      b.addEventListener('click', () => openConversation(c.id));
      $('#inbox').appendChild(b);
    });
  }

  function render(list, reset) {
    const log = $('#chatLog');
    if (reset) { log.innerHTML = ''; lastId = 0; }
    for (const m of list) {
      if (m.id <= lastId) continue;
      lastId = m.id;
      const d = document.createElement('div');
      d.className = 'msg ' + (m.from === 'admin' ? 'me' : 'them');
      d.textContent = m.body;
      const t = document.createElement('time'); t.textContent = (m.from === 'admin' ? 'Shellby' : (customer && customer.name) || 'Customer') + ' · ' + time(m.at);
      d.appendChild(t); log.appendChild(d);
    }
    if (list.length) log.scrollTop = log.scrollHeight;
  }

  let orders = [];
  async function openConversation(id, keep) {
    const data = await api(`/api/admin/conversations/${id}?after=${keep ? lastId : 0}`);
    if (!keep) { current = id; customer = data.customer; orders = data.orders; }
    $('#adminChat').hidden = false; $('#pickOne').hidden = true;
    $('#custName').textContent = data.customer.name || data.customer.email;
    $('#custEmail').textContent = data.customer.email;
    $('#custOrders').innerHTML = data.orders.length
      ? 'Orders: ' + data.orders.map((o) => `<strong>${esc(o.number)}</strong> ${esc(o.status)}${o.shipments[0] && o.shipments[0].url ? ` · <a href="${esc(o.shipments[0].url)}" target="_blank" rel="noopener">tracking</a>` : ''}`).join(' · ')
      : 'No orders with this email yet.';
    render(data.messages, !keep);
    if (!keep) loadInbox();
  }

  function fill(text) {
    const o = orders[0] || {};
    const s = (o.shipments || [])[0] || {};
    return text.replace(/\{name\}/g, (customer && customer.name ? customer.name.split(' ')[0] : 'there'))
      .replace(/\{order\}/g, o.number || 'your order').replace(/\{status\}/g, (o.status || 'being prepared').toLowerCase())
      .replace(/\{tracking\}/g, s.url || s.number || '(tracking not available yet)');
  }

  $('#chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#chatInput'); const body = box.value.trim(); if (!body || !current) return;
    box.disabled = true;
    try { await api(`/api/admin/conversations/${current}`, { body }); box.value = ''; await openConversation(current, true); loadInbox(); } catch (err) { alert(err.message); }
    box.disabled = false; box.focus();
  });
  $('#chatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('#chatForm').requestSubmit(); });

  async function loadOrders() {
    const { orders: list } = await api('/api/admin/orders');
    $('#ordersBody').innerHTML = list.length ? list.map((o) => `<tr>
      <td><strong>${esc(o.number || '')}</strong>${o.error ? `<br><span style="color:#B3261E">${esc(o.error)}</span>` : ''}</td>
      <td>${time(o.createdAt)}</td><td>${esc(o.customerName || '')}<br><span class="muted">${esc(o.email || '')}</span></td>
      <td>${esc(o.caseType || '')}<br><span class="muted">${esc(o.model || '')} ×${o.quantity || 1}</span></td>
      <td>${money(o.amountPaid)}</td><td>${esc(o.status)}</td>
      <td>${o.shipments[0] ? (o.shipments[0].url ? `<a href="${esc(o.shipments[0].url)}" target="_blank" rel="noopener">${esc(o.shipments[0].number)}</a>` : esc(o.shipments[0].number)) : '—'}</td></tr>`).join('')
      : '<tr><td colspan="7">No orders yet.</td></tr>';
  }

  async function loadDesigns() {
    const { designs } = await api('/api/admin/library-stats');
    $('#designsBody').innerHTML = designs.map((d) => `<tr><td><a href="/design.html?design=${encodeURIComponent(d.id)}" target="_blank">${esc(d.name)}</a></td>
      <td>${d.kind === 'remix' ? `Unsplash+ remix <span class="muted">(${esc(d.unsplashId)})</span>` : 'Shellby original'}</td><td><strong>${d.sold}</strong></td></tr>`).join('')
      || '<tr><td colspan="3">No designs.</td></tr>';
  }

  // ---------- sales by source ----------
  const CHANNEL = { google_ads: 'Google Ads (paid)', google_free: 'Google free listings & search', email: 'Newsletter / email', social: 'Social media', other_ads: 'Other paid ads', other_search: 'Other search engines', referral: 'Other websites', direct: 'Direct / typed in', unknown: 'Unknown (before tracking)' };
  let srcData = null;
  function adMath() {
    const box = $('#adMath'); if (!srcData) return;
    const spend = parseFloat($('#adSpend').value); const cost = parseFloat($('#caseCost').value) || 0;
    try { localStorage.setItem('shellby_admin_cost', String(cost)); } catch { /* ignore */ }
    const g = srcData.channels.find((c) => c.channel === 'google_ads') || { orders: 0, cases: 0, revenue: 0 };
    if (!(spend > 0)) { box.innerHTML = '<p class="muted">Enter what you spent on Google Ads in this period to see cost per sale, return on ad spend and profit.</p>'; return; }
    const rev = g.revenue / 100; const profit = rev - g.cases * cost - spend - rev * 0.03;
    const roas = rev / spend; const cps = g.orders ? spend / g.orders : null;
    const verdict = !g.orders ? 'No Google Ads sales yet in this period.' : profit >= 0 ? 'Ads are paying for themselves in this period.' : 'Ads cost more than they earned in this period.';
    box.innerHTML = `<table class="orders"><tbody>
      <tr><td>Google Ads sales</td><td><strong>${g.orders}</strong> orders · ${money(g.revenue)}</td></tr>
      <tr><td>Cost per sale</td><td><strong>${cps == null ? '—' : '$' + cps.toFixed(2)}</strong></td></tr>
      <tr><td>Return on ad spend</td><td><strong>${roas.toFixed(2)}×</strong> <span class="muted">($${roas.toFixed(2)} back for every $1)</span></td></tr>
      <tr><td>Estimated profit after ads</td><td><strong style="color:${profit >= 0 ? '#1F6B3A' : '#B3261E'}">${profit < 0 ? '−' : ''}$${Math.abs(profit).toFixed(2)}</strong> <span class="muted">(revenue − cases × cost − ad spend − about 3% card fees)</span></td></tr>
      </tbody></table><p><strong>${verdict}</strong></p>`;
  }
  async function loadSources() {
    try { const c = localStorage.getItem('shellby_admin_cost'); if (c) $('#caseCost').value = c; } catch { /* ignore */ }
    srcData = await api('/api/admin/sales-by-source?days=' + $('#srcDays').value);
    $('#srcSummary').textContent = `${srcData.totalOrders} paid orders · ${money(srcData.totalRevenue)} in the last ${srcData.days} days`;
    $('#srcBody').innerHTML = srcData.channels.length ? srcData.channels.map((c) => {
      const top = Object.entries(c.campaigns).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${esc(k)} (${money(v)})`).join(', ');
      return `<tr><td><strong>${esc(CHANNEL[c.channel] || c.channel)}</strong></td><td>${c.orders}</td><td>${c.cases}</td><td>${money(c.revenue)}</td><td>${c.discounts ? money(c.discounts) : '—'}</td><td>${top || '—'}</td></tr>`;
    }).join('') : '<tr><td colspan="6">No paid orders in this period.</td></tr>';
    const s = srcData.subscribers;
    $('#newsStats').textContent = `${s.active} active subscribers (${s.lastDays} joined in the last ${srcData.days} days, ${s.total} signups in total).`;
    adMath();
  }
  // ---------- notifications (who gets alert emails) ----------
  const NKINDS = { orders: '#nOrders', problems: '#nProblems', support: '#nSupport' };
  const nStatus = (t, bad) => { const s = $('#nStatus'); s.textContent = t; s.style.color = bad ? '#B3261E' : ''; };
  async function loadNotify() {
    try {
      const d = await api('/api/admin/notifications');
      $('#nFallback').textContent = d.fallback;
      Object.entries(NKINDS).forEach(([k, sel]) => { $(sel).value = (d.alerts[k] || []).join(', '); $(sel).placeholder = d.fallback; });
      nStatus('');
    } catch (e) { nStatus(e.message, true); }
  }
  $('#notifyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {}; Object.entries(NKINDS).forEach(([k, sel]) => { body[k] = $(sel).value; });
    nStatus('Saving…');
    try { await api('/api/admin/notifications', body); await loadNotify(); nStatus('Saved.'); } catch (err) { nStatus(err.message, true); }
  });
  $$('[data-test]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; nStatus('Sending a test…');
    try { await api('/api/admin/notifications/test', { kind: b.dataset.test }); nStatus('Test sent. Check the inbox (and spam folder).'); } catch (err) { nStatus(err.message, true); }
    b.disabled = false;
  }));

  $('#srcDays').addEventListener('change', loadSources);
  $('#adSpend').addEventListener('input', adMath);
  $('#caseCost').addEventListener('input', adMath);

  (async () => {
    let me = null;
    try { me = (await api('/api/me')).user; } catch { /* signed out */ }
    if (!me || !me.isAdmin) { $('#denied').hidden = false; return; }
    $('#adminView').hidden = false;
    openTab('inbox');
    const t = await fetch('/support-templates.json').then((r) => r.json()).catch(() => ({}));
    replies = t.admin || [];
    replies.forEach((r) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = r.label;
      b.addEventListener('click', () => { const box = $('#chatInput'); box.value = fill(r.text); box.focus(); });
      $('#replies').appendChild(b);
    });
    await loadInbox();
    poll = setInterval(() => { loadInbox(); if (current) openConversation(current, true); }, 8000);
  })();
})();
