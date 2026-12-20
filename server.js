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

const DEMO = !STRIPE_SECRET_KEY || !PRINTIFY_API_TOKEN || !PRINTIFY_SHOP_ID;
const stripe = STRIPE_SECRET_KEY ? require('stripe')(STRIPE_SECRET_KEY) : null;

const ROOT = __dirname;
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DATA_DIR = path.join(ROOT, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- Catalog ----------
function loadCatalog() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'products.json'), 'utf8'));
  return {
    currency: (raw.currency || 'usd').toLowerCase(),
    shippingMethod: raw.shipping_method || 1,
    products: raw.products || [],
  };
}
let catalog = loadCatalog();
const findProduct = (id) => catalog.products.find((p) => p.id === id);
const isReadyForPrintify = (p) => p && p.blueprint_id > 0 && p.print_provider_id > 0 && p.variant_id > 0;

// ---------- Simple JSON order log ----------
function readOrders() {
  try { return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')); } catch { return []; }
}
function saveOrder(order) {
  const orders = readOrders();
  const i = orders.findIndex((o) => o.id === order.id);
  if (i >= 0) orders[i] = order; else orders.push(order);
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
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
  const order = existing || {
    id: session.id, createdAt: new Date().toISOString(), productId, designId, quantity,
    amountPaid: session.amount_total, currency: session.currency, email: session.customer_details && session.customer_details.email,
  };

  try {
    if (!product || !isReadyForPrintify(product)) throw new Error(`Product "${productId}" is missing Printify ids in config/products.json`);
    if (!designId || !fs.existsSync(path.join(UPLOAD_DIR, `${designId}.png`))) throw new Error(`Design file ${designId} not found`);
    const payload = buildPrintifyOrder({ ref: session.id, product, designId, quantity, customer: customerFromSession(session) });
    const result = await printify('POST', `/shops/${PRINTIFY_SHOP_ID}/orders.json`, payload);
    Object.assign(order, { status: 'sent_to_printify', printifyOrderId: result.id, error: undefined, updatedAt: new Date().toISOString() });
    saveOrder(order);
    console.log(`Paid order ${session.id} -> Printify order ${result.id}`);
    return res.json({ received: true });
  } catch (e) {
    Object.assign(order, { status: 'printify_failed', error: e.message, errorDetails: e.details, updatedAt: new Date().toISOString() });
    saveOrder(order);
    console.error('Could not create Printify order:', e.message, e.details || '');
    // A 500 makes Stripe retry this webhook later (for up to 3 days).
    return res.status(500).send('Printify order failed; will retry');
  }
});

app.use(express.json({ limit: '100kb' }));

// Print files must be reachable by Printify. Names are long random ids, so they can't be guessed.
app.use('/uploads', express.static(UPLOAD_DIR, { index: false, dotfiles: 'deny', maxAge: '7d' }));
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));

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

app.post('/api/checkout', async (req, res) => {
  const { designId, productId } = req.body || {};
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
    saveOrder({ id: ref, createdAt: new Date().toISOString(), productId, designId, quantity, status: 'demo_not_sent', printifyPayload: payload });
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
            name: `Custom ${product.case_type || 'case'} — ${product.label}`,
            images: [`${PUBLIC_URL}/uploads/${designId}.png`],
          },
        },
      }],
      shipping_address_collection: { allowed_countries: SHIP_TO },
      phone_number_collection: { enabled: true },
      metadata: { designId, productId, quantity: String(quantity) },
      success_url: `${PUBLIC_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${PUBLIC_URL}/design.html?cancelled=1`,
    });
    res.json({ url: session.url });
  } catch (e) {
    console.error('Stripe checkout error:', e.message);
    res.status(500).json({ error: 'Could not start checkout. Please try again.' });
  }
});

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

app.listen(PORT, () => {
  logPrintifyShops();
  console.log(`Shellby store running at ${PUBLIC_URL} (port ${PORT})`);
  if (DEMO) console.log('DEMO mode: add Stripe and Printify keys to .env to take real orders.');
  const notReady = catalog.products.filter((p) => !isReadyForPrintify(p)).length;
  if (notReady) console.log(`${notReady} product(s) still need Printify ids. Run: npm run catalog`);
});
