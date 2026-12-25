(function () {
  'use strict';

  const PREVIEW_W = 360;               // preview canvas width (internal pixels)
  const MAX_FILE = 25 * 1024 * 1024;

  const $ = (id) => document.getElementById(id);
  const canvas = $('caseCanvas');
  const ctx = canvas.getContext('2d');

  const state = {
    products: [], currency: 'usd', product: null,
    img: null, imgName: '', libraryId: '',
    zoom: 1, rot: 0, offX: 0, offY: 0,   // offsets in preview pixels from the center
    bg: '#ffffff', text: '', textColor: '#121212', textFont: 'Space Grotesk',
  };

  const money = (cents) => new Intl.NumberFormat(undefined, { style: 'currency', currency: state.currency.toUpperCase() }).format(cents / 100);
  const show = (el, on) => { el.hidden = !on; };
  function setError(msg) { $('formError').textContent = msg || ''; show($('formError'), !!msg); }

  // ---------- Products ----------
  async function loadProducts() {
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      state.products = data.products;
      state.currency = data.currency || 'usd';
      show($('demoNotice'), !!data.demo);
      const want = new URLSearchParams(location.search).get('group');
      const styles = [...new Set(data.products.map((p) => p.case_type))];
      const styleSel = $('style');
      styleSel.innerHTML = '';
      styles.forEach((st) => {
        const prices = data.products.filter((p) => p.case_type === st).map((p) => p.price_cents);
        const o = document.createElement('option');
        o.value = st;
        o.textContent = `${st} · from ${money(Math.min(...prices))}`;
        styleSel.appendChild(o);
      });
      const first = (want && data.products.find((p) => p.group === want)) || data.products[0];
      if (first) styleSel.value = first.case_type;
      fillModels(want);
    } catch (e) {
      setError('Could not load phone models. Please refresh the page.');
    }
  }

  function fillModels(preferGroup) {
    if (window.ShellbySpecs) $('styleSpecs').textContent = window.ShellbySpecs.line($('style').value);
    const select = $('model');
    const keep = state.product && state.product.label;
    const list = state.products.filter((p) => p.case_type === $('style').value);
    select.innerHTML = '';
    const groups = {};
    list.forEach((p) => { (groups[p.group] = groups[p.group] || []).push(p); });
    Object.keys(groups).forEach((g) => {
      const og = document.createElement('optgroup');
      og.label = g;
      groups[g].forEach((p) => {
        const o = document.createElement('option');
        o.value = p.id;
        o.textContent = `${p.label} · ${money(p.price_cents)}`;
        og.appendChild(o);
      });
      select.appendChild(og);
    });
    const same = keep && list.find((p) => p.label === keep);
    const pick = same || (preferGroup && list.find((p) => p.group === preferGroup)) || list[0];
    if (pick) select.value = pick.id;
    chooseProduct(select.value);
  }

  function chooseProduct(id) {
    state.product = state.products.find((p) => p.id === id) || null;
    if (!state.product) return;
    canvas.width = PREVIEW_W;
    canvas.height = Math.round(PREVIEW_W * state.product.print_height / state.product.print_width);
    updateTotal();
    draw();
    checkResolution();
  }

  function updateTotal() {
    const q = Math.min(10, Math.max(1, parseInt($('qty').value, 10) || 1));
    $('total').textContent = state.product ? money(state.product.price_cents * q) : '—';
  }

  // ---------- Drawing ----------
  // Base size: the picture just covers the case at zoom 1.
  function coverScale(W, H) {
    const img = state.img;
    const rotated = state.rot % 180 !== 0;
    const iw = rotated ? img.naturalHeight : img.naturalWidth;
    const ih = rotated ? img.naturalWidth : img.naturalHeight;
    return Math.max(W / iw, H / ih);
  }

  // Draws the design onto any canvas size. k = target width / preview width.
  function paint(c, W, H, forPrint) {
    const k = W / PREVIEW_W;
    c.save();
    c.clearRect(0, 0, W, H);
    if (!forPrint) {
      const r = W * 0.13;
      c.beginPath();
      c.roundRect ? c.roundRect(0, 0, W, H, r) : c.rect(0, 0, W, H);
      c.clip();
    }
    c.fillStyle = state.bg;
    c.fillRect(0, 0, W, H);

    if (state.img) {
      const s = coverScale(W, H) * state.zoom;
      c.save();
      c.translate(W / 2 + state.offX * k, H / 2 + state.offY * k);
      c.rotate(state.rot * Math.PI / 180);
      c.imageSmoothingQuality = 'high';
      c.drawImage(state.img, -state.img.naturalWidth * s / 2, -state.img.naturalHeight * s / 2, state.img.naturalWidth * s, state.img.naturalHeight * s);
      c.restore();
    }

    if (state.text) {
      // Script faces have small letters, so they are drawn larger to look the same height.
      const scale = { 'Space Grotesk': 1, 'Great Vibes': 1.55, 'Allura': 1.6, 'Parisienne': 1.3, 'Alex Brush': 1.5,
        'Sacramento': 1.7, 'Dancing Script': 1.35, 'Pacifico': 1.1 }[state.textFont] || 1;
      const size = Math.round(W * 0.085 * scale);
      const weight = state.textFont === 'Space Grotesk' ? 700 : (state.textFont === 'Dancing Script' ? 600 : 400);
      c.font = `${weight} ${size}px "${state.textFont}", "Space Grotesk", Inter, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = state.textColor;
      c.fillText(state.text, W / 2, H * 0.86, W * 0.85);
    }

    if (!forPrint) {
      // Camera guide (not printed)
      const cw = W * 0.4;
      c.fillStyle = 'rgba(18,18,18,0.55)';
      c.beginPath();
      c.roundRect ? c.roundRect(W * 0.06, W * 0.06, cw, cw, cw * 0.27) : c.rect(W * 0.06, W * 0.06, cw, cw);
      c.fill();
    }
    c.restore();
  }

  function draw() { paint(ctx, canvas.width, canvas.height, false); }

  // Warn when the picture will be stretched too much to print sharply.
  function checkResolution() {
    const warn = $('resWarn');
    if (!state.img || !state.product) return show(warn, false);
    const s = coverScale(state.product.print_width, state.product.print_height) * state.zoom; // print px per source px
    if (s > 2.2) {
      warn.textContent = 'This picture is small for this case and may print blurry. Try a larger photo or zoom out.';
      show(warn, true);
    } else if (s > 1.5) {
      warn.textContent = 'Heads up: this picture is a little small, so the print may look slightly soft.';
      show(warn, true);
    } else show(warn, false);
  }

  // ---------- Picture ----------
  function usePicture(img, name, libraryId) {
    state.img = img; state.imgName = name; state.libraryId = libraryId || '';
    state.zoom = 1; state.rot = 0; state.offX = 0; state.offY = 0;
    $('zoom').value = '1';
    show($('adjust'), true);
    // Our own designs are licensed for printing, so the permission box is only for uploads.
    show($('rightsRow'), !state.libraryId);
    $('previewHint').textContent = 'Drag to move · use the slider to zoom';
    draw(); checkResolution();
  }

  // ---------- Design library ----------
  const lib = { designs: [], cat: 'All', loaded: false };

  function selectTab(which) {
    const libOn = which === 'library';
    $('tabLibrary').setAttribute('aria-selected', String(libOn));
    $('tabUpload').setAttribute('aria-selected', String(!libOn));
    show($('paneLibrary'), libOn);
    show($('paneUpload'), !libOn);
    if (libOn && !lib.loaded) loadLibrary();
  }
  $('tabLibrary').addEventListener('click', () => selectTab('library'));
  $('tabUpload').addEventListener('click', () => selectTab('upload'));
  [$('tabUpload'), $('tabLibrary')].forEach((t) => t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const next = t.id === 'tabUpload' ? $('tabLibrary') : $('tabUpload');
      next.focus(); next.click();
    }
  }));

  async function loadLibrary(pickId) {
    lib.loaded = true;
    try {
      const res = await fetch('/api/library');
      lib.designs = (await res.json()).designs || [];
    } catch (e) { lib.designs = []; }
    const cats = ['All', ...new Set(lib.designs.map((d) => d.category))];
    const wrap = $('libCats');
    wrap.innerHTML = '';
    cats.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lib-chip'; b.textContent = c;
      b.setAttribute('aria-pressed', String(c === lib.cat));
      b.addEventListener('click', () => { lib.cat = c; [...wrap.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderLibrary(); });
      wrap.appendChild(b);
    });
    renderLibrary();
    if (pickId) { const d = lib.designs.find((x) => x.id === pickId); if (d) chooseDesign(d); }
  }

  function renderLibrary() {
    const grid = $('libGrid');
    grid.innerHTML = '';
    const list = lib.designs.filter((d) => lib.cat === 'All' || d.category === lib.cat);
    if (!list.length) { grid.innerHTML = '<p class="hint">No designs here yet. Check back soon.</p>'; return; }
    list.forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lib-item'; b.dataset.id = d.id;
      b.setAttribute('aria-pressed', String(d.id === state.libraryId));
      b.setAttribute('aria-label', `Use design: ${d.name}`);
      b.innerHTML = `<img src="${d.thumb}" alt="" loading="lazy" width="150" height="260"><span></span>`;
      b.querySelector('span').textContent = d.name;
      b.addEventListener('click', () => chooseDesign(d));
      grid.appendChild(b);
    });
  }

  function chooseDesign(d) {
    setError('');
    const note = $('libChosen');
    note.textContent = `Loading “${d.name}”…`; show(note, true);
    const img = new Image();
    img.onload = () => {
      usePicture(img, d.name, d.id);
      $('file').value = '';
      [...$('libGrid').children].forEach((x) => x.setAttribute && x.setAttribute('aria-pressed', String(x.dataset.id === d.id)));
      if (d.text_font) setFont(d.text_font);
      if (d.text_color) { state.textColor = d.text_color; $('textColor').value = d.text_color; draw(); }
      note.textContent = d.named
        ? `Selected: ${d.name}. Your name is already on it. Pick a different name design, or choose "Add Your Name" to type any name.`
        : (d.text_font ? `Selected: ${d.name}. Type your name below. We picked a matching style and color, and you can change them.`
          : `Selected: ${d.name}. Add your name or text below to make it yours.`);
    };
    img.onerror = () => { note.textContent = 'That design could not be loaded. Please try another.'; };
    img.src = d.image;
  }

  // ---------- Upload ----------
  function loadFile(file) {
    setError('');
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError('Please choose a PNG, JPG or WEBP image.');
    if (file.size > MAX_FILE) return setError('That file is larger than 25 MB. Please choose a smaller one.');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      usePicture(img, file.name, '');
      show($('libChosen'), false);
      [...$('libGrid').children].forEach((x) => x.setAttribute && x.setAttribute('aria-pressed', 'false'));
    };
    img.onerror = () => setError('That picture could not be opened. Please try another file.');
    img.src = url;
  }

  $('file').addEventListener('change', (e) => loadFile(e.target.files[0]));
  const drop = $('drop');
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));

  // ---------- Drag to move ----------
  let dragging = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!state.img) return;
    dragging = { x: e.clientX, y: e.clientY, ox: state.offX, oy: state.offY };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const ratio = PREVIEW_W / canvas.getBoundingClientRect().width;
    state.offX = dragging.ox + (e.clientX - dragging.x) * ratio;
    state.offY = dragging.oy + (e.clientY - dragging.y) * ratio;
    draw();
  });
  const endDrag = () => { dragging = null; canvas.classList.remove('dragging'); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  // Arrow keys move the picture too
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 20 : 5;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!state.img || !moves[e.key]) return;
    e.preventDefault();
    state.offX += moves[e.key][0]; state.offY += moves[e.key][1];
    draw();
  });

  // ---------- Controls ----------
  $('zoom').addEventListener('input', (e) => { state.zoom = parseFloat(e.target.value); draw(); checkResolution(); });
  $('rotate').addEventListener('click', () => { state.rot = (state.rot + 90) % 360; draw(); checkResolution(); });
  $('fill').addEventListener('click', () => { state.zoom = 1; state.offX = 0; state.offY = 0; $('zoom').value = '1'; draw(); checkResolution(); });
  $('fit').addEventListener('click', () => {
    if (!state.img) return;
    const W = canvas.width, H = canvas.height;
    const rotated = state.rot % 180 !== 0;
    const iw = rotated ? state.img.naturalHeight : state.img.naturalWidth;
    const ih = rotated ? state.img.naturalWidth : state.img.naturalHeight;
    state.zoom = Math.min(W / iw, H / ih) / coverScale(W, H);
    state.offX = 0; state.offY = 0;
    $('zoom').value = String(state.zoom);
    draw(); checkResolution();
  });
  $('bg').addEventListener('input', (e) => { state.bg = e.target.value; draw(); });
  $('text').addEventListener('input', (e) => { state.text = e.target.value; draw(); });
  $('textColor').addEventListener('input', (e) => { state.textColor = e.target.value; draw(); });
  // Load a script font before drawing with it, so the preview and the print file both use it.
  function setFont(f) {
    state.textFont = f; $('textFont').value = f;
    const w = f === 'Space Grotesk' ? 700 : (f === 'Dancing Script' ? 600 : 400);
    (document.fonts ? document.fonts.load(`${w} 80px "${f}"`) : Promise.resolve()).then(draw, draw);
  }
  $('textFont').addEventListener('change', (e) => setFont(e.target.value));
  $('model').addEventListener('change', (e) => chooseProduct(e.target.value));
  $('style').addEventListener('change', () => fillModels());
  $('qty').addEventListener('input', updateTotal);

  // ---------- Checkout ----------
  function makePrintFile() {
    const p = state.product;
    const out = document.createElement('canvas');
    out.width = p.print_width;
    out.height = p.print_height;
    paint(out.getContext('2d'), out.width, out.height, true);
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('export failed'))), 'image/png'));
  }

  $('designForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    setError('');
    if (!state.product) return setError('Please choose your phone model.');
    if (!state.img && !state.text) return setError('Please upload a picture or add some text first.');
    if (!state.libraryId && !$('rights').checked) return setError('Please confirm you have the right to print this picture.');

    const btn = $('checkout');
    btn.disabled = true;
    btn.textContent = 'Preparing your print file…';
    try {
      const blob = await makePrintFile();
      const fd = new FormData();
      fd.append('productId', state.product.id);
      fd.append('image', blob, 'design.png');
      const up = await fetch('/api/designs', { method: 'POST', body: fd });
      const upData = await up.json();
      if (!up.ok) throw new Error(upData.error || 'Upload failed');

      btn.textContent = 'Opening secure checkout…';
      const co = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ designId: upData.designId, productId: state.product.id, quantity: $('qty').value, libraryId: state.libraryId, lang: window.ShellbyLang, src: window.ShellbySource ? window.ShellbySource() : null }),
      });
      const coData = await co.json();
      if (!co.ok) throw new Error(coData.error || 'Checkout failed');
      location.href = coData.url;
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      btn.disabled = false;
      btn.textContent = 'Continue to checkout →';
    }
  });

  if (new URLSearchParams(location.search).get('cancelled')) show($('cancelNotice'), true);
  loadProducts();
  const wantDesign = new URLSearchParams(location.search).get('design');
  if (wantDesign || location.hash === '#library') { loadLibrary(wantDesign); selectTab('library'); }
})();
