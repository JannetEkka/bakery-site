import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, fmtDate, myOrders, rupees, store, useCart, useCartDetails, useMenu } from '../lib.jsx';
import { Art, Icon, Photo, Qty } from '../components/ui.jsx';
import { ContactFields, DatePicker, FulfilmentPicker } from '../components/checkout.jsx';

export default function Cart() {
  const cart = useCart();
  const { loading } = useMenu();
  const { rows, subtotal, loads, hasProblem } = useCartDetails();
  const nav = useNavigate();
  const [date, setDate] = useState('');
  const [fulfilment, setFulfilment] = useState('delivery');
  const [f, setF] = useState(() => ({ name: '', phone: '', address: '', pincode: '', notes: '', ...store.get('dc_contact', {}) }));
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  if (loading) return <div className="wrap page"><div className="skeleton" style={{ height: 300 }} /></div>;

  if (!rows.length)
    return (
      <div className="wrap page empty">
        <div className="empty-art" style={{ width: 120, height: 120, margin: '0 auto 14px', borderRadius: '50%', overflow: 'hidden' }}>
          <Art category="sweet" />
        </div>
        <h1>Your cart is empty</h1>
        <p className="muted">Add a plum cake or two for Christmas.</p>
        <Link className="btn" to="/menu">Browse the menu</Link>
      </div>
    );

  async function placeOrder(e) {
    e.preventDefault();
    setErr(null);
    if (!date) return setErr('Please choose a date.');
    setBusy(true);
    try {
      const { name, phone, address, pincode, notes, website } = f;
      store.set('dc_contact', { name, phone, address, pincode });
      const res = await api('/orders', {
        method: 'POST',
        body: { items: rows.filter((r) => r.ok).map((r) => ({ itemId: r.itemId, variantId: r.variantId, qty: r.qty })), delivery_date: date, fulfilment, name, phone, address, pincode, notes, website },
      });
      myOrders.add(res.id, res.token, 'menu');
      cart.clear();
      nav(`/pay/${res.id}?t=${res.token}`);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <form className="wrap page" onSubmit={placeOrder}>
      <h1>Your cart</h1>

      <section className="card">
        {rows.map((r) => (
          <div className="line" key={r.itemId + r.variantId}>
            <Link to={`/menu/${r.itemId}`} className="thumb"><Photo item={r.item} /></Link>
            <div className="info">
              <b>{r.item.name}</b>
              <span className="small muted">
                {r.variant.label ? r.variant.label + ' · ' : ''}
                {r.ok ? rupees(r.variant.price) : <span style={{ color: 'var(--danger)' }}>not available now</span>}
              </span>
              <div className="row" style={{ marginTop: 6, justifyContent: 'space-between' }}>
                <Qty small min={0} value={r.qty} onChange={(n) => cart.setQty(r.itemId, r.variantId, n)} />
                <b style={{ color: 'var(--choc)' }}>{r.ok ? rupees(r.total) : ''}</b>
              </div>
            </div>
          </div>
        ))}
        {hasProblem && <p className="error" style={{ marginTop: 8 }}>Some items can't be ordered right now. They won't be included.</p>}
        <div className="row" style={{ marginTop: 10 }}>
          <Link to="/menu" className="btn ghost small"><Icon.plus /> Add more</Link>
        </div>
      </section>

      <section className="section stack">
        <h2>1. When do you need it?</h2>
        <p className="muted small" style={{ marginTop: -6 }}>Pre-orders only. Our oven has a limited number of bakes each day, so dates fill up.</p>
        <DatePicker value={date} onChange={setDate} needLoads={loads} />
      </section>

      <section className="section stack">
        <h2>2. Delivery or pickup</h2>
        <FulfilmentPicker value={fulfilment} onChange={setFulfilment} />
        {fulfilment === 'delivery' && <p className="small muted">We deliver by Porter or Uber. We'll WhatsApp you the fare when your order goes out, and you pay it separately.</p>}
      </section>

      <section className="section stack">
        <h2>3. Your details</h2>
        <ContactFields f={f} set={set} fulfilment={fulfilment} />
        <label className="field">
          <span>Note for the baker (optional)</span>
          <input className="input" placeholder="E.g. less sugar, gift message" value={f.notes} onChange={(e) => set({ notes: e.target.value })} maxLength="500" />
        </label>
      </section>

      <section className="section card totals">
        <div className="spread"><span>Items</span><span>{rupees(subtotal)}</span></div>
        <div className="spread small muted"><span>Delivery</span><span>{fulfilment === 'pickup' ? 'Free pickup' : 'Porter/Uber fare, on WhatsApp'}</span></div>
        <div className="spread"><b>To pay now</b><b>{rupees(subtotal)}</b></div>
        {date && <p className="small muted" style={{ margin: 0 }}>For {fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>}
      </section>

      {err && <p className="error" role="alert" style={{ marginTop: 12 }}>{err}</p>}

      <div className="actionbar" style={{ marginTop: 16 }}>
        <button className="btn" type="submit" disabled={busy || !subtotal || !date}>
          {busy ? 'Placing order…' : `Place order · ${rupees(subtotal)}`}
        </button>
      </div>
      <p className="small muted center" style={{ marginTop: 10 }}>Next you'll pay by UPI and get your order number.</p>
    </form>
  );
}
