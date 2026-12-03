import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_LABEL, fmtDate } from '../lib.jsx';
import { useAdminFetch } from './af.js';

// Per day: oven loads used vs. allowed, what to bake in total, and the orders.
export default function Bake() {
  const af = useAdminFetch();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => {
    af('/admin/bake?days=21')
      .then(setData)
      .catch((e) => setErr(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [load]);

  async function saveDay(date, patch) {
    const day = data.capacity.find((d) => d.date === date);
    try {
      await af(`/admin/days/${date}`, { method: 'PUT', body: { loads: patch.loads ?? day.loads, closed: patch.closed ?? day.closed } });
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  if (err) return <div className="wrap page"><p className="error">{err}</p></div>;
  if (!data) return <div className="wrap page"><div className="skeleton" style={{ height: 300 }} /></div>;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <h1>Bake list</h1>
      <p className="muted">What to bake each day, and how full the oven is. Each date allows a number of oven loads (default 4). Close a date to stop new orders for it.</p>
      {data.capacity.map((d) => {
        const orders = data.orders.filter((o) => o.delivery_date === d.date);
        const totals = {};
        orders.forEach((o) =>
          o.items.forEach((l) => {
            const k = l.name + (l.label ? ` (${l.label})` : '');
            totals[k] = (totals[k] || 0) + l.qty;
          })
        );
        const pct = d.loads ? Math.min(100, (d.used / d.loads) * 100) : 100;
        return (
          <section key={d.date} className="card section" style={{ marginTop: 14, opacity: d.closed ? 0.7 : 1 }}>
            <div className="spread">
              <h3 style={{ margin: 0 }}>{fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
              {d.closed ? <span className="pill bad">Closed</span> : <span className="small muted">{d.used} / {d.loads} oven loads</span>}
            </div>
            <div className={'meter' + (d.used >= d.loads ? ' full' : '')} style={{ margin: '8px 0 10px' }}><i style={{ width: pct + '%' }} /></div>
            {Object.keys(totals).length ? (
              <table className="table">
                <tbody>
                  {Object.entries(totals).map(([k, n]) => (
                    <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}><b>{n}</b></td></tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>Nothing booked yet.</p>
            )}
            {orders.length > 0 && (
              <p className="small" style={{ margin: '8px 0 0' }}>
                {orders.map((o, i) => (
                  <span key={o.id}>
                    {i ? ' · ' : ''}
                    <Link to={`/admin/orders/${o.id}`}>{o.name}</Link> <span className="muted">({STATUS_LABEL[o.status]})</span>
                  </span>
                ))}
              </p>
            )}
            <div className="row wrap-row" style={{ marginTop: 10 }}>
              <span className="small" style={{ fontWeight: 800 }}>Oven loads:</span>
              <button className="btn ghost small" onClick={() => saveDay(d.date, { loads: Math.max(0, d.loads - 1) })} aria-label="One less">−</button>
              <b>{d.loads}</b>
              <button className="btn ghost small" onClick={() => saveDay(d.date, { loads: d.loads + 1 })} aria-label="One more">+</button>
              <button className="btn ghost small" style={{ marginLeft: 'auto' }} onClick={() => saveDay(d.date, { closed: !d.closed })}>{d.closed ? 'Open this date' : 'Close this date'}</button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
