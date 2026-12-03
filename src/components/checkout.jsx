import { useEffect, useState } from 'react';
import { api, fmtDate } from '../lib.jsx';

// Horizontal date chips. needLoads = oven loads this order uses; dates without room are disabled.
export function DatePicker({ value, onChange, needLoads = 0, ignoreCapacity = false }) {
  const [days, setDays] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    api('/availability')
      .then((d) => setDays(d.days))
      .catch((e) => setErr(e.message));
  }, []);
  const okDay = (d) => !d.closed && (ignoreCapacity || needLoads <= d.left + 1e-9);
  useEffect(() => {
    if (!days) return;
    const cur = days.find((d) => d.date === value);
    if (!cur || !okDay(cur)) {
      const first = days.find(okDay);
      onChange(first ? first.date : '');
    }
  }, [days, needLoads]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className="error">{err}</p>;
  if (!days) return <div className="skeleton" style={{ height: 96 }} />;
  return (
    <>
      <div className="dates" role="radiogroup" aria-label="Delivery date">
        {days.map((d) => {
          const ok = okDay(d);
          const status = d.closed ? 'Closed' : !ok ? 'Full' : !ignoreCapacity && d.left - needLoads < 1 ? 'Few left' : 'Open';
          return (
            <button key={d.date} type="button" role="radio" aria-checked={value === d.date} className={'date' + (value === d.date ? ' active' : '')} disabled={!ok} onClick={() => onChange(d.date)}>
              <div className="dow">{fmtDate(d.date, { weekday: 'short' })}</div>
              <div className="dd">{fmtDate(d.date, { day: 'numeric' })}</div>
              <div className="mm">{fmtDate(d.date, { month: 'short' })}</div>
              <div className="st" style={status === 'Few left' ? { color: '#a46400' } : undefined}>{status}</div>
            </button>
          );
        })}
      </div>
      {!days.some(okDay) && <p className="error">No dates have room for this order. Try fewer items, or message us on WhatsApp.</p>}
    </>
  );
}

export function FulfilmentPicker({ value, onChange }) {
  return (
    <div className="seg" style={{ '--n': 3 }} role="radiogroup" aria-label="Delivery or pickup">
      <button type="button" role="radio" aria-checked={value === 'delivery'} className={value === 'delivery' ? 'active' : ''} onClick={() => onChange('delivery')}>
        <b>Delivery</b>
        <small>Kolkata &amp; West Bengal</small>
      </button>
      <button type="button" role="radio" aria-checked={value === 'pickup'} className={value === 'pickup' ? 'active' : ''} onClick={() => onChange('pickup')}>
        <b>Pickup</b>
        <small>Address on WhatsApp</small>
      </button>
      <button type="button" disabled aria-disabled="true">
        <b>Pan-India</b>
        <small>Coming soon</small>
      </button>
    </div>
  );
}

export function ContactFields({ f, set, fulfilment }) {
  return (
    <div className="stack">
      <div className="two">
        <label className="field">
          <span>Your name</span>
          <input className="input" autoComplete="name" value={f.name} onChange={(e) => set({ name: e.target.value })} required />
        </label>
        <label className="field">
          <span>WhatsApp number</span>
          <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile" value={f.phone} onChange={(e) => set({ phone: e.target.value })} required />
        </label>
      </div>
      {fulfilment === 'delivery' && (
        <>
          <label className="field">
            <span>Delivery address</span>
            <textarea className="input" autoComplete="street-address" rows="3" placeholder="House / flat, street, area, landmark" value={f.address} onChange={(e) => set({ address: e.target.value })} required />
          </label>
          <label className="field" style={{ maxWidth: 220 }}>
            <span>Pincode</span>
            <input className="input" inputMode="numeric" autoComplete="postal-code" maxLength="6" placeholder="700001" value={f.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })} required />
          </label>
          {f.pincode.length === 6 && !/^7(?:[0-3]\d{4}|4[0-3]\d{3})$/.test(f.pincode) && (
            <p className="error">For now we deliver only within West Bengal. Pan-India shipping is coming soon.</p>
          )}
        </>
      )}
      {/* honeypot: real people never see or fill this */}
      <input className="sr-only" tabIndex="-1" autoComplete="off" aria-hidden="true" value={f.website || ''} onChange={(e) => set({ website: e.target.value })} name="website" />
    </div>
  );
}
