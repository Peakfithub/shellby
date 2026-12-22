// Run on a Creative Fabrica search page (…/search/?query=…&hasPod=true). Returns product slugs.
(()=>{const s=new Set();[...document.querySelectorAll('a[href*="/product/"]')].map(a=>a.href.split('/product/')[1].replace(/\/.*$/,'')).forEach(h=>s.add(h));return [...s].slice(0,14).join(' ')})()
