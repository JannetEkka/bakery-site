import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CHRISTMAS_BOX } from '../gallery.js';
import { useMenu } from '../lib.jsx';
import { ItemCard, Loading } from '../components/ui.jsx';

export default function Menu() {
  const { items, categories, loading, error } = useMenu();
  const [params, setParams] = useSearchParams();
  const active = params.get('c') || 'all';
  const [vegOnly, setVegOnly] = useState(false);
  const [q, setQ] = useState('');

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((i) => (!vegOnly || i.diet !== 'nonveg') && (!term || i.name.toLowerCase().includes(term)));
  }, [items, vegOnly, q]);

  const cats = categories.filter((c) => active === 'all' || c.id === active);

  return (
    <div className="wrap page">
      <h1>Menu</h1>
      <p className="muted">Everything is baked to order. Pick your treats, then choose a date at checkout.</p>

      <div className="sticky-chips">
        <div className="chips" role="tablist" aria-label="Categories">
          <button role="tab" aria-selected={active === 'all'} className={'chip' + (active === 'all' ? ' active' : '')} onClick={() => setParams({})}>All</button>
          {categories.map((c) => (
            <button key={c.id} role="tab" aria-selected={active === c.id} className={'chip' + (active === c.id ? ' active' : '')} onClick={() => setParams({ c: c.id })}>
              {c.name}
            </button>
          ))}
          <Link className="chip" to="/custom?type=hamper">🎁 Gift hampers</Link>
        </div>
      </div>

      <div className="row" style={{ margin: '4px 0 8px' }}>
        <input className="input" type="search" placeholder="Search the menu" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the menu" style={{ flex: 1, minWidth: 0 }} />
        <label className="row small" style={{ fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap' }}>
          <span className="switch">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
            <span />
          </span>
          Veg only
        </label>
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        cats.map((c) => {
          const list = shown.filter((i) => i.category === c.id);
          if (!list.length) return null;
          return (
            <section key={c.id} className="section" style={{ marginTop: 22 }} id={c.id}>
              <h2 style={{ marginBottom: 2 }}>{c.name}</h2>
              <p className="muted small">{c.blurb}</p>
              <div className="grid">
                {list.map((i) => (
                  <ItemCard key={i.id} item={i} />
                ))}
              </div>
            </section>
          );
        })
      )}
      {!loading && !error && cats.every((c) => !shown.some((i) => i.category === c.id)) && <p className="empty muted">Nothing matches that search.</p>}

      <section className="section card hamper">
        <img src={CHRISTMAS_BOX.src} alt={CHRISTMAS_BOX.alt} loading="lazy" />
        <div>
          <h3 style={{ marginBottom: 4 }}>Gift hampers &amp; custom cakes</h3>
          <p className="small muted" style={{ marginBottom: 10 }}>Made to order. Tell us what you'd like and we'll WhatsApp you a price.</p>
          <div className="row wrap-row">
            <Link className="btn mint small" to="/custom?type=hamper">Ask for a hamper</Link>
            <Link className="btn ghost small" to="/gallery">See photos</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
