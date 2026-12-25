// Google Merchant Center feed + one page per ready-made design.
//   /feeds/google-merchant.xml  RSS 2.0 product feed (Google Shopping). Builds itself from config/readymade.json,
//                               so every new design is in the feed as soon as its print tile is on the server.
//   /case/<id>                  product page for one design (the feed's "link"), with Product structured data.
//   /sitemap.xml, /robots.txt   help Google find the pages.
// Price: the most common price of the non-engraving case styles (config/prices.json), the same number the page shows.
const fs = require('fs');
const path = require('path');

const specs = require('../public/case-specs.js');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

module.exports = function merchant(app, { ROOT, PUBLIC_URL, loadReady, readyAvailable, loadCatalog }) {
  const SITE = /^https:/.test(PUBLIC_URL) ? PUBLIC_URL : 'https://shellby.shop';
  const mockPath = (d) => `/readymade/mock/${d.id}.jpg`;
  const hasMock = (d) => fs.existsSync(path.join(ROOT, 'public', mockPath(d).slice(1)));
  // image_v (optional, per design in config/readymade.json): bump it to give Google a fresh image URL when
  // Merchant Center keeps an old "Image not processed" result for that design.
  const ver = (d) => (d.image_v ? `?v=${encodeURIComponent(d.image_v)}` : '');
  const imageOf = (d) => (hasMock(d) ? mockPath(d) : d.preview) + ver(d);
  const live = () => loadReady().filter(readyAvailable);

  function pricing() {
    const products = (loadCatalog().products || []).filter((p) => !/engrav/i.test(p.case_type || ''));
    const counts = {};
    products.forEach((p) => { counts[p.price_cents] = (counts[p.price_cents] || 0) + 1; });
    const main = Number(Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a - b)[0]) || 2799;
    const all = products.map((p) => p.price_cents).filter((c) => c > 0);
    const style = (products.find((p) => p.price_cents === main) || {}).case_type || 'Tough case';
    return { main, min: all.length ? Math.min(...all) : main, max: all.length ? Math.max(...all) : main, style };
  }
  const dollars = (c) => (c / 100).toFixed(2);
  // Merchant Center color: up to 3 main colors read from the design (tools/readymade/describe.py), "Navy/Red/White".
  const colorAttr = (d) => d.colors.slice(0, 3).map((c) => c.replace(/\b\w/g, (m) => m.toUpperCase())).join('/');
  const HIGHLIGHTS = ['Fits iPhone, Samsung Galaxy and Google Pixel models', 'Printed to order with a full-color, edge-to-edge design',
    'Free US shipping', 'Choose slim, tough or MagSafe-compatible magnetic case styles'];
  // The shown price is for pr.style, so the description says what that style is (from Printify's own product page).
  const styleLine = (pr) => { const st = (pr || pricing()).style; const l = specs.line(st); return l ? `Shown price: ${st.replace(/s$/, '')} (${l}).` : ''; };
  // d.about (tools/readymade/describe.py) is the design's own sentence: its colors, theme keywords and who it suits.
  const describe = (d, pr) => `${d.about || `${d.name}: a ${d.category.toLowerCase()} pattern phone case from Shellby.`} Printed to order by Shellby on your choice of case style for iPhone, Samsung Galaxy and Google Pixel models. ${styleLine(pr)} Other styles include tough dual-layer and MagSafe-compatible magnetic cases. Free US shipping.`.replace(/\s+/g, ' ');

  app.get('/feeds/google-merchant.xml', (req, res) => {
    const pr = pricing();
    // Material of the case style whose price is shown (e.g. Slim Phone Cases: Lexan polycarbonate), from case-specs.js.
    const mat = ((specs.SPECS || {})[pr.style] || {}).material || '';
    const items = live().map((d) => `
  <item>
    <g:id>SB-${esc(d.id)}</g:id>
    <g:title>${esc(d.seo_title || `${d.name} Phone Case – ${d.category} Pattern`)}</g:title>
    <g:description>${esc(describe(d, pr))}</g:description>
    <g:link>${SITE}/case/${esc(d.id)}</g:link>
    <g:image_link>${SITE}${esc(imageOf(d))}</g:image_link>
    <g:additional_image_link>${SITE}${esc(d.preview + ver(d))}</g:additional_image_link>
    <g:availability>in_stock</g:availability>
    <g:price>${dollars(pr.main)} USD</g:price>
    <g:brand>Shellby</g:brand>
    <g:condition>new</g:condition>
    <g:identifier_exists>no</g:identifier_exists>
    ${d.colors && d.colors.length ? `<g:color>${esc(colorAttr(d))}</g:color>` : ''}
    ${d.pattern ? `<g:pattern>${esc(d.pattern)}</g:pattern>` : ''}
    ${mat ? `<g:material>${esc(mat)}</g:material>` : ''}
    ${HIGHLIGHTS.map((h) => `<g:product_highlight>${esc(h)}</g:product_highlight>`).join('')}
    <g:google_product_category>2353</g:google_product_category>
    <g:product_type>Phone Cases &gt; Ready-made &gt; ${esc(d.category)}</g:product_type>
    <g:shipping><g:country>US</g:country><g:service>Standard</g:service><g:price>0.00 USD</g:price></g:shipping>
    <g:custom_label_0>${esc(d.category)}</g:custom_label_0>
    <g:custom_label_1>ready-made</g:custom_label_1>
  </item>`).join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>Shellby ready-made phone cases</title>
  <link>${SITE}/cases.html</link>
  <description>Ready-made pattern phone cases from Shellby, printed to order.</description>${items}
</channel>
</rss>`;
    res.set('Content-Type', 'application/xml; charset=utf-8').set('Cache-Control', 'public, max-age=900').send(xml);
  });

  app.get('/case/:id', (req, res, next) => {
    const all = live();
    const d = all.find((x) => x.id === req.params.id);
    if (!d) return next();
    const pr = pricing();
    const more = all.filter((x) => x.category === d.category && x.id !== d.id).slice(0, 6);
    const title = `${d.name} Phone Case – ${d.category} | Shellby`;
    const ld = {
      '@context': 'https://schema.org', '@type': 'Product', name: `${d.name} Phone Case`, sku: `SB-${d.id}`,
      image: [`${SITE}${imageOf(d)}`, `${SITE}${d.preview}`], description: describe(d, pr), brand: { '@type': 'Brand', name: 'Shellby' },
      category: 'Mobile Phone Cases',
      offers: {
        '@type': 'Offer', url: `${SITE}/case/${d.id}`, priceCurrency: 'USD', price: dollars(pr.main), availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        shippingDetails: { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'USD' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' } },
      },
    };
    res.set('Cache-Control', 'public, max-age=600').send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(describe(d, pr))}">
<link rel="canonical" href="${SITE}/case/${esc(d.id)}">
<meta property="og:type" content="product"><meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${SITE}${esc(imageOf(d))}">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<script src="/i18n.js"></script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<script src="/nav.js" defer></script>
<script src="/grow.js" defer></script>
</head>
<body>
<header class="wrap nav">
  <a class="brand" href="/" aria-label="Shellby home"><img src="/logo.svg" alt="" width="40" height="40"><span class="brand-text"><b>shellby</b><span class="tagline">Your Style, Your Design — Let's Print Today!</span></span></a>
  <nav class="nav-links" aria-label="Main">
    <a href="/cases.html" aria-current="page">Ready-made</a>
    <a href="/design.html">Design your own</a>
    <a href="/faq.html">FAQ</a>
    <a href="/account.html">My account</a>
  </nav>
  <a class="btn volt" href="/design.html">Design my case →</a>
</header>
<main class="wrap pdp">
  <p class="pdp-crumbs"><a href="/cases.html">Ready-made</a> › ${esc(d.category)}</p>
  <div class="pdp-grid">
    <figure class="pdp-media"><img src="${esc(imageOf(d))}" alt="${esc(d.name)} phone case" width="1000" height="1000"></figure>
    <div class="pdp-info">
      <span class="pill">${esc(d.category)}</span>
      <h1>${esc(d.name)} Phone Case</h1>
      <p class="pdp-price"><strong>$${dollars(pr.main)}</strong> <span>${esc(pr.style)} · free US shipping</span></p>
      ${specs.line(pr.style) ? `<p class="style-specs">${esc(specs.line(pr.style))}</p>` : ''}
      ${pr.min !== pr.max ? `<p class="hint">Other case styles $${dollars(pr.min)}–$${dollars(pr.max)}. You pick the style and phone model next.</p>` : ''}
      <a class="btn volt pdp-buy" href="/cases.html#${esc(d.id)}">Choose your phone &amp; buy →</a>
      <p class="hint"><a href="/printing.html">Compare case styles and how we print</a></p>
      <ul class="pdp-points">
        <li>Fits iPhone, Samsung Galaxy and Google Pixel models</li>
        <li>Printed to order: 2–7 business days to print, then about 2–5 business days US delivery</li>
        <li>Free US shipping · <a href="/shipping.html">Shipping details</a> · <a href="/returns.html">Returns &amp; refunds</a></li>
      </ul>
      <p class="pdp-desc">${esc(describe(d, pr))}</p>
    </div>
  </div>
  ${more.length ? `<h2 class="pdp-more-h">More ${esc(d.category)} cases</h2>
  <div class="pdp-more">${more.map((m) => `<a href="/case/${esc(m.id)}"><img src="${esc(imageOf(m))}" alt="${esc(m.name)} phone case" loading="lazy" width="300" height="300"><span>${esc(m.name)}</span></a>`).join('')}</div>` : ''}
  <div data-newsletter="product" style="margin-top:40px"></div>
</main>
<footer class="wrap pdp-foot"><a href="/terms.html">Terms</a> · <a href="/privacy.html">Privacy</a> · <a href="/shipping.html">Shipping</a> · <a href="/returns.html">Returns</a> · <a href="/faq.html">FAQ</a> · support@shellby.shop</footer>
</body>
</html>`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const pages = ['/', '/cases.html', '/design.html', '/faq.html', '/shipping.html', '/printing.html', '/returns.html', '/terms.html', '/privacy.html']
      .concat(live().map((d) => `/case/${d.id}`));
    res.set('Content-Type', 'application/xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${SITE}${esc(p)}</loc></url>`).join('')}</urlset>`);
  });

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin.html\nDisallow: /account.html\nDisallow: /api/\nDisallow: /uploads/\nSitemap: ${SITE}/sitemap.xml\n`);
  });
};
