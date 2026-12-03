import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMenu } from '../lib.jsx';
import { Icon, Photo } from '../components/ui.jsx';
import { useAdminFetch } from './af.js';

const TAGS = [
  ['speciality', 'Our speciality'],
  ['eggless', 'Eggless'],
  ['sugar-free', 'Sugar-free'],
  ['alcohol-free', 'Alcohol-free'],
  ['vegan', 'Vegan'],
];

// Shrink a phone photo to max 1000px WebP/JPEG before upload, so it loads fast for customers.
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82));
  if (blob && blob.type === 'image/webp') return blob;
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export default function ItemEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const af = useAdminFetch();
  const menu = useMenu();
  const nav = useNavigate();
  const [it, setIt] = useState(null);
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    af('/admin/items').then((d) => {
      setCats(d.categories);
      const found = d.items.find((x) => x.id === id);
      setIt(
        found || {
          id: '',
          name: '',
          category: d.categories[0].id,
          description: '',
          note: '',
          diet: '',
          tags: [],
          available: true,
          featured: false,
          sort: 999,
          variants: [{ id: 'std', label: '', price: '', perLoad: 0 }],
        }
      );
    }).catch((e) => setErr(e.message));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!it) return <div className="wrap page">{err ? <p className="error">{err}</p> : <div className="skeleton" style={{ height: 400 }} />}</div>;
  const set = (p) => setIt((x) => ({ ...x, ...p }));
  const setV = (i, p) => set({ variants: it.variants.map((v, j) => (j === i ? { ...v, ...p } : v)) });

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const newId = isNew ? slug(it.name) : id;
      if (!newId) throw new Error('Give the item a name');
      const variants = it.variants.map((v, i) => ({ ...v, id: v.id || slug(v.label) || 'v' + i }));
      await af(`/admin/items/${newId}`, { method: 'PUT', body: { ...it, variants } });
      menu.reload();
      if (isNew) nav(`/admin/menu/${newId}`, { replace: true });
      setMsg('Saved');
    } catch (e2) {
      setErr(e2.message);
    }
    setBusy(false);
  }

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const blob = await shrink(file);
      const d = await af(`/admin/items/${id}/photo`, { method: 'POST', body: blob, raw: true, headers: { 'content-type': blob.type } });
      set({ photo_id: d.photo_id });
      menu.reload();
      setMsg('Photo updated');
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  return (
    <form className="wrap page stack" style={{ maxWidth: 640 }} onSubmit={save}>
      <Link to="/admin/menu" className="row" style={{ textDecoration: 'none', fontWeight: 800 }}><Icon.back /> Menu</Link>
      <h1>{isNew ? 'New item' : it.name}</h1>

      {!isNew && (
        <div className="row" style={{ alignItems: 'center' }}>
          <div style={{ width: 110, height: 110, borderRadius: 16, overflow: 'hidden', flex: 'none' }}><Photo item={it} /></div>
          <label className="btn mint" style={{ cursor: 'pointer' }}>
            {it.photo_id ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files[0])} />
          </label>
        </div>
      )}

      <label className="field"><span>Name</span><input className="input" value={it.name} onChange={(e) => set({ name: e.target.value })} required /></label>
      <div className="two">
        <label className="field">
          <span>Section</span>
          <select className="input" value={it.category} onChange={(e) => set({ category: e.target.value })}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Veg / non-veg</span>
          <select className="input" value={it.diet} onChange={(e) => set({ diet: e.target.value })}>
            <option value="">Don't show</option>
            <option value="veg">Veg (green dot)</option>
            <option value="egg">Contains egg</option>
            <option value="nonveg">Non-veg (red)</option>
          </select>
        </label>
      </div>
      <label className="field"><span>Description (optional)</span><textarea className="input" value={it.description} onChange={(e) => set({ description: e.target.value })} /></label>
      <label className="field"><span>Small note (optional)</span><input className="input" placeholder="E.g. Stays fresh for 10 days" value={it.note} onChange={(e) => set({ note: e.target.value })} /></label>

      <div>
        <b style={{ color: 'var(--ink)' }}>Sizes and prices</b>
        <p className="small muted" style={{ margin: '2px 0 8px' }}>"Fit in 1 oven load" is how many of this size fit in one oven load (e.g. three 500 g cakes = 3). Use 0 if it doesn't use the oven. Leave price empty if it isn't decided yet.</p>
        <div className="variant-row small muted" style={{ fontWeight: 800 }}><span>Size label</span><span>Price ₹</span><span>Fit in 1 oven load</span><span /></div>
        {it.variants.map((v, i) => (
          <div className="variant-row" key={i} style={{ marginTop: 6 }}>
            <input className="input" placeholder="e.g. 500 g" value={v.label} onChange={(e) => setV(i, { label: e.target.value })} aria-label="Size label" />
            <input className="input" inputMode="numeric" value={v.price ?? ''} onChange={(e) => setV(i, { price: e.target.value.replace(/\D/g, '') })} aria-label="Price" />
            <input className="input" inputMode="decimal" value={v.perLoad} onChange={(e) => setV(i, { perLoad: e.target.value })} aria-label="How many fit in one oven load" />
            <button type="button" className="icon-btn" aria-label="Remove size" onClick={() => set({ variants: it.variants.filter((_, j) => j !== i) })} disabled={it.variants.length === 1}>✕</button>
          </div>
        ))}
        <button type="button" className="btn ghost small" style={{ marginTop: 8 }} onClick={() => set({ variants: [...it.variants, { id: '', label: '', price: '', perLoad: 0 }] })}>+ Add a size</button>
      </div>

      <div>
        <b style={{ color: 'var(--ink)' }}>Labels</b>
        <div className="row wrap-row" style={{ marginTop: 6 }}>
          {TAGS.map(([t, label]) => (
            <button type="button" key={t} className={'chip' + (it.tags.includes(t) ? ' active' : '')} onClick={() => set({ tags: it.tags.includes(t) ? it.tags.filter((x) => x !== t) : [...it.tags, t] })}>{label}</button>
          ))}
        </div>
      </div>

      <label className="spread card flat"><span><b>On online orders</b><br /><span className="small muted">Customers can add it to the cart</span></span><span className="switch"><input type="checkbox" checked={it.available} onChange={(e) => set({ available: e.target.checked })} /><span /></span></label>
      <label className="spread card flat"><span><b>Show on home page</b><br /><span className="small muted">In the "For Christmas" section</span></span><span className="switch"><input type="checkbox" checked={it.featured} onChange={(e) => set({ featured: e.target.checked })} /><span /></span></label>

      {err && <p className="error">{err}</p>}
      {msg && <p className="success">{msg}</p>}
      <div className="actionbar"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>

      {!isNew && (
        <button
          type="button"
          className="btn danger small"
          onClick={async () => {
            if (!confirm(`Delete "${it.name}" from the menu? Past orders keep their details.`)) return;
            await af(`/admin/items/${id}`, { method: 'DELETE' });
            menu.reload();
            nav('/admin/menu');
          }}
        >
          Delete item
        </button>
      )}
    </form>
  );
}
