import { useEffect, useState } from 'react';
import { api, useMenu } from '../lib.jsx';
import { Icon } from '../components/ui.jsx';
import { useAdminFetch } from './af.js';

function b64ToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function Alerts({ devices, onChange }) {
  const af = useAdminFetch();
  const [state, setState] = useState('');
  const supported = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  async function enable() {
    setState('Turning on…');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them for this site in Chrome settings.');
      const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('/sw.js'));
      await navigator.serviceWorker.ready;
      const { publicKey } = await api('/push/key');
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      await af('/admin/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
      setState('Alerts are on for this phone ✓');
      onChange();
    } catch (e) {
      setState(e.message);
    }
  }

  return (
    <section className="card stack">
      <h2 className="row" style={{ margin: 0 }}><Icon.bell /> Order alerts</h2>
      <p className="small muted" style={{ margin: 0 }}>
        Get a notification on this phone for every new order and every "I've paid". Tip: in Chrome, tap ⋮ → "Add to Home screen" first, so Divine Orders opens like an app.
      </p>
      <p className="small" style={{ margin: 0 }}>Phones with alerts on: <b>{devices}</b></p>
      {supported ? (
        <div className="row wrap-row">
          <button type="button" className="btn" onClick={enable}>Turn on alerts on this phone</button>
          <button type="button" className="btn ghost" onClick={() => af('/admin/push/test', { method: 'POST' }).then(() => setState('Test sent. Check your notifications.'), (e) => setState(e.message))}>Send a test</button>
        </div>
      ) : (
        <p className="small error">This browser can't show alerts. Use Chrome on Android.</p>
      )}
      {state && <p className="small" style={{ margin: 0, fontWeight: 700 }}>{state}</p>}
    </section>
  );
}

function ChangePassword() {
  const af = useAdminFetch();
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(null);
  return (
    <form
      className="card stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        try {
          await af('/admin/password', { method: 'PUT', body: { password: pw } });
          setPw('');
          setMsg('Password changed. Other phones will need to log in again.');
        } catch (e2) {
          setMsg(e2.message);
        }
      }}
    >
      <h2 style={{ margin: 0 }}>Change password</h2>
      <label className="field">
        <span>New password (at least 8 characters)</span>
        <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </label>
      {msg && <p className="small" style={{ margin: 0, fontWeight: 700 }}>{msg}</p>}
      <button className="btn ghost" disabled={pw.length < 8}>Change password</button>
    </form>
  );
}

export default function Settings({ onLogout }) {
  const af = useAdminFetch();
  const menu = useMenu();
  const [s, setS] = useState(null);
  const [devices, setDevices] = useState(0);
  const [calUrl, setCalUrl] = useState('');
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const load = () =>
    af('/admin/settings')
      .then((d) => {
        setS(d.settings);
        setDevices(d.push_devices);
        setCalUrl(d.orders_calendar_url || '');
      })
      .catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return <div className="wrap page">{err ? <p className="error">{err}</p> : <div className="skeleton" style={{ height: 400 }} />}</div>;
  const set = (p) => setS((x) => ({ ...x, ...p }));
  const field = (k, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input className="input" value={s[k]} onChange={(e) => set({ [k]: e.target.value })} {...props} />
    </label>
  );

  return (
    <div className="wrap page stack" style={{ maxWidth: 640 }}>
      <h1>Settings</h1>
      <Alerts devices={devices} onChange={load} />

      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          setMsg(null);
          try {
            await af('/admin/settings', { method: 'PUT', body: s });
            setMsg('Saved');
            menu.reload();
          } catch (e2) {
            setErr(e2.message);
          }
        }}
      >
        <section className="card stack">
          <h2 style={{ margin: 0 }}>Payment</h2>
          {field('upi_id', 'UPI ID (from Google Pay for Business)', { placeholder: 'name@okaxis', autoCapitalize: 'off', autoCorrect: 'off' })}
          {field('upi_name', 'Name shown in the UPI app')}
          {!s.upi_id && !s.upi_qr && <p className="small error" style={{ margin: 0 }}>Add the UPI ID so customers can pay. Until then they are asked to pay over WhatsApp.</p>}
          <details>
            <summary className="small" style={{ cursor: 'pointer', fontWeight: 800 }}>Advanced: shop QR text</summary>
            <label className="field" style={{ marginTop: 8 }}>
              <span className="small">Text inside your Google Pay shop QR (starts with upi://pay?)</span>
              <textarea className="input" rows="3" value={s.upi_qr} onChange={(e) => set({ upi_qr: e.target.value })} autoCapitalize="off" autoCorrect="off" spellCheck="false" />
            </label>
            <p className="small muted" style={{ margin: '4px 0 0' }}>When this is filled in, the site's QR uses your shop QR's details and adds the amount, so payments arrive as shop payments. Leave it as it is.</p>
          </details>
        </section>

        <section className="card stack">
          <h2 style={{ margin: 0 }}>Orders &amp; oven</h2>
          <div className="two">
            {field('loads_per_day', 'Oven loads per day', { inputMode: 'numeric' })}
            {field('lead_days', 'Earliest order (days ahead)', { inputMode: 'numeric' })}
          </div>
          {field('max_days_ahead', 'Take orders up to (days ahead)', { inputMode: 'numeric' })}
          <p className="small muted" style={{ margin: 0 }}>Earliest = 1 means orders from tomorrow; no same-day orders. To change a single date, use the Bake list.</p>
        </section>

        <section className="card stack">
          <h2 style={{ margin: 0 }}>Shop</h2>
          {field('whatsapp_number', 'WhatsApp number (with 91)', { inputMode: 'numeric' })}
          <label className="field">
            <span>Banner at the top of the site</span>
            <textarea className="input" rows="2" value={s.notice} onChange={(e) => set({ notice: e.target.value })} />
          </label>
          {field('orders_before_site', 'Orders you delivered before this website (optional)', { inputMode: 'numeric', placeholder: '0' })}
          <p className="small muted" style={{ margin: 0 }}>The home page shows this number plus the orders marked delivered here, e.g. "🎂 250 orders delivered". Use your real count.</p>
        </section>

        <section className="card stack">
          <h2 style={{ margin: 0 }}>Google Calendar</h2>
          <b style={{ color: 'var(--ink)' }}>1. See your Google Calendar in the Calendar tab</b>
          <p className="small muted" style={{ margin: 0 }}>
            Invites from Gmail (Swiggy, events, calls) land in your Google Calendar. To show them here: open Google Calendar on a computer → ⚙ Settings → under "Settings for my calendars" click your calendar → "Integrate calendar" → copy the <b>Secret address in iCal format</b> → paste it below → Save. Keep this address private.
          </p>
          <label className="field">
            <span className="small">Secret address in iCal format</span>
            <input className="input" type="url" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value={s.gcal_ics_url} onChange={(e) => set({ gcal_ics_url: e.target.value.trim() })} autoCapitalize="off" autoCorrect="off" spellCheck="false" />
          </label>
          <b style={{ color: 'var(--ink)', marginTop: 6 }}>2. See your orders in Google Calendar (optional)</b>
          <p className="small muted" style={{ margin: 0 }}>
            In Google Calendar on a computer: next to "Other calendars" click + → "From URL" → paste this link → "Add calendar". Google refreshes it on its own schedule (often every 12–24 hours), so the Calendar tab here is the up-to-date view.
          </p>
          <div className="copy">
            <code style={{ fontSize: '0.78rem' }}>{calUrl}</code>
            <button type="button" className="btn mint small" onClick={() => navigator.clipboard && navigator.clipboard.writeText(calUrl).then(() => setMsg('Link copied'), () => {})}>Copy</button>
          </div>
        </section>

        <section className="card stack">
          <h2 style={{ margin: 0 }}>WhatsApp alerts (optional)</h2>
          <p className="small muted" style={{ margin: 0 }}>
            A free service called CallMeBot can also send each new order to your own WhatsApp. To get a key, follow the steps on{' '}
            <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noreferrer">callmebot.com</a> (you send their number one WhatsApp message), then paste the key here.
          </p>
          <div className="two">
            {field('callmebot_phone', 'Your WhatsApp number (with +91)', { placeholder: '+9170…' })}
            {field('callmebot_key', 'CallMeBot key', { autoCapitalize: 'off' })}
          </div>
        </section>

        {err && <p className="error">{err}</p>}
        {msg && <p className="success">{msg}</p>}
        <div className="actionbar"><button className="btn">Save settings</button></div>
      </form>

      <ChangePassword />

      <button
        className="btn ghost"
        onClick={async () => {
          await api('/admin/logout', { method: 'POST' });
          onLogout();
        }}
      >
        Log out
      </button>
    </div>
  );
}
