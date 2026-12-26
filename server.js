/*
 * Shellby store server
 *
 * Flow:
 *   1. Customer designs a case on /design.html. The browser makes a print-ready PNG.
 *   2. POST /api/designs     -> saves the PNG, returns a private design id.
 *   3. POST /api/checkout    -> creates a Stripe Checkout page (price is set here, never by the browser).
 *   4. Stripe calls POST /api/stripe-webhook after payment
 *                            -> we create the order in Printify with the customer's print file.
 *
 * With no Stripe/Printify keys in .env the server runs in DEMO mode:
 * checkout skips payment and the Printify order is only saved to data/orders.json.
 */
require('dotenv').config();
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const PRINTIFY_API_TOKEN = process.env.PRINTIFY_API_TOKEN || '';
const PRINTIFY_SHOP_ID = process.env.PRINTIFY_SHOP_ID || '';
const SHIP_TO = (process.env.SHIP_TO_COUNTRIES || 'US').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const SEND_NOTIFICATION = String(process.env.PRINTIFY_SEND_SHIPPING_NOTIFICATION).toLowerCase() === 'true';
// Paid orders go straight to printing (Printify's send_to_production) unless PRINTIFY_AUTO_SUBMIT=false.
// If that call fails, the store's Printify setting (Order submission: automatically after 24 hours) still submits it.
const AUTO_SUBMIT = String(process.env.PRINTIFY_AUTO_SUBMIT || 'true').toLowerCase() !== 'false';

const DEMO = !STRIPE_SECRET_KEY || !PRINTIFY_API_TOKEN || !PRINTIFY_SHOP_ID;
const stripe = STRIPE_SECRET_KEY ? require('stripe')(STRIPE_SECRET_KEY) : null;

const ROOT = __dirname;
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const { createStore } = require('./lib/store');
const { createMailer } = require('./lib/mail');
const store = createStore(DATA_DIR);
const MAIL_FROM = process.env.MAIL_FROM || 'support@shellby.shop';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || MAIL_FROM).trim().toLowerCase();
// Who gets each kind of alert is set in Admin -> Notifications (data/settings.json); blank means ADMIN_EMAIL.
const alertsTo = (kind) => {
  const list = ((store.settings().alerts || {})[kind] || []).filter(Boolean);
  return list.length ? list : [ADMIN_EMAIL];
};
const mailer = createMailer({ siteUrl: PUBLIC_URL, from: MAIL_FROM, adminEmail: ADMIN_EMAIL, alertsTo });
const { orderSource } = require('./lib/growth');
let growth = null; // set up after the member routes (needs their admin check)

// ---------- Catalog ----------
// data/products.json (written by the Printify sync below) wins over the example list in config/.
const SYNCED_CATALOG = path.join(DATA_DIR, 'products.json');
function loadCatalog() {
  const file = fs.existsSync(SYNCED_CATALOG) ? SYNCED_CATALOG : path.join(ROOT, 'config', 'products.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  // config/prices.json sets the customer price per case style (overrides the synced price).
  let prices = null;
  try { prices = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'prices.json'), 'utf8')); } catch { /* optional */ }
  const products = (raw.products || []).map((p) => {
    if (!prices) return p;
    const styled = prices.styles && prices.styles[p.case_type];
    const cents = Number(styled || prices.default_cents);
    return cents > 0 ? { ...p, price_cents: cents } : p;
  });
  return {
    currency: (raw.currency || 'usd').toLowerCase(),
    shippingMethod: raw.shipping_method || 1,
    products,
  };
}
let catalog = loadCatalog();
const findProduct = (id) => catalog.products.find((p) => p.id === id);
const isReadyForPrintify = (p) => p && p.blueprint_id > 0 && p.print_provider_id > 0 && p.variant_id > 0;

// ---------- Orders (data/orders.json) ----------
const readOrders = () => store.orders();
const saveOrder = (order) => store.saveOrder(order);
// Short, friendly order number customers can quote: SB-7K3Q9X
function newOrderNumber() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let n = 'SB-';
    for (const b of crypto.randomBytes(6)) n += abc[b % abc.length];
    if (!store.findOrderByNumber(n)) return n;
  }
}

// ---------- Printify ----------
async function printify(method, pathname, body) {
  const res = await fetch(`https://api.printify.com/v1${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${PRINTIFY_API_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Shellby-Store/1.0',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!res.ok) {
    const err = new Error(`Printify ${method} ${pathname} failed (${res.status})`);
    err.details = json;
    throw err;
  }
  return json;
}

// ---------- Send paid orders to production ----------
// Printify refuses send_to_production (400) for a short while after an order is created, while it
// calculates costs. So: wait, check the order's status, and try again a few times within ~3 minutes
// (the host stops the app after 5 idle minutes, so later timers would be lost). Orders still not
// submitted are retried when the app next starts (within 24 h), and the store's own Printify setting
// (automatic submission after 24 hours) remains the last backup.
const PRODUCTION_WAITS = [20, 60, 150]; // seconds after the order is created
const NOT_SUBMITTED = new Set(['on-hold', 'pending', 'cost-calculation', 'payment-not-received', 'draft']);
async function trySendToProduction(orderId) {
  const order = readOrders().find((o) => o.id === orderId);
  if (!order || !order.printifyOrderId || order.submittedAt) return true;
  try {
    const p = await printify('GET', `/shops/${PRINTIFY_SHOP_ID}/orders/${order.printifyOrderId}.json`);
    order.printifyStatus = p.status;
    if (p.status && !NOT_SUBMITTED.has(p.status)) {
      Object.assign(order, { submittedAt: new Date().toISOString(), submittedBy: 'printify', submitError: undefined });
      saveOrder(order); return true;
    }
    if (p.status === 'cost-calculation') { saveOrder(order); return false; } // not ready yet
    await printify('POST', `/shops/${PRINTIFY_SHOP_ID}/orders/${order.printifyOrderId}/send_to_production.json`, {});
    Object.assign(order, { submittedAt: new Date().toISOString(), submittedBy: 'store', submitError: undefined });
    saveOrder(order);
    console.log(`Order ${order.number} sent to production`);
    return true;
  } catch (err) {
    const why = err.details && (err.details.message || err.details.error || err.details.errors) ? JSON.stringify(err.details.message || err.details.error || err.details.errors).slice(0, 300) : '';
    order.submitError = `${err.message}${why ? ': ' + why : ''}`;
    order.submitTries = (order.submitTries || 0) + 1;
    saveOrder(order);
    console.error(`Order ${order.number}: send to production not accepted yet (${order.submitError})`);
    return false;
  }
}
function scheduleProduction(orderId) {
  let i = 0;
  const next = () => {
    if (i >= PRODUCTION_WAITS.length) return;
    const wait = (PRODUCTION_WAITS[i] - (i ? PRODUCTION_WAITS[i - 1] : 0)) * 1000; i += 1;
    setTimeout(() => trySendToProduction(orderId).then((ok) => { if (!ok) next(); }).catch(() => next()), wait);
  };
  next();
}
// On startup: orders from the last 24 hours that were never confirmed as submitted.
function resumeProduction() {
  if (!AUTO_SUBMIT || DEMO) return;
  const day = Date.now() - 24 * 3600 * 1000;
  readOrders().filter((o) => o.printifyOrderId && !o.submittedAt && Date.parse(o.createdAt) > day)
    .forEach((o, k) => setTimeout(() => trySendToProduction(o.id), 5000 + k * 2000));
}

function buildPrintifyOrder({ ref, product, designId, quantity, customer }) {
  return {
    external_id: ref,
    label: ref.slice(-12),
    line_items: [
      {
        print_provider_id: product.print_provider_id,
        blueprint_id: product.blueprint_id,
        variant_id: product.variant_id,
        print_areas: { [product.print_area || 'front']: `${PUBLIC_URL}/uploads/${designId}.png` },
        quantity,
        external_id: `${ref}-1`,
      },
    ],
    shipping_method: catalog.shippingMethod,
    send_shipping_notification: SEND_NOTIFICATION,
    address_to: customer,
  };
}

// Pull name, email and address out of a paid Stripe Checkout Session.
function customerFromSession(session) {
  const ship = (session.collected_information && session.collected_information.shipping_details) || session.shipping_details || {};
  const details = session.customer_details || {};
  const addr = ship.address || details.address || {};
  const fullName = (ship.name || details.name || '').trim();
  const [first, ...rest] = fullName.split(/\s+/);
  return {
    first_name: first || 'Customer',
    last_name: rest.join(' ') || '-',
    email: details.email || '',
    phone: details.phone || '',
    country: addr.country || '',
    region: addr.state || '',
    address1: addr.line1 || '',
    address2: addr.line2 || '',
    city: addr.city || '',
    zip: addr.postal_code || '',
  };
}

// ---------- App ----------
const app = express();

// Always use the secure site: send http:// visitors to https:// and tell browsers to stay on https.
// The hosting proxy reports the visitor's protocol in X-Forwarded-Proto; only an explicit "http" redirects,
// so a missing header can never cause a redirect loop. Only page loads (GET/HEAD) are redirected.
app.use((req, res, next) => {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const live = /^https:/.test(PUBLIC_URL);
  if (live && proto === 'http' && (req.method === 'GET' || req.method === 'HEAD')) {
    return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  }
  if (live && proto === 'https') res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});
app.disable('x-powered-by');

// Stripe needs the raw body to check the signature, so this route comes before express.json().
app.post('/api/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) return res.status(400).send('Stripe is not configured');
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    console.error('Webhook signature check failed:', e.message);
    return res.status(400).send('Bad signature');
  }

  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    return res.json({ received: true });
  }
  const session = event.data.object;
  if (session.payment_status !== 'paid') return res.json({ received: true, waiting: 'payment' });

  const existing = readOrders().find((o) => o.id === session.id);
  if (existing && existing.status === 'sent_to_printify') return res.json({ received: true, duplicate: true });

  const { designId, productId } = session.metadata || {};
  const quantity = Number(session.metadata && session.metadata.quantity) || 1;
  const product = findProduct(productId);
  const customer = customerFromSession(session);
  const order = existing || {
    id: session.id, number: newOrderNumber(), createdAt: new Date().toISOString(), productId, designId, quantity,
    libraryId: (session.metadata && session.metadata.libraryId) || '',
    readyId: (session.metadata && session.metadata.readyId) || '',
    amountPaid: session.amount_total, currency: session.currency,
    email: String((session.customer_details && session.customer_details.email) || '').toLowerCase(),
    customerName: `${customer.first_name} ${customer.last_name === '-' ? '' : customer.last_name}`.trim(),
    shipTo: customer, model: product ? product.label : '', caseType: product ? product.case_type : '',
    emails: {},
    source: orderSource(session.metadata),
    discount: (session.total_details && session.total_details.amount_discount) || 0,
  };
  order.emails = order.emails || {};
  if (!order.number) order.number = newOrderNumber();
  if (!order.source) order.source = orderSource(session.metadata);
  // "Email me new designs and deals" at checkout
  const news = (session.custom_fields || []).find((f) => f.key === 'news');
  if (news && news.dropdown && news.dropdown.value === 'yes' && order.email && !order.newsletter && growth) {
    order.newsletter = new Date().toISOString();
    growth.subscribe(order.email, 'checkout', { channel: order.source.channel }).catch((e) => console.error('[newsletter]', e.message));
  }

  try {
    if (!product || !isReadyForPrintify(product)) throw new Error(`Product "${productId}" is missing Printify ids in config/products.json`);
    if (!designId || !fs.existsSync(path.join(UPLOAD_DIR, `${designId}.png`))) throw new Error(`Design file ${designId} not found`);
    const payload = buildPrintifyOrder({ ref: session.id, product, designId, quantity, customer });
    payload.label = order.number;
    const result = await printify('POST', `/shops/${PRINTIFY_SHOP_ID}/orders.json`, payload);
    Object.assign(order, { status: 'sent_to_printify', printifyOrderId: result.id, error: undefined, updatedAt: new Date().toISOString() });
    saveOrder(order);
    console.log(`Paid order ${order.number} (${session.id}) -> Printify order ${result.id}`);
    if (AUTO_SUBMIT && !order.submittedAt) scheduleProduction(order.id);
    if (!order.emails.confirmed) {
      order.emails.confirmed = new Date().toISOString(); saveOrder(order);
      mailer.orderConfirmed(order); mailer.adminNewOrder(order);
    }
    return res.json({ received: true });
  } catch (e) {
    Object.assign(order, { status: 'printify_failed', error: e.message, errorDetails: e.details, updatedAt: new Date().toISOString() });
    saveOrder(order);
    console.error('Could not create Printify order:', e.message, e.details || '');
    if (!order.emails.confirmed) {
      // The customer paid, so confirm their order now; the shop owner is told to check Printify.
      order.emails.confirmed = new Date().toISOString(); saveOrder(order);
      mailer.orderConfirmed(order);
    }
    if (!order.emails.problem) { order.emails.problem = new Date().toISOString(); saveOrder(order); mailer.adminOrderProblem(order); }
    // A 500 makes Stripe retry this webhook later (for up to 3 days).
    return res.status(500).send('Printify order failed; will retry');
  }
});

app.use(express.json({ limit: '100kb' }));

// Print files must be reachable by Printify. Names are long random ids, so they can't be guessed.
app.use('/uploads', express.static(UPLOAD_DIR, { index: false, dotfiles: 'deny', maxAge: '7d' }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));
app.use('/brand', express.static(path.join(ROOT, 'brand'), { maxAge: '7d' }));

const { needUser, needAdmin } = require('./lib/members')(app, { store, mailer, printify, PUBLIC_URL, ADMIN_EMAIL, PRINTIFY_SHOP_ID, hasPrintify: () => !!(PRINTIFY_API_TOKEN && PRINTIFY_SHOP_ID) });
growth = require('./lib/growth')(app, { DATA_DIR, PUBLIC_URL, stripe, mailer, store, needUser, needAdmin });

// ---------- Design library ----------
// config/library.json lists ready-made designs. Remix designs are built on the server
// (scripts/build-remixes.js) and only appear once their image exists.
const LIBRARY_FILE = path.join(ROOT, 'config', 'library.json');
function loadLibrary() {
  try { return JSON.parse(fs.readFileSync(LIBRARY_FILE, 'utf8')).designs || []; } catch { return []; }
}
const libraryReady = (d) => fs.existsSync(path.join(ROOT, 'public', d.image.replace(/^\//, '')));
function findLibraryDesign(id) { return loadLibrary().find((d) => d.id === id) || null; }

app.get('/api/library', (req, res) => {
  const designs = loadLibrary().filter(libraryReady).map((d) => ({
    id: d.id, name: d.name, category: d.category, kind: d.kind, image: d.image, thumb: d.thumb,
    ...(d.text_color ? { text_color: d.text_color } : {}), ...(d.text_font ? { text_font: d.text_font } : {}), ...(d.named ? { named: d.named } : {}),
  }));
  res.set('Cache-Control', 'public, max-age=300').json({ designs });
});

function buildRemixesInBackground() {
  const missing = loadLibrary().filter((d) => d.kind === 'remix' && !libraryReady(d));
  if (!missing.length || !fs.existsSync(path.join(ROOT, 'data', 'library-sources.json'))) return;
  // Separate process: a large photo can't slow down or crash the store.
  const child = require('child_process').spawn(process.execPath, [path.join(ROOT, 'scripts', 'build-remixes.js')], { cwd: ROOT, stdio: 'inherit' });
  child.on('exit', (code) => console.log(`[library] remix build finished (exit ${code})`));
}

app.get('/api/products', (req, res) => {
  catalog = loadCatalog();
  res.json({
    demo: DEMO,
    currency: catalog.currency,
    products: catalog.products.map((p) => ({
      id: p.id, label: p.label, group: p.group || 'Other', case_type: p.case_type || 'Phone case',
      price_cents: p.price_cents, print_width: p.print_width, print_height: p.print_height,
    })),
  });
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
});

app.post('/api/designs', upload.single('image'), (req, res) => {
  const product = findProduct(req.body && req.body.productId);
  if (!product) return res.status(400).json({ error: 'Unknown phone model' });
  const file = req.file;
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!file || file.buffer.length < 8 || !file.buffer.subarray(0, 8).equals(PNG)) {
    return res.status(400).json({ error: 'The design must be a PNG image' });
  }
  const designId = crypto.randomBytes(16).toString('hex');
  fs.writeFileSync(path.join(UPLOAD_DIR, `${designId}.png`), file.buffer);
  res.json({ designId, previewUrl: `/uploads/${designId}.png` });
});

// ---------- Ready-made cases (config/readymade.json) ----------
// Finished designs sold as they are (Creative Fabrica Full POD). The print tile for each one
// lives on the server in data/readymade/<id>.jpg and is never published; the public site only
// shows a small preview. At checkout the tile is repeated to the chosen phone's print size.
const READY_FILE = path.join(ROOT, 'config', 'readymade.json');
const READY_DIR = path.join(ROOT, 'data', 'readymade');
function loadReady() {
  try { return JSON.parse(fs.readFileSync(READY_FILE, 'utf8')).designs || []; } catch { return []; }
}
const readyPrintFile = (d) => path.join(READY_DIR, `${d.id}.jpg`);
const readyAvailable = (d) => fs.existsSync(readyPrintFile(d));
function findReady(id) { return loadReady().find((d) => d.id === id && readyAvailable(d)) || null; }

app.get('/api/readymade', (req, res) => {
  const designs = loadReady().filter(readyAvailable).map((d) => ({ id: d.id, name: d.name, category: d.category, preview: d.preview }));
  res.set('Cache-Control', 'public, max-age=300').json({ designs });
});

require('./lib/merchant')(app, { ROOT, PUBLIC_URL, loadReady, readyAvailable, loadCatalog });

let magickBin;
function findMagickBin() {
  if (magickBin !== undefined) return magickBin;
  const { execFileSync } = require('child_process');
  magickBin = null;
  for (const bin of ['magick', 'convert', '/usr/bin/convert', '/usr/local/bin/convert']) {
    try { execFileSync(bin, ['-version'], { stdio: 'ignore' }); magickBin = bin; break; } catch { /* next */ }
  }
  return magickBin;
}

// Repeat the pattern tile down the case at the phone's print size and save it as an upload.
async function renderReadyDesign(design, product) {
  const W = product.print_width || 1100, H = product.print_height || 2200;
  const designId = crypto.randomBytes(16).toString('hex');
  const out = path.join(UPLOAD_DIR, `${designId}.png`);
  const magick = findMagickBin();
  if (magick) {
    const { execFile } = require('child_process');
    await new Promise((resolve, reject) => execFile(magick, [
      readyPrintFile(design), '-resize', `${W}x`, '-write', 'mpr:tile', '+delete',
      '-size', `${W}x${H}`, 'tile:mpr:tile', '-strip', `PNG24:${out}`,
    ], { timeout: 60000 }, (err) => (err ? reject(err) : resolve())));
  } else {
    const { Jimp } = require('jimp');
    const tile = await Jimp.read(readyPrintFile(design));
    tile.resize({ w: W });
    const canvas = new Jimp({ width: W, height: H, color: 0xffffffff });
    for (let y = 0; y < H; y += tile.bitmap.height) canvas.composite(tile, 0, y);
    fs.writeFileSync(out, await canvas.getBuffer('image/png'));
  }
  return designId;
}

app.post('/api/readymade/checkout', async (req, res) => {
  const design = findReady(String((req.body && req.body.id) || ''));
  if (!design) return res.status(400).json({ error: 'That design is not available.' });
  const product = findProduct(req.body && req.body.productId);
  if (!product) return res.status(400).json({ error: 'Unknown phone model' });
  try {
    req.body.designId = await renderReadyDesign(design, product);
  } catch (e) {
    console.error('Ready-made render error:', e.message);
    return res.status(500).json({ error: 'Could not prepare this design. Please try again.' });
  }
  req.body.readyId = design.id;
  req.body.readyName = design.name;
  req.body.libraryId = '';
  return checkoutHandler(req, res);
});

async function checkoutHandler(req, res) {
  const { designId, productId } = req.body || {};
  const readyId = req.body && req.body.readyId ? String(req.body.readyId) : '';
  const libDesign = req.body && req.body.libraryId ? findLibraryDesign(String(req.body.libraryId)) : null;
  const libraryId = libDesign ? libDesign.id : '';
  const quantity = Math.min(10, Math.max(1, parseInt(req.body && req.body.quantity, 10) || 1));
  const product = findProduct(productId);
  if (!product) return res.status(400).json({ error: 'Unknown phone model' });
  if (!/^[a-f0-9]{32}$/.test(designId || '') || !fs.existsSync(path.join(UPLOAD_DIR, `${designId}.png`))) {
    return res.status(400).json({ error: 'Design not found. Please upload it again.' });
  }

  if (DEMO) {
    const ref = `demo_${crypto.randomBytes(6).toString('hex')}`;
    const demoCustomer = { first_name: 'Demo', last_name: 'Customer', email: 'demo@example.com', phone: '', country: 'US', region: 'TX', address1: '123 Demo St', address2: '', city: 'Austin', zip: '78701' };
    const payload = buildPrintifyOrder({ ref, product, designId, quantity, customer: demoCustomer });
    saveOrder({ id: ref, createdAt: new Date().toISOString(), productId, designId, quantity, libraryId, readyId, status: 'demo_not_sent', printifyPayload: payload });
    console.log('[DEMO] Order that would be sent to Printify:\n' + JSON.stringify(payload, null, 2));
    return res.json({ url: `/success.html?demo=1&order=${ref}` });
  }

  if (!isReadyForPrintify(product)) return res.status(500).json({ error: 'This model is not set up yet. Please choose another.' });
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity,
        price_data: {
          currency: catalog.currency,
          unit_amount: product.price_cents,
          product_data: {
            name: readyId ? `${req.body.readyName} ${product.case_type || 'case'} — ${product.label}` : `Custom ${product.case_type || 'case'} — ${product.label}`,
            images: [`${PUBLIC_URL}/uploads/${designId}.png`],
          },
        },
      }],
      locale: req.body.lang === 'es' ? 'es' : 'auto',
      shipping_address_collection: { allowed_countries: SHIP_TO },
      phone_number_collection: { enabled: true },
      metadata: { designId, productId, quantity: String(quantity), libraryId, readyId, ...growth.checkoutMeta(req.body.src) },
      allow_promotion_codes: true,
      custom_text: { submit: { message: req.body.lang === 'es'
        ? 'Todas las ventas son finales: tu pedido pasa directo a impresión en cuanto lo haces, así que no se puede cancelar ni cambiar.'
        : 'All sales are final: your order goes straight to print once it\'s placed, so it can\'t be canceled or changed.' } },
      custom_fields: [{
        key: 'news', type: 'dropdown', optional: true,
        label: { type: 'custom', custom: req.body.lang === 'es' ? 'Recibir nuevos diseños y ofertas por email' : 'Email me new designs and deals' },
        dropdown: { options: req.body.lang === 'es'
          ? [{ label: 'Sí, suscríbeme', value: 'yes' }, { label: 'No, gracias', value: 'no' }]
          : [{ label: 'Yes, sign me up', value: 'yes' }, { label: 'No thanks', value: 'no' }] },
      }],
      success_url: `${PUBLIC_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: readyId ? `${PUBLIC_URL}/cases.html?cancelled=1` : `${PUBLIC_URL}/design.html?cancelled=1`,
    });
    res.json({ url: session.url });
  } catch (e) {
    console.error('Stripe checkout error:', e.message);
    res.status(500).json({ error: 'Could not start checkout. Please try again.' });
  }
}
app.post('/api/checkout', (req, res) => { if (req.body) { delete req.body.readyId; } return checkoutHandler(req, res); });

app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'That file is too large (25 MB max).' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Setup check: write the account's Printify shops and their connection status
// (names, ids and channels only, never the token) to the log at startup.
async function logPrintifyShops() {
  if (!PRINTIFY_API_TOKEN) return;
  try {
    const shops = await printify('GET', '/shops.json');
    console.error('[setup] Printify shops: ' + JSON.stringify((shops || []).map((s) => ({ id: s.id, title: s.title, channel: s.sales_channel, inUse: String(s.id) === String(PRINTIFY_SHOP_ID) }))));
  } catch (e) {
    console.error('[setup] Could not list Printify shops:', e.message);
  }
}

// ---------- Printify catalog sync ----------
// On startup, when data/products.json doesn't exist yet, load every phone-case style
// (blueprint) from Printify's catalog, pick the print provider with the most phone models
// for each, and save every model at DEFAULT_PRICE_CENTS. Delete data/products.json and
// restart to sync again. Edit that file to change prices.
const PHONE_CASE = /(phone|iphone|samsung|galaxy|pixel|tough|slim|snap|clear|magnetic|impact|flexi|biodegradable|glossy).*case|case.*(phone|iphone|samsung|galaxy|pixel)/i;
const NOT_PHONE = /airpods|ipad|tablet|laptop|macbook|kindle|watch|pencil|glasses|cosmetic|makeup|pillow|card holder|switch|controller|earbud|guitar|passport|tote|cushion/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function groupOf(title) {
  const t = title.toLowerCase();
  if (t.includes('iphone')) return 'iPhone';
  if (t.includes('samsung') || t.includes('galaxy')) return 'Samsung Galaxy';
  if (t.includes('pixel')) return 'Google Pixel';
  return 'Other';
}
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function syncPrintifyCatalog() {
  if (!PRINTIFY_API_TOKEN || fs.existsSync(SYNCED_CATALOG)) return;
  const price = Number(process.env.DEFAULT_PRICE_CENTS) || 2999;
  try {
    const all = await printify('GET', '/catalog/blueprints.json');
    const styles = (all || []).filter((b) => PHONE_CASE.test(b.title) && !NOT_PHONE.test(b.title));
    console.error(`[catalog] ${styles.length} phone-case styles found: ` + styles.map((b) => `${b.id} ${b.title}`).join(' | '));
    const products = [];
    for (const bp of styles) {
      try {
        const providers = await printify('GET', `/catalog/blueprints/${bp.id}/print_providers.json`);
        let best = null;
        for (const pv of providers || []) {
          await sleep(250);
          const data = await printify('GET', `/catalog/blueprints/${bp.id}/print_providers/${pv.id}/variants.json`);
          const variants = Array.isArray(data) ? data : (data && data.variants) || [];
          if (!best || variants.length > best.variants.length) best = { provider: pv, variants };
        }
        if (!best || !best.variants.length) continue;
        const style = bp.title.replace(/\s+/g, ' ').trim();
        for (const v of best.variants) {
          const ph = (v.placeholders || []).find((p) => p.position === 'front') || (v.placeholders || [])[0];
          if (!ph || !ph.width || !ph.height) continue;
          products.push({
            id: slug(`${bp.id}-${best.provider.id}-${v.id}`),
            label: v.title,
            group: groupOf(v.title),
            case_type: style,
            price_cents: price,
            blueprint_id: bp.id,
            print_provider_id: best.provider.id,
            variant_id: v.id,
            print_area: ph.position,
            print_width: ph.width,
            print_height: ph.height,
          });
        }
        console.error(`[catalog] ${style}: ${best.variants.length} models from ${best.provider.title}`);
      } catch (e) {
        console.error(`[catalog] skipped ${bp.title}: ${e.message}`);
      }
      await sleep(300);
    }
    if (!products.length) return console.error('[catalog] nothing found; keeping the example list');
    const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'products.json'), 'utf8'));
    fs.writeFileSync(SYNCED_CATALOG, JSON.stringify({ currency: base.currency || 'usd', shipping_method: base.shipping_method || 1, products }, null, 2));
    catalog = loadCatalog();
    console.error(`[catalog] saved ${products.length} phone models in ${new Set(products.map((p) => p.case_type)).size} styles at $${(price / 100).toFixed(2)}`);
  } catch (e) {
    console.error('[catalog] sync failed:', e.message);
  }
}

// Ask Printify to tell us when an order ships, so we can email tracking right away.
async function ensurePrintifyWebhook() {
  if (!PRINTIFY_API_TOKEN || !PRINTIFY_SHOP_ID || !/^https:/.test(PUBLIC_URL)) return;
  const url = `${PUBLIC_URL}/api/printify-webhook`;
  try {
    const hooks = await printify('GET', `/shops/${PRINTIFY_SHOP_ID}/webhooks.json`);
    for (const topic of ['order:shipment:created', 'order:shipment:delivered', 'order:updated']) {
      if (!(hooks || []).some((h) => h.topic === topic && h.url === url)) {
        await printify('POST', `/shops/${PRINTIFY_SHOP_ID}/webhooks.json`, { topic, url });
        console.error(`[setup] Printify webhook added: ${topic}`);
      }
    }
  } catch (e) {
    console.error('[setup] Could not set Printify webhooks:', e.message);
  }
}

app.listen(PORT, () => {
  logPrintifyShops();
  ensurePrintifyWebhook();
  resumeProduction();
  syncPrintifyCatalog();
  buildRemixesInBackground();
  console.log(`Shellby store running at ${PUBLIC_URL} (port ${PORT})`);
  if (DEMO) console.log('DEMO mode: add Stripe and Printify keys to .env to take real orders.');
  const notReady = catalog.products.filter((p) => !isReadyForPrintify(p)).length;
  if (notReady) console.log(`${notReady} product(s) still need Printify ids. Run: npm run catalog`);
});
