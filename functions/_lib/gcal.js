// Calendar files (.ics): read Manju's Google Calendar, and publish orders as a calendar she can subscribe to.
import ICAL from 'ical.js';

const IST_MS = 5.5 * 3600 * 1000;
const ymdIST = (date) => new Date(date.getTime() + IST_MS).toISOString().slice(0, 10);
const timeIST = (date) => new Date(date.getTime() + IST_MS).toISOString().slice(11, 16);
const addDays = (ymd, n) => {
  const d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Events from an .ics text that touch [fromYmd, toYmd] (dates in India time), repeating events expanded.
// Returns [{ date, time, end_time, all_day, title, location }], sorted.
export function eventsFromIcs(text, fromYmd, toYmd, { max = 400 } = {}) {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const tz of root.getAllSubcomponents('vtimezone')) {
    try {
      ICAL.TimezoneService.register(tz);
    } catch (_) {}
  }
  const rangeStart = ICAL.Time.fromDateTimeString(fromYmd + 'T00:00:00Z').toUnixTime() - IST_MS / 1000;
  const rangeEnd = ICAL.Time.fromDateTimeString(addDays(toYmd, 1) + 'T00:00:00Z').toUnixTime() - IST_MS / 1000;

  const base = new Map();
  const exceptions = [];
  for (const ve of root.getAllSubcomponents('vevent')) {
    if (ve.getFirstPropertyValue('status') === 'CANCELLED') continue;
    const ev = new ICAL.Event(ve);
    if (ev.isRecurrenceException()) exceptions.push(ev);
    else base.set(ev.uid, ev);
  }
  for (const ex of exceptions) {
    const b = base.get(ex.uid);
    if (b) b.relateException(ex);
  }

  const out = [];
  const push = (item, start, end) => {
    const title = (item.summary || '(No title)').trim();
    const location = (item.location || '').trim();
    if (start.isDate) {
      // all-day: show on each day it covers (end is exclusive)
      let d = start.toString().slice(0, 10);
      const last = end && end.isDate ? addDays(end.toString().slice(0, 10), -1) : d;
      for (let i = 0; i < 31 && d <= last; i++, d = addDays(d, 1)) {
        if (d >= fromYmd && d <= toYmd) out.push({ date: d, time: '', end_time: '', all_day: true, title, location });
      }
      return;
    }
    const s = start.toJSDate();
    const e = end ? end.toJSDate() : s;
    const d = ymdIST(s);
    if (d >= fromYmd && d <= toYmd) out.push({ date: d, time: timeIST(s), end_time: timeIST(e), all_day: false, title, location });
  };
  const unix = (t) => (t.isDate ? ICAL.Time.fromDateTimeString(t.toString().slice(0, 10) + 'T00:00:00Z').toUnixTime() - IST_MS / 1000 : t.toUnixTime());

  for (const ev of base.values()) {
    if (out.length >= max) break;
    if (ev.isRecurring()) {
      const it = ev.iterator();
      for (let n = 0, next; n < 3000 && (next = it.next()); n++) {
        if (unix(next) >= rangeEnd) break;
        const det = ev.getOccurrenceDetails(next);
        if (unix(det.endDate || det.startDate) <= rangeStart && !(det.startDate.isDate && unix(det.startDate) >= rangeStart)) continue;
        push(det.item, det.startDate, det.endDate);
        if (out.length >= max) break;
      }
    } else {
      const s = ev.startDate;
      const e = ev.endDate || s;
      if (!s || unix(s) >= rangeEnd || (unix(e) <= rangeStart && unix(s) < rangeStart)) continue;
      push(ev, s, e);
    }
  }
  return out.sort((a, b) => (a.date + (a.all_day ? '0' : '1') + a.time).localeCompare(b.date + (b.all_day ? '0' : '1') + b.time));
}

// ---- orders → a calendar Manju can subscribe to in Google Calendar ----
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  // lines longer than 75 bytes are folded (RFC 5545)
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let cur = '';
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = ch;
    } else cur += ch;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}
const STATUS_WORD = {
  enquiry: 'needs price',
  awaiting_payment: 'unpaid',
  payment_claimed: 'check payment',
  paid: 'paid',
  baking: 'baking',
  sent: 'sent',
  delivered: 'delivered',
};

export function ordersToIcs(orders, origin) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Divine Confections//Orders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Divine Confections orders', 'X-WR-TIMEZONE:Asia/Kolkata', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const o of orders) {
    const d = o.delivery_date.replace(/-/g, '');
    const next = addDays(o.delivery_date, 1).replace(/-/g, '');
    const what = o.kind === 'custom' ? `Custom: ${[o.custom?.occasion, o.custom?.size].filter(Boolean).join(', ')}` : o.items.map((l) => `${l.qty}x ${l.name}${l.label ? ' ' + l.label : ''}`).join(', ');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${o.id}@divine-confections`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`,
      `DTEND;VALUE=DATE:${next}`,
      fold(`SUMMARY:${esc(`${o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}: ${o.name.split(' ')[0]} (${STATUS_WORD[o.status] || o.status})`)}`),
      fold(`DESCRIPTION:${esc(`${o.id}\n${what}\n${o.subtotal ? '₹' + o.subtotal : 'price not set'}\n${origin}/admin/orders/${o.id}`)}`),
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
