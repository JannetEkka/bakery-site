# Divine Confections: order site

Pre-order website and owner app for Divine Confections, Manju Rani Ekka's home bakery in Kolkata.
Live at **https://divine-confections.pages.dev** (Cloudflare Pages, free plan, no card).

## What it changes, and for whom

- **Customers** can pre-order at any hour from their phone: pick items, choose a date, pay by UPI, and get an order number and a status page. Until now orders came only by phone, WhatsApp or Instagram (the menu card says "To order: Call / WhatsApp").
- **Manju** gets every order with its date, items, address and payment status in one list on her phone, with a notification for each new order and each "I've paid". She marks orders paid → baking → sent → delivered in one tap each.
- **No overbooking before Christmas.** Each date takes at most 4 oven loads (Manju's own limit, Dec 2026: one load = three 500 g cakes, or one batch of 9–15 cookies). When a date is full, customers can't pick it.
- **₹0 payment fees.** Customers pay her UPI ID directly. A gateway like Razorpay charges 2% + 18% GST on each payment ([Razorpay pricing, 2026](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/)): ₹14 on a ₹600 loaf.

## How an order flows

1. Customer adds items to the cart → picks a date (dates with no oven room are greyed out) → delivery (West Bengal pincodes only for now) or pickup → name and WhatsApp number.
2. The site saves the order and shows a UPI QR code and "Open UPI app" button with the exact amount and order number.
3. Customer taps **"I've paid"** (optionally with the UPI reference) and can send the order to Manju on WhatsApp in one tap.
4. Manju gets a notification, checks her UPI app, and taps **mark paid**, then **start baking**, **sent**, **delivered**. The customer's status page updates.
5. Delivery is by Porter or Uber; Manju sends the fare screenshot on WhatsApp, as she does today.

Custom cakes: customers fill in a request (occasion, size, flavour, diet, date). Manju sets a price in the owner app, and the WhatsApp button sends the customer a message with the price and pay link.

## Pages

| Customer | Owner (`/admin`, password) |
|---|---|
| `/` home, `/menu`, `/menu/:id` item, `/gallery` photos of Manju's work (tap → "ask for one like this"), `/about`, `/custom` custom cake or gift hamper request, `/cart` cart + checkout, `/pay/:id` UPI payment, `/order/:id` status, `/orders` orders from this phone | `/admin/orders` (+ `/:id`) with today's numbers, `/admin/calendar` month view: orders, oven loads, Google Calendar events, `/admin/menu` (+ `/:id`) prices, sizes, photos, on/off, `/admin/photos` gallery photos, `/admin/settings` UPI, limits, alerts, Google Calendar, password |

## Where data lives

- **Code** is in this repo. **No customer data is ever in git.**
- Orders, menu, settings and photos live in a Cloudflare **D1** database (`divine-db`, binding `DB`). Tables are created automatically on first request, and the menu is seeded from `functions/_lib/seed.js`.
- The owner password is stored only as a PBKDF2 hash in D1. It is set through a one-time setup link (below).

## Code map

- `src/`: React app (Vite, React Router). `src/pages/*` customer pages, `src/admin/*` owner pages, `src/lib.jsx` API, cart, formatting.
- `functions/api/[[path]].js`: all server code (Cloudflare Pages Functions): menu, availability, orders, payment claim, owner API, web push.
- `public/sw.js`: service worker (installable app, offline shell, notifications).
- `scripts/e2e.cjs`: end-to-end browser test. `scripts/setup-link.mjs`: makes an owner setup link.

## Run locally

```bash
npm install
echo 'ADMIN_PASSWORD=local-only' > .dev.vars      # local fallback password, never used live
npm run build && npx wrangler pages dev dist --port 8788
ADMIN_PASSWORD=local-only node scripts/e2e.cjs     # full test (needs Playwright + Chromium)
```

## Deploy

Cloudflare Pages builds this repo from GitHub: every push to `main` goes live in about a minute (build command `npm run build`, output `dist`, D1 binding from `wrangler.toml`). Nothing is uploaded from a laptop or a Claude session.

```bash
node scripts/setup-link.mjs            # one-time owner setup link, valid 48 h (needs a Cloudflare token with D1: Edit)
BASE=https://divine-confections.pages.dev ADMIN_PASSWORD=... node scripts/e2e.cjs   # full test on the live site
```

After running `e2e.cjs` against the live site, delete the test data and the test password:
`npx wrangler d1 execute divine-db --remote --command "DELETE FROM orders WHERE name IN ('Test Customer','Cap Test','Custom Tester','Gallery Tester'); DELETE FROM settings WHERE key IN ('login_fails','login_window','admin_pw');"`
then set the real UPI details again in Admin → Settings and make a new setup link.

## Calendar

- **Google Calendar → Calendar tab:** paste the calendar's *Secret address in iCal format* in Settings. Gmail invites (Swiggy, events, calls) land in Google Calendar, and the Calendar tab shows them next to orders. Read with `ical.js` (repeating events included), cached 5 minutes. Test: `node scripts/gcal.test.mjs`.
- **Orders → Google Calendar:** Settings shows a secret `/api/calendar/<key>.ics` link to add in Google Calendar ("From URL"). Google refreshes subscribed calendars on its own schedule, often every 12–24 hours.

## Owner alerts

- **Phone notifications** (web push): Settings → "Turn on alerts on this phone" in Chrome on Android. Keys are generated automatically and kept in D1.
- **WhatsApp to herself** (optional): CallMeBot's free personal API; the key goes in Settings.
- Customer messages are sent by tapping WhatsApp buttons (wa.me links), not by a bot, so the bakery's number is never at risk of a ban.

## Not done yet

- Pan-India shipping (needs GST registration for interstate sales; shown as "coming soon").
- Real photos for most menu items: Manju can add them from Admin → Menu → item → "Add photo". Gallery photos are added in Admin → Photos.
