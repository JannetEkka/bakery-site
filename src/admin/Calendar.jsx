import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDate } from '../lib.jsx';
import { Icon } from '../components/ui.jsx';
import { OrderCard } from './Orders.jsx';
import { useAdminFetch } from './af.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const shiftMonth = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthName = (ym) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Month view of orders (by delivery date), oven loads per day, and Manju's Google Calendar events.
export default function Calendar() {
  const af = useAdminFetch();
  const [data, setData] = useState(null);
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState(null);

  const load = useCallback((month) => {
    af('/admin/calendar' + (month ? `?month=${month}` : ''))
      .then((d) => {
        setData(d);
        setErr(null);
        setSel((s) => (s && s.startsWith(d.month) ? s : d.today.startsWith(d.month) ? d.today : d.month + '-01'));
      })
      .catch((e) => setErr(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    load(null);
  }, [load]);

  async function saveDay(date, patch) {
    const day = data.capacity.find((d) => d.date === date);
    try {
      await af(`/admin/days/${date}`, { method: 'PUT', body: { loads: patch.loads ?? day.loads, closed: patch.closed ?? day.closed } });
      load(data.month);
    } catch (e) {
      setErr(e.message);
    }
  }

  if (!data) return <div className="wrap page">{err ? <p className="error">{err}</p> : <div className="skeleton" style={{ height: 420 }} />}</div>;

  const first = new Date(data.month + '-01T00:00:00Z');
  const blanks = (first.getUTCDay() + 6) % 7; // Monday first
  const byDate = (list) => list.reduce((acc, x) => ((acc[x.date || x.delivery_date] ||= []).push(x), acc), {});
  const ordersOn = byDate(data.orders);
  const eventsOn = byDate(data.google.events || []);
  const day = data.capacity.find((d) => d.date === sel) || data.capacity[0];
  const dayOrders = ordersOn[day.date] || [];
  const dayEvents = eventsOn[day.date] || [];
  const totals = {};
  dayOrders
    .filter((o) => o.status !== 'enquiry')
    .forEach((o) => o.items.forEach((l) => (totals[l.name + (l.label ? ` (${l.label})` : '')] = (totals[l.name + (l.label ? ` (${l.label})` : '')] || 0) + l.qty)));
  const past = day.date < data.today;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <h1 style={{ marginBottom: 4 }}>Calendar</h1>
      <p className="muted small">Orders by delivery date. Brown = orders, blue = your Google Calendar, the bar = how full the oven is.</p>
      {err && <p className="error">{err}</p>}

      <div className="cal-head">
        <button className="icon-btn" aria-label="Previous month" onClick={() => load(shiftMonth(data.month, -1))}><Icon.back /></button>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{monthName(data.month)}</h2>
        <button className="icon-btn" aria-label="Next month" onClick={() => load(shiftMonth(data.month, 1))} style={{ transform: 'scaleX(-1)' }}><Icon.back /></button>
      </div>

      <div className="cal" role="grid" aria-label={monthName(data.month)}>
        {DOW.map((d) => <div key={d} className="dow">{d}</div>)}
        {Array.from({ length: blanks }, (_, i) => <div key={'b' + i} className="day blank" aria-hidden="true" />)}
        {data.capacity.map((d) => {
          const o = (ordersOn[d.date] || []).length;
          const g = (eventsOn[d.date] || []).length;
          const pct = d.loads ? Math.min(100, (d.used / d.loads) * 100) : 100;
          const cls = ['day', d.date === data.today && 'today', d.date === day.date && 'sel', d.closed && 'closed', d.date < data.today && 'past'].filter(Boolean).join(' ');
          return (
            <button key={d.date} className={cls} onClick={() => setSel(d.date)} aria-label={`${fmtDate(d.date, { day: 'numeric', month: 'long' })}: ${o} orders, ${g} calendar events`}>
              <span className="n">{Number(d.date.slice(8))}</span>
              <span className="tags">
                {o > 0 && <span className="tag-o">{o}</span>}
                {g > 0 && <span className="tag-g">{g}</span>}
              </span>
              {d.used > 0 && <span className={'bar' + (d.used >= d.loads ? ' full' : '')}><i style={{ width: pct + '%' }} /></span>}
            </button>
          );
        })}
      </div>

      <section className="card section" style={{ marginTop: 16 }}>
        <div className="spread">
          <h3 style={{ margin: 0 }}>{fmtDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          {day.closed ? <span className="pill bad">Closed</span> : <span className="small muted">{day.used} / {day.loads} oven loads</span>}
        </div>
        <div className={'meter' + (day.used >= day.loads ? ' full' : '')} style={{ margin: '8px 0 12px' }}><i style={{ width: (day.loads ? Math.min(100, (day.used / day.loads) * 100) : 100) + '%' }} /></div>

        {Object.keys(totals).length > 0 && (
          <>
            <b style={{ color: 'var(--ink)' }}>To bake</b>
            <table className="table" style={{ marginBottom: 12 }}>
              <tbody>
                {Object.entries(totals).map(([k, n]) => (
                  <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}><b>{n}</b></td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <b style={{ color: 'var(--ink)' }}>Orders</b>
        {dayOrders.length ? (
          <div className="stack" style={{ margin: '8px 0 12px' }}>{dayOrders.map((o) => <OrderCard key={o.id} o={o} />)}</div>
        ) : (
          <p className="small muted" style={{ margin: '4px 0 12px' }}>No orders for this day.</p>
        )}

        <b style={{ color: 'var(--ink)' }}>Google Calendar</b>
        {!data.google.connected ? (
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            Not connected. <Link to="/admin/settings">Connect it in Settings</Link> to see Swiggy, events and calls here.
          </p>
        ) : data.google.error ? (
          <p className="small error" style={{ margin: '6px 0 0' }}>{data.google.error}</p>
        ) : dayEvents.length ? (
          <div style={{ marginTop: 4 }}>
            {dayEvents.map((e, i) => (
              <div className="gev" key={i}>
                <time>{e.all_day ? 'All day' : `${e.time}–${e.end_time}`}</time>
                <span>
                  {e.title}
                  {e.location && <span className="small muted"> · {e.location}</span>}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted" style={{ margin: '4px 0 0' }}>Nothing in your Google Calendar this day.</p>
        )}

        {!past && (
          <div className="row wrap-row" style={{ marginTop: 14 }}>
            <span className="small" style={{ fontWeight: 800 }}>Oven loads:</span>
            <button className="btn ghost small" onClick={() => saveDay(day.date, { loads: Math.max(0, day.loads - 1) })} aria-label="One less">−</button>
            <b>{day.loads}</b>
            <button className="btn ghost small" onClick={() => saveDay(day.date, { loads: day.loads + 1 })} aria-label="One more">+</button>
            <button className="btn ghost small" style={{ marginLeft: 'auto' }} onClick={() => saveDay(day.date, { closed: !day.closed })}>{day.closed ? 'Open this date' : 'Close this date'}</button>
          </div>
        )}
      </section>
    </div>
  );
}
