// Growth tools: where each sale came from, and the email newsletter.
//
// Order source
//   public/grow.js remembers how a shopper arrived (Google Ads click id, utm_ tags, Google free-listing
//   click, referring site) in the browser's localStorage and sends it with checkout. checkoutMeta() turns
//   it into Stripe metadata; orderSource() reads it back in the webhook and stores it on the order.
//   Admin → Sales by source totals orders and revenue per channel.
//
// Newsletter
//   POST /api/subscribe (footer and ready-made page forms, the one-time popup) and the optional
//   "Email me new designs and deals" question at Stripe checkout add people to data/subscribers.json.
//   New subscribers get a welcome email with a one-time 10% code (a Stripe promotion code under the
//   coupon WELCOME_COUPON). If BREVO_LIST_ID is set and BREVO_API_KEY may manage contacts, they are
//   also added to that Brevo list for sending newsletters. Every email links to /api/unsubscribe.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WELCOME_COUPON = 'shellby-welcome-10';
const WELCOME_PERCENT = 10;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

// ---------- order source ----------
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').slice(0, n);

function channelOf(t) {
  if (!t || typeof t !== 'object') return 'direct';
  const medium = String(t.utm_medium || '').toLowerCase();
  const source = String(t.utm_source || '').toLowerCase();
  const ref = String(t.ref || '').toLowerCase();
  if (t.gclid || t.gbraid || t.wbraid || (/google/.test(source) && /cpc|ppc|paid|ads/.test(medium))) return 'google_ads';
  if (/email|newsletter/.test(medium) || /brevo|newsletter/.test(source)) return 'email';
  if (/cpc|ppc|paid/.test(medium)) return 'other_ads';
  if (t.srsltid || /shopping\.google|google\.[a-z.]+$/.test(ref) || /^google$/.test(source)) return 'google_free';
  if (/facebook|instagram|tiktok|pinterest|youtube|twitter|x\.com|t\.co|reddit|snapchat|threads/.test(ref + ' ' + source)) return 'social';
  if (/bing|yahoo|duckduckgo|ecosia/.test(ref)) return 'other_search';
  if (ref || source) return 'referral';
  return 'direct';
}

// Browser data -> Stripe metadata (string values, short keys; Stripe allows 50 keys of ≤500 chars).
function checkoutMeta(src) {
  if (!src || typeof src !== 'object') return {};
  const last = src.last && typeof src.last === 'object' ? src.last : null;
  const first = src.first && typeof src.first === 'object' ? src.first : null;
  const m = {};
  if (last) {
    m.src_channel = channelOf(last);
    if (last.utm_campaign) m.src_campaign = clip(last.utm_campaign, 120);
    if (last.utm_source) m.src_source = clip(last.utm_source, 80);
    if (last.utm_medium) m.src_medium = clip(last.utm_medium, 80);
    const click = last.gclid || last.gbraid || last.wbraid;
    if (click) m.src_click = clip(click, 300);
    if (last.landing) m.src_landing = clip(last.landing, 150);
    if (last.at) m.src_at = clip(last.at, 30);
  }
  if (first) m.src_first = channelOf(first);
  return m;
}

function orderSource(meta) {
  const m = meta || {};
  return {
    channel: m.src_channel || 'direct', first: m.src_first || m.src_channel || 'direct',
    campaign: m.src_campaign || '', source: m.src_source || '', medium: m.src_medium || '',
    click: m.src_click || '', landing: m.src_landing || '', at: m.src_at || '',
  };
}

// ---------- module ----------
module.exports = function growth(app, { DATA_DIR, PUBLIC_URL, stripe, mailer, store, needUser, needAdmin }) {
  const FILE = path.join(DATA_DIR, 'subscribers.json');
  let cache = null;
  const all = () => { if (cache) return cache; try { cache = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { cache = []; } return cache; };
  const saveAll = (list) => { cache = list; const tmp = `${FILE}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(list, null, 2)); fs.renameSync(tmp, FILE); };
  const find = (email) => all().find((s) => s.email === email);
  const save = (sub) => { const list = all(); const i = list.findIndex((s) => s.id === sub.id); if (i >= 0) list[i] = sub; else list.push(sub); saveAll(list); return sub; };

  // ---- Stripe: one coupon, one single-use promotion code per subscriber ----
  async function ensureCoupon() {
    try { await stripe.coupons.retrieve(WELCOME_COUPON); return true; } catch (e) {
      if (e && e.statusCode !== 404) throw e;
    }
    await stripe.coupons.create({ id: WELCOME_COUPON, percent_off: WELCOME_PERCENT, duration: 'once', name: `Welcome ${WELCOME_PERCENT}% off` });
    return true;
  }
  async function makeCode() {
    if (!stripe) return '';
    try {
      await ensureCoupon();
      const code = 'WELCOME-' + crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
      const p = await stripe.promotionCodes.create({ coupon: WELCOME_COUPON, code, max_redemptions: 1, metadata: { purpose: 'newsletter_welcome' } });
      return p.code;
    } catch (e) {
      console.error('[newsletter] could not create a Stripe promotion code:', e.message);
      return '';
    }
  }

  // ---- Brevo contacts (optional: needs BREVO_LIST_ID and a key allowed to manage contacts) ----
  function brevo(method, apiPath, payload) {
    const key = process.env.BREVO_API_KEY;
    return new Promise((resolve) => {
      if (!key) return resolve({ ok: false, status: 0, text: 'no BREVO_API_KEY' });
      const body = payload ? Buffer.from(JSON.stringify(payload)) : null;
      const req = require('https').request({
        host: 'api.brevo.com', path: apiPath, method, timeout: 10000,
        headers: { 'api-key': key, accept: 'application/json', ...(body ? { 'content-type': 'application/json', 'content-length': body.length } : {}) },
      }, (res) => { let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve({ ok: res.statusCode < 300, status: res.statusCode, text: d })); });
      req.on('timeout', () => req.destroy(new Error('timed out')));
      req.on('error', (e) => resolve({ ok: false, status: 0, text: e.message }));
      req.end(body || undefined);
    });
  }
  async function syncBrevo(sub) {
    const list = Number(process.env.BREVO_LIST_ID);
    if (!list) return;
    const r = sub.status === 'subscribed'
      ? await brevo('POST', '/v3/contacts', { email: sub.email, listIds: [list], updateEnabled: true, attributes: { SHELLBY_SOURCE: sub.source } })
      : await brevo('PUT', `/v3/contacts/${encodeURIComponent(sub.email)}`, { unlinkListIds: [list] });
    sub.brevo = r.ok ? 'synced' : `failed ${r.status}`;
    if (!r.ok) console.error(`[newsletter] Brevo contact ${sub.status} failed (${r.status}): ${String(r.text).slice(0, 160)}`);
    save(sub);
  }

  const unsubscribeUrl = (sub) => `${PUBLIC_URL}/api/unsubscribe?t=${sub.token}`;

  // Adds (or re-adds) a subscriber. Sends the welcome email with a code only the first time.
  async function subscribe(rawEmail, source, extra = {}) {
    const email = String(rawEmail || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
    let sub = find(email);
    const now = new Date().toISOString();
    if (sub && sub.status === 'subscribed') return { ok: true, already: true };
    if (!sub) sub = { id: crypto.randomBytes(8).toString('hex'), email, token: crypto.randomBytes(16).toString('hex'), createdAt: now, code: '', welcomedAt: '' };
    Object.assign(sub, { status: 'subscribed', source: clip(source, 30) || 'site', subscribedAt: now, unsubscribedAt: '', channel: extra.channel || sub.channel || '' });
    save(sub);
    if (!sub.welcomedAt) {
      sub.code = sub.code || await makeCode();
      sub.welcomedAt = now; save(sub);
      mailer.newsletterWelcome(sub, { code: sub.code, percent: WELCOME_PERCENT, unsubscribeUrl: unsubscribeUrl(sub), afterOrder: source === 'checkout' });
    }
    syncBrevo(sub);
    return { ok: true, code: !!sub.code };
  }

  // ---- routes ----
  const hits = new Map(); // simple per-IP rate limit for the public form
  app.post('/api/subscribe', async (req, res) => {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    const now = Date.now(); const h = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
    if (h.length >= 5) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    h.push(now); hits.set(ip, h);
    if (req.body && req.body.website) return res.json({ ok: true }); // honeypot field: bots fill it, people don't see it
    const src = req.body && req.body.src;
    const r = await subscribe(req.body && req.body.email, req.body && req.body.source, { channel: src && src.last ? channelOf(src.last) : '' });
    if (!r.ok) return res.status(400).json({ error: r.error });
    res.json({ ok: true, already: !!r.already });
  });

  app.get('/api/unsubscribe', (req, res) => {
    const sub = all().find((s) => s.token && s.token === String(req.query.t || ''));
    const page = (title, msg) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Shellby</title><link rel="stylesheet" href="/styles.css"><script src="/i18n.js"></script></head><body><main class="wrap" style="max-width:560px;padding:72px 20px;text-align:center"><a href="/"><img src="/logo.svg" alt="Shellby" width="56" height="56"></a><h1>${title}</h1><p>${msg}</p><p><a class="btn volt" href="/cases.html">Browse cases</a></p></main></body></html>`;
    if (!sub) return res.status(404).send(page('Link not found', 'This unsubscribe link is not valid. If you keep getting our emails, write to support@shellby.shop.'));
    if (sub.status !== 'unsubscribed') { sub.status = 'unsubscribed'; sub.unsubscribedAt = new Date().toISOString(); save(sub); syncBrevo(sub); }
    res.send(page("You're unsubscribed", `We won't send newsletters to ${sub.email.replace(/[<>&"]/g, '')} anymore. Order and shipping emails still arrive as usual.`));
  });

  // Admin: sales per channel (paid orders), and the subscriber list.
  app.get('/api/admin/sales-by-source', needUser, needAdmin, (req, res) => {
    const days = Math.min(3650, Math.max(1, parseInt(req.query.days, 10) || 30));
    const since = Date.now() - days * 86400000;
    const rows = {};
    const orders = store.orders().filter((o) => !String(o.id).startsWith('demo_') && o.amountPaid > 0 && Date.parse(o.createdAt) >= since);
    for (const o of orders) {
      const s = o.source || { channel: 'unknown' };
      const k = s.channel || 'unknown';
      const r = rows[k] || (rows[k] = { channel: k, orders: 0, cases: 0, revenue: 0, discounts: 0, campaigns: {} });
      r.orders += 1; r.cases += Number(o.quantity) || 1; r.revenue += Number(o.amountPaid) || 0; r.discounts += Number(o.discount) || 0;
      if (s.campaign) r.campaigns[s.campaign] = (r.campaigns[s.campaign] || 0) + (Number(o.amountPaid) || 0);
    }
    const subs = all();
    res.set('Cache-Control', 'no-store').json({
      days, totalOrders: orders.length, totalRevenue: orders.reduce((a, o) => a + (Number(o.amountPaid) || 0), 0),
      channels: Object.values(rows).sort((a, b) => b.revenue - a.revenue),
      subscribers: { active: subs.filter((s) => s.status === 'subscribed').length, total: subs.length, lastDays: subs.filter((s) => s.status === 'subscribed' && Date.parse(s.subscribedAt) >= since).length },
    });
  });

  app.get('/api/admin/subscribers.csv', needUser, needAdmin, (req, res) => {
    const q = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    const lines = ['email,status,source,channel,subscribed_at,unsubscribed_at,welcome_code,brevo'];
    for (const s of all()) lines.push([s.email, s.status, s.source, s.channel, s.subscribedAt, s.unsubscribedAt, s.code, s.brevo].map(q).join(','));
    res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', 'attachment; filename="shellby-subscribers.csv"').set('Cache-Control', 'no-store').send(lines.join('\n') + '\n');
  });

  return { subscribe, checkoutMeta, orderSource, channelOf, WELCOME_PERCENT };
};
module.exports.channelOf = channelOf;
module.exports.checkoutMeta = checkoutMeta;
module.exports.orderSource = orderSource;
