import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CakeGallery } from '../components/ui.jsx';
import { HAMPER } from '../gallery.js';
import { api, myOrders, store, useMenu } from '../lib.jsx';
import { ContactFields, DatePicker, FulfilmentPicker } from '../components/checkout.jsx';

const OCCASIONS = ['Birthday', 'Gift hamper', 'Christmas', 'Anniversary', 'Wedding', 'Baby shower', 'Other'];
const DIETS = ['Eggless', 'Diabetic-friendly / sugar-free', 'Vegan', 'Allergy'];
const SIZES = ['150 g', '250 g', '500 g', '1 kg', 'Bigger'];

export default function Custom() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { gallery = [] } = useMenu();
  const like = gallery.find((g) => g.id === params.get('like'));
  const [date, setDate] = useState('');
  const [fulfilment, setFulfilment] = useState('delivery');
  const [c, setC] = useState({ occasion: params.get('type') === 'hamper' ? 'Gift hamper' : 'Birthday', size: '', flavour: '', message: '', details: '' });
  const hamper = c.occasion === 'Gift hamper';
  const [f, setF] = useState(() => ({ name: '', phone: '', address: '', pincode: '', ...store.get('dc_contact', {}) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const setc = (p) => setC((x) => ({ ...x, ...p }));
  const [sizeOpt, setSizeOpt] = useState('');
  const [bigger, setBigger] = useState('');
  const [diets, setDiets] = useState([]);
  const [allergy, setAllergy] = useState('');
  const toggleDiet = (d) => setDiets((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));

  async function submit(e) {
    e.preventDefault();
    setErr(null);
    if (!hamper && !sizeOpt) return setErr('Please choose a size for the cake.');
    if (!hamper && sizeOpt === 'Bigger' && !bigger.trim()) return setErr('Please tell us how big the cake should be.');
    if (diets.includes('Allergy') && !allergy.trim()) return setErr('Please tell us which allergy, so Manju can keep it out.');
    const size = hamper ? c.size : sizeOpt === 'Bigger' ? `Bigger: ${bigger.trim()}` : sizeOpt;
    const diet = diets.map((d) => (d === 'Allergy' ? `Allergy: ${allergy.trim()}` : d)).join(', ') || 'No restrictions';
    setBusy(true);
    try {
      const { name, phone, address, pincode, website } = f;
      store.set('dc_contact', { name, phone, address, pincode });
      const res = await api('/custom', { method: 'POST', body: { ...c, size, diet, like: like ? like.caption || 'a gallery photo' : '', like_img: like ? like.url : '', delivery_date: date, fulfilment, name, phone, address, pincode, website } });
      myOrders.add(res.id, res.token, 'custom');
      nav(`/order/${res.id}?t=${res.token}`);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <form className="wrap page" onSubmit={submit} style={{ maxWidth: 720 }}>
      <h1>{hamper ? 'Request a gift hamper' : 'Request a custom cake'}</h1>
      <p className="muted">Tell us what you'd like. Manju will WhatsApp you a price. Once you pay, your date is booked.</p>

      <div style={{ margin: '14px 0 4px' }}>
        {like ? (
          <div className="card flat row" style={{ alignItems: 'center' }}>
            <img src={like.url} alt={like.caption} style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 12, flex: 'none' }} />
            <div style={{ flex: 1 }}>
              <b style={{ color: 'var(--ink)' }}>Like this one</b>
              <div className="small muted">{like.caption}</div>
              <button type="button" className="linkbtn small" onClick={() => setParams(params.get('type') ? { type: params.get('type') } : {})}>Remove</button>
            </div>
          </div>
        ) : hamper ? (
          <img src={HAMPER.src} alt={HAMPER.alt} style={{ width: '100%', maxWidth: 360, borderRadius: 18, boxShadow: 'var(--shadow)' }} />
        ) : (
          <>
            <CakeGallery />
            <p className="small" style={{ margin: '4px 0 0' }}><Link to="/gallery">See all photos</Link> and tap "Ask for one like this".</p>
          </>
        )}
      </div>

      <section className="section stack">
        <h2>{hamper ? 'The hamper' : 'The cake'}</h2>
        <div>
          <span style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '.92rem' }}>Occasion</span>
          <div className="chips" style={{ marginTop: 6 }}>
            {OCCASIONS.map((o) => (
              <button type="button" key={o} className={'chip' + (c.occasion === o ? ' active' : '')} onClick={() => setc({ occasion: o })}>{o}</button>
            ))}
          </div>
        </div>
        {hamper ? (
          <label className="field">
            <span>How many, and budget</span>
            <input className="input" placeholder="E.g. 10 hampers, about ₹1,000 each" value={c.size} onChange={(e) => setc({ size: e.target.value })} />
          </label>
        ) : (
          <div>
            <span style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '.92rem' }}>Size</span>
            <div className="chips" role="radiogroup" aria-label="Cake size" style={{ marginTop: 6 }}>
              {SIZES.map((z) => (
                <button type="button" role="radio" aria-checked={sizeOpt === z} key={z} className={'chip' + (sizeOpt === z ? ' active' : '')} onClick={() => setSizeOpt(z)}>{z === 'Bigger' ? 'Bigger than 1 kg' : z}</button>
              ))}
            </div>
            {sizeOpt === 'Bigger' && (
              <label className="field" style={{ marginTop: 8 }}>
                <span className="small">How big?</span>
                <input className="input" placeholder="E.g. 2 kg, 3 tiers, or serves 40" value={bigger} onChange={(e) => setBigger(e.target.value)} autoFocus />
              </label>
            )}
          </div>
        )}
        <div className="two">
          <label className="field">
            <span>{hamper ? 'What would you like inside?' : 'Flavour'}</span>
            <input className="input" placeholder={hamper ? 'E.g. plum cake, cookies, chocolates' : 'E.g. chocolate, vanilla, fruit'} value={c.flavour} onChange={(e) => setc({ flavour: e.target.value })} />
          </label>
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 800, color: 'var(--ink)', fontSize: '.92rem', marginBottom: 6 }}>Diet needs (tick all that apply)</legend>
          <div className="checks">
            {DIETS.map((d) => (
              <label key={d} className={'check' + (diets.includes(d) ? ' on' : '')}>
                <input type="checkbox" checked={diets.includes(d)} onChange={() => toggleDiet(d)} />
                {d}
              </label>
            ))}
          </div>
          {diets.includes('Allergy') && (
            <label className="field" style={{ marginTop: 8 }}>
              <span className="small">Which allergy? Manju will keep it out.</span>
              <input className="input" placeholder="E.g. nuts, gluten, dairy" value={allergy} onChange={(e) => setAllergy(e.target.value)} maxLength="80" autoFocus />
            </label>
          )}
          {!diets.length && <p className="hint">Leave all unticked if there are no diet needs.</p>}
        </fieldset>
        <label className="field">
          <span>{hamper ? 'Message on the card (optional)' : 'Message on the cake (optional)'}</span>
          <input className="input" placeholder={hamper ? 'E.g. Merry Christmas from the Das family' : 'E.g. Happy Birthday Papa'} value={c.message} onChange={(e) => setc({ message: e.target.value })} maxLength="120" />
        </label>
        <label className="field">
          <span>{hamper ? 'Anything else' : 'Design ideas'}</span>
          <textarea className="input" placeholder="Colours, theme, toppings. You can send reference photos on WhatsApp after this." value={c.details} onChange={(e) => setc({ details: e.target.value })} maxLength="1000" />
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
