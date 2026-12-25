// Tiny JSON-file storage. Each collection is one file in data/, written atomically.
// Good for a small store; move to a database if it grows to many thousands of orders.
const fs = require('fs');
const path = require('path');

function createStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const cache = {};

  function file(name) { return path.join(dataDir, `${name}.json`); }

  function read(name, fallback) {
    if (cache[name]) return cache[name];
    try { cache[name] = JSON.parse(fs.readFileSync(file(name), 'utf8')); }
    catch { cache[name] = fallback; }
    return cache[name];
  }

  function write(name, value) {
    cache[name] = value;
    const tmp = file(name) + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, file(name));
  }

  return {
    // ---- settings (data/settings.json): small admin choices, e.g. who gets alert emails ----
    settings() { return read('settings', {}); },
    saveSettings(patch) { const s = { ...this.settings(), ...patch }; write('settings', s); return s; },

    // ---- users ----
    users() { return read('users', []); },
    findUserByEmail(email) { return this.users().find((u) => u.email === String(email || '').trim().toLowerCase()); },
    findUser(id) { return this.users().find((u) => u.id === id); },
    saveUser(user) {
      const list = this.users();
      const i = list.findIndex((u) => u.id === user.id);
      if (i >= 0) list[i] = user; else list.push(user);
      write('users', list);
      return user;
    },

    // ---- orders (data/orders.json, shared with the checkout code) ----
    orders() { return read('orders', []); },
    findOrder(id) { return this.orders().find((o) => o.id === id); },
    findOrderByNumber(num) { return this.orders().find((o) => o.number === num); },
    ordersForEmail(email) {
      const e = String(email || '').trim().toLowerCase();
      return this.orders().filter((o) => (o.email || '').toLowerCase() === e && !String(o.id).startsWith('demo_'))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    },
    saveOrder(order) {
      const list = this.orders();
      const i = list.findIndex((o) => o.id === order.id);
      if (i >= 0) list[i] = order; else list.push(order);
      write('orders', list);
      return order;
    },

    // ---- support conversations ----
    conversations() { return read('conversations', []); },
    findConversation(id) { return this.conversations().find((c) => c.id === id); },
    conversationForUser(userId) { return this.conversations().find((c) => c.userId === userId); },
    saveConversation(conv) {
      const list = this.conversations();
      const i = list.findIndex((c) => c.id === conv.id);
      if (i >= 0) list[i] = conv; else list.push(conv);
      write('conversations', list);
      return conv;
    },
  };
}

module.exports = { createStore };
