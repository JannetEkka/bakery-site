// End-to-end test: customer orders, pays, owner marks it through, capacity + safety checks.
// Usage: ADMIN_PASSWORD=... BASE=http://127.0.0.1:8788 node scripts/e2e.cjs
// It creates test orders and sets a test UPI ID. On the live site, clean up afterwards (see README).
const { chromium, devices, request } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8788';
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD) throw new Error('Set ADMIN_PASSWORD');
const OUT = (process.env.SHOTS || __dirname + '/../.shots') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log('•', ...a);
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); log('ok', m); };

(async () => {
  const browser = await chromium.launch();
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
  await page.getByText('Fruit Pound Cake (Loaf)').first().waitFor();
  await page.screenshot({ path: OUT + '02-menu.png' });
  await page.getByRole('button', { name: 'Add Fruit Pound Cake (Loaf)' }).click();
  await page.getByText('Added Fruit Pound Cake').waitFor();
  log('quick add ok');

  await page.goto(BASE + '/menu/blueberry-crumble-muffin');
  await page.getByRole('button', { name: /Large/ }).click();
  await page.getByRole('button', { name: 'More' }).click();
  await page.screenshot({ path: OUT + '03-item.png' });
  await page.getByRole('button', { name: /Add to cart · ₹300/ }).click();
  await page.waitForURL(/\/menu\?c=sweet/);

  await page.goto(BASE + '/menu/classic-plum-cake');
  await page.getByRole('heading', { name: /Classic Plum Cake/ }).waitFor();
  assert(await page.getByText('price for this item is coming soon').count(), 'plum cake without price cannot be bought');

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
  await admin.getByRole('heading', { name: 'Bake list' }).waitFor();
  await admin.screenshot({ path: OUT + '09-bake.png' });

  const avail = await (await page.request.get(BASE + '/api/availability')).json();
  const day = avail.days[2].date;
  const body = (qty) => ({ items: [{ itemId: 'vanilla-pound-cake', variantId: 'std', qty }], delivery_date: day, fulfilment: 'pickup', name: 'Cap Test', phone: '9000000001' });
  let r = await page.request.post(BASE + '/api/orders', { data: body(12) });
  assert(r.ok(), '12 loaves (4 oven loads) fit in one day');
  r = await page.request.post(BASE + '/api/orders', { data: body(1) });
  assert(r.status() === 400 && /fully booked/.test((await r.json()).error), 'next order that day is refused: fully booked');
  r = await page.request.post(BASE + '/api/orders', { data: { ...body(1), delivery_date: avail.days[0].date.replace(/\d\d$/, (d) => String(Number(d) - 1).padStart(2, '0')) } });
  assert(r.status() === 400, 'same-day order refused');
  r = await page.request.post(BASE + '/api/orders', { data: { items: [{ itemId: 'classic-plum-cake', variantId: '500g', qty: 1 }], delivery_date: avail.days[3].date, fulfilment: 'pickup', name: 'X', phone: '9000000001' } });
  assert(r.status() === 400 && /price/.test((await r.json()).error), 'item without price refused by server');
  r = await page.request.post(BASE + '/api/orders', { data: { items: [{ itemId: 'fruit-pound-cake', variantId: 'std', qty: 1 }], delivery_date: avail.days[3].date, fulfilment: 'delivery', name: 'X', phone: '9000000001', address: 'Delhi', pincode: '110001' } });
  assert(r.status() === 400 && /West Bengal/.test((await r.json()).error), 'non-WB pincode refused by server');
  const anon = await request.newContext();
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
  await page.getByLabel('Size or weight').fill('1 kg');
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
  await admin.getByLabel('Price (₹)').fill('1800');
  await admin.getByRole('button', { name: 'Save price' }).click();
  await admin.locator('.pill', { hasText: 'Waiting for payment' }).waitFor();
  const msg = decodeURIComponent(await admin.getByRole('link', { name: /WhatsApp Custom/ }).getAttribute('href'));
  assert(msg.includes('₹1,800') && msg.includes('/pay/' + customId), 'owner WhatsApp message carries price + pay link');
  await page.goto(customUrl);
  await page.getByRole('link', { name: /Pay ₹1,800/ }).waitFor(); log('ok customer sees Pay ₹1,800');

  // ---- menu editing ----
  await admin.goto(BASE + '/admin/menu/classic-plum-cake');
  const prices = admin.getByLabel('Price');
  await prices.nth(0).fill('250');
  await prices.nth(1).fill('400');
  await prices.nth(2).fill('750');
  await admin.getByRole('button', { name: 'Save' }).click();
  await admin.getByText('Saved').waitFor();
  const menu = await (await page.request.get(BASE + '/api/menu')).json();
  const plum = menu.items.find((i) => i.id === 'classic-plum-cake');
  assert(plum.variants.map((v) => v.price).join() === '250,400,750', 'owner can set plum cake prices');
  await admin.goto(BASE + '/admin/menu');
  await admin.screenshot({ path: OUT + '11-admin-menu.png' });
  await admin.goto(BASE + '/admin/settings');
  await admin.getByRole('heading', { name: 'Settings' }).waitFor();
  await admin.screenshot({ path: OUT + '12-admin-settings.png', fullPage: true });
  // reset the test price so it isn't mistaken for real
  await admin.goto(BASE + '/admin/menu/classic-plum-cake');
  for (let i = 0; i < 3; i++) await admin.getByLabel('Price').nth(i).fill('');
  await admin.getByRole('button', { name: 'Save' }).click();
  await admin.getByText('Saved').waitFor();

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
