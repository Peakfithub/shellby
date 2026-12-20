#!/usr/bin/env node
/*
 * Helper for filling config/products.json from your Printify account.
 *
 *   npm run catalog -- --shops                         list your Printify shops (to get PRINTIFY_SHOP_ID)
 *   npm run catalog -- --search "phone case"           find phone-case products (blueprints) in Printify's catalog
 *   npm run catalog -- --blueprint 421                 list the print providers that make that blueprint
 *   npm run catalog -- --blueprint 421 --provider 23   list phone models (variants) and print sizes
 *   ...add  --price 29.99 --type "Tough case" --write  to save those models to config/products.json
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.PRINTIFY_API_TOKEN;
if (!TOKEN) {
  console.error('Add PRINTIFY_API_TOKEN to your .env file first.');
  process.exit(1);
}

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

async function api(p) {
  const res = await fetch(`https://api.printify.com/v1${p}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, 'User-Agent': 'Shellby-Store/1.0' },
  });
  if (!res.ok) throw new Error(`Printify GET ${p} failed (${res.status}): ${await res.text()}`);
  return res.json();
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function groupOf(title) {
  const t = title.toLowerCase();
  if (t.includes('iphone')) return 'iPhone';
  if (t.includes('samsung') || t.includes('galaxy')) return 'Samsung Galaxy';
  if (t.includes('pixel')) return 'Google Pixel';
  return 'Other';
}

(async () => {
  if (flag('shops')) {
    const shops = await api('/shops.json');
    console.table(shops.map((s) => ({ id: s.id, title: s.title, channel: s.sales_channel })));
    return;
  }

  const blueprint = Number(value('blueprint'));
  const provider = Number(value('provider'));

  if (!blueprint) {
    const term = (value('search') || 'phone case').toLowerCase();
    const all = await api('/catalog/blueprints.json');
    const hits = all.filter((b) => `${b.title} ${b.brand} ${b.model}`.toLowerCase().includes(term));
    console.table(hits.map((b) => ({ id: b.id, title: b.title, brand: b.brand })));
    console.log('\nNext: npm run catalog -- --blueprint <id>');
    return;
  }

  if (!provider) {
    const providers = await api(`/catalog/blueprints/${blueprint}/print_providers.json`);
    console.table(providers.map((p) => ({ id: p.id, title: p.title })));
    console.log(`\nNext: npm run catalog -- --blueprint ${blueprint} --provider <id>`);
    return;
  }

  const data = await api(`/catalog/blueprints/${blueprint}/print_providers/${provider}/variants.json`);
  const variants = Array.isArray(data) ? data : data.variants || [];
  const price = Number(value('price') || 29.99);
  const caseType = value('type') || 'Phone case';

  const products = variants.map((v) => {
    const ph = (v.placeholders || []).find((p) => p.position === 'front') || (v.placeholders || [])[0] || {};
    return {
      id: slug(`${v.title}-${blueprint}-${provider}`),
      label: v.title,
      group: groupOf(v.title),
      case_type: caseType,
      price_cents: Math.round(price * 100),
      blueprint_id: blueprint,
      print_provider_id: provider,
      variant_id: v.id,
      print_area: ph.position || 'front',
      print_width: ph.width || 1050,
      print_height: ph.height || 2100,
    };
  });

  console.table(products.map((p) => ({ variant_id: p.variant_id, model: p.label, print: `${p.print_width}x${p.print_height}` })));

  if (flag('write')) {
    const file = path.join(__dirname, '..', 'config', 'products.json');
    const current = JSON.parse(fs.readFileSync(file, 'utf8'));
    // Keep products from other blueprints/providers, replace this one's, drop the unconfigured examples.
    const kept = (current.products || []).filter((p) => p.blueprint_id > 0 && !(p.blueprint_id === blueprint && p.print_provider_id === provider));
    current.products = kept.concat(products);
    fs.writeFileSync(file, JSON.stringify(current, null, 2) + '\n');
    console.log(`\nSaved ${products.length} models to config/products.json at $${price.toFixed(2)} each.`);
    console.log('Edit that file to change prices or remove models you don\'t want to sell.');
  } else {
    console.log('\nAdd  --price 29.99 --type "Tough case" --write  to save these to config/products.json');
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
