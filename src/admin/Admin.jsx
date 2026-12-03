import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../lib.jsx';
import { NavItem } from '../components/ui.jsx';
import Orders from './Orders.jsx';
import OrderDetail from './OrderDetail.jsx';
import Calendar from './Calendar.jsx';
import GalleryAdmin from './GalleryAdmin.jsx';
import MenuAdmin from './MenuAdmin.jsx';
import ItemEdit from './ItemEdit.jsx';
import Settings from './Settings.jsx';

function Login({ onDone }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="wrap page" style={{ maxWidth: 420 }}>
      <div className="center">
        <img src="/img/logo.webp" alt="" width="96" height="96" style={{ margin: '10px auto 14px', borderRadius: '50%' }} />
        <h1>Owner login</h1>
        <p className="muted">For Divine Confections only.</p>
      </div>
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await api('/admin/login', { method: 'POST', body: { password: pw } });
            onDone();
          } catch (e2) {
            setErr(e2.message);
          }
          setBusy(false);
        }}
      >
        <label className="field">
          <span>Password</span>
          <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        </label>
        {err && <p className="error">{err}</p>}
        <button className="btn block" disabled={busy || !pw}>{busy ? 'Checking…' : 'Log in'}</button>
      </form>
      <p className="center small" style={{ marginTop: 16 }}><Link to="/">← Back to the shop</Link></p>
    </div>
  );
}

// Opened from the one-time setup link: choose the owner password.
function Setup() {
  const [params] = useSearchParams();
  const code = params.get('code') || '';
  const [valid, setValid] = useState(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/admin/claim?code=' + encodeURIComponent(code))
      .then((d) => setValid(d.valid))
      .catch(() => setValid(false));
  }, [code]);
  return (
    <div className="wrap page" style={{ maxWidth: 440 }}>
      <div className="center">
        <img src="/img/logo.webp" alt="" width="96" height="96" style={{ margin: '10px auto 14px', borderRadius: '50%' }} />
        <h1>Set the owner password</h1>
      </div>
      {valid === null ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : !valid ? (
        <div className="card stack">
          <p style={{ margin: 0 }}>This setup link has expired or was already used.</p>
          <Link className="btn block" to="/admin">Go to owner login</Link>
        </div>
      ) : (
        <form
          className="card stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            if (pw !== pw2) return setErr("The two passwords don't match.");
            setBusy(true);
            try {
              await api('/admin/claim', { method: 'POST', body: { code, password: pw } });
              window.location.replace('/admin/settings');
            } catch (e2) {
              setErr(e2.message);
              setBusy(false);
            }
          }}
        >
          <p className="small muted" style={{ margin: 0 }}>This password opens the owner pages (orders, menu, settings). Use at least 8 characters. This link works only once.</p>
          <label className="field">
            <span>New password</span>
            <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span>Type it again</span>
            <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
          <label className="row small" style={{ fontWeight: 700 }}>
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
          </label>
          {err && <p className="error">{err}</p>}
          <button className="btn block" disabled={busy || pw.length < 8}>{busy ? 'Saving…' : 'Save password'}</button>
        </form>
      )}
    </div>
  );
}

export default function Admin() {
  const { pathname } = useLocation();
  const [auth, setAuth] = useState('checking');
  const check = () =>
    api('/admin/me')
      .then(() => setAuth('yes'))
      .catch(() => setAuth('no'));
  useEffect(() => {
    check();
  }, []);

  if (pathname.startsWith('/admin/setup')) return <Setup />;
  if (auth === 'checking') return <div className="wrap page">Loading…</div>;
  if (auth === 'no') return <Login onDone={() => setAuth('yes')} />;

  return (
    <>
      <header className="topbar admin-top">
        <div className="wrap">
          <Link to="/admin/orders" className="brand">
            <img src="/img/logo-sm.webp" alt="" width="40" height="40" />
            <span>
              <b>Divine Orders</b>
              <small>Owner view</small>
            </span>
          </Link>
          <nav className="topnav" aria-label="Owner">
            <NavLink to="/admin/orders">Orders</NavLink>
            <NavLink to="/admin/calendar">Calendar</NavLink>
            <NavLink to="/admin/menu">Menu</NavLink>
            <NavLink to="/admin/photos">Photos</NavLink>
            <NavLink to="/admin/settings">Settings</NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Routes>
          <Route index element={<Navigate to="orders" replace />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="bake" element={<Navigate to="/admin/calendar" replace />} />
          <Route path="photos" element={<GalleryAdmin />} />
          <Route path="menu" element={<MenuAdmin />} />
          <Route path="menu/:id" element={<ItemEdit />} />
          <Route path="settings" element={<Settings onLogout={() => setAuth('no')} />} />
          <Route path="*" element={<Navigate to="orders" replace />} />
        </Routes>
      </main>
      <nav className="bottomnav admin-nav" aria-label="Owner">
        <NavItem to="/admin/orders" icon="receipt" label="Orders" />
        <NavItem to="/admin/calendar" icon="calendar" label="Calendar" />
        <NavItem to="/admin/menu" icon="menu" label="Menu" />
        <NavItem to="/admin/photos" icon="photo" label="Photos" />
        <NavItem to="/admin/settings" icon="gear" label="Settings" />
      </nav>
    </>
  );
}
