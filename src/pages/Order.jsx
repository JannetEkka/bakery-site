import { Link, useParams, useSearchParams } from 'react-router-dom';
import { STATUS_LABEL, STATUS_PILL, fmtDate, rupees, waLink } from '../lib.jsx';
import { Icon } from '../components/ui.jsx';
import { orderSummaryText, useOrder } from './Pay.jsx';

const FLOW = ['awaiting_payment', 'payment_claimed', 'paid', 'baking', 'sent', 'delivered'];
const STEP_TEXT = {
  enquiry: 'We got your request and will WhatsApp you a price.',
  awaiting_payment: 'Pay by UPI to confirm your order.',
  payment_claimed: 'We are checking your payment.',
  paid: 'Payment received. Your order is confirmed.',
  baking: 'Your order is in the oven.',
  sent: 'On its way (or ready for pickup).',
  delivered: 'Delivered. Enjoy!',
};

export default function Order() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [{ loading, order, error }] = useOrder(id, token);

  if (loading) return <div className="wrap page"><div className="skeleton" style={{ height: 420 }} /></div>;
  if (error) return <div className="wrap page empty"><h1>Order not found</h1><p className="muted">{error}</p><Link className="btn" to="/orders">My orders</Link></div>;

  const flow = order.kind === 'custom' ? ['enquiry', ...FLOW] : FLOW;
  const idx = flow.indexOf(order.status);
  const cancelled = order.status === 'cancelled';

  return (
    <div className="wrap page" style={{ maxWidth: 640 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Order {order.id}</h1>
        <span className={'pill ' + STATUS_PILL[order.status]}>{STATUS_LABEL[order.status]}</span>
      </div>
      <p className="muted">
        {order.kind === 'custom' ? 'Custom cake' : 'Pre-order'} · {order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} on{' '}
        <b>{fmtDate(order.delivery_date, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
      </p>

      {order.status === 'awaiting_payment' && order.subtotal > 0 && (
        <Link className="btn block" to={`/pay/${order.id}?t=${token}`} style={{ marginBottom: 14 }}>Pay {rupees(order.subtotal)} by UPI</Link>
      )}

      <section className="card">
        {cancelled ? (
          <p style={{ margin: 0 }}>This order was cancelled. Message us on WhatsApp if you have questions.</p>
        ) : (
          <ul className="timeline">
            {flow.map((s, i) => (
              <li key={s} className={i < idx ? 'done' : i === idx ? 'now' : 'todo'}>
                <span className="dot" />
                <b>{STATUS_LABEL[s]}</b>
                {i === idx && <div className="small muted">{STEP_TEXT[s]}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {order.items.length > 0 && (
        <section className="card section">
          <h3>Items</h3>
          {order.items.map((l, i) => (
            <div className="spread" key={i} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{l.qty} × {l.name}{l.label ? ` (${l.label})` : ''}</span>
              <b>{rupees(l.total)}</b>
            </div>
          ))}
          <div className="spread" style={{ paddingTop: 8 }}>
            <b>Total</b>
            <b>{rupees(order.subtotal)}</b>
          </div>
          {order.fulfilment === 'delivery' && <p className="small muted" style={{ margin: '6px 0 0' }}>The Porter or Uber delivery fare is shared on WhatsApp and paid separately.</p>}
        </section>
      )}

      {order.custom && (
        <section className="card section">
          <h3>Your request</h3>
          <dl className="kv">
            {order.custom.occasion && (<><dt>Occasion</dt><dd>{order.custom.occasion}</dd></>)}
            {order.custom.size && (<><dt>Size</dt><dd>{order.custom.size}</dd></>)}
            {order.custom.flavour && (<><dt>Flavour</dt><dd>{order.custom.flavour}</dd></>)}
            {order.custom.diet && (<><dt>Diet</dt><dd>{order.custom.diet}</dd></>)}
            {order.custom.message && (<><dt>On the cake</dt><dd>{order.custom.message}</dd></>)}
            {order.custom.details && (<><dt>Details</dt><dd>{order.custom.details}</dd></>)}
          </dl>
          {order.custom.like && (
            <div className="row" style={{ marginTop: 10 }}>
              {order.custom.like_img && <img src={order.custom.like_img} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />}
              <span className="small">Like this one: <b>{order.custom.like}</b></span>
            </div>
          )}
        </section>
      )}

      <section className="section stack">
        <a className="btn wa block" href={waLink(order.whatsapp_number, order.items.length ? orderSummaryText(order) : `Hi Divine Confections! About my custom cake request ${order.id}.`)} target="_blank" rel="noreferrer">
          <Icon.wa /> Message us on WhatsApp
        </a>
        <p className="small muted center">Bookmark this page to check your order later. It's also saved under "Orders" on this phone.</p>
      </section>
    </div>
  );
}
