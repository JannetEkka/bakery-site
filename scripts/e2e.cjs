// End-to-end test: customer orders, pays, owner marks it through, capacity + safety checks.
// Usage: ADMIN_PASSWORD=... BASE=http://127.0.0.1:8788 node scripts/e2e.cjs
// It creates test orders and sets a test UPI ID. On the live site, clean up afterwards (see README).
const { chromium, devices, request } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8788';
// Against the live site, go out through the session's HTTPS proxy if there is one.
const PROXY = !/127\.0\.0\.1|localhost/.test(BASE) && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD) throw new Error('Set ADMIN_PASSWORD');
const OUT = (process.env.SHOTS || __dirname + '/../.shots') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); log('ok', m); };

(async () => {
  const browser = await chromium.launch(PROXY ? { proxy: PROXY } : {});
  const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  // ---- customer ----
  await page.goto(BASE + '/');
  await page.getByRole('heading', { name: /Homebaked with love/ }).waitFor();
  await page.screenshot({ path: OUT + '01-home.png', fullPage: true });

  await page.goto(BASE + '/menu');
  await page.getByText('Fruit Pound Cake').first().waitFor();
  await page.screenshot({ path: OUT + '02-menu.png' });
  const fruitCard = page.locator('a.item', { hasText: 'Fruit Pound Cake' });
  assert((await fruitCard.locator('.sizes-mini span').allInnerTexts()).join(',') === '150 g,250 g,500 g,1 kg', 'menu card lists the cake sizes');
  assert((await fruitCard.innerText()).includes('Pound cake with dried fruit'), 'menu card shows a description');
  assert(await fruitCard.getByText('Picture for illustration').count(), 'menu-card picture is labelled for illustration');
  await page.goto(BASE + '/menu/fruit-pound-cake');
  await page.getByRole('button', { name: /^500 g/ }).click();
  await page.getByRole('button', { name: /Add to cart · ₹600/ }).click();
  await page.waitForURL(/\/menu\?c=loaves/);
  log('ok fruit pound cake 500 g added (₹600)');

  await page.goto(BASE + '/menu/blueberry-crumble-muffin');
  await page.getByRole('button', { name: /Large/ }).click();
  await page.getByRole('button', { name: 'More' }).click();
  await page.screenshot({ path: OUT + '03-item.png' });
  await page.getByRole('button', { name: /Add to cart · ₹300/ }).click();
  await page.waitForURL(/\/menu\?c=sweet/);

  await page.goto(BASE + '/menu/christmas-rum-cake');
  await page.getByRole('heading', { name: /Classic Christmas Rum Cake/ }).waitFor();
  await page.getByText('₹1,000').first().waitFor();
  assert(await page.getByText('Contains rum.').count(), 'rum cake shows ₹1,000 and says it contains rum');

  await page.goto(BASE + '/cart');
  await page.getByRole('heading', { name: 'Your cart' }).waitFor();
  assert((await page.locator('.line').count()) === 2, 'cart has 2 lines');
  await page.locator('.date:not([disabled])').first().waitFor();
  await page.getByLabel('Your name').fill('Test Customer');
  await page.getByLabel('WhatsApp number').fill('9876543210');
  await page.getByLabel('Delivery address').fill('12 Test Lane, Salt Lake');
  await page.getByLabel('Pincode').fill('110001');
  assert(await page.getByText('deliver only within West Bengal').count(), 'Delhi pincode warned');
  await page.getByLabel('Pincode').fill('700091');
  await page.screenshot({ path: OUT + '04-cart.png', fullPage: true });
  await page.getByRole('button', { name: /Place order · ₹900/ }).click();
  await page.waitForURL(/\/pay\/DC-/);
  const payUrl = page.url();
  const orderId = payUrl.match(/DC-[A-Z0-9]{5}/)[0];
  log('order placed', orderId);
  await page.getByText("Online payment isn't set up yet").waitFor(); log('ok pay page says UPI not set');

  // ---- owner: login, set UPI ----
  const admin = await ctx.newPage();
  await admin.goto(BASE + '/admin');
  await admin.getByLabel('Password').fill('wrong');
  await admin.getByRole('button', { name: 'Log in' }).click();
  await admin.getByText('Wrong password').waitFor();
  log('wrong password rejected');
  await admin.getByLabel('Password').fill(PASSWORD);
  await admin.getByRole('button', { name: 'Log in' }).click();
  await admin.getByRole('heading', { name: 'Orders' }).waitFor();
  await admin.getByText('Test Customer').first().waitFor();
  await admin.screenshot({ path: OUT + '06-admin-orders.png', fullPage: true });
  await admin.goto(BASE + '/admin/settings');
  await admin.getByLabel(/UPI ID/).fill('test-only@upi');
  await admin.getByRole('button', { name: 'Save settings' }).click();
  await admin.getByText('Saved').waitFor();
  log('UPI set');

  // ---- customer pays ----
  await page.goto(payUrl);
  await page.locator('.qr img').waitFor();
  const href = await page.getByRole('link', { name: /Open UPI app/ }).getAttribute('href');
  assert(href.startsWith('upi://pay?pa=test-only%40upi') && href.includes('am=900.00') && href.includes(orderId), 'UPI link has amount and order id');
  await page.screenshot({ path: OUT + '05-pay.png', fullPage: true });
  // shop QR text: merchant fields are kept, amount + note added, and its UPI ID is shown
  let rq = await admin.request.put(BASE + '/api/admin/settings', { data: { upi_qr: 'upi://pay?pa=shop-test@upi&pn=Test%20Shop&mc=5812&mode=01&tr=TESTREF1&am=1.00' } });
  assert(rq.ok(), 'shop QR text saved');
  rq = await admin.request.put(BASE + '/api/admin/settings', { data: { upi_qr: 'not a qr' } });
  assert(rq.status() === 400, 'bad QR text refused');
  await page.reload();
  await page.locator('.qr img').waitFor();
  const shopHref = await page.getByRole('link', { name: /Open UPI app/ }).getAttribute('href');
  assert(/pa=shop-test@upi&pn=Test%20Shop&mc=5812&mode=01&tr=TESTREF1&am=900\.00&cu=INR&tn=Order%20DC-/.test(shopHref) && !shopHref.includes('am=1.00'), 'shop QR fields kept, amount replaced, note added');
  await page.getByText('Test Shop').first().waitFor();
  assert((await page.locator('.copy code').innerText()) === 'shop-test@upi', 'shop UPI ID shown for copying');
  rq = await admin.request.put(BASE + '/api/admin/settings', { data: { upi_qr: '' } });
  assert(rq.ok(), 'shop QR text cleared');
  await page.reload();
  await page.locator('.qr img').waitFor();
  await page.getByLabel(/UPI reference/).fill('123456789012');
  await page.getByRole('button', { name: "I've paid" }).click();
  await page.getByRole('heading', { name: /Thank you/ }).waitFor();
  const wa = await page.getByRole('link', { name: /Send order on WhatsApp/ }).getAttribute('href');
  assert(wa.startsWith('https://wa.me/917003886844?text=') && decodeURIComponent(wa).includes(orderId), 'WhatsApp link to mom with order id');

  // ---- owner marks it through ----
  await admin.goto(BASE + '/admin/orders');
  await admin.getByText('Needs you now').waitFor();
  await admin.getByText('Test Customer').first().click();
  await admin.getByText('Customer says they paid').waitFor();
  await admin.screenshot({ path: OUT + '07-admin-order.png', fullPage: true });
  for (const [btn, status] of [
    [/mark paid/, 'Paid · confirmed'],
    ['Start baking', 'Baking'],
    ['Sent for delivery', 'On the way / ready'],
    ['Mark delivered', 'Delivered'],
  ]) {
    await admin.getByRole('button', { name: btn }).click();
    await admin.locator('.pill', { hasText: status }).first().waitFor();
    log('status →', status);
  }

  // customer sees delivered
  await page.goto(BASE + '/orders');
  await page.getByText(orderId).waitFor();
  await page.locator('.order-card', { hasText: orderId }).locator('.pill', { hasText: 'Delivered' }).waitFor(); log('ok customer sees Delivered');
  await page.screenshot({ path: OUT + '08-my-orders.png' });

  // ---- bake list + capacity ----
  await admin.goto(BASE + '/admin/bake');
  await admin.getByRole('heading', { name: 'Calendar' }).waitFor(); log('ok old bake list link opens the calendar');
  await admin.screenshot({ path: OUT + '09-bake.png' });

  const avail = await (await page.request.get(BASE + '/api/availability')).json();
  const day = avail.days[2].date;
  const body = (qty) => ({ items: [{ itemId: 'vanilla-pound-cake', variantId: '500g', qty }], delivery_date: day, fulfilment: 'pickup', name: 'Cap Test', phone: '9000000001' });
  let r = await page.request.post(BASE + '/api/orders', { data: body(12) });
  assert(r.ok(), '12 loaves (4 oven loads) fit in one day');
  r = await page.request.post(BASE + '/api/orders', { data: body(1) });
  assert(r.status() === 400 && /fully booked/.test((await r.json()).error), 'next order that day is refused: fully booked');
  r = await page.request.post(BASE + '/api/orders', { data: { ...body(1), delivery_date: avail.days[0].date.replace(/\d\d$/, (d) => String(Number(d) - 1).padStart(2, '0')) } });
  assert(r.status() === 400, 'same-day order refused');
  r = await admin.request.put(BASE + '/api/admin/items/test-no-price', { data: { name: 'Test no price', category: 'sweet', available: true, variants: [{ id: 'std', label: '', price: null, perLoad: 0 }] } });
  assert(r.ok(), 'test item without a price created');
  r = await page.request.post(BASE + '/api/orders', { data: { items: [{ itemId: 'test-no-price', variantId: 'std', qty: 1 }], delivery_date: avail.days[3].date, fulfilment: 'pickup', name: 'X', phone: '9000000001' } });
  assert(r.status() === 400 && /price/.test((await r.json()).error), 'item without price refused by server');
  await admin.request.delete(BASE + '/api/admin/items/test-no-price');
  r = await page.request.post(BASE + '/api/orders', { data: { items: [{ itemId: 'fruit-pound-cake', variantId: '500g', qty: 1 }], delivery_date: avail.days[3].date, fulfilment: 'delivery', name: 'X', phone: '9000000001', address: 'Delhi', pincode: '110001' } });
  assert(r.status() === 400 && /West Bengal/.test((await r.json()).error), 'non-WB pincode refused by server');
  const anon = await request.newContext(PROXY ? { proxy: PROXY } : {});
  r = await anon.get(BASE + '/api/admin/orders');
  assert(r.status() === 401, 'admin API needs login');
  r = await page.request.get(BASE + `/api/orders/${orderId}?t=wrongtoken`);
  assert(r.status() === 404, 'order needs its secret link');

  await page.goto(BASE + '/cart');
  // cart is empty now; add a loaf and check the full date is disabled
  await page.goto(BASE + '/menu/vanilla-pound-cake');
  await page.getByRole('button', { name: /Add to cart/ }).click();
  await page.goto(BASE + '/cart');
  await page.locator('.date').first().waitFor();
  await page.waitForTimeout(500);
  const full = page.locator('.date', { hasText: 'Full' });
  assert((await full.count()) >= 1, 'booked-out date shows Full in the picker');

  // ---- custom cake ----
  await page.goto(BASE + '/custom');
  await page.getByRole('button', { name: 'Anniversary' }).click();
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Please choose a size for the cake.').waitFor(); log('ok custom cake needs a size');
  await page.getByRole('radio', { name: '1 kg', exact: true }).click();
  await page.getByLabel('Eggless').check();
  await page.getByLabel('Allergy').check();
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Please tell us which allergy').waitFor(); log('ok allergy box must be filled');
  await page.getByLabel('Which allergy?').fill('nuts');
  await page.getByLabel('Flavour').fill('Chocolate');
  await page.getByLabel('Design ideas').fill('Gold and white, roses');
  await page.locator('.seg button', { hasText: 'Pickup' }).click();
  await page.getByLabel('Your name').fill('Custom Tester');
  await page.screenshot({ path: OUT + '10-custom.png', fullPage: true });
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.waitForURL(/\/order\/DC-/);
  const customUrl = page.url();
  const customId = customUrl.match(/DC-[A-Z0-9]{5}/)[0];
  await page.getByText('Request received').first().waitFor();
  log('custom request', customId);
  await admin.goto(BASE + '/admin/orders/' + customId);
  await admin.getByText('Eggless, Allergy: nuts').waitFor();
  await admin.getByText('1 kg', { exact: true }).waitFor(); log('ok owner sees size 1 kg and "Eggless, Allergy: nuts"');
  await admin.getByLabel('Price (₹)').fill('1800');
  await admin.getByRole('button', { name: 'Save price' }).click();
  await admin.locator('.pill', { hasText: 'Waiting for payment' }).waitFor();
  const msg = decodeURIComponent(await admin.getByRole('link', { name: /WhatsApp Custom/ }).getAttribute('href'));
  assert(msg.includes('₹1,800') && msg.includes('/pay/' + customId), 'owner WhatsApp message carries price + pay link');
  await page.goto(customUrl);
  await page.getByRole('link', { name: /Pay ₹1,800/ }).waitFor(); log('ok customer sees Pay ₹1,800');

  // ---- menu editing ----
  await admin.goto(BASE + '/admin/menu/christmas-rum-cake');
  await admin.getByLabel('Price').nth(2).fill('1100'); // sizes: 150 g, 250 g, 500 g, 1 kg
  await admin.getByRole('button', { name: 'Save' }).click();
  await admin.getByText('Saved').waitFor();
  let menu = await (await page.request.get(BASE + '/api/menu')).json();
  assert(menu.items.find((i) => i.id === 'christmas-rum-cake').variants.find((v) => v.id === '500g').price === 1100, 'owner can change the rum cake 500 g price');
  await admin.goto(BASE + '/admin/menu');
  await admin.screenshot({ path: OUT + '11-admin-menu.png' });
  await admin.goto(BASE + '/admin/settings');
  await admin.getByRole('heading', { name: 'Settings' }).waitFor();
  await admin.screenshot({ path: OUT + '12-admin-settings.png', fullPage: true });
  // put the real price back
  await admin.goto(BASE + '/admin/menu/christmas-rum-cake');
  await admin.getByLabel('Price').nth(2).fill('1000');
  await admin.getByRole('button', { name: 'Save' }).click();
  await admin.getByText('Saved').waitFor();

  // ---- order counter ----
  r = await admin.request.put(BASE + '/api/admin/settings', { data: { orders_before_site: '120' } });
  assert(r.ok(), 'counter start saved');
  menu = await (await page.request.get(BASE + '/api/menu')).json();
  assert(menu.config.orders_delivered === 121, 'counter = 120 before the site + 1 delivered here (' + menu.config.orders_delivered + ')');
  await page.goto(BASE + '/');
  await page.getByText('121 orders delivered').waitFor(); log('ok home shows 121 orders delivered');
  r = await admin.request.put(BASE + '/api/admin/settings', { data: { orders_before_site: 'abc' } });
  assert(r.status() === 400, 'counter must be a number');
  await admin.request.put(BASE + '/api/admin/settings', { data: { orders_before_site: '0' } });

  // ---- gallery: browse, filter, ask for one like this ----
  await page.goto(BASE + '/gallery');
  await page.locator('.tile').first().waitFor();
  assert((await page.locator('.tile').count()) >= 9, 'gallery shows all 9 photos');
  await page.screenshot({ path: OUT + '15-gallery.png' });
  await page.getByRole('tab', { name: 'Hampers' }).click();
  await page.waitForTimeout(200);
  assert((await page.locator('.tile').count()) === 2, 'Hampers filter shows 2');
  await page.locator('.tile').first().click();
  await page.locator('.lightbox').waitFor();
  await page.screenshot({ path: OUT + '16-lightbox.png' });
  await page.getByRole('link', { name: 'Ask for one like this' }).click();
  await page.getByRole('heading', { name: 'Request a gift hamper' }).waitFor();
  await page.getByText('Like this one').waitFor(); log('ok "ask for one like this" opens the hamper request with the photo');
  await page.locator('.seg button', { hasText: 'Pickup' }).click();
  await page.getByLabel('Your name').fill('Gallery Tester');
  await page.getByLabel('WhatsApp number').fill('9000000003');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.waitForURL(/\/order\/DC-/);
  const likeId = page.url().match(/DC-[A-Z0-9]{5}/)[0];
  await page.getByText('Like this one:').waitFor();
  await admin.goto(BASE + '/admin/orders/' + likeId);
  await admin.getByText('Wants one like your gallery photo').waitFor(); log('ok owner sees which gallery photo the customer liked');

  // ---- owner adds and removes a gallery photo ----
  admin.on('dialog', (d) => d.accept());
  await admin.goto(BASE + '/admin/photos');
  await admin.getByRole('heading', { name: 'Photos' }).waitFor();
  await admin.locator('input[type=file]').setInputFiles(require('path').join(__dirname, '../public/img/cake-wedding.webp'));
  await admin.getByLabel('What is it? (optional)').fill('Test upload cake');
  await admin.getByRole('button', { name: 'Add to gallery' }).click();
  await admin.getByText('Photo added').waitFor();
  menu = await (await page.request.get(BASE + '/api/menu')).json();
  assert(menu.gallery[0].caption === 'Test upload cake' && menu.gallery[0].url.startsWith('/api/img/'), 'uploaded photo is first in the gallery');
  const img = await page.request.get(BASE + menu.gallery[0].url);
  assert(img.ok() && /image\//.test(img.headers()['content-type']), 'uploaded photo is served');
  await admin.screenshot({ path: OUT + '17-admin-photos.png' });
  await admin.locator('.card.flat', { has: admin.locator('input[value="Test upload cake"]') }).getByRole('button', { name: 'Remove' }).click();
  await admin.getByText('Removed.').waitFor();
  menu = await (await page.request.get(BASE + '/api/menu')).json();
  assert(!menu.gallery.some((g) => g.caption === 'Test upload cake') && menu.gallery.length === 9, 'owner can remove a photo');

  // ---- calendar + orders calendar feed ----
  await admin.goto(BASE + '/admin/calendar');
  await admin.getByRole('heading', { name: 'Calendar' }).waitFor();
  const capDay = avail.days[2].date;
  if (capDay.slice(0, 7) !== (await (await admin.request.get(BASE + '/api/admin/calendar')).json()).month) await admin.getByRole('button', { name: 'Next month' }).click();
  await admin.getByRole('button', { name: new RegExp('^' + new Date(capDay + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + ':') }).click();
  await admin.getByText('Cap Test').first().waitFor();
  await admin.getByText('12× Vanilla Pound Cake').first().waitFor();
  await admin.getByText('Not connected.').waitFor(); log('ok calendar day shows its orders; Google not connected yet');
  await admin.screenshot({ path: OUT + '18-calendar.png', fullPage: true });
  const st = await (await admin.request.get(BASE + '/api/admin/settings')).json();
  assert(/\/api\/calendar\/[a-z0-9]{24}\.ics$/.test(st.orders_calendar_url), 'settings give an orders calendar link');
  const feed = await page.request.get(st.orders_calendar_url.replace(/^https?:\/\/[^/]+/, BASE));
  const ics = await feed.text();
  assert(feed.ok() && ics.startsWith('BEGIN:VCALENDAR') && ics.includes('Pickup: Cap (unpaid)'), 'orders calendar feed lists the orders');
  r = await page.request.get(BASE + '/api/calendar/aaaaaaaaaaaaaaaaaaaaaaaa.ics');
  assert(r.status() === 404, 'orders calendar needs its secret link');
  r = await admin.request.put(BASE + '/api/admin/settings', { data: { gcal_ics_url: 'http://insecure.example/cal.ics' } });
  assert(r.status() === 400, 'Google Calendar address must be https');
  const stats = await (await admin.request.get(BASE + '/api/admin/stats')).json();
  assert(stats.delivered === 1 && stats.to_check >= 1, 'owner numbers: 1 delivered, requests waiting');

  await page.goto(BASE + '/menu?c=savoury');
  await page.getByRole('button', { name: 'Add Paneer Zingy Parcel' }).click();
  await page.getByText('Added Paneer Zingy Parcel').waitFor(); log('ok quick add of a one-size item');

  await page.goto(BASE + '/about');
  await page.getByRole('heading', { name: 'Manju Rani Ekka' }).waitFor();
  await page.screenshot({ path: OUT + '13-about.png', fullPage: true });

  // desktop look
  const desk = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await desk.goto(BASE + '/');
  await desk.getByRole('heading', { name: /Homebaked with love/ }).waitFor();
  await desk.screenshot({ path: OUT + '14-desktop.png' });

  const real = errors.filter((e) => !/fonts\.g|Failed to load resource/.test(e));
  assert(!real.length, 'no page errors ' + JSON.stringify(real));
  console.log('ALL PASSED');
  await browser.close();
})().catch(async (e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
