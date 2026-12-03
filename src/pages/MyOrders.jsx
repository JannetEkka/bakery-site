import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS_LABEL, STATUS_PILL, api, fmtDate, myOrders, rupees } from '../lib.jsx';
import { Art } from '../components/ui.jsx';

export default function MyOrders() {
  const [list, setList] = useState(null);
  useEffect(() => {
    const saved = myOrders.list();
    Promise.all(
      saved.map((s) =>
        api(`/orders/${s.id}?t=${encodeURIComponent(s.token)}`)
          .then((d) => ({ ...s, order: d.order }))
          .catch(() => null)
      )
    ).then((r) => setList(r.filter(Boolean)));
  }, []);

  return (
    <div className="wrap page" style={{ maxWidth: 640 }}>
      <h1>My orders</h1>
      <p className="muted">Orders placed from this phone.</p>
      {list === null ? (
        <div className="skeleton" style={{ height: 160 }} />
      ) : !list.length ? (
        <div className="empty">
          <div style={{ width: 120, height: 120, margin: '0 auto 14px', borderRadius: '50%', overflow: 'hidden' }}><Art category="loaves" /></div>
          <p>No orders yet.</p>
          <Link className="btn" to="/menu">Start an order</Link>
        </div>
      ) : (
        <div className="stack">
          {list.map(({ id, token, order: o }) => (
            <Link key={id} to={`/order/${id}?t=${token}`} className={'order-card s-' + o.status}>
              <div className="spread">
                <b className="who">{id}</b>
                <span className={'pill ' + STATUS_PILL[o.status]}>{STATUS_LABEL[o.status]}</span>
              </div>
              <div className="small muted" style={{ marginTop: 4 }}>
                {o.kind === 'custom' ? 'Custom cake' : o.items.map((l) => `${l.qty}× ${l.name}`).join(', ')}
              </div>
              <div className="spread small" style={{ marginTop: 6 }}>
                <span>{o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} · {fmtDate(o.delivery_date)}</span>
                <b>{o.subtotal ? rupees(o.subtotal) : 'Price on WhatsApp'}</b>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
