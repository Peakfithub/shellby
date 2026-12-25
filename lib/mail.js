// Branded Shellby emails. One layout (logo, honey stripe, footer) for every message.
// Sent through Brevo when BREVO_API_KEY is set, otherwise the web host's own mail program (sendmail),
// so email still goes out if Brevo is down.
let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch { /* installed by npm install */ }

const HONEY = '#FFC72C';
const INK = '#121212';
const MUTE = '#5F5F58';
const SOFT = '#F5F4EF';
const LINE = '#E8E6DE';
const ADDRESS = 'Shellby &middot; operated by Pinservs LLC &middot; 17350 State Hwy 249, Ste 220, Houston, TX 77064';
const ADDRESS_TEXT = 'Shellby · operated by Pinservs LLC · 17350 State Hwy 249, Ste 220, Houston, TX 77064';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (cents) => '$' + (Number(cents || 0) / 100).toFixed(2);
const firstName = (name) => (String(name || '').trim().split(/\s+/)[0] || 'there');

function createMailer({ siteUrl, from, adminEmail, alertsTo = () => [adminEmail], log = console.error }) {
  const transport = nodemailer
    ? nodemailer.createTransport({ sendmail: true, newline: 'unix', path: process.env.SENDMAIL_PATH || '/usr/sbin/sendmail' })
    : null;

  // o: preheader, eyebrow, heading, intro (HTML), rows [[label, valueHTML]], items [{name, qty, cents}],
  //    totals [[label, text]], button [label, url], body (HTML), note, audience ('customer'|'admin')
  function html(o) {
    const customer = (o.audience || 'customer') === 'customer';
    let h = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(o.heading || 'Shellby')}</title></head>`
      + `<body style="margin:0;padding:0;background:${SOFT};-webkit-text-size-adjust:100%">`
      + `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.preheader || '')}&#8203;&nbsp;&#8203;&nbsp;</div>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SOFT}"><tr><td align="center" style="padding:24px 12px">`
      + `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ${LINE};font-family:Arial,Helvetica,sans-serif;color:${INK}">`
      + `<tr><td style="padding:22px 28px;background:#ffffff" align="left"><a href="${siteUrl}"><img src="${siteUrl}/brand/shellby-email-logo.png" width="230" alt="Shellby: Your Style, Your Design, Let's Print Today!" style="display:block;border:0;width:230px;height:auto"></a></td></tr>`
      + `<tr><td style="height:6px;background:${HONEY};line-height:6px;font-size:0">&nbsp;</td></tr>`
      + `<tr><td style="padding:30px 28px 8px">`;
    if (o.eyebrow) h += `<div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${MUTE};margin:0 0 8px">${esc(o.eyebrow)}</div>`;
    h += `<h1 style="margin:0 0 14px;font-size:28px;line-height:1.2;font-weight:bold;letter-spacing:-0.5px;color:${INK}">${esc(o.heading || '')}</h1>`;
    if (o.intro) h += `<div style="font-size:15px;line-height:1.65;color:#2E2E2A">${o.intro}</div>`;
    h += '</td></tr>';
    if (o.rows && o.rows.length) {
      h += `<tr><td style="padding:12px 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF7DC;border-radius:12px">`;
      for (const [k, v] of o.rows) h += `<tr><td style="padding:10px 16px;font-size:13px;color:${MUTE};width:38%;vertical-align:top">${esc(k)}</td><td style="padding:10px 16px;font-size:14px;font-weight:bold;color:${INK}">${v}</td></tr>`;
      h += '</table></td></tr>';
    }
    if (o.items && o.items.length) {
      h += `<tr><td style="padding:16px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">`;
      for (const it of o.items) h += `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE};font-size:14px;line-height:1.4">${esc(it.name)} <span style="color:${MUTE}">&times; ${Number(it.qty)}</span></td><td align="right" style="padding:10px 0;border-bottom:1px solid ${LINE};font-size:14px;white-space:nowrap">${money(it.cents * it.qty)}</td></tr>`;
      (o.totals || []).forEach(([k, v], i, a) => {
        const last = i === a.length - 1;
        const st = last ? 'font-size:16px;font-weight:bold' : `font-size:13px;color:${MUTE}`;
        h += `<tr><td style="padding:${last ? 12 : 6}px 0 0;${st}">${esc(k)}</td><td align="right" style="padding:${last ? 12 : 6}px 0 0;${st}">${esc(v)}</td></tr>`;
      });
      h += '</table></td></tr>';
    }
    if (o.button) {
      const [label, url] = o.button;
      h += `<tr><td align="center" style="padding:26px 28px 6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${HONEY};border:2px solid ${INK}">`
        + `<a href="${esc(url)}" style="display:inline-block;padding:14px 34px;font-size:16px;font-weight:bold;color:${INK};text-decoration:none;border-radius:999px">${esc(label)}</a></td></tr></table></td></tr>`;
    }
    if (o.body) h += `<tr><td style="padding:18px 28px 0;font-size:14px;line-height:1.65;color:#2E2E2A">${o.body}</td></tr>`;
    if (customer) {
      h += `<tr><td style="padding:26px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE}"><tr>`
        + `<td align="center" style="padding:16px 4px 0;font-size:12px;color:${MUTE}"><span style="color:${INK};font-weight:bold">Printed for you</span><br>Made after you order</td>`
        + `<td align="center" style="padding:16px 4px 0;font-size:12px;color:${MUTE}"><span style="color:${INK};font-weight:bold">Secure checkout</span><br>Payments by Stripe</td>`
        + `<td align="center" style="padding:16px 4px 0;font-size:12px;color:${MUTE}"><span style="color:${INK};font-weight:bold">Real people</span><br>in support chat</td></tr></table></td></tr>`;
    }
    h += `<tr><td style="padding:24px 28px 26px;font-size:12px;line-height:1.6;color:${MUTE}">`
      + (o.note ? `${o.note}<br><br>` : '')
      + `${ADDRESS}<br>`
      + `<a href="${siteUrl}/account.html" style="color:${INK}">My account</a> &middot; <a href="${siteUrl}/account.html?tab=tracking" style="color:${INK}">Track an order</a> &middot; <a href="${siteUrl}/account.html?tab=support" style="color:${INK}">Support chat</a>`
      + (customer ? '<br>Payments are processed through Pinservs LLC. Questions? Just reply to this email.' : '')
      + '</td></tr></table></td></tr></table></body></html>';
    return h;
  }

  function text(o) {
    const strip = (s) => String(s || '').replace(/<br\s*\/?>/g, '\n').replace(/<\/p>/g, '\n\n').replace(/<\/li>/g, '\n').replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
    let t = `${o.heading || ''}\n\n${strip(o.intro)}\n`;
    for (const [k, v] of o.rows || []) t += `\n${k}: ${strip(v)}`;
    if (o.items && o.items.length) { t += '\n'; for (const it of o.items) t += `\n- ${it.name} x${it.qty}  ${money(it.cents * it.qty)}`; }
    for (const [k, v] of o.totals || []) t += `\n${k}: ${v}`;
    if (o.button) t += `\n\n${o.button[0]}: ${o.button[1]}`;
    if (o.body) t += `\n\n${strip(o.body)}`;
    return `${t}\n\n${ADDRESS_TEXT}\n${siteUrl}\n`;
  }

  // Brevo first (better inbox delivery), the web host's sendmail as a backup.
  // Uses node:https rather than fetch: fetch loads a WebAssembly parser that can exceed
  // shared-hosting memory limits.
  function brevoPost(key, payload) {
    return new Promise((resolve) => {
      const body = Buffer.from(JSON.stringify(payload));
      const req = require('https').request({
        host: 'api.brevo.com', path: '/v3/smtp/email', method: 'POST', timeout: 10000,
        headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json', 'content-length': body.length },
      }, (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text: data }));
      });
      req.on('timeout', () => req.destroy(new Error('timed out')));
      req.on('error', (e) => resolve({ ok: false, status: 0, text: e.message }));
      req.end(body);
    });
  }

  // Brevo first (better inbox delivery), the web host's sendmail as a backup.
  async function sendBrevo(to, subject, o) {
    const key = process.env.BREVO_API_KEY;
    if (!key) return false;
    const r = await brevoPost(key, {
      sender: { name: 'Shellby', email: from }, replyTo: { name: 'Shellby', email: from },
      to: [{ email: to }], subject, htmlContent: html(o), textContent: text(o), tags: ['shellby'],
    });
    if (r.ok) { log(`[mail] sent via Brevo "${subject}" to ${to}`); return true; }
    log(`[mail] Brevo refused "${subject}" (${r.status}): ${String(r.text).slice(0, 200)}`);
    return false;
  }

  async function send(to, subject, o) {
    if (Array.isArray(to)) { const r = await Promise.all(to.map((t) => send(t, subject, o))); return r.some(Boolean); }
    if (!to) return false;
    if (await sendBrevo(to, subject, o)) return true;
    if (!transport) { log(`[mail] nodemailer not installed; not sent: ${subject} -> ${to}`); return false; }
    try {
      await transport.sendMail({ from: `Shellby <${from}>`, replyTo: from, to, subject, text: text(o), html: html(o) });
      log(`[mail] sent "${subject}" to ${to}`);
      return true;
    } catch (e) {
      log(`[mail] failed "${subject}" to ${to}: ${e.message}`);
      return false;
    }
  }

  const account = (tab) => `${siteUrl}/account.html${tab ? `?tab=${tab}` : ''}`;
  const shipTo = (a) => esc([a.first_name && `${a.first_name} ${a.last_name || ''}`.trim(), a.address1, a.address2, [a.city, a.region, a.zip].filter(Boolean).join(' '), a.country].filter(Boolean).join(', '));
  const orderItems = (order) => [{ name: `Custom ${order.caseType || 'phone case'} — ${order.model || 'your phone'}`, qty: order.quantity || 1, cents: Math.round((order.amountPaid || 0) / (order.quantity || 1)) }];
  const orderTotals = (order) => [['Shipping', 'Included'], ['Total paid', money(order.amountPaid)]];

  // The same templates can either send (deliver = send) or just render for a preview.
  const build = (send) => ({
    welcome(user) {
      return send(user.email, `Welcome to Shellby, ${firstName(user.name)}!`, {
        preheader: 'Your account is ready: design, track and chat with us in one place.',
        eyebrow: 'Welcome', heading: `Hi ${firstName(user.name)}, you're in.`,
        intro: '<p style="margin:0 0 12px">Thanks for creating your Shellby account. Here you can follow every order from print to your door, and message our team any time.</p>',
        button: ['Design your case', `${siteUrl}/design.html`],
        body: `<p style="margin:0">Already ordered? Your orders appear in <a href="${account('orders')}" style="color:${INK}">My account</a> automatically when you use the same email address.</p>`,
      });
    },

    orderConfirmed(order) {
      return send(order.email, `Order ${order.number} confirmed`, {
        preheader: "Thanks! Your custom case is headed to print.",
        eyebrow: 'Order confirmed', heading: 'Thank you for your order!',
        intro: `<p style="margin:0 0 12px">Hi ${esc(firstName(order.customerName))}, we've got your design. Your case is printed just for you, then shipped to your door. We'll email you the tracking number as soon as it ships.</p><p style="margin:0 0 12px">Your order went straight to print, so it can't be canceled or changed.</p>`,
        rows: [['Order number', esc(order.number)], ['Case', esc(`${order.caseType || ''} — ${order.model || ''}`)], ['Ship to', shipTo(order.shipTo || {})]],
        items: orderItems(order), totals: orderTotals(order),
        button: ['Track your order', account('tracking')],
        note: 'Most custom cases ship within 2–5 business days.',
      });
    },

    shipped(order, shipment) {
      const link = shipment.url ? `<a href="${esc(shipment.url)}" style="color:${INK}">${esc(shipment.number || 'Track package')}</a>` : esc(shipment.number || '—');
      return send(order.email, `Order ${order.number} has shipped`, {
        preheader: 'Your custom Shellby case is on its way.',
        eyebrow: 'On its way', heading: `Good news, ${firstName(order.customerName)}! It's shipped.`,
        intro: '<p style="margin:0 0 12px">Your one-of-a-kind case left the print shop and is headed your way.</p>',
        rows: [['Order number', esc(order.number)], ['Carrier', esc(String(shipment.carrier || '').toUpperCase() || '—')], ['Tracking number', link]],
        button: ['Track your package', shipment.url || account('tracking')],
        body: `<p style="margin:0">You can also follow it any time in <a href="${account('tracking')}" style="color:${INK}">My account → Tracking</a>.</p>`,
      });
    },

    supportReply(user, message) {
      return send(user.email, 'New message from Shellby support', {
        preheader: String(message).slice(0, 90),
        eyebrow: 'Support', heading: 'We replied to your message',
        intro: `<p style="margin:0 0 12px">Hi ${esc(firstName(user.name))}, our team sent you a reply:</p><blockquote style="margin:0;padding:12px 16px;background:${SOFT};border-left:4px solid ${HONEY};border-radius:8px;white-space:pre-wrap">${esc(message)}</blockquote>`,
        button: ['Open support chat', account('support')],
      });
    },

    passwordReset(user, link) {
      return send(user.email, 'Reset your Shellby password', {
        preheader: 'This link works once and expires in 1 hour.',
        eyebrow: 'Password reset', heading: 'Choose a new password',
        intro: '<p style="margin:0 0 12px">Someone (hopefully you) asked to reset the password for your Shellby account. Click the button to choose a new one.</p>',
        button: ['Reset my password', link],
        note: "If you didn't ask for this, you can ignore this email; your password won't change. The link expires in 1 hour.",
      });
    },

    passwordChanged(user) {
      return send(user.email, 'Your Shellby password was changed', {
        preheader: "If this wasn't you, reply right away.",
        eyebrow: 'Security', heading: 'Your password was changed',
        intro: "<p style=\"margin:0 0 12px\">The password for your Shellby account was just changed. If this was you, there's nothing else to do.</p>",
        body: "<p style=\"margin:0\"><strong>Wasn't you?</strong> Reply to this email right away and we'll secure your account.</p>",
      });
    },

    // ---- newsletter ----
    // o: { code, percent, unsubscribeUrl, afterOrder }. With no code (Stripe unavailable) it still welcomes them.
    newsletterWelcome(sub, o) {
      const pct = (o && o.percent) || 10;
      const code = o && o.code;
      const lead = o && o.afterOrder ? 'your next case' : 'your first case';
      return send(sub.email, code ? `Welcome to Shellby! Here's ${pct}% off` : 'Welcome to the Shellby newsletter', {
        preheader: code ? `Your code ${code} takes ${pct}% off ${lead}.` : 'New designs every week, plus seasonal picks and deals.',
        eyebrow: 'Newsletter', heading: "You're on the list!",
        intro: `<p style="margin:0 0 12px">Thanks for joining. We add new ready-made designs every day, and we'll email you the best new ones, seasonal picks and members-only deals. No spam, and you can leave any time.</p>`
          + (code ? `<p style="margin:0 0 6px">Here's <strong>${pct}% off ${lead}</strong>. Enter this code at checkout:</p>`
            + `<p style="margin:0 0 4px"><span style="display:inline-block;padding:12px 20px;border:2px dashed ${INK};border-radius:12px;background:#FFF7DC;font-size:22px;font-weight:bold;letter-spacing:2px">${esc(code)}</span></p>`
            + `<p style="margin:8px 0 0;font-size:13px;color:${MUTE}">One use, on one order. Can't be combined with other codes.</p>` : ''),
        button: ['Shop ready-made cases', `${siteUrl}/cases.html?utm_source=newsletter&utm_medium=email&utm_campaign=welcome`],
        body: `<p style="margin:0;font-size:13px;color:${MUTE}">You're getting this because ${esc(sub.email)} signed up at shellby.shop. <a href="${esc(o && o.unsubscribeUrl)}" style="color:${MUTE}">Unsubscribe</a></p>`,
      });
    },

    // ---- alerts to the store owner ----
    adminNewOrder(order) {
      return send(alertsTo('orders'), `New order ${order.number} — ${money(order.amountPaid)}`, {
        audience: 'admin', eyebrow: 'New order', heading: `New order ${order.number}`,
        intro: '<p style="margin:0">A customer just paid. The order was sent to Printify automatically.</p>',
        rows: [['Customer', esc(`${order.customerName || ''} <${order.email || ''}>`)], ['Case', esc(`${order.caseType || ''} — ${order.model || ''}`)], ['Quantity', esc(order.quantity)], ['Paid', money(order.amountPaid)], ['Printify order', esc(order.printifyOrderId || 'not sent yet')]],
        button: ['Open admin', `${siteUrl}/admin.html`],
      });
    },

    adminOrderProblem(order) {
      return send(alertsTo('problems'), `Action needed: order ${order.number || order.id} didn't reach Printify`, {
        audience: 'admin', eyebrow: 'Needs attention', heading: "An order didn't reach Printify",
        intro: '<p style="margin:0">The customer paid, but Printify refused or didn\'t answer. Stripe will retry for up to 3 days; if it keeps failing, place the order in Printify by hand.</p>',
        rows: [['Order', esc(order.number || order.id)], ['Customer', esc(order.email || '')], ['Error', esc(order.error || '')]],
        button: ['Open admin', `${siteUrl}/admin.html`],
      });
    },

    adminSupport(user, message) {
      return send(alertsTo('support'), `Support message from ${user.name || user.email}`, {
        audience: 'admin', eyebrow: 'Support chat', heading: 'New support message',
        intro: `<p style="margin:0 0 12px">${esc(user.name || '')} &lt;${esc(user.email)}&gt; wrote:</p><blockquote style="margin:0;padding:12px 16px;background:${SOFT};border-left:4px solid ${HONEY};border-radius:8px;white-space:pre-wrap">${esc(message)}</blockquote>`,
        button: ['Reply in admin', `${siteUrl}/admin.html`],
      });
    },
  });

  return {
    html, text, send,
    ...build(send),
    preview: build(async (to, subject, o) => ({ subject, html: html(o), options: o })),
  };
}

module.exports = { createMailer, money, firstName };
