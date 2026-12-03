// Unit test for the Google Calendar reader and the orders calendar feed. Run: node scripts/gcal.test.mjs
import assert from 'node:assert/strict';
import { eventsFromIcs, ordersToIcs } from '../functions/_lib/gcal.js';

const ics = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Google Inc//Google Calendar 70.9054//EN
BEGIN:VTIMEZONE
TZID:Asia/Kolkata
X-LIC-LOCATION:Asia/Kolkata
BEGIN:STANDARD
TZOFFSETFROM:+0530
TZOFFSETTO:+0530
TZNAME:GMT+5:30
DTSTART:19700101T000000
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:swiggy-call@google.com
DTSTART;TZID=Asia/Kolkata:20261210T150000
DTEND;TZID=Asia/Kolkata:20261210T153000
SUMMARY:Swiggy partner call
LOCATION:Google Meet
END:VEVENT
BEGIN:VEVENT
UID:workshop@google.com
DTSTART;VALUE=DATE:20261212
DTEND;VALUE=DATE:20261213
SUMMARY:Baking workshop
END:VEVENT
BEGIN:VEVENT
UID:utc@google.com
DTSTART:20261215T043000Z
DTEND:20261215T050000Z
SUMMARY:Flour delivery
END:VEVENT
BEGIN:VEVENT
UID:weekly@google.com
DTSTART;TZID=Asia/Kolkata:20261202T110000
DTEND;TZID=Asia/Kolkata:20261202T120000
RRULE:FREQ=WEEKLY;COUNT=6
EXDATE;TZID=Asia/Kolkata:20261216T110000
SUMMARY:Church choir
END:VEVENT
BEGIN:VEVENT
UID:weekly@google.com
RECURRENCE-ID;TZID=Asia/Kolkata:20261223T110000
DTSTART;TZID=Asia/Kolkata:20261223T123000
DTEND;TZID=Asia/Kolkata:20261223T133000
SUMMARY:Church choir (moved)
END:VEVENT
BEGIN:VEVENT
UID:xmas@google.com
DTSTART;VALUE=DATE:20261224
DTEND;VALUE=DATE:20261227
SUMMARY:Christmas at home
END:VEVENT
BEGIN:VEVENT
UID:nov@google.com
DTSTART;TZID=Asia/Kolkata:20261120T100000
DTEND;TZID=Asia/Kolkata:20261120T110000
SUMMARY:Old November event
END:VEVENT
BEGIN:VEVENT
UID:cancel@google.com
STATUS:CANCELLED
DTSTART;TZID=Asia/Kolkata:20261211T100000
DTEND;TZID=Asia/Kolkata:20261211T110000
SUMMARY:Cancelled thing
END:VEVENT
END:VCALENDAR`;

const ev = eventsFromIcs(ics, '2026-12-01', '2026-12-31');
const show = ev.map((e) => `${e.date} ${e.all_day ? 'all-day' : e.time + '-' + e.end_time} ${e.title}`);
console.log(show.join('\n'));
const has = (s) => assert.ok(show.includes(s), 'missing: ' + s);
has('2026-12-10 15:00-15:30 Swiggy partner call');
has('2026-12-12 all-day Baking workshop');
has('2026-12-15 10:00-10:30 Flour delivery'); // UTC 04:30 = 10:00 India time
has('2026-12-02 11:00-12:00 Church choir');
has('2026-12-09 11:00-12:00 Church choir');
assert.ok(!show.some((s) => s.startsWith('2026-12-16') && s.includes('choir')), 'EXDATE removed');
has('2026-12-23 12:30-13:30 Church choir (moved)');
has('2026-12-30 11:00-12:00 Church choir');
has('2026-12-24 all-day Christmas at home');
has('2026-12-26 all-day Christmas at home');
assert.ok(!show.some((s) => s.startsWith('2026-12-27')), 'multi-day end is exclusive');
assert.ok(!show.some((s) => s.includes('November') || s.includes('Cancelled')), 'out-of-range and cancelled left out');
assert.equal(ev.filter((e) => e.title.startsWith('Church choir')).length, 4, '6 weekly: 1 removed, 1 falls in January');

const out = ordersToIcs([{ id: 'DC-ABCDE', kind: 'menu', status: 'paid', delivery_date: '2026-12-20', fulfilment: 'delivery', name: 'Rina Das', items: [{ qty: 2, name: 'Classic Christmas Rum Cake', label: '500 g' }], subtotal: 2000, custom: null }], 'https://example.test');
assert.match(out, /DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221/);
assert.match(out, /SUMMARY:Delivery: Rina \(paid\)/);
assert.ok(out.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75), 'lines folded');
const back = eventsFromIcs(out, '2026-12-01', '2026-12-31');
assert.equal(back.length, 1);
assert.equal(back[0].title, 'Delivery: Rina (paid)');
console.log('gcal tests passed');
