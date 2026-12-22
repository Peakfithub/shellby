// Run on a Creative Fabrica product page (Claude in Chrome javascript_tool).
// Scrolls the MAIN Download button (the one next to "Commercial & Full POD usage allowed")
// so its centre sits at y=300 in the viewport, then returns "300 <title>".
// Returns "NOPOD" (and scrolls to top) if the product is not Full POD — never click then.
(()=>{const c=[...document.querySelectorAll('a')].filter(x=>/^\s*download\s*$/i.test(x.innerText)&&x.offsetParent);for(const a of c){let p=a;for(let i=0;i<4&&p;i++){p=p.parentElement;if(p&&p.innerText.includes('Full POD usage allowed')){a.scrollIntoView({block:'center',behavior:'instant'});const r=a.getBoundingClientRect();window.scrollBy({top:r.top+r.height/2-300,behavior:'instant'});const r2=a.getBoundingClientRect();return Math.round(r2.top+r2.height/2)+' '+document.querySelector('h1').innerText}}}window.scrollTo(0,0);return 'NOPOD'})()
