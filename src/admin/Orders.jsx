import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_LABEL, STATUS_PILL, fmtDate, fmtDateTime, rupees } from '../lib.jsx';
import { useAdminFetch } from './af.js';

export function OrderCard({ o }) {
  return (
    <Link to={`/admin/orders/${o.id}`} className={'order-card s-' + o.status}>
      <div className="spread">
        <span className="who">{o.name}</span>
        <span className={'pill ' + STATUS_PILL[o.status]}>{STATUS_LABEL[o.status]}</span>
      </div>
      <div className="small muted" style={{ marginTop: 4 }}>
        {o.kind === 'custom' ? `Custom: ${[o.custom?.occasion, o.custom?.size, o.custom?.flavour].filter(Boolean).join(' · ')}` : o.items.map((l) => `${l.qty}× ${l.name}${l.label ? ' ' + l.label : ''}`).join(', ')}
      </div>
      <div className="spread small" style={{ marginTop: 6 }}>
        <span>
          {o.id} · {o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}
        </span>
        <b>{o.subtotal ? rupees(o.subtotal) : 'Needs price'}</b>
      </div>
    </Link>
  );
}

export default function Orders() {
  const af = useAdminFetch();
  const [view, setView] = useState('open');
  const [orders, setOrders] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => {
    af(`/admin/orders?view=${view}`)
      .then((d) => {
        setOrders(d.orders);
        setErr(null);
      })
      .catch((e) => setErr(e.message));
    af('/admin/stats').then(setStats).catch(() => {});
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setOrders(null);
    load();
    const t = setInterval(load, 30000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  const toCheck = (orders || []).filter((o) => ['payment_claimed', 'enquiry'].includes(o.status));
  const byDate = {};
  (orders || []).filter((o) => !toCheck.includes(o)).forEach((o) => (byDate[o.delivery_date] ||= []).push(o));

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Orders</h1>
        <button className="btn ghost small" onClick={load}>Refresh</button>
      </div>
      {stats && (
        <div className="stats">
          <div className={'stat' + (stats.to_check ? ' alert' : '')}><b>{stats.to_check}</b><span>Need you now</span></div>
          <div className="stat"><b>{stats.today}</b><span>Due today</span></div>
          <div className="stat"><b>{stats.this_week}</b><span>Due this week</span></div>
          <div className="stat"><b>{stats.month_orders}</b><span>Paid this month · {rupees(stats.month_total)}</span></div>
        </div>
      )}
      <div className="tabs" style={{ margin: '14px 0' }}>
        <button className={view === 'open' ? 'active' : ''} onClick={() => setView('open')}>Open</button>
        <button className={view === 'done' ? 'active' : ''} onClick={() => setView('done')}>Done &amp; cancelled</button>
      </div>
      {err && <p className="error">{err}</p>}
      {orders === null ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : !orders.length ? (
        <p className="empty muted">{view === 'open' ? 'No open orders right now.' : 'Nothing here yet.'}</p>
      ) : (
        <>
          {toCheck.length > 0 && (
            <section>
              <div className="day-head"><span>Needs you now</span><span className="small muted">{toCheck.length}</span></div>
              <div className="stack">{toCheck.map((o) => <OrderCard key={o.id} o={o} />)}</div>
            </section>
          )}
          {Object.keys(byDate).map((d) => (
            <section key={d}>
              <div className="day-head">
                <span>{fmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                <span className="small muted">{byDate[d].length} order{byDate[d].length > 1 ? 's' : ''}</span>
              </div>
              <div className="stack">{byDate[d].map((o) => <OrderCard key={o.id} o={o} />)}</div>
            </section>
          ))}
          <p className="small muted center" style={{ marginTop: 20 }}>Updates every 30 seconds. Last: {fmtDateTime(new Date().toISOString())}</p>
        </>
      )}
    </div>
  );
}
