// All of the site's server code: one router for /api/*.
// Storage: Cloudflare D1 (binding DB). Customer data lives only there, never in git.
import { buildPushPayload } from '@block65/webcrypto-web-push';
import { SEED_ITEMS, DEFAULT_SETTINGS, CATEGORIES, GALLERY_SEED, GALLERY_TAGS, MENU_VERSION } from '../_lib/seed.js';
import { eventsFromIcs, ordersToIcs } from '../_lib/gcal.js';

const STATUSES = ['enquiry', 'awaiting_payment', 'payment_claimed', 'paid', 'baking', 'sent', 'delivered', 'cancelled'];
const ACTIVE = STATUSES.filter((s) => s !== 'cancelled');

// ---------- helpers ----------
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const bad = (msg, status = 400) => json({ error: msg }, status);
const nowIso = () => new Date().toISOString();

function istToday() {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}
function addDays(ymd, n) {
  const d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));

function randStr(n, alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789') {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
const clean = (s, max = 300) => (typeof s === 'string' ? s.trim().slice(0, max) : '');
function normPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  const ten = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}
// West Bengal pincodes: 700000–743999 (744 is Andaman & Nicobar).
const isWestBengalPin = (p) => /^7(?:[0-3]\d{4}|4[0-3]\d{3})$/.test(String(p || ''));
const rupees = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)));
}
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// ---------- schema + seed (runs once per worker instance) ----------
let ready = null;
async function ensureDb(db) {
  if (!ready) {
    ready = (async () => {
      await db.batch([
        db.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, category TEXT, name TEXT, description TEXT, note TEXT, variants TEXT, diet TEXT, tags TEXT, available INTEGER, featured INTEGER, sort INTEGER, photo_id TEXT, image TEXT, image_note TEXT)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, mime TEXT, data BLOB, created_at TEXT)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, token TEXT, kind TEXT, status TEXT, created_at TEXT, updated_at TEXT, delivery_date TEXT, fulfilment TEXT, name TEXT, phone TEXT, address TEXT, pincode TEXT, notes TEXT, items TEXT, subtotal INTEGER, oven_loads REAL, custom TEXT, payment_ref TEXT, history TEXT)`),
        db.prepare(`CREATE INDEX IF NOT EXISTS orders_date ON orders (delivery_date)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS days (date TEXT PRIMARY KEY, loads REAL, closed INTEGER)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, sub TEXT, created_at TEXT)`),
        db.prepare(`CREATE TABLE IF NOT EXISTS gallery (id TEXT PRIMARY KEY, src TEXT, photo_id TEXT, caption TEXT, tag TEXT, sort INTEGER, created_at TEXT)`),
      ]);
      const { n } = await db.prepare('SELECT COUNT(*) AS n FROM items').first();
      const ver = Number((await db.prepare("SELECT value FROM settings WHERE key = 'menu_version'").first())?.value || (n ? 1 : 0));
      if (!n || ver < MENU_VERSION) {
        if (n && ver < 2) {
          // v2 adds menu-card pictures; older databases need the two columns first
          for (const col of ['image TEXT', 'image_note TEXT']) {
            try {
              await db.prepare(`ALTER TABLE items ADD COLUMN ${col}`).run();
            } catch (_) {}
          }
        }
        // Loads the menu from seed.js. Photos Mom uploaded are kept (upsert keeps photo_id).
        await db.batch([...SEED_ITEMS.map((it) => upsertItemStmt(db, it)), db.prepare("INSERT INTO settings (key, value) VALUES ('menu_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(String(MENU_VERSION))]);
      }
      await db.batch(Object.entries(DEFAULT_SETTINGS).map(([k, v]) => db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind(k, v)));
      const g = await db.prepare('SELECT COUNT(*) AS n FROM gallery').first();
      if (!g.n) {
        const t = nowIso();
        await db.batch(GALLERY_SEED.map(([src, caption, tag], i) => db.prepare('INSERT INTO gallery (id, src, photo_id, caption, tag, sort, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)').bind('g' + (i + 1), src, caption, tag, 1000 - i, t)));
      }
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

function upsertItemStmt(db, it) {
  return db
    .prepare(
      `INSERT INTO items (id, category, name, description, note, variants, diet, tags, available, featured, sort, photo_id, image, image_note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET category=excluded.category, name=excluded.name, description=excluded.description, note=excluded.note,
         variants=excluded.variants, diet=excluded.diet, tags=excluded.tags, available=excluded.available, featured=excluded.featured,
         sort=excluded.sort, photo_id=COALESCE(excluded.photo_id, items.photo_id), image=excluded.image, image_note=excluded.image_note`
    )
    .bind(it.id, it.category, it.name, it.description || '', it.note || '', JSON.stringify(it.variants), it.diet || '', JSON.stringify(it.tags || []), it.available ? 1 : 0, it.featured ? 1 : 0, it.sort ?? 0, it.photo_id || null, it.image || null, it.image_note || '');
}

const parseItem = (r) => ({ ...r, variants: JSON.parse(r.variants || '[]'), tags: JSON.parse(r.tags || '[]'), available: !!r.available, featured: !!r.featured });

async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

async function getItems(db) {
  const { results } = await db.prepare('SELECT * FROM items ORDER BY sort, name').all();
  return results.map(parseItem);
}

const parseOrder = (r) =>
  r && {
    ...r,
    items: JSON.parse(r.items || '[]'),
    custom: r.custom ? JSON.parse(r.custom) : null,
    history: JSON.parse(r.history || '[]'),
  };

function publicOrder(o, s) {
  return {
    id: o.id,
    kind: o.kind,
    status: o.status,
    created_at: o.created_at,
    delivery_date: o.delivery_date,
    fulfilment: o.fulfilment,
    name: o.name,
    items: o.items,
    subtotal: o.subtotal,
    custom: o.custom,
    payment_ref: o.payment_ref,
    pay: { upi_id: s.upi_id || '', upi_name: s.upi_name || '', upi_qr: s.upi_qr || '' },
    whatsapp_number: s.whatsapp_number,
  };
}

// ---------- gallery + counter ----------
async function getGallery(db) {
  const { results } = await db.prepare('SELECT * FROM gallery ORDER BY sort DESC, created_at DESC').all();
  return results.map((r) => ({ id: r.id, url: r.photo_id ? `/api/img/${r.photo_id}` : r.src, caption: r.caption || '', tag: r.tag || 'Other', sort: r.sort }));
}
async function ordersDelivered(db, s) {
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'delivered'").first();
  return Math.max(0, Math.round(Number(s.orders_before_site) || 0)) + n;
}

// Google Calendar (secret iCal address) → events, cached a few minutes per worker instance.
const icsCache = new Map();
async function googleEvents(s, from, to) {
  const src = (s.gcal_ics_url || '').trim();
  if (!src) return { connected: false, events: [] };
  try {
    let hit = icsCache.get(src);
    if (!hit || Date.now() - hit.at > 5 * 60 * 1000) {
      const res = await fetch(src, { headers: { accept: 'text/calendar' }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`Google Calendar answered ${res.status}. Check the secret address in Settings.`);
      hit = { at: Date.now(), text: await res.text() };
      if (!hit.text.includes('BEGIN:VCALENDAR')) throw new Error("That address didn't return a calendar. Use the 'Secret address in iCal format'.");
      icsCache.set(src, hit);
    }
    return { connected: true, events: eventsFromIcs(hit.text, from, to) };
  } catch (e) {
    return { connected: true, events: [], error: e && e.message ? e.message : 'Could not read Google Calendar' };
  }
}

// ---------- capacity ----------
async function capacity(db, s, from, days) {
  const to = addDays(from, days - 1);
  const def = Number(s.loads_per_day || 4);
  const used = await db
    .prepare(`SELECT delivery_date AS d, SUM(oven_loads) AS u FROM orders WHERE delivery_date BETWEEN ? AND ? AND status != 'cancelled' GROUP BY delivery_date`)
    .bind(from, to)
    .all();
  const over = await db.prepare('SELECT * FROM days WHERE date BETWEEN ? AND ?').bind(from, to).all();
  const usedMap = Object.fromEntries(used.results.map((r) => [r.d, r.u || 0]));
  const overMap = Object.fromEntries(over.results.map((r) => [r.date, r]));
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const o = overMap[d];
    const loads = o && o.loads != null ? Number(o.loads) : def;
    const u = Math.round((usedMap[d] || 0) * 100) / 100;
    out.push({ date: d, loads, used: u, left: Math.max(0, Math.round((loads - u) * 100) / 100), closed: !!(o && o.closed) });
  }
  return out;
}

// ---------- notifications ----------
async function vapidKeys(db) {
  const s = await getSettings(db);
  if (s.vapid_public && s.vapid_private) return { publicKey: s.vapid_public, privateKey: s.vapid_private };
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const raw = await crypto.subtle.exportKey('raw', kp.publicKey);
  const keys = { publicKey: b64u(raw), privateKey: jwk.d };
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind('vapid_public', keys.publicKey),
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').bind('vapid_private', keys.privateKey),
  ]);
  const again = await getSettings(db); // in case two requests raced
  return { publicKey: again.vapid_public, privateKey: again.vapid_private };
}

async function notifyMom(env, { title, body, url }, origin) {
  const db = env.DB;
  const s = await getSettings(db);
  const tasks = [];
  const { results } = await db.prepare('SELECT endpoint, sub FROM push_subs').all();
  if (results.length) {
    const keys = await vapidKeys(db);
    const vapid = { subject: origin && origin.startsWith('https://') ? origin : 'https://divine-confections.pages.dev', ...keys };
    for (const r of results) {
      tasks.push(
        (async () => {
          const sub = JSON.parse(r.sub);
          const payload = await buildPushPayload({ data: JSON.stringify({ title, body, url }), options: { ttl: 86400, urgency: 'high' } }, sub, vapid);
          const res = await fetch(sub.endpoint, payload);
          if (res.status === 404 || res.status === 410) await db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(r.endpoint).run();
        })().catch((e) => console.log('push failed', e && e.message))
      );
    }
  }
  if (s.callmebot_phone && s.callmebot_key) {
    const q = new URLSearchParams({ phone: s.callmebot_phone, text: `${title}\n${body}`, apikey: s.callmebot_key });
    tasks.push(fetch('https://api.callmebot.com/whatsapp.php?' + q).catch((e) => console.log('callmebot failed', e && e.message)));
  }
  await Promise.all(tasks);
}

// ---------- admin password + session ----------
// The owner password is stored only as a PBKDF2 hash in D1 (settings.admin_pw), set through a one-time
// setup link (settings.admin_claim = SHA-256 of the link's code). env.ADMIN_PASSWORD is a fallback for local dev.
async function pbkdf2(password, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { salt: btoa(String.fromCharCode(...salt)), hash: b64u(bits) };
}
const sha256 = async (str) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));

function adminSecret(s, env) {
  if (s.admin_pw) return 'pw:' + JSON.parse(s.admin_pw).hash; // changing the password logs out every other phone
  if (env.ADMIN_PASSWORD) return 'env:' + env.ADMIN_PASSWORD;
  return null;
}
async function isAdmin(request, env, s) {
  const secret = adminSecret(s, env);
  if (!secret) return false;
  const m = /(?:^|;\s*)dc_admin=([^;]+)/.exec(request.headers.get('cookie') || '');
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(secret, 'admin:' + exp));
}
async function sessionCookie(secret, secure) {
  const exp = Date.now() + 60 * 24 * 3600 * 1000; // 60 days, so Mom rarely has to log in again
  const sig = await hmac(secret, 'admin:' + exp);
  return `dc_admin=${encodeURIComponent(exp + '.' + sig)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 24 * 3600}${secure ? '; Secure' : ''}`;
}
const putSetting = (db, k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, String(v));
function checkNewPassword(p) {
  if (typeof p !== 'string' || p.length < 8) throw new Error('Use at least 8 characters.');
  if (p.length > 200) throw new Error('That password is too long.');
}

// ---------- order building ----------
function priceCart(cartItems, items) {
  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const lines = [];
  let subtotal = 0;
  let loads = 0;
  if (!Array.isArray(cartItems) || !cartItems.length) throw new Error('Your cart is empty.');
  if (cartItems.length > 40) throw new Error('Too many lines in one order.');
  for (const c of cartItems) {
    const it = byId[c.itemId];
    if (!it || !it.available) throw new Error(`"${it ? it.name : c.itemId}" isn't available right now.`);
    const v = it.variants.find((x) => x.id === c.variantId);
    if (!v) throw new Error(`Please choose a size for ${it.name}.`);
    if (v.price == null) throw new Error(`${it.name} ${v.label} doesn't have a price yet.`);
    const qty = Number(c.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error(`Check the quantity for ${it.name}.`);
    const lineTotal = v.price * qty;
    subtotal += lineTotal;
    if (v.perLoad > 0) loads += qty / v.perLoad;
    lines.push({ itemId: it.id, variantId: v.id, name: it.name, label: v.label, price: v.price, qty, total: lineTotal });
  }
  return { lines, subtotal, loads: Math.round(loads * 100) / 100 };
}

function validateFulfilment(body) {
  const fulfilment = body.fulfilment === 'pickup' ? 'pickup' : 'delivery';
  const name = clean(body.name, 80);
  const phone = normPhone(body.phone);
  const address = clean(body.address, 400);
  const pincode = clean(body.pincode, 6);
  if (!name) throw new Error('Please enter your name.');
  if (!phone) throw new Error('Please enter a 10-digit Indian mobile number.');
  if (fulfilment === 'delivery') {
    if (!address) throw new Error('Please enter the delivery address.');
    if (!isWestBengalPin(pincode)) throw new Error('For now we deliver only within West Bengal (pincodes 700000–743999). Pan-India shipping is coming soon.');
  }
  return { fulfilment, name, phone, address: fulfilment === 'delivery' ? address : '', pincode: fulfilment === 'delivery' ? pincode : '' };
}

async function checkDate(db, s, date, needLoads) {
  if (!isYmd(date)) throw new Error('Please choose a date.');
  const first = addDays(istToday(), Number(s.lead_days || 1));
  const last = addDays(istToday(), Number(s.max_days_ahead || 45));
  if (date < first) throw new Error('We only take pre-orders. Please choose a later date.');
  if (date > last) throw new Error('That date is too far ahead. Please choose an earlier date.');
  const [day] = await capacity(db, s, date, 1);
  if (day.closed) throw new Error('We are closed on that date. Please choose another.');
  if (needLoads > day.left + 1e-9) throw new Error('That date is fully booked for this order. Please choose another date.');
}

async function newOrderId(db) {
  for (let i = 0; i < 5; i++) {
    const id = 'DC-' + randStr(5);
    const row = await db.prepare('SELECT id FROM orders WHERE id = ?').bind(id).first();
    if (!row) return id;
  }
  throw new Error('Could not create an order number. Please try again.');
}

const fmtDate = (ymd) => new Date(ymd + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

// ---------- router ----------
export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  const method = request.method;
  const db = env.DB;
  if (!db) return bad('Database not configured', 500);

  try {
    await ensureDb(db);
    const body = ['POST', 'PUT', 'PATCH'].includes(method) && (request.headers.get('content-type') || '').includes('application/json') ? await request.json().catch(() => ({})) : {};
    let m;

    // ---- public ----
    if (method === 'GET' && path === '/menu') {
      const [items, s, gallery] = await Promise.all([getItems(db), getSettings(db), getGallery(db)]);
      return json({
        categories: CATEGORIES,
        items,
        gallery,
        gallery_tags: GALLERY_TAGS,
        config: {
          orders_delivered: await ordersDelivered(db, s),
          whatsapp_number: s.whatsapp_number,
          lead_days: Number(s.lead_days || 1),
          max_days_ahead: Number(s.max_days_ahead || 45),
          notice: s.notice || '',
          today: istToday(),
          upi_ready: !!(s.upi_id || s.upi_qr),
        },
      });
    }

    if (method === 'GET' && path === '/availability') {
      const s = await getSettings(db);
      const from = addDays(istToday(), Number(s.lead_days || 1));
      const days = Math.min(60, Math.max(1, Number(s.max_days_ahead || 45) - Number(s.lead_days || 1) + 1));
      return json({ days: await capacity(db, s, from, days) });
    }

    if (method === 'GET' && (m = path.match(/^\/img\/([A-Za-z0-9_-]+)$/))) {
      const row = await db.prepare('SELECT mime, data FROM photos WHERE id = ?').bind(m[1]).first();
      if (!row) return new Response('Not found', { status: 404 });
      return new Response(new Uint8Array(row.data), { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    if (method === 'POST' && path === '/orders') {
      if (body.website) return bad('Bad request'); // honeypot
      const [items, s] = await Promise.all([getItems(db), getSettings(db)]);
      const priced = priceCart(body.items, items);
      const f = validateFulfilment(body);
      await checkDate(db, s, body.delivery_date, priced.loads);
      const id = await newOrderId(db);
      const token = randStr(24, 'abcdefghijkmnpqrstuvwxyz23456789');
      const t = nowIso();
      await db
        .prepare(
          `INSERT INTO orders (id, token, kind, status, created_at, updated_at, delivery_date, fulfilment, name, phone, address, pincode, notes, items, subtotal, oven_loads, custom, payment_ref, history)
           VALUES (?, ?, 'menu', 'awaiting_payment', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', ?)`
        )
        .bind(id, token, t, t, body.delivery_date, f.fulfilment, f.name, f.phone, f.address, f.pincode, clean(body.notes, 500), JSON.stringify(priced.lines), priced.subtotal, priced.loads, JSON.stringify([{ at: t, status: 'awaiting_payment' }]))
        .run();
      context.waitUntil(
        notifyMom(env, {
          title: `New order ${id} · ${rupees(priced.subtotal)}`,
          body: `${f.name} · ${f.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on ${fmtDate(body.delivery_date)} · ${priced.lines.map((l) => `${l.qty}× ${l.name}${l.label ? ' ' + l.label : ''}`).join(', ')}`,
          url: `/admin/orders/${id}`,
        }, url.origin)
      );
      return json({ id, token });
    }

    if (method === 'POST' && path === '/custom') {
      if (body.website) return bad('Bad request');
      const s = await getSettings(db);
      const f = validateFulfilment(body);
      const date = body.delivery_date;
      if (!isYmd(date) || date < addDays(istToday(), Number(s.lead_days || 1))) throw new Error('Please choose a date from tomorrow onwards.');
      const custom = {
        occasion: clean(body.occasion, 80),
        size: clean(body.size, 80),
        flavour: clean(body.flavour, 120),
        diet: clean(body.diet, 120),
        message: clean(body.message, 120),
        details: clean(body.details, 1000),
        like: clean(body.like, 120),
        like_img: /^\/(img|api\/img)\/[A-Za-z0-9._-]+$/.test(String(body.like_img || '')) ? body.like_img : '',
      };
      if (!custom.details && !custom.occasion) throw new Error('Tell us a little about the cake you want.');
      const id = await newOrderId(db);
      const token = randStr(24, 'abcdefghijkmnpqrstuvwxyz23456789');
      const t = nowIso();
      await db
        .prepare(
          `INSERT INTO orders (id, token, kind, status, created_at, updated_at, delivery_date, fulfilment, name, phone, address, pincode, notes, items, subtotal, oven_loads, custom, payment_ref, history)
           VALUES (?, ?, 'custom', 'enquiry', ?, ?, ?, ?, ?, ?, ?, ?, '', '[]', 0, 0, ?, '', ?)`
        )
        .bind(id, token, t, t, date, f.fulfilment, f.name, f.phone, f.address, f.pincode, JSON.stringify(custom), JSON.stringify([{ at: t, status: 'enquiry' }]))
        .run();
      context.waitUntil(
        notifyMom(env, {
          title: `Custom cake request ${id}`,
          body: `${f.name} · ${custom.occasion || 'Cake'} for ${fmtDate(date)} · ${custom.size || ''}`.trim(),
          url: `/admin/orders/${id}`,
        }, url.origin)
      );
      return json({ id, token });
    }

    if ((m = path.match(/^\/orders\/(DC-[A-Z0-9]{5})(\/claim)?$/))) {
      const t = url.searchParams.get('t') || body.t || '';
      const o = parseOrder(await db.prepare('SELECT * FROM orders WHERE id = ?').bind(m[1]).first());
      if (!o || !safeEqual(o.token, t)) return bad('Order not found', 404);
      const s = await getSettings(db);
      if (method === 'GET' && !m[2]) return json({ order: publicOrder(o, s) });
      if (method === 'POST' && m[2]) {
        if (o.status !== 'awaiting_payment') return json({ order: publicOrder(o, s) });
        const ref = clean(body.ref, 40);
        const at = nowIso();
        o.history.push({ at, status: 'payment_claimed' });
        await db.prepare(`UPDATE orders SET status = 'payment_claimed', payment_ref = ?, updated_at = ?, history = ? WHERE id = ?`).bind(ref, at, JSON.stringify(o.history), o.id).run();
        context.waitUntil(
          notifyMom(env, {
            title: `Payment to check · ${o.id}`,
            body: `${o.name} says they paid ${rupees(o.subtotal)}${ref ? ' (ref ' + ref + ')' : ''}. Check your UPI app, then mark it paid.`,
            url: `/admin/orders/${o.id}`,
          }, url.origin)
        );
        o.status = 'payment_claimed';
        o.payment_ref = ref;
        return json({ order: publicOrder(o, s) });
      }
    }

    // Orders as a calendar Manju can subscribe to in Google Calendar: /api/calendar/<secret key>.ics
    if (method === 'GET' && (m = path.match(/^\/calendar\/([a-z0-9]{24})\.ics$/))) {
      const s = await getSettings(db);
      if (!s.ics_key || !safeEqual(m[1], s.ics_key)) return new Response('Not found', { status: 404 });
      const { results } = await db
        .prepare(`SELECT * FROM orders WHERE status != 'cancelled' AND delivery_date BETWEEN ? AND ? ORDER BY delivery_date`)
        .bind(addDays(istToday(), -30), addDays(istToday(), 120))
        .all();
      return new Response(ordersToIcs(results.map(parseOrder), url.origin), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' } });
    }

    if (method === 'GET' && path === '/push/key') {
      return json({ publicKey: (await vapidKeys(db)).publicKey });
    }

    // ---- admin ----
    if (method === 'POST' && path === '/admin/login') {
      await new Promise((r) => setTimeout(r, 400)); // slow down guessing
      const s = await getSettings(db);
      if (!adminSecret(s, env)) return bad('The owner password is not set up yet. Use the setup link Jannet sent.', 503);
      const now = Date.now();
      const windowStart = Number(s.login_window || 0);
      const fresh = now - windowStart > 15 * 60 * 1000;
      const fails = fresh ? 0 : Number(s.login_fails || 0);
      if (fails >= 20) return bad('Too many wrong tries. Please wait 15 minutes and try again.', 429);
      const put = (k, v) => putSetting(db, k, v);
      const pw = String(body.password || '');
      let ok;
      if (s.admin_pw) {
        const st = JSON.parse(s.admin_pw);
        ok = safeEqual((await pbkdf2(pw, st.salt)).hash, st.hash);
      } else ok = safeEqual(pw, env.ADMIN_PASSWORD);
      if (!ok) {
        await db.batch([put('login_fails', fails + 1), put('login_window', fresh ? now : windowStart)]);
        return bad('Wrong password', 401);
      }
      if (fails) await db.batch([put('login_fails', 0)]);
      return json({ ok: true }, 200, { 'set-cookie': await sessionCookie(adminSecret(s, env), url.protocol === 'https:') });
    }

    // One-time setup link: /admin/setup?code=…  (made by scripts/setup-link.mjs, valid 48 hours, works once)
    if (path === '/admin/claim') {
      const s = await getSettings(db);
      const valid = async (code) => !!s.admin_claim && Number(s.admin_claim_exp || 0) > Date.now() && safeEqual(await sha256(String(code || '')), s.admin_claim);
      if (method === 'GET') return json({ valid: await valid(url.searchParams.get('code')) });
      if (method === 'POST') {
        await new Promise((r) => setTimeout(r, 400));
        if (!(await valid(body.code))) return bad('This setup link has expired or was already used. Ask Jannet for a new one.', 410);
        checkNewPassword(body.password);
        const st = await pbkdf2(body.password);
        await db.batch([putSetting(db, 'admin_pw', JSON.stringify(st)), db.prepare("DELETE FROM settings WHERE key IN ('admin_claim', 'admin_claim_exp', 'login_fails', 'login_window')")]);
        return json({ ok: true }, 200, { 'set-cookie': await sessionCookie('pw:' + st.hash, url.protocol === 'https:') });
      }
    }
    if (method === 'POST' && path === '/admin/logout') {
      return json({ ok: true }, 200, { 'set-cookie': 'dc_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
    }
    if (path.startsWith('/admin/')) {
      if (!(await isAdmin(request, env, await getSettings(db)))) return bad('Please log in', 401);

      if (method === 'PUT' && path === '/admin/password') {
        checkNewPassword(body.password);
        const st = await pbkdf2(body.password);
        await putSetting(db, 'admin_pw', JSON.stringify(st)).run();
        return json({ ok: true }, 200, { 'set-cookie': await sessionCookie('pw:' + st.hash, url.protocol === 'https:') });
      }

      if (method === 'GET' && path === '/admin/me') return json({ ok: true });

      if (method === 'GET' && path === '/admin/stats') {
        const today = istToday();
        const monday = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7));
        const q = (sql, ...b) => db.prepare(sql).bind(...b).first();
        const [check, open, dueToday, week, month, delivered] = await Promise.all([
          q("SELECT COUNT(*) AS n FROM orders WHERE status IN ('payment_claimed','enquiry')"),
          q("SELECT COUNT(*) AS n FROM orders WHERE status IN ('enquiry','awaiting_payment','payment_claimed','paid','baking','sent')"),
          q("SELECT COUNT(*) AS n FROM orders WHERE delivery_date = ? AND status NOT IN ('cancelled','enquiry')", today),
          q("SELECT COUNT(*) AS n FROM orders WHERE delivery_date BETWEEN ? AND ? AND status NOT IN ('cancelled','enquiry')", monday, addDays(monday, 6)),
          q("SELECT COUNT(*) AS n, COALESCE(SUM(subtotal), 0) AS total FROM orders WHERE substr(delivery_date, 1, 7) = ? AND status IN ('paid','baking','sent','delivered')", today.slice(0, 7)),
          q("SELECT COUNT(*) AS n FROM orders WHERE status = 'delivered'"),
        ]);
        return json({ to_check: check.n, open: open.n, today: dueToday.n, this_week: week.n, month_orders: month.n, month_total: month.total, delivered: delivered.n });
      }

      if (path === '/admin/gallery' && method === 'GET') return json({ gallery: await getGallery(db), tags: GALLERY_TAGS });
      if (path === '/admin/gallery' && method === 'POST') {
        const type = request.headers.get('content-type') || '';
        if (!/^image\/(jpeg|webp|png)$/.test(type)) return bad('Send a JPEG, WebP or PNG image');
        const buf = await request.arrayBuffer();
        if (buf.byteLength > 900 * 1024) return bad('Photo is too large (max 900 KB after resizing)');
        const caption = clean(url.searchParams.get('caption') || '', 120);
        const tag = GALLERY_TAGS.includes(url.searchParams.get('tag')) ? url.searchParams.get('tag') : 'Other';
        const top = await db.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM gallery').first();
        const id = 'g' + randStr(8, 'abcdefghijkmnpqrstuvwxyz23456789');
        const pid = 'gal-' + randStr(8, 'abcdefghijkmnpqrstuvwxyz23456789');
        const t = nowIso();
        await db.batch([
          db.prepare('INSERT INTO photos (id, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(pid, type, buf, t),
          db.prepare('INSERT INTO gallery (id, src, photo_id, caption, tag, sort, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?)').bind(id, pid, caption, tag, top.s + 1, t),
        ]);
        return json({ id });
      }
      if ((m = path.match(/^\/admin\/gallery\/(g[a-z0-9]+)$/))) {
        const row = await db.prepare('SELECT * FROM gallery WHERE id = ?').bind(m[1]).first();
        if (!row) return bad('Photo not found', 404);
        if (method === 'PUT') {
          const top = body.top ? (await db.prepare('SELECT COALESCE(MAX(sort), 0) AS s FROM gallery').first()).s + 1 : row.sort;
          await db
            .prepare('UPDATE gallery SET caption = ?, tag = ?, sort = ? WHERE id = ?')
            .bind(body.caption !== undefined ? clean(body.caption, 120) : row.caption, GALLERY_TAGS.includes(body.tag) ? body.tag : row.tag, top, row.id)
            .run();
          return json({ ok: true });
        }
        if (method === 'DELETE') {
          await db.batch([db.prepare('DELETE FROM gallery WHERE id = ?').bind(row.id), ...(row.photo_id ? [db.prepare('DELETE FROM photos WHERE id = ?').bind(row.photo_id)] : [])]);
          return json({ ok: true });
        }
      }

      if (method === 'GET' && path === '/admin/calendar') {
        const month = /^\d{4}-\d{2}$/.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : istToday().slice(0, 7);
        const from = month + '-01';
        const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
        const to = addDays(from, days - 1);
        const s = await getSettings(db);
        const [cap, rows, google] = await Promise.all([
          capacity(db, s, from, days),
          db.prepare(`SELECT * FROM orders WHERE delivery_date BETWEEN ? AND ? AND status != 'cancelled' ORDER BY delivery_date, created_at`).bind(from, to).all(),
          googleEvents(s, from, to),
        ]);
        return json({ month, today: istToday(), capacity: cap, orders: rows.results.map(parseOrder), google });
      }

      if (method === 'GET' && path === '/admin/orders') {
        const view = url.searchParams.get('view') || 'open';
        let q;
        if (view === 'open') q = db.prepare(`SELECT * FROM orders WHERE status IN ('enquiry','awaiting_payment','payment_claimed','paid','baking','sent') ORDER BY delivery_date, created_at`);
        else if (view === 'done') q = db.prepare(`SELECT * FROM orders WHERE status IN ('delivered','cancelled') ORDER BY delivery_date DESC, created_at DESC LIMIT 200`);
        else q = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 300`);
        const { results } = await q.all();
        return json({ orders: results.map(parseOrder) });
      }

      if ((m = path.match(/^\/admin\/orders\/(DC-[A-Z0-9]{5})(?:\/(status|quote|note))?$/))) {
        const o = parseOrder(await db.prepare('SELECT * FROM orders WHERE id = ?').bind(m[1]).first());
        if (!o) return bad('Order not found', 404);
        if (method === 'GET' && !m[2]) return json({ order: o });
        const at = nowIso();
        if (method === 'POST' && m[2] === 'status') {
          if (!STATUSES.includes(body.status)) return bad('Unknown status');
          o.history.push({ at, status: body.status });
          await db.prepare('UPDATE orders SET status = ?, updated_at = ?, history = ? WHERE id = ?').bind(body.status, at, JSON.stringify(o.history), o.id).run();
          return json({ order: { ...o, status: body.status, updated_at: at } });
        }
        if (method === 'POST' && m[2] === 'quote') {
          const amount = Math.round(Number(body.amount));
          const loads = Math.max(0, Number(body.oven_loads) || 0);
          if (!(amount > 0)) return bad('Enter the price in rupees');
          const label = clean(body.label, 120) || 'Custom cake';
          const items = [{ itemId: 'custom', variantId: 'custom', name: label, label: '', price: amount, qty: 1, total: amount }];
          const status = o.status === 'enquiry' ? 'awaiting_payment' : o.status;
          o.history.push({ at, status, note: `Price set to ${rupees(amount)}` });
          await db
            .prepare('UPDATE orders SET items = ?, subtotal = ?, oven_loads = ?, status = ?, updated_at = ?, history = ? WHERE id = ?')
            .bind(JSON.stringify(items), amount, loads, status, at, JSON.stringify(o.history), o.id)
            .run();
          return json({ order: { ...o, items, subtotal: amount, oven_loads: loads, status } });
        }
        if (method === 'POST' && m[2] === 'note') {
          await db.prepare('UPDATE orders SET notes = ?, updated_at = ? WHERE id = ?').bind(clean(body.notes, 500), at, o.id).run();
          return json({ ok: true });
        }
      }

      if (method === 'GET' && path === '/admin/bake') {
        const from = isYmd(url.searchParams.get('from')) ? url.searchParams.get('from') : istToday();
        const days = Math.min(31, Number(url.searchParams.get('days')) || 14);
        const s = await getSettings(db);
        const cap = await capacity(db, s, from, days);
        const { results } = await db
          .prepare(`SELECT * FROM orders WHERE delivery_date BETWEEN ? AND ? AND status NOT IN ('cancelled','enquiry') ORDER BY delivery_date`)
          .bind(from, addDays(from, days - 1))
          .all();
        return json({ capacity: cap, orders: results.map(parseOrder) });
      }

      if (method === 'PUT' && (m = path.match(/^\/admin\/days\/(\d{4}-\d{2}-\d{2})$/))) {
        const loads = body.loads === null || body.loads === '' || body.loads === undefined ? null : Math.max(0, Number(body.loads));
        await db
          .prepare('INSERT INTO days (date, loads, closed) VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET loads = excluded.loads, closed = excluded.closed')
          .bind(m[1], loads, body.closed ? 1 : 0)
          .run();
        return json({ ok: true });
      }

      if (method === 'GET' && path === '/admin/items') return json({ items: await getItems(db), categories: CATEGORIES });

      if ((m = path.match(/^\/admin\/items\/([a-z0-9-]+)(\/photo)?$/))) {
        const existing = await db.prepare('SELECT * FROM items WHERE id = ?').bind(m[1]).first();
        if (method === 'PUT' && !m[2]) {
          const it = {
            id: m[1],
            category: CATEGORIES.some((c) => c.id === body.category) ? body.category : existing?.category || 'sweet',
            name: clean(body.name, 100) || existing?.name,
            description: clean(body.description, 600),
            note: clean(body.note, 200),
            diet: ['veg', 'nonveg', 'egg', ''].includes(body.diet) ? body.diet : '',
            tags: Array.isArray(body.tags) ? body.tags.map((t) => clean(t, 30)).filter(Boolean).slice(0, 8) : [],
            available: !!body.available,
            featured: !!body.featured,
            sort: Number.isFinite(Number(body.sort)) ? Number(body.sort) : existing?.sort ?? 999,
            photo_id: existing?.photo_id || null,
            image: existing?.image || null,
            image_note: existing?.image_note || '',
            variants: (Array.isArray(body.variants) ? body.variants : []).slice(0, 8).map((v, i) => ({
              id: clean(v.id, 30) || 'v' + i,
              label: clean(v.label, 30),
              price: v.price === null || v.price === '' || v.price === undefined ? null : Math.max(0, Math.round(Number(v.price))),
              perLoad: Math.max(0, Number(v.perLoad) || 0),
            })),
          };
          if (!it.name) return bad('Name is required');
          if (!it.variants.length) return bad('Add at least one size/price');
          await upsertItemStmt(db, it).run();
          return json({ item: it });
        }
        if (method === 'POST' && m[2]) {
          if (!existing) return bad('Item not found', 404);
          const type = request.headers.get('content-type') || '';
          if (!/^image\/(jpeg|webp|png)$/.test(type)) return bad('Send a JPEG, WebP or PNG image');
          const buf = await request.arrayBuffer();
          if (buf.byteLength > 900 * 1024) return bad('Photo is too large (max 900 KB after resizing)');
          const pid = m[1] + '-' + randStr(6, 'abcdefghijkmnpqrstuvwxyz23456789');
          await db.batch([
            db.prepare('INSERT INTO photos (id, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(pid, type, buf, nowIso()),
            db.prepare('UPDATE items SET photo_id = ? WHERE id = ?').bind(pid, m[1]),
            ...(existing.photo_id ? [db.prepare('DELETE FROM photos WHERE id = ?').bind(existing.photo_id)] : []),
          ]);
          return json({ photo_id: pid });
        }
        if (method === 'DELETE' && !m[2]) {
          await db.batch([db.prepare('DELETE FROM items WHERE id = ?').bind(m[1]), ...(existing?.photo_id ? [db.prepare('DELETE FROM photos WHERE id = ?').bind(existing.photo_id)] : [])]);
          return json({ ok: true });
        }
      }

      if (path === '/admin/settings') {
        const editable = ['upi_id', 'upi_name', 'upi_qr', 'whatsapp_number', 'lead_days', 'loads_per_day', 'max_days_ahead', 'notice', 'callmebot_phone', 'callmebot_key', 'orders_before_site', 'gcal_ics_url'];
        if (method === 'GET') {
          const s = await getSettings(db);
          const { n } = await db.prepare('SELECT COUNT(*) AS n FROM push_subs').first();
          let key = s.ics_key;
          if (!key) {
            key = randStr(24, 'abcdefghijkmnpqrstuvwxyz23456789');
            await putSetting(db, 'ics_key', key).run();
          }
          return json({ settings: Object.fromEntries(editable.map((k) => [k, s[k] ?? ''])), push_devices: n, orders_calendar_url: `${url.origin}/api/calendar/${key}.ics` });
        }
        if (method === 'PUT') {
          // upi_qr = the text inside the shop's own Google Pay QR (upi://pay?pa=…&mc=…). Payments then go to the shop account.
          if (body.upi_qr && !/^upi:\/\/pay\?(.*&)?pa=/i.test(String(body.upi_qr).trim())) return bad("That doesn't look like UPI QR text. It should start with upi://pay?");
          if (body.gcal_ics_url && !/^https:\/\/\S+$/i.test(String(body.gcal_ics_url).trim())) return bad("Paste the calendar's secret address. It starts with https://");
          if (body.orders_before_site !== undefined && !/^\d{0,6}$/.test(String(body.orders_before_site).trim())) return bad('Orders before the website should be a number.');
          const stmts = editable.filter((k) => k in body).map((k) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, clean(String(body[k] ?? ''), 300)));
          if (stmts.length) await db.batch(stmts);
          return json({ ok: true });
        }
      }

      if (method === 'POST' && path === '/admin/push/subscribe') {
        const sub = body.subscription;
        if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://') || !sub.keys?.p256dh || !sub.keys?.auth) return bad('Bad subscription');
        await db
          .prepare('INSERT INTO push_subs (endpoint, sub, created_at) VALUES (?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET sub = excluded.sub')
          .bind(sub.endpoint, JSON.stringify({ endpoint: sub.endpoint, expirationTime: null, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }), nowIso())
          .run();
        return json({ ok: true });
      }
      if (method === 'POST' && path === '/admin/push/test') {
        await notifyMom(env, { title: 'Test alert from Divine Confections', body: 'Order alerts are working on this phone.', url: '/admin/orders' }, url.origin);
        return json({ ok: true });
      }
    }

    return bad('Not found', 404);
  } catch (e) {
    const msg = e && e.message ? e.message : 'Something went wrong';
    const isUser = !/D1_|SQLITE|TypeError|ReferenceError/.test(msg);
    if (!isUser) console.log('error', msg);
    return bad(isUser ? msg : 'Something went wrong. Please try again.', isUser ? 400 : 500);
  }
}
