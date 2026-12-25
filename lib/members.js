// Member area: accounts, orders, tracking, support chat and the owner's admin inbox.
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { loadSecret, hashPassword, checkPassword, createSessions, parseCookies, createLimiter } = require('./auth');

const COOKIE = 'shellby_session';

module.exports = function members(app, { store, mailer, printify, PUBLIC_URL, ADMIN_EMAIL, PRINTIFY_SHOP_ID, hasPrintify }) {
  const dataDir = path.join(__dirname, '..', 'data');
  const sessions = createSessions(loadSecret(dataDir));
  const loginLimit = createLimiter(10, 15 * 60 * 1000);
  const mailLimit = createLimiter(5, 60 * 60 * 1000);
  const secure = /^https:/.test(PUBLIC_URL);

  const cleanEmail = (e) => String(e || '').trim().toLowerCase();
  const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200;
  const isAdmin = (u) => !!u && u.email === ADMIN_EMAIL;
  const publicUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, isAdmin: isAdmin(u), createdAt: u.createdAt });

  function setSession(res, user) {
    res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(sessions.make(user))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}${secure ? '; Secure' : ''}`);
  }
  function clearSession(res) {
    res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
  }
  function currentUser(req) {
    return sessions.read(parseCookies(req.headers.cookie)[COOKIE], (id) => store.findUser(id));
  }

  // Every change-making request from our pages carries this header; other sites' forms can't add it.
  function guard(req, res, next) {
    if (req.method !== 'GET' && req.get('X-Shellby') !== '1') return res.status(403).json({ error: 'Please refresh the page and try again.' });
    req.user = currentUser(req);
    next();
  }
  const needUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Please sign in.' }));
  const needAdmin = (req, res, next) => (isAdmin(req.user) ? next() : res.status(403).json({ error: 'Admins only.' }));

  app.use(['/api/auth', '/api/me', '/api/my', '/api/support', '/api/admin'], guard);

  // ---------- accounts ----------
  app.post('/api/auth/register', (req, res) => {
    const email = cleanEmail(req.body.email);
    const name = String(req.body.name || '').trim().slice(0, 80);
    const password = String(req.body.password || '');
    if (!validEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ error: 'Use a password of at least 8 characters.' });
    if (!loginLimit('reg:' + req.ip)) return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    if (store.findUserByEmail(email)) return res.status(409).json({ error: 'That email already has an account. Try signing in.' });
    const user = store.saveUser({ id: crypto.randomUUID(), email, name, password: hashPassword(password), pwVersion: 1, createdAt: new Date().toISOString() });
    setSession(res, user);
    mailer.welcome(user);
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = cleanEmail(req.body.email);
    if (!loginLimit('login:' + req.ip) || !loginLimit('login:' + email)) return res.status(429).json({ error: 'Too many tries. Please wait 15 minutes.' });
    const user = store.findUserByEmail(email);
    if (!user || !checkPassword(req.body.password, user.password)) return res.status(401).json({ error: 'That email and password don\'t match.' });
    setSession(res, user);
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

  app.post('/api/auth/forgot', (req, res) => {
    const email = cleanEmail(req.body.email);
    const user = store.findUserByEmail(email);
    if (user && mailLimit('reset:' + email)) mailer.passwordReset(user, `${PUBLIC_URL}/account.html?reset=${sessions.resetToken(user)}`);
    // Same answer either way, so nobody can test which emails have accounts.
    res.json({ ok: true, message: 'If that email has an account, a reset link is on its way.' });
  });

  app.post('/api/auth/reset', (req, res) => {
    const user = sessions.readResetToken(req.body.token, (id) => store.findUser(id));
    if (!user) return res.status(400).json({ error: 'This reset link has expired or was already used. Please ask for a new one.' });
    if (String(req.body.password || '').length < 8) return res.status(400).json({ error: 'Use a password of at least 8 characters.' });
    user.password = hashPassword(req.body.password); user.pwVersion = (user.pwVersion || 1) + 1;
    store.saveUser(user); setSession(res, user); mailer.passwordChanged(user);
    res.json({ user: publicUser(user) });
  });

  app.get('/api/me', (req, res) => res.json({ user: publicUser(req.user) || null }));

  app.post('/api/me', needUser, (req, res) => {
    const u = req.user;
    if (typeof req.body.name === 'string') u.name = req.body.name.trim().slice(0, 80);
    if (req.body.newPassword) {
      if (!checkPassword(req.body.currentPassword, u.password)) return res.status(400).json({ error: 'Your current password is not right.' });
      if (String(req.body.newPassword).length < 8) return res.status(400).json({ error: 'Use a password of at least 8 characters.' });
      u.password = hashPassword(req.body.newPassword); u.pwVersion = (u.pwVersion || 1) + 1;
      mailer.passwordChanged(u);
    }
    store.saveUser(u); setSession(res, u);
    res.json({ user: publicUser(u) });
  });

  // ---------- orders & tracking ----------
  const STATUS = {
    pending: 'Received', 'on-hold': 'On hold', 'payment-not-received': 'Waiting on payment', 'cost-calculation': 'Received',
    'sending-to-production': 'Sending to print', 'in-production': 'Being printed', fulfilled: 'Shipped', 'partially-fulfilled': 'Partly shipped',
    canceled: 'Canceled', 'has-issues': 'Needs attention', sent_to_printify: 'Received', printify_failed: 'Processing', delivered: 'Delivered',
  };
  const STEPS = ['Received', 'Being printed', 'Shipped', 'Delivered'];

  function orderView(o) {
    const shipments = o.shipments || [];
    const delivered = shipments.some((s) => s.deliveredAt);
    const status = delivered ? 'Delivered' : STATUS[o.printifyStatus || o.status] || 'Received';
    return {
      number: o.number, createdAt: o.createdAt, caseType: o.caseType, model: o.model, quantity: o.quantity,
      amountPaid: o.amountPaid, status, step: Math.max(0, STEPS.indexOf(status === 'Sending to print' ? 'Being printed' : status)),
      steps: STEPS, shipments, designUrl: o.designId ? `/uploads/${o.designId}.png` : null, lastChecked: o.trackingCheckedAt || null,
    };
  }

  // Pull the latest status and tracking from Printify; email the customer the first time tracking appears.
  async function refreshOrder(o) {
    if (!hasPrintify() || !o.printifyOrderId) return o;
    if (o.trackingCheckedAt && Date.now() - Date.parse(o.trackingCheckedAt) < 60 * 1000) return o;
    try {
      const p = await printify('GET', `/shops/${PRINTIFY_SHOP_ID}/orders/${o.printifyOrderId}.json`);
      o.printifyStatus = p.status;
      o.shipments = (p.shipments || []).map((s) => ({ carrier: s.carrier, number: s.number, url: s.url, shippedAt: s.shipped_at || null, deliveredAt: s.delivered_at || null }));
      o.trackingCheckedAt = new Date().toISOString();
      o.emails = o.emails || {};
      if (o.shipments.length && !o.emails.shipped) { o.emails.shipped = new Date().toISOString(); mailer.shipped(o, o.shipments[0]); }
      store.saveOrder(o);
    } catch (e) {
      console.error(`[tracking] ${o.number}: ${e.message}`);
    }
    return o;
  }

  app.get('/api/my/orders', needUser, async (req, res) => {
    const list = store.ordersForEmail(req.user.email);
    await Promise.all(list.slice(0, 10).map(refreshOrder));
    res.json({ orders: list.map(orderView) });
  });

  // Success page: show the order number for a just-paid Stripe session (number only, nothing personal).
  app.get('/api/order-number', (req, res) => {
    const o = store.findOrder(String(req.query.session_id || ''));
    res.set('Cache-Control', 'no-store').json({ number: o ? o.number : null });
  });

  // Printify calls this when an order changes or ships. We never trust the message itself:
  // we look the order up again through the API before changing anything.
  app.post('/api/printify-webhook', async (req, res) => {
    res.json({ ok: true });
    const id = req.body && req.body.resource && (req.body.resource.id || (req.body.resource.data && req.body.resource.data.id));
    const o = id && store.orders().find((x) => String(x.printifyOrderId) === String(id));
    if (o) { o.trackingCheckedAt = null; await refreshOrder(o); }
  });

  // ---------- support chat ----------
  const greeting = (user) => ({ id: 1, from: 'admin', body: `Hi ${user.name ? user.name.split(' ')[0] : 'there'}! 👋 This is the Shellby team. Ask us anything about your design, your order or shipping, and we'll reply here and by email.`, at: user.createdAt || new Date().toISOString(), auto: true });
  // A conversation is only saved once the customer sends something; until then they just see the greeting.
  function conversationFor(user, create) {
    let c = store.conversationForUser(user.id);
    if (!c && create) {
      c = store.saveConversation({
        id: crypto.randomUUID(), userId: user.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), adminUnread: 0, customerUnread: 0,
        messages: [greeting(user)],
      });
    }
    return c;
  }
  function post(conv, from, body) {
    const text = String(body || '').trim().slice(0, 4000);
    const msg = { id: (conv.messages.at(-1)?.id || 0) + 1, from, body: text, at: new Date().toISOString() };
    conv.messages.push(msg); conv.updatedAt = msg.at;
    return msg;
  }

  app.get('/api/support', needUser, (req, res) => {
    const c = conversationFor(req.user, false);
    const after = Number(req.query.after || 0);
    if (!c) return res.set('Cache-Control', 'no-store').json({ messages: after ? [] : [greeting(req.user)] });
    if (c.customerUnread) { c.customerUnread = 0; store.saveConversation(c); }
    res.set('Cache-Control', 'no-store').json({ messages: c.messages.filter((m) => m.id > after) });
  });

  app.post('/api/support', needUser, (req, res) => {
    if (!String(req.body.body || '').trim()) return res.status(400).json({ error: 'Message is empty.' });
    const c = conversationFor(req.user, true);
    const firstUnread = !c.adminUnread;
    const msg = post(c, 'customer', req.body.body);
    c.adminUnread = (c.adminUnread || 0) + 1; store.saveConversation(c);
    if (firstUnread) mailer.adminSupport(req.user, msg.body); // one alert until the owner reads it
    res.json({ message: msg });
  });

  // ---------- admin ----------
  app.get('/api/admin/conversations', needUser, needAdmin, (req, res) => {
    const list = store.conversations().filter((c) => { const u = store.findUser(c.userId); return !u || !isAdmin(u); }).map((c) => {
      const u = store.findUser(c.userId) || {};
      const last = c.messages.at(-1) || {};
      return { id: c.id, name: u.name || '', email: u.email || '', unread: c.adminUnread || 0, updatedAt: c.updatedAt, last: String(last.body || '').slice(0, 120), lastFrom: last.from };
    }).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    res.set('Cache-Control', 'no-store').json({ conversations: list });
  });

  app.get('/api/admin/conversations/:id', needUser, needAdmin, (req, res) => {
    const c = store.findConversation(req.params.id);
    if (!c) return res.status(404).json({ error: 'Not found' });
    const u = store.findUser(c.userId) || {};
    c.adminUnread = 0; store.saveConversation(c);
    const orders = store.ordersForEmail(u.email).map(orderView);
    res.set('Cache-Control', 'no-store').json({ customer: { name: u.name, email: u.email }, orders, messages: c.messages.filter((m) => m.id > Number(req.query.after || 0)) });
  });

  app.post('/api/admin/conversations/:id', needUser, needAdmin, (req, res) => {
    const c = store.findConversation(req.params.id);
    if (!c) return res.status(404).json({ error: 'Not found' });
    if (!String(req.body.body || '').trim()) return res.status(400).json({ error: 'Message is empty.' });
    const firstUnread = !c.customerUnread;
    const msg = post(c, 'admin', req.body.body);
    c.customerUnread = (c.customerUnread || 0) + 1; store.saveConversation(c);
    const u = store.findUser(c.userId);
    if (u && firstUnread) mailer.supportReply(u, msg.body); // email once until the customer reads it
    res.json({ message: msg });
  });

  app.get('/api/admin/orders', needUser, needAdmin, (req, res) => {
    const list = store.orders().filter((o) => !String(o.id).startsWith('demo_')).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    res.set('Cache-Control', 'no-store').json({ orders: list.map((o) => ({ ...orderView(o), email: o.email, customerName: o.customerName, printifyOrderId: o.printifyOrderId || null, error: o.error || null })) });
  });

  // How many cases each library design has sold (paid orders only). Unsplash+ remixes
  // are capped by Unsplash's print-run terms, so this keeps an eye on them.
  app.get('/api/admin/library-stats', needUser, needAdmin, (req, res) => {
    let designs = [];
    try { designs = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'config', 'library.json'), 'utf8')).designs; } catch { /* none */ }
    const sold = {};
    store.orders().filter((o) => (o.libraryId || o.readyId) && !String(o.id).startsWith('demo_')).forEach((o) => { const k = o.libraryId || `ready:${o.readyId}`; sold[k] = (sold[k] || 0) + (Number(o.quantity) || 1); });
    res.set('Cache-Control', 'no-store').json({
      designs: designs.map((d) => ({ id: d.id, name: d.name, kind: d.kind, unsplashId: d.unsplash_id || null, sold: sold[d.id] || 0 }))
        .sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name)),
    });
  });

  // ---------- alert email routing (Admin -> Notifications) ----------
  const ALERT_KINDS = ['orders', 'problems', 'support'];
  const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i;
  app.get('/api/admin/notifications', needUser, needAdmin, (req, res) => {
    const a = store.settings().alerts || {};
    res.set('Cache-Control', 'no-store').json({ fallback: ADMIN_EMAIL, alerts: Object.fromEntries(ALERT_KINDS.map((k) => [k, a[k] || []])) });
  });
  app.post('/api/admin/notifications', needUser, needAdmin, (req, res) => {
    const alerts = {};
    for (const k of ALERT_KINDS) {
      const raw = req.body && req.body[k];
      const list = [...new Set((Array.isArray(raw) ? raw : String(raw || '').split(/[\s,;]+/)).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
      const bad = list.find((e) => !EMAIL_RE.test(e) || e.length > 200);
      if (bad) return res.status(400).json({ error: `"${bad}" doesn't look like an email address.` });
      if (list.length > 5) return res.status(400).json({ error: 'Up to 5 addresses for each kind of alert.' });
      alerts[k] = list;
    }
    store.saveSettings({ alerts });
    res.json({ ok: true, alerts });
  });
  // Sends a sample alert of one kind to its current recipients, so the owner can check it arrives.
  app.post('/api/admin/notifications/test', needUser, needAdmin, async (req, res) => {
    const sample = { number: 'SB-TEST01', email: 'customer@example.com', customerName: 'Test Customer', caseType: 'Tough Cases', model: 'iPhone 16 Pro / Glossy', quantity: 1, amountPaid: 2799, printifyOrderId: 'test' };
    const send = { orders: () => mailer.adminNewOrder(sample), problems: () => mailer.adminOrderProblem({ ...sample, error: 'This is a test alert. Nothing went wrong.' }), support: () => mailer.adminSupport({ name: 'Test Customer', email: 'customer@example.com' }, 'This is a test support alert from Admin -> Notifications.') }[req.body && req.body.kind];
    if (!send) return res.status(400).json({ error: 'Unknown alert type.' });
    const ok = await send();
    res.status(ok ? 200 : 502).json(ok ? { ok: true } : { error: "The test email couldn't be sent. Check the mail settings (Brevo key) on the server." });
  });

  // Preview any email template in the browser (admins only).
  app.get('/api/admin/email-preview/:name', needUser, needAdmin, (req, res) => {
    const sample = { number: 'SB-7K3Q9X', email: req.user.email, customerName: 'Maya Lopez', caseType: 'Tough Cases', model: 'iPhone 16 Pro / Glossy', quantity: 1, amountPaid: 2799, shipTo: { first_name: 'Maya', last_name: 'Lopez', address1: '123 Honey Ln', city: 'Houston', region: 'TX', zip: '77064', country: 'US' }, printifyOrderId: '123abc' };
    const m = mailer.preview;
    const make = {
      welcome: () => m.welcome(req.user),
      'order-confirmed': () => m.orderConfirmed(sample),
      shipped: () => m.shipped(sample, { carrier: 'usps', number: '9400 1000 0000 0000 0000 00', url: 'https://tools.usps.com/' }),
      'support-reply': () => m.supportReply(req.user, 'Your case is being printed now and should ship by Friday!'),
      'password-reset': () => m.passwordReset(req.user, `${PUBLIC_URL}/account.html`),
      'password-changed': () => m.passwordChanged(req.user),
      'admin-new-order': () => m.adminNewOrder(sample),
      'admin-support': () => m.adminSupport(req.user, 'Hi! Can I change my phone model? I picked the wrong one.'),
      'admin-order-problem': () => m.adminOrderProblem({ ...sample, error: 'Printify POST /orders failed (400)' }),
      'newsletter-welcome': () => m.newsletterWelcome({ email: req.user.email }, { code: 'WELCOME-7K3Q9X', percent: 10, unsubscribeUrl: `${PUBLIC_URL}/api/unsubscribe?t=preview` }),
    }[req.params.name];
    if (!make) return res.status(404).send('Unknown template');
    make().then((r) => res.set('Content-Type', 'text/html').send(r.html));
  });

  return { needUser, needAdmin };
};
