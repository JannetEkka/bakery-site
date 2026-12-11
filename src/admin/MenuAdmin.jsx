import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { priceLabel, useMenu } from '../lib.jsx';
import { Photo } from '../components/ui.jsx';
import { useAdminFetch } from './af.js';

export default function MenuAdmin() {
  const af = useAdminFetch();
  const menu = useMenu();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const load = () => af('/admin/items').then(setData).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle(it) {
    try {
      await af(`/admin/items/${it.id}`, { method: 'PUT', body: { ...it, available: !it.available } });
      await load();
      menu.reload();
    } catch (e) {
      setErr(e.message);
    }
  }

  if (!data) return <div className="wrap page">{err ? <p className="error">{err}</p> : <div className="skeleton" style={{ height: 300 }} />}</div>;

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="spread">
        <h1 style={{ margin: 0 }}>Menu</h1>
        <button className="btn small" onClick={() => nav('/admin/menu/new')}>+ New item</button>
      </div>
      <p className="muted">Tap an item to change its price, sizes or photo. The switch shows or hides it on online orders.</p>
      {err && <p className="error">{err}</p>}
      {data.categories.map((c) => (
        <section key={c.id}>
          <div className="day-head"><span>{c.name}</span></div>
          <div className="card" style={{ padding: '4px 14px' }}>
            {data.items.filter((i) => i.category === c.id).map((it) => {
              const p = priceLabel(it);
              return (
                <div className="line" key={it.id}>
                  <Link to={`/admin/menu/${it.id}`} className="thumb"><Photo item={it} /></Link>
                  <Link to={`/admin/menu/${it.id}`} className="info" style={{ textDecoration: 'none', color: 'inherit' }}>
                    <b>{it.name}</b>
                    <span className="small" style={{ color: p ? 'var(--choc)' : '#a46400', fontWeight: 700 }}>{p || 'No price yet'}</span>
                    {!it.photo_id && <span className="small muted"> · {it.image ? 'menu-card picture' : 'no photo'}</span>}
                  </Link>
                  <label className="switch" title={it.available ? 'On online orders' : 'Hidden from online orders'}>
                    <input type="checkbox" checked={it.available} onChange={() => toggle(it)} aria-label={`${it.name} available online`} />
                    <span />
                  </label>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
