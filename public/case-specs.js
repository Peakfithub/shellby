// Case style details, taken from each style's product page in the Printify catalog (checked 2026-12-22).
// Keyed by the style name exactly as Printify names it (the same names as config/prices.json).
// Only facts Printify publishes are listed; a field is left out when Printify doesn't state it.
// Used by the home page, FAQ, ready-made buy window, designer and the Google Shopping feed.
(function (root) {
  const SUB = 'Dye sublimation';
  const SPECS = {
    'Slim Phone Cases': { build: 'Super slim, one piece', material: 'Lexan polycarbonate', finish: 'Glossy', charging: 'Wireless charging' },
    'Slim Cases': { build: 'Slim and lightweight, full-wrap print', material: '100% polycarbonate', finish: 'Glossy', charging: 'Wireless charging' },
    'Flexi Cases': { build: 'Slim, flexible, shock-absorbing', material: 'Flexible TPU', finish: 'Smooth frosted', charging: 'Wireless charging' },
    'Snap Cases': { build: 'Hard one-piece shell, impact resistant', material: 'Polycarbonate', method: SUB },
    'Clear Cases': { build: 'Slim, shock-absorbing', material: 'Polycarbonate back, TPU sides', finish: 'Clear', charging: 'Wireless charging' },
    'Tough Phone Cases': { build: '2-piece, with interior rubber liner', material: 'Polycarbonate shell, TPU lining', charging: 'Wireless charging (not MagSafe)' },
    'Tough Cases': { build: 'Dual layer', material: 'Polycarbonate shell, TPU lining', finish: 'Glossy or matte', charging: 'Wireless charging (not MagSafe)', method: SUB },
    'Impact-Resistant Cases': { build: 'Dual layer, full-wrap print', material: 'Polycarbonate', charging: 'Wireless charging', method: SUB },
    'Clear Impact-Resistant Cases': { build: 'Crack and chip resistant, cushioned edges', material: 'Clear polycarbonate, soft TPU sides', finish: 'Clear, anti-yellowing', charging: 'Wireless charging', method: '3D dye sublimation' },
    'Magnetic Impact-Resistant Cases': { build: 'Dual layer, full-wrap print', material: 'Polycarbonate shell, cushioned TPU lining', finish: 'Glossy or matte', charging: 'Built-in magnet for MagSafe accessories', note: '300+ DPI print' },
    'Magnetic Clear Impact Cases': { build: 'Impact case', material: 'Polycarbonate and flexible TPU', finish: 'Clear', charging: 'MagSafe compatible' },
    'Tough Magnetic Cases': { build: 'Dual layer', material: 'Polycarbonate shell, TPU lining', finish: 'Glossy or matte', charging: 'Magnetic module for MagSafe accessories', method: SUB },
    'Magnetic Clear Impact-Resistant Cases': { build: 'Soft TPU edges for minor bumps', material: 'Clear polycarbonate, soft TPU edges', finish: 'Clear, anti-yellowing', charging: 'Magnet ring for MagSafe accessories', method: 'UV printing' },
    'Tough Magnetic Cases with Camera Protection': { build: 'Dual layer, built-in camera protection', material: 'Polycarbonate shell, TPU lining', charging: 'MagSafe charging and accessories', method: SUB },
  };
  const ORDER = Object.keys(SPECS);
  function line(style) {
    const s = SPECS[style];
    if (!s) return '';
    return [s.build, s.material, s.finish && s.finish + ' finish', s.charging, s.method && s.method + ' print', s.note].filter(Boolean).join(' · ');
  }
  const api = { SPECS, ORDER, line };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ShellbySpecs = api;
})(typeof window !== 'undefined' ? window : this);
