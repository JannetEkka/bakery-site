import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, myOrders, store } from '../lib.jsx';
import { ContactFields, DatePicker, FulfilmentPicker } from '../components/checkout.jsx';

const OCCASIONS = ['Birthday', 'Anniversary', 'Christmas', 'Wedding', 'Baby shower', 'Other'];
const DIETS = ['Regular', 'Eggless', 'Diabetic-friendly / sugar-free', 'Vegan', 'Allergy (tell us below)'];

export default function Custom() {
  const nav = useNavigate();
  const [date, setDate] = useState('');
  const [fulfilment, setFulfilment] = useState('delivery');
  const [c, setC] = useState({ occasion: 'Birthday', size: '', flavour: '', diet: 'Regular', message: '', details: '' });
  const [f, setF] = useState(() => ({ name: '', phone: '', address: '', pincode: '', ...store.get('dc_contact', {}) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const setc = (p) => setC((x) => ({ ...x, ...p }));

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const { name, phone, address, pincode, website } = f;
      store.set('dc_contact', { name, phone, address, pincode });
      const res = await api('/custom', { method: 'POST', body: { ...c, delivery_date: date, fulfilment, name, phone, address, pincode, website } });
      myOrders.add(res.id, res.token, 'custom');
      nav(`/order/${res.id}?t=${res.token}`);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <form className="wrap page" onSubmit={submit} style={{ maxWidth: 720 }}>
      <h1>Request a custom cake</h1>
      <p className="muted">Tell us what you'd like. Manju will WhatsApp you a price. Once you pay, your date is booked.</p>

      <div className="gallery" style={{ margin: '14px 0 4px' }}>
        <figure><img src="/img/cake-fruit-birthday.webp" alt="Fresh-fruit birthday cake" loading="lazy" /></figure>
        <figure><img src="/img/cake-purple-drip.webp" alt="Purple drip cake" loading="lazy" /></figure>
      </div>

      <section className="section stack">
        <h2>The cake</h2>
        <div>
          <span style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '.92rem' }}>Occasion</span>
          <div className="chips" style={{ marginTop: 6 }}>
            {OCCASIONS.map((o) => (
              <button type="button" key={o} className={'chip' + (c.occasion === o ? ' active' : '')} onClick={() => setc({ occasion: o })}>{o}</button>
            ))}
          </div>
        </div>
        <div className="two">
          <label className="field">
            <span>Size or weight</span>
            <input className="input" placeholder="E.g. 1 kg, or serves 10" value={c.size} onChange={(e) => setc({ size: e.target.value })} />
          </label>
          <label className="field">
            <span>Flavour</span>
            <input className="input" placeholder="E.g. chocolate, vanilla, fruit" value={c.flavour} onChange={(e) => setc({ flavour: e.target.value })} />
          </label>
        </div>
        <label className="field">
          <span>Diet</span>
          <select className="input" value={c.diet} onChange={(e) => setc({ diet: e.target.value })}>
            {DIETS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Message on the cake (optional)</span>
          <input className="input" placeholder="E.g. Happy Birthday Papa" value={c.message} onChange={(e) => setc({ message: e.target.value })} maxLength="120" />
        </label>
        <label className="field">
          <span>Design ideas</span>
          <textarea className="input" placeholder="Colours, theme, toppings, allergies. You can send reference photos on WhatsApp after this." value={c.details} onChange={(e) => setc({ details: e.target.value })} maxLength="1000" />
        </label>
      </section>

      <section className="section stack">
        <h2>When?</h2>
        <DatePicker value={date} onChange={setDate} ignoreCapacity />
        <FulfilmentPicker value={fulfilment} onChange={setFulfilment} />
      </section>

      <section className="section stack">
        <h2>Your details</h2>
        <ContactFields f={f} set={(p) => setF((x) => ({ ...x, ...p }))} fulfilment={fulfilment} />
      </section>

      {err && <p className="error" role="alert" style={{ marginTop: 12 }}>{err}</p>}
      <div className="actionbar" style={{ marginTop: 16 }}>
        <button className="btn" type="submit" disabled={busy || !date}>{busy ? 'Sending…' : 'Send request'}</button>
      </div>
    </form>
  );
}
