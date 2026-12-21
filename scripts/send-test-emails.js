#!/usr/bin/env node
// Sends one sample of every Shellby email template, marked [TEST], to TEST_EMAIL_TO
// (default: the admin email, support@shellby.shop). Uses sample data only.
//   npm run test-emails [someone@example.com]
require('dotenv').config();
const { createMailer } = require('../lib/mail');

const siteUrl = (process.env.PUBLIC_URL || 'https://shellby.shop').replace(/\/+$/, '');
const from = process.env.MAIL_FROM || 'support@shellby.shop';
// Recipient: first argument (npm run test-emails you@example.com), else TEST_EMAIL_TO, else the admin email.
const to = (process.argv.slice(2).find((a) => a.includes('@')) || process.env.TEST_EMAIL_TO || process.env.ADMIN_EMAIL || from).trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { console.log(`Not a valid email address: ${to}`); process.exit(1); }

const mailer = createMailer({ siteUrl, from, adminEmail: to, log: console.log });
const tagged = mailer; // templates are rendered with .preview, then sent to `to` with [TEST] in the subject
const sendTagged = (_to, subject, o) => mailer.send(to, `[TEST] ${subject}`, o);

const user = { name: 'Maya Lopez', email: to };
const order = {
  number: 'SB-7K3Q9X', email: to, customerName: 'Maya Lopez', caseType: 'Tough Cases', model: 'iPhone 16 Pro / Glossy',
  quantity: 1, amountPaid: 2799, printifyOrderId: '67f1c0ffee', shipTo: { first_name: 'Maya', last_name: 'Lopez', address1: '123 Honey Ln', city: 'Houston', region: 'TX', zip: '77064', country: 'US' },
};

(async () => {
  // Build each template with the preview renderer, then send its HTML through the real mailer.
  const jobs = [
    ['welcome', () => tagged.preview.welcome(user)],
    ['order confirmed', () => tagged.preview.orderConfirmed(order)],
    ['shipped', () => tagged.preview.shipped(order, { carrier: 'usps', number: '9400 1000 0000 0000 0000 00', url: 'https://tools.usps.com/' })],
    ['support reply', () => tagged.preview.supportReply(user, 'Your case is being printed now and should ship by Friday!')],
    ['password reset', () => tagged.preview.passwordReset(user, `${siteUrl}/account.html`)],
    ['password changed', () => tagged.preview.passwordChanged(user)],
    ['admin: new order', () => tagged.preview.adminNewOrder(order)],
    ['admin: support message', () => tagged.preview.adminSupport(user, 'Hi! Can I change my phone model? I picked the wrong one.')],
    ['admin: order problem', () => tagged.preview.adminOrderProblem({ ...order, error: 'Printify POST /orders failed (400)' })],
  ];
  let ok = 0;
  for (const [name, make] of jobs) {
    const { subject, options } = await make();
    if (await sendTagged(to, subject, options)) ok++;
    else console.log(`could not send: ${name}`);
  }
  console.log(`Sent ${ok} of ${jobs.length} test emails to ${to}`);
})();
