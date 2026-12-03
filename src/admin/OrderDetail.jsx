import { Fragment, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { STATUS_LABEL, STATUS_PILL, fmtDate, fmtDateTime, rupees, waLink } from '../lib.jsx';
import { Icon } from '../components/ui.jsx';
import { useAdminFetch } from './af.js';

// What Mom's main button does at each step.
const NEXT = {
  awaiting_payment: { to: 'paid', label: 'Payment received → mark paid' },
  payment_claimed: { to: 'paid', label: 'Payment received → mark paid' },
  paid: { to: 'baking', label: 'Start baking' },
  baking: { to: 'sent', label: (o) => (o.fulfilment === 'pickup' ? 'Ready for pickup' : 'Sent for delivery') },
  sent: { to: 'delivered', label: 'Mark delivered' },
};

function customerMessage(o, link) {
  const first = o.name.split(' ')[0];
  switch (o.status) {
    case 'enquiry':
    case 'awaiting_payment':
      return o.subtotal
        ? `Hi ${first}, thank you for your order ${o.id} with Divine Confections! The total is ${rupees(o.subtotal)}. You can pay by UPI here: ${link}`
        : `Hi ${first}, thank you for your custom cake request ${o.id}! `;
    case 'payment_claimed':
    case 'paid':
      return `Hi ${first}, we've received your payment of ${rupees(o.subtotal)} for order ${o.id}. It's confirmed for ${fmtDate(o.delivery_date)}. Thank you! – Divine Confections`;
    case 'baking':
      return `Hi ${first}, your order ${o.id} is being baked today! – Divine Confections`;
    case 'sent':
      return o.fulfilment === 'pickup'
        ? `Hi ${first}, your order ${o.id} is ready for pickup. – Divine Confections`
        : `Hi ${first}, your order ${o.id} is on its way. Here is the Porter/Uber screenshot with the delivery fare:`;
    case 'delivered':
      return `Hi ${first}, hope you enjoyed your order! We'd love to see a photo. – Divine Confections`;
    default:
      return `Hi ${first}, about your order ${o.id} with Divine Confections: `;
  }
}

export default function OrderDetail() {
  const { id } = useParams();
  const af = useAdminFetch();
  const [o, setO] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState({ amount: '', label: '', oven_loads: '1' });

  useEffect(() => {
    af(`/admin/orders/${id}`)
      .then((d) => {
        setO(d.order);
        if (d.order.kind === 'custom') setQuote((q) => ({ ...q, label: d.order.items[0]?.name || `Custom ${d.order.custom?.occasion || ''} cake`.replace('  ', ' ') }));
      })
      .catch((e) => setErr(e.message));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function setStatus(status) {
    setBusy(true);
    setErr(null);
    try {
      const d = await af(`/admin/orders/${id}/status`, { method: 'POST', body: { status } });
      setO(d.order);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  if (err && !o) return <div className="wrap page"><p className="error">{err}</p><Link to="/admin/orders">← Orders</Link></div>;
  if (!o) return <div className="wrap page"><div className="skeleton" style={{ height: 400 }} /></div>;

  const link = `${location.origin}/pay/${o.id}?t=${o.token}`;
  const next = NEXT[o.status];
  const wa = waLink('91' + o.phone, customerMessage(o, link));
  const mapUrl = o.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address + ' ' + o.pincode)}` : null;

  return (
    <div className="wrap page" style={{ maxWidth: 720 }}>
      <Link to="/admin/orders" className="row" style={{ textDecoration: 'none', fontWeight: 800, marginBottom: 8 }}><Icon.back /> Orders</Link>
      <div className="spread">
        <h1 style={{ margin: 0 }}>{o.id}</h1>
        <span className={'pill ' + STATUS_PILL[o.status]}>{STATUS_LABEL[o.status]}</span>
      </div>
      <p className="muted" style={{ marginTop: 4 }}>
        {o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on <b style={{ color: 'var(--ink)' }}>{fmtDate(o.delivery_date, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
      </p>

      {o.status === 'payment_claimed' && (
        <div className="card flat" style={{ background: '#fff4e5', borderColor: '#f3d19c', marginBottom: 12 }}>
          <b>Customer says they paid {rupees(o.subtotal)}.</b>
          <div className="small">Check your UPI app{o.payment_ref ? <> for reference <b>{o.payment_ref}</b></> : ''}, then tap "mark paid".</div>
        </div>
      )}

      {/* main actions */}
      <section className="stack">
        {next && (
          <button className="btn block" disabled={busy} onClick={() => setStatus(next.to)}>
            {typeof next.label === 'function' ? next.label(o) : next.label}
          </button>
        )}
        <a className="btn wa block" href={wa} target="_blank" rel="noreferrer"><Icon.wa /> WhatsApp {o.name.split(' ')[0]}</a>
        <div className="admin-actions">
          <a className="btn ghost small" href={`tel:+91${o.phone}`}>Call</a>
          {mapUrl ? <a className="btn ghost small" href={mapUrl} target="_blank" rel="noreferrer">Open in Maps</a> : <span />}
        </div>
      </section>

      {o.kind === 'custom' && ['enquiry', 'awaiting_payment'].includes(o.status) && (
        <form
          className="card section stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              const d = await af(`/admin/orders/${id}/quote`, { method: 'POST', body: quote });
              setO(d.order);
            } catch (e2) {
              setErr(e2.message);
            }
            setBusy(false);
          }}
        >
          <h3 style={{ margin: 0 }}>{o.subtotal ? 'Change the price' : 'Set the price'}</h3>
          <label className="field"><span>Name on the bill</span><input className="input" value={quote.label} onChange={(e) => setQuote({ ...quote, label: e.target.value })} /></label>
          <div className="two">
            <label className="field"><span>Price (₹)</span><input className="input" inputMode="numeric" value={quote.amount} placeholder={o.subtotal || ''} onChange={(e) => setQuote({ ...quote, amount: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="field"><span>Oven loads it uses</span><input className="input" inputMode="decimal" value={quote.oven_loads} onChange={(e) => setQuote({ ...quote, oven_loads: e.target.value })} /></label>
          </div>
          <button className="btn mint" disabled={busy || !quote.amount}>Save price</button>
          <p className="small muted" style={{ margin: 0 }}>After saving, tap "WhatsApp" above to send the customer the price and pay link.</p>
        </form>
      )}

      {err && <p className="error" style={{ marginTop: 12 }}>{err}</p>}

      <section className="card section">
        <h3>Customer</h3>
        <dl className="kv">
          <dt>Name</dt><dd>{o.name}</dd>
          <dt>Phone</dt><dd><a href={`tel:+91${o.phone}`}>+91 {o.phone}</a></dd>
          {o.fulfilment === 'delivery' && (<><dt>Address</dt><dd>{o.address}<br />{o.pincode}</dd></>)}
          {o.notes && (<><dt>Note</dt><dd>{o.notes}</dd></>)}
          {o.payment_ref && (<><dt>UPI ref</dt><dd>{o.payment_ref}</dd></>)}
          <dt>Placed</dt><dd>{fmtDateTime(o.created_at)}</dd>
        </dl>
      </section>

      {o.custom && (
        <section className="card section">
          <h3>Custom request</h3>
          <dl className="kv">
            {Object.entries({ Occasion: o.custom.occasion, Size: o.custom.size, Flavour: o.custom.flavour, Diet: o.custom.diet, 'On the cake': o.custom.message, Details: o.custom.details })
              .filter(([, v]) => v)
              .map(([k, v]) => (<Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>))}
          </dl>
          {o.custom.like && (
            <a className="row" href={o.custom.like_img || '#'} target="_blank" rel="noreferrer" style={{ marginTop: 10, textDecoration: 'none' }}>
              {o.custom.like_img && <img src={o.custom.like_img} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 10 }} />}
              <span className="small">Wants one like your gallery photo: <b>{o.custom.like}</b></span>
            </a>
          )}
        </section>
      )}

      {o.items.length > 0 && (
        <section className="card section">
          <h3>Items</h3>
          <table className="table">
            <tbody>
              {o.items.map((l, i) => (
                <tr key={i}>
                  <td><b>{l.qty}×</b> {l.name}{l.label ? ` (${l.label})` : ''}</td>
                  <td style={{ textAlign: 'right' }}>{rupees(l.total)}</td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b> <span className="small muted">· {o.oven_loads} oven load{o.oven_loads === 1 ? '' : 's'}</span></td>
                <td style={{ textAlign: 'right' }}><b>{rupees(o.subtotal)}</b></td>
              </tr>
            </tbody>
          </table>
        </section>
      )}

      <section className="card section">
        <h3>History</h3>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {o.history.map((h, i) => (
            <li key={i}>{fmtDateTime(h.at)}: {STATUS_LABEL[h.status]}{h.note ? ` (${h.note})` : ''}</li>
          ))}
        </ul>
      </section>

      <section className="section stack">
        <details>
          <summary className="small" style={{ cursor: 'pointer', fontWeight: 800 }}>More actions</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            {o.status === 'payment_claimed' && <button className="btn ghost small" disabled={busy} onClick={() => setStatus('awaiting_payment')}>Payment not received yet</button>}
            {['paid', 'baking', 'sent', 'delivered'].includes(o.status) && <button className="btn ghost small" disabled={busy} onClick={() => setStatus('awaiting_payment')}>Undo: back to "waiting for payment"</button>}
            <button className="btn ghost small" onClick={() => navigator.clipboard && navigator.clipboard.writeText(link)}>Copy customer's pay/status link</button>
            {o.status !== 'cancelled' ? (
              <button className="btn danger small" disabled={busy} onClick={() => confirm(`Cancel order ${o.id}? This frees its oven space.`) && setStatus('cancelled')}>Cancel order</button>
            ) : (
              <button className="btn ghost small" disabled={busy} onClick={() => setStatus(o.kind === 'custom' && !o.subtotal ? 'enquiry' : 'awaiting_payment')}>Restore order</button>
            )}
          </div>
        </details>
      </section>
    </div>
  );
}
