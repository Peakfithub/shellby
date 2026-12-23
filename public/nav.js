// Shellby hamburger menu. Adds a menu button to the site header on phones and small tablets.
// Uses the page's own .nav-links when it has them, otherwise the standard site links.
// Without JavaScript the header simply shows its normal links and buttons.
(() => {
  const LINKS = [
    ['/cases.html', 'Ready-made cases'],
    ['/design.html', 'Design your own'],
    ['/shipping.html', 'Shipping & delivery'],
    ['/faq.html', 'FAQ'],
    ['/account.html?tab=tracking', 'Track my order'],
    ['/account.html', 'My account'],
  ];
  const header = document.querySelector('header.nav');
  if (!header || header.dataset.noMenu !== undefined) return;

  let nav = header.querySelector('.nav-links');
  if (!nav) {
    nav = document.createElement('nav');
    nav.className = 'nav-links nav-injected'; // phone menu only; desktop header stays as designed
    nav.setAttribute('aria-label', 'Main');
    const here = location.pathname.replace(/\.html$/, '') || '/';
    for (const [href, label] of LINKS) {
      const a = document.createElement('a');
      a.href = href; a.textContent = label;
      if (!href.includes('?') && href.replace(/\.html$/, '') === here) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    }
    header.querySelector('.brand').after(nav);
  }
  nav.id = nav.id || 'site-menu';

  // Buttons beside the links (e.g. "Design my case"): keep them in the bar, and also put a copy
  // in the menu for the smallest screens, where the bar only has room for the logo and the menu button.
  const extras = [...header.children].filter((el) => el !== nav && !el.classList.contains('brand') && !el.classList.contains('lang-switch'));
  const extraLinks = extras.flatMap((el) => (el.matches('a') ? [el] : [...el.querySelectorAll('a')]));
  extras.forEach((el) => el.classList.add('nav-extra'));
  if (extraLinks.length) {
    const box = document.createElement('div');
    box.className = 'menu-cta';
    extraLinks.forEach((a) => {
      const c = a.cloneNode(true);
      c.removeAttribute('id');
      c.classList.remove('nav-extra');
      box.appendChild(c);
    });
    nav.appendChild(box);
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-toggle';
  btn.setAttribute('aria-controls', nav.id);
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Open menu');
  btn.innerHTML = '<span class="bars" aria-hidden="true"><span></span><span></span><span></span></span>';
  header.appendChild(btn);
  header.classList.add('has-menu');

  const setOpen = (open) => {
    header.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  btn.addEventListener('click', () => setOpen(!header.classList.contains('menu-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', (e) => {
    if (header.classList.contains('menu-open') && !header.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('menu-open')) { setOpen(false); btn.focus(); }
  });
  matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
})();
