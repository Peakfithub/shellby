// Passwords (scrypt) and signed session cookies. No extra packages needed.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// A random signing key made on the server the first time it runs, kept in data/.
function loadSecret(dataDir) {
  const f = path.join(dataDir, 'session.key');
  try { return fs.readFileSync(f, 'utf8').trim(); } catch { /* make one */ }
  const key = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(f, key, { mode: 0o600 });
  return key;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function checkPassword(password, stored) {
  const [kind, salt, hash] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 64);
  const want = Buffer.from(hash, 'hex');
  return want.length === test.length && crypto.timingSafeEqual(want, test);
}

function createSessions(secret) {
  const sign = (v) => crypto.createHmac('sha256', secret).update(v).digest('base64url');
  return {
    // Cookie value: userId.issuedAt.passwordVersion.signature (a password change logs out old sessions)
    make(user) {
      const v = `${user.id}.${Date.now()}.${user.pwVersion || 1}`;
      return `${v}.${sign(v)}`;
    },
    read(cookie, findUser) {
      const parts = String(cookie || '').split('.');
      if (parts.length !== 4) return null;
      const v = parts.slice(0, 3).join('.');
      const sig = Buffer.from(parts[3]);
      const good = Buffer.from(sign(v));
      if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return null;
      const [id, at, pw] = parts;
      if (Date.now() - Number(at) > 30 * 24 * 3600 * 1000) return null; // 30 days
      const user = findUser(id);
      if (!user || String(user.pwVersion || 1) !== pw) return null;
      return user;
    },
    // One-time password-reset token, valid 1 hour and only until the password changes.
    resetToken(user) {
      const v = `${user.id}.${Date.now() + 3600 * 1000}.${user.pwVersion || 1}`;
      return Buffer.from(`${v}.${sign('reset:' + v)}`).toString('base64url');
    },
    readResetToken(token, findUser) {
      let raw;
      try { raw = Buffer.from(String(token), 'base64url').toString(); } catch { return null; }
      const parts = raw.split('.');
      if (parts.length !== 4) return null;
      const v = parts.slice(0, 3).join('.');
      const sig = Buffer.from(parts[3]);
      const good = Buffer.from(sign('reset:' + v));
      if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return null;
      const [id, until, pw] = parts;
      if (Date.now() > Number(until)) return null;
      const user = findUser(id);
      if (!user || String(user.pwVersion || 1) !== pw) return null;
      return user;
    },
  };
}

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

// Simple in-memory limiter for sign-in and reset attempts.
function createLimiter(max, windowMs) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    list.push(now);
    hits.set(key, list);
    return list.length <= max;
  };
}

module.exports = { loadSecret, hashPassword, checkPassword, createSessions, parseCookies, createLimiter };
