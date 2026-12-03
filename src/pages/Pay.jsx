import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api, fmtDate, rupees, useToast, waLink } from '../lib.jsx';
import { Icon } from '../components/ui.jsx';

export function orderSummaryText(o) {
  const lines = o.items.map((l) => `• ${l.qty} × ${l.name}${l.label ? ' (' + l.label + ')' : ''}: ${rupees(l.total)}`).join('\n');
  return `Hi Divine Confections! My order ${o.id}\n${lines}\nTotal: ${rupees(o.subtotal)}\n${o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on ${fmtDate(o.delivery_date)}\nName: ${o.name}`;
}

// Start from the shop's own Google Pay QR text (keeps its merchant fields), then add the amount and order note.
export function upiLink(pay, amount, note) {
  const base = /^upi:\/\/pay\?/i.test(pay.upi_qr || '')
    ? pay.upi_qr.trim()
    : pay.upi_id
      ? `upi://pay?pa=${encodeURIComponent(pay.upi_id)}&pn=${encodeURIComponent(pay.upi_name || 'Divine Confections')}`
      : null;
  if (!base) return null;
  const keep = base.slice(base.indexOf('?') + 1).split('&').filter((kv) => kv && !/^(am|cu|tn)=/i.test(kv));
  return `upi://pay?${[...keep, `am=${Number(amount).toFixed(2)}`, 'cu=INR', `tn=${encodeURIComponent(note)}`].join('&')}`;
}
export function upiField(pay, key, fallback) {
  const m = new RegExp('[?&]' + key + '=([^&]*)', 'i').exec(pay.upi_qr || '');
  if (!m) return fallback;
  try {
    return decodeURIComponent(m[1].replace(/\+/g, ' '));
  } catch (_) {
    return m[1];
  }
}

export function useOrder(id, token) {
  const [state, setState] = useState({ loading: true, order: null, error: null });
  useEffect(() => {
    let live = true;
    api(`/orders/${id}?t=${encodeURIComponent(token || '')}`)
      .then((d) => live && setState({ loading: false, order: d.order, error: null }))
      .catch((e) => live && setState({ loading: false, order: null, error: e.message }));
    return () => {
      live = false;
    };
  }, [id, token]);
  return [state, (order) => setState({ loading: false, order, error: null })];
}

export default function Pay() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [{ loading, order, error }, setOrder] = useOrder(id, token);
  const [qr, setQr] = useState(null);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const toast = useToast();

  const upi = order ? upiLink(order.pay, order.subtotal, 'Order ' + order.id) : null;
  const upiId = order ? upiField(order.pay, 'pa', order.pay.upi_id) : '';
  const upiName = order ? upiField(order.pay, 'pn', order.pay.upi_name) : '';

  useEffect(() => {
    if (upi) QRCode.toDataURL(upi, { margin: 1, width: 480, color: { dark: '#173a2e', light: '#ffffff' } }).then(setQr).catch(() => setQr(null));
  }, [upi]);

  if (loading) return <div className="wrap page"><div className="skeleton" style={{ height: 420 }} /></div>;
  if (error) return <div className="wrap page empty"><h1>Order not found</h1><p className="muted">{error}</p><Link className="btn" to="/orders">My orders</Link></div>;
  if (order.status !== 'awaiting_payment' && order.status !== 'payment_claimed') return <Navigate to={`/order/${order.id}?t=${token}`} replace />;

  const claimed = order.status === 'payment_claimed';
  const wa = waLink(order.whatsapp_number, orderSummaryText(order) + (claimed ? `\nI've paid by UPI${order.payment_ref ? ' (ref ' + order.payment_ref + ')' : ''}.` : ''));

  async function claim() {
    setBusy(true);
    setErr(null);
    try {
      const d = await api(`/orders/${order.id}/claim`, { method: 'POST', body: { t: token, ref } });
      setOrder(d.order);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  return (
    <div className="wrap page" style={{ maxWidth: 560 }}>
      <div className="center stack">
        <span className="pill ok" style={{ margin: '0 auto' }}>Order {order.id}</span>
        {claimed ? (
          <>
            <h1>Thank you! 🎉</h1>
            <p>We'll check the payment and confirm your order. You'll see it update on your order page.</p>
          </>
        ) : (
          <>
            <h1>Pay by UPI</h1>
            <p className="muted" style={{ marginTop: -6 }}>
              {order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on <b>{fmtDate(order.delivery_date, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
            </p>
            <div className="amount">{rupees(order.subtotal)}</div>
          </>
        )}
      </div>

      {!claimed && (
        <section className="card stack" style={{ marginTop: 16 }}>
          {upi ? (
            <>
              <div className="qr">{qr ? <img src={qr} alt={`UPI QR code to pay ${rupees(order.subtotal)} to ${upiName}`} /> : <div className="skeleton" style={{ height: '100%' }} />}</div>
              <p className="center small muted" style={{ margin: 0 }}>Scan with any UPI app, or tap the button on this phone.</p>
              <a className="btn block" href={upi}>Open UPI app · {rupees(order.subtotal)}</a>
              <div className="copy">
                <code>{upiId}</code>
                <button
                  type="button"
                  className="btn mint small"
                  onClick={() => {
                    navigator.clipboard && navigator.clipboard.writeText(upiId).then(() => toast('UPI ID copied'), () => {});
                  }}
                >
                  Copy
                </button>
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                {upiName ? <>Your UPI app will show the name <b>{upiName}</b>. </> : null}If it asks for a note, add <b>{order.id}</b>.
              </p>
            </>
          ) : (
            <p className="card flat">Online payment isn't set up yet. Please send your order on WhatsApp and we'll share how to pay.</p>
          )}
        </section>
      )}

      {!claimed && upi && (
        <section className="card stack" style={{ marginTop: 14 }}>
          <h3 style={{ margin: 0 }}>Paid? Let us know</h3>
          <label className="field">
            <span className="small">UPI reference / UTR (optional)</span>
            <input className="input" inputMode="numeric" placeholder="12-digit number from your UPI app" value={ref} onChange={(e) => setRef(e.target.value)} maxLength="40" />
          </label>
          {err && <p className="error">{err}</p>}
          <button className="btn block" onClick={claim} disabled={busy}>
            {busy ? 'Sending…' : "I've paid"}
          </button>
        </section>
      )}

      <section className="stack" style={{ marginTop: 14 }}>
        <a className="btn wa block" href={wa} target="_blank" rel="noreferrer">
          <Icon.wa /> Send order on WhatsApp
        </a>
        <Link className="btn ghost block" to={`/order/${order.id}?t=${token}`}>View order status</Link>
        <p className="small muted center">Your order is saved under "Orders" on this phone.</p>
      </section>
    </div>
  );
}
