# Shellby — custom phone case store (with Printify)

Customers upload their own photo or design, place it on a live phone-case preview, pay with Stripe, and the order is sent to **Printify** automatically. Printify prints the case and ships it to the customer.

```
Customer designs case  ──►  Your site saves the print file
        │
        ▼
Stripe checkout (card, address)  ──►  Stripe tells your site "paid"
        │
        ▼
Your site creates the order in Printify (with the customer's picture + address)
        │
        ▼
Printify prints and ships it
```

## What's inside

| File | What it does |
|---|---|
| `public/index.html` | Landing page (Shellby brand, calls to action) |
| `public/design.html` + `design.js` | "Design your case": pick a phone, upload a picture, drag/zoom/rotate, add text, check out |
| `public/success.html` | Thank-you page |
| `server.js` | Saves print files, starts Stripe checkout, sends paid orders to Printify |
| `config/products.json` | Phone models you sell, their prices, and their Printify ids |
| `scripts/printify-catalog.js` | Fills `products.json` from Printify for you |

## 1. Try it on your computer (demo mode, 5 minutes)

1. Install **Node.js 18 or newer** from https://nodejs.org.
2. Open a terminal in this folder and run:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000. With no keys added, the site runs in **demo mode**: checkout doesn't charge anything, and the order that *would* go to Printify is saved to `data/orders.json` so you can inspect it.

## 2. Connect Printify

1. In Printify: **My account → Connections → API tokens → Generate**. Give it access to shops, catalog, orders and uploads.
2. Copy `.env.example` to `.env` and paste the token into `PRINTIFY_API_TOKEN`.
3. If you don't have a shop yet, create one in Printify and choose **API** as the sales channel ("Custom integration"). Then get its id:
   ```
   npm run catalog -- --shops
   ```
   Put that number in `PRINTIFY_SHOP_ID`.
4. Choose which phone cases to sell:
   ```
   npm run catalog -- --search "phone case"            # find a case type, e.g. "Tough Phone Cases"
   npm run catalog -- --blueprint 421                  # pick a print provider for it
   npm run catalog -- --blueprint 421 --provider 23    # see every phone model and print size
   npm run catalog -- --blueprint 421 --provider 23 --price 29.99 --type "Tough case" --write
   ```
   (The numbers above are examples. Use the ids the commands show you.) This writes every model into `config/products.json` with the right Printify ids and print sizes. Edit that file afterwards to change prices or remove models. You can run the last command again for another case type, such as slim or clear cases.

**Tip:** In the Printify dashboard, turn **off** automatic order approval at first. You'll then review each order before it goes to print. Turn it back on once you trust the flow.

## 3. Connect Stripe (payments)

1. Create a Stripe account. In **Developers → API keys**, copy the **secret key** (`sk_test_...` while testing) into `STRIPE_SECRET_KEY`.
2. In **Developers → Webhooks → Add endpoint**:
   - URL: `https://YOUR-SITE/api/stripe-webhook`
   - Events: `checkout.session.completed` and `checkout.session.async_payment_succeeded`
   - Copy the **signing secret** (`whsec_...`) into `STRIPE_WEBHOOK_SECRET`.
3. Set `SHIP_TO_COUNTRIES` (e.g. `US` or `US,CA`).

To test webhooks on your own computer, use the Stripe CLI: `stripe listen --forward-to localhost:3000/api/stripe-webhook`. Note that Printify can't download print files from `localhost`, so a full test with real Printify orders needs the site online (step 4).

## 4. Put it online

Any Node.js host works. **Render.com** is a simple choice:

1. Put this folder in a GitHub repository (the `.gitignore` keeps your keys and customer files out of it).
2. On Render: **New → Web Service** → pick the repo. Build command `npm install`, start command `npm start`.
3. Add your `.env` values under **Environment**, and set `PUBLIC_URL` to your site's address (e.g. `https://shellby.onrender.com`, or your own domain).
4. **Add a persistent disk** mounted at `/opt/render/project/src/uploads` (and one for `data`, or one disk with both folders). Without a disk, uploaded designs disappear when the server restarts, and Printify can't fetch them. Railway or a small VPS work the same way.
5. Update the Stripe webhook URL to your live address. Place a real test order with Stripe's test card `4242 4242 4242 4242`, and check it shows up in Printify.
6. When ready, switch to your **live** Stripe keys (`sk_live_...`) and a live webhook secret.

## How orders are handled

- **Prices are set on the server** from `config/products.json`, so a customer can't change the price in their browser.
- Printify receives an order only after Stripe confirms payment. Each Stripe payment creates at most one Printify order.
- If Printify is down or refuses an order, the error is saved in `data/orders.json`, and Stripe automatically retries for up to 3 days.
- Each print file is saved as `uploads/<random-id>.png` at the exact size Printify asks for. The random ids can't be guessed.
- Customers must tick a box confirming they have the right to print their picture.

## Before you launch: your checklist

- [ ] Replace `[$XX]`, `[Your city, state]` and `[your@email.com]` in `public/index.html`
- [ ] Add pages for privacy policy, terms, shipping and returns (Stripe and most payment setups require them)
- [ ] Set real prices in `config/products.json`. Cover Printify's base cost, shipping, Stripe fees and your profit.
- [ ] Order a sample case to check print quality and how designs line up with the camera cut-out
- [ ] Check that the name "Shellby" and your domain are available and not trademarked
- [ ] Decide on sales tax (Stripe Tax can calculate it at checkout)

## Limits of this starter

- The camera square in the preview is a rough guide, the same for every model. Printify's own mockups show the exact cut-out.
- Orders are kept in a simple JSON file. That's fine for a small store. At high volume, move them to a database.
- Printify warns that creating products during the order ("on the fly", which is how this site works) is slower than ordering pre-made products. Orders still go through; they may just take a moment longer.

## Member area, support chat and emails

- **Customers:** `/account.html`. Customers create an account with email + password. Orders paid with the same email appear automatically, with live status and tracking from Printify. Tabs: Orders · Tracking · Support chat · Account. Password reset by email.
- **You (admin):** create an account with the admin email (`ADMIN_EMAIL`, default `support@shellby.shop`), then open `/admin.html` for the support inbox (with saved replies), all orders, and previews of every email.
- **Support templates:** edit `public/support-templates.json` to change the customer quick-question buttons and your saved replies. In replies, `{name}`, `{order}`, `{status}` and `{tracking}` are filled in for you.
- **Emails** (`lib/mail.js`), all with the Shellby logo and colors, sent from `support@shellby.shop` through the server's own mail program: welcome, order confirmed, shipped with tracking, support reply, password reset, password changed, plus alerts to you for new orders, new support messages and orders that didn't reach Printify.
- **Tracking:** on startup the server registers Printify webhooks so a "shipped" email goes out as soon as Printify adds tracking. Tracking also refreshes whenever a customer opens their orders.

## Design library

Customers can pick a ready-made design on the designer page (**Choose a design** tab) or from the
"No photo? Pick one of ours." strip on the home page. The list lives in `config/library.json`.

- **Shellby originals** (`public/library/originals/`): designs made for Shellby, yours to sell without limits.
- **Unsplash+ remixes**: a photo from your Unsplash+ plan merged with a Shellby overlay
  (`library/overlays/`). Only the merged design is published (`public/library/remix/`), never the plain photo.
  The server builds them in the background on startup from download links in
  `data/library-sources.json` (`{ "<unsplash id>": "<download url>" }`, kept off GitHub).
  Rebuild by hand with `npm run build-remixes` (`-- --force` to redo all).
- Orders record which design was used. **Admin → Design sales** shows cases sold per design so you can
  keep Unsplash+ remixes within Unsplash+'s print-run limits.
- To regenerate the originals and overlays, run `python3 tools/gen-library.py .` (needs rsvg-convert and ImageMagick).

## Email through Brevo

Set `BREVO_API_KEY` in cPanel → Setup Node.js App → Environment variables, then restart.
Emails then go out through Brevo from `support@shellby.shop` (shellby.shop must be authenticated
in Brevo → Senders, Domains, IPs → Domains). Without the key, or if Brevo fails, the server's
sendmail is used instead.

## Ready-made cases (cases.html)

Finished designs from Creative Fabrica (All Access subscription, **Full POD** licence), sold only
as ready-made cases, never in the "Choose a design" picker (that licence forbids letting customers
pick them as backgrounds). The list is `config/readymade.json`; each entry records its Creative
Fabrica product ID and file.

- `public/readymade/<id>.jpg`: small public preview (480×960).
- `data/readymade/<id>.jpg`: the private print tile (1200 px wide). **Not in git.** Upload these to the
  server by hand. A design only shows in the shop once its print tile exists.
- At checkout (`POST /api/readymade/checkout`) the tile is repeated to the chosen phone's print size
  (ImageMagick, falling back to jimp) and saved as a normal order upload.
- If the Creative Fabrica subscription ends, remove these designs: delete `data/readymade/` and empty
  `config/readymade.json`.
