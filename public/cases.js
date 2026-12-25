(function () {
  const $ = (id) => document.getElementById(id);
  const money = (c) => '$' + (c / 100).toFixed(2);
  let designs = [], products = [], current = null, cat = 'All';

  if (new URLSearchParams(location.search).get('cancelled')) $('rmCancelled').hidden = false;

  Promise.all([
    fetch('/api/readymade').then((r) => r.json()),
    fetch('/api/products').then((r) => r.json()),
  ]).then(([d, p]) => {
    designs = d.designs || [];
    products = (p.products || []).filter((x) => !/engrav/i.test(x.case_type));
    renderChips();
    renderGrid();
    showCount();
    const want = location.hash.slice(1);
    const hit = designs.find((x) => x.id === want);
    if (hit) open(hit);
  }).catch(() => { $('rmGrid').innerHTML = '<p class="hint">Designs could not load. Please refresh the page.</p>'; });

  function showCount() {
    if (!designs.length) return;
    const n = designs.length, cats = new Set(designs.map((d) => d.category)).size;
    $('rmCountCats').textContent = cats;
    $('rmCount').hidden = false;
    countUp($('rmCountNum'), n);
  }
  function countUp(el, n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = n; return; }
    const t0 = performance.now(), dur = 900;
    (function step(t) { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); })(t0);
  }

  function renderChips() {
    const cats = ['All', ...new Set(designs.map((d) => d.category))];
    $('rmChips').innerHTML = '';
    cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(c === cat));
      b.onclick = () => { cat = c; renderChips(); renderGrid(); };
      $('rmChips').appendChild(b);
    });
  }

  function renderGrid() {
    const list = designs.filter((d) => cat === 'All' || d.category === cat);
    const grid = $('rmGrid');
    grid.innerHTML = list.length ? '' : '<p class="hint">New designs are on the way. Check back soon!</p>';
    list.forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rm-card';
      b.innerHTML = '<span class="rm-thumb"><img loading="lazy" alt=""><span class="rm-cam" aria-hidden="true"></span></span><span class="rm-name"></span>';
      b.querySelector('img').src = d.preview;
      b.querySelector('.rm-name').textContent = d.name;
      b.setAttribute('aria-label', d.name + ' case');
      b.onclick = () => open(d);
      grid.appendChild(b);
    });
  }

  function open(d) {
    current = d;
    $('rmImg').src = d.preview;
    $('rmTitle').textContent = d.name;
    $('rmCat').textContent = d.category;
    $('rmErr').hidden = true;
    const styles = [...new Set(products.map((p) => p.case_type))];
    $('rmStyle').innerHTML = '';
    styles.forEach((s) => {
      const prices = products.filter((p) => p.case_type === s).map((p) => p.price_cents);
      const o = document.createElement('option');
      o.value = s; o.textContent = `${s} · from ${money(Math.min(...prices))}`;
      $('rmStyle').appendChild(o);
    });
    // Start on the style whose price the product pages and Google Shopping show (the most common price).
    const counts = {};
    products.forEach((p) => { counts[p.price_cents] = (counts[p.price_cents] || 0) + 1; });
    const main = Number(Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a - b)[0]);
    const def = products.find((p) => p.price_cents === main);
    if (def) $('rmStyle').value = def.case_type;
    fillModels();
    history.replaceState(null, '', '#' + d.id);
    $('rmDialog').showModal();
  }

  function showSpecs() {
    const S = window.ShellbySpecs;
    $('rmSpecs').textContent = S ? S.line($('rmStyle').value) : '';
  }

  function fillModels() {
    showSpecs();
    const sel = $('rmModel'); const prev = sel.value; sel.innerHTML = '';
    const list = products.filter((p) => p.case_type === $('rmStyle').value);
    const groups = {};
    list.forEach((p) => { (groups[p.group] = groups[p.group] || []).push(p); });
    Object.keys(groups).forEach((g) => {
      const og = document.createElement('optgroup'); og.label = g;
      groups[g].forEach((p) => {
        const o = document.createElement('option');
        o.value = p.id; o.textContent = `${p.label} · ${money(p.price_cents)}`;
        og.appendChild(o);
      });
      sel.appendChild(og);
    });
    if (list.some((p) => p.id === prev)) sel.value = prev;
    total();
  }

  function total() {
    const p = products.find((x) => x.id === $('rmModel').value);
    const q = Math.min(10, Math.max(1, parseInt($('rmQty').value, 10) || 1));
    $('rmTotal').textContent = p ? money(p.price_cents * q) : '—';
  }

  $('rmStyle').onchange = fillModels;
  $('rmModel').onchange = total;
  $('rmQty').oninput = total;
  $('rmDialog').addEventListener('close', () => history.replaceState(null, '', location.pathname + location.search));

  $('rmGo').onclick = async () => {
    const btn = $('rmGo'); btn.disabled = true; btn.textContent = 'Preparing your case…'; $('rmErr').hidden = true;
    try {
      const r = await fetch('/api/readymade/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: current.id, productId: $('rmModel').value, quantity: $('rmQty').value, lang: window.ShellbyLang, src: window.ShellbySource ? window.ShellbySource() : null }),
      });
      const j = await r.json();
      if (!r.ok || !j.url) throw new Error(j.error || 'Could not start checkout.');
      location.href = j.url;
    } catch (e) {
      $('rmErr').textContent = e.message; $('rmErr').hidden = false;
      btn.disabled = false; btn.textContent = 'Buy this case →';
    }
  };
})();
