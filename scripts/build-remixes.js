#!/usr/bin/env node
/**
 * Builds the "remix" designs: each Unsplash+ photo is cropped to the case shape and a
 * Shellby overlay (frame, window, type, honeycomb) is merged on top. Only the merged
 * design is published (public/library/remix/), never the plain photo.
 *
 * Photo download links come from data/library-sources.json (kept off GitHub):
 *   { "<unsplash photo id>": "<download url from your Unsplash+ account>", ... }
 *
 * Run by the server in the background on startup, or by hand:  npm run build-remixes
 * Add --force to rebuild designs that already exist.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const MANIFEST = path.join(ROOT, 'config', 'library.json');
const SOURCES = path.join(ROOT, 'data', 'library-sources.json');
const STATE = path.join(ROOT, 'data', 'library-state.json');
const OUT = path.join(ROOT, 'public', 'library', 'remix');
const FORCE = process.argv.includes('--force');

const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const log = (...a) => console.log('[library]', ...a);

function findMagick() {
  for (const bin of ['magick', 'convert', '/usr/bin/convert', '/usr/local/bin/convert']) {
    try { execFileSync(bin, ['-version'], { stdio: 'ignore' }); return bin; } catch { /* try next */ }
  }
  return null;
}

async function download(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Shellby-Store/1.0' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const type = res.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error(`not an image (${type})`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const lib = readJson(MANIFEST, { designs: [] });
  const W = lib.width || 1500, H = lib.height || 2600;
  const sources = readJson(SOURCES, {});
  const state = readJson(STATE, {});
  fs.mkdirSync(OUT, { recursive: true });
  const todo = lib.designs.filter((d) => d.kind === 'remix' && (FORCE || !fs.existsSync(path.join(OUT, `${d.id}.jpg`))));
  if (!todo.length) return log('all remix designs are built');
  const magick = findMagick();
  log(`${todo.length} remix design(s) to build using ${magick || 'jimp'}`);

  for (const d of todo) {
    const url = sources[d.unsplash_id];
    if (!url) { log(`skip ${d.id}: no download link for ${d.unsplash_id} in data/library-sources.json`); continue; }
    const st = state[d.id] || { tries: 0 };
    if (!FORCE && st.tries >= 3) { log(`skip ${d.id}: failed 3 times (${st.error || 'unknown'})`); continue; }
    st.tries += 1; state[d.id] = st; fs.writeFileSync(STATE, JSON.stringify(state, null, 1));

    const tmp = path.join(os.tmpdir(), `shellby-${d.id}-${process.pid}.jpg`);
    const overlay = path.join(ROOT, d.overlay);
    const outFile = path.join(OUT, `${d.id}.jpg`);
    const thumbFile = path.join(OUT, `${d.id}-thumb.jpg`);
    try {
      fs.writeFileSync(tmp, await download(url));
      if (magick) {
        // jpeg:size lets ImageMagick decode a smaller copy, which keeps memory low.
        execFileSync(magick, ['-define', `jpeg:size=${W * 2}x${H * 2}`, tmp, '-auto-orient',
          '-resize', `${W}x${H}^`, '-gravity', 'center', '-extent', `${W}x${H}`,
          overlay, '-composite', '-strip', '-quality', '88', outFile]);
        execFileSync(magick, [outFile, '-resize', '300x520', '-quality', '80', thumbFile]);
      } else {
        const { Jimp } = require('jimp');
        const img = await Jimp.read(fs.readFileSync(tmp));
        img.cover({ w: W, h: H });
        img.composite(await Jimp.read(overlay), 0, 0);
        fs.writeFileSync(outFile, await img.getBuffer('image/jpeg', { quality: 88 }));
        fs.writeFileSync(thumbFile, await img.resize({ w: 300, h: 520 }).getBuffer('image/jpeg', { quality: 80 }));
      }
      state[d.id] = { tries: st.tries, done: new Date().toISOString() };
      log(`built ${d.id}`);
    } catch (e) {
      state[d.id] = { ...st, error: e.message };
      log(`failed ${d.id}: ${e.message}`);
    } finally {
      fs.rmSync(tmp, { force: true });
      fs.writeFileSync(STATE, JSON.stringify(state, null, 1));
    }
  }
}

main().catch((e) => { console.error('[library] build failed:', e); process.exit(1); });
