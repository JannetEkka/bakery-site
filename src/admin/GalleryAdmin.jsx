import { useEffect, useState } from 'react';
import { useMenu } from '../lib.jsx';
import { useAdminFetch } from './af.js';
import { shrink } from './img.js';

// Manju adds photos of cakes and hampers she has made; they appear on the public Gallery page.
export default function GalleryAdmin() {
  const af = useAdminFetch();
  const menu = useMenu();
  const [list, setList] = useState(null);
  const [tags, setTags] = useState([]);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [tag, setTag] = useState('Birthdays');
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = () =>
    af('/admin/gallery')
      .then((d) => {
        setList(d.gallery);
        setTags(d.tags);
      })
      .catch((e) => setMsg(e.message));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const done = async (text) => {
    await load();
    menu.reload();
    setMsg(text);
  };

  async function upload(e) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const blob = await shrink(file);
      await af(`/admin/gallery?caption=${encodeURIComponent(caption)}&tag=${encodeURIComponent(tag)}`, { method: 'POST', body: blob, raw: true, headers: { 'content-type': blob.type } });
      setFile(null);
      setCaption('');
      e.target.reset();
      await done('Photo added. It is now first in the gallery.');
    } catch (e2) {
      setMsg(e2.message);
    }
    setBusy(false);
  }
  const change = (id, patch) => setEdits((x) => ({ ...x, [id]: { ...x[id], ...patch } }));
  async function save(g, extra = {}) {
    try {
      await af(`/admin/gallery/${g.id}`, { method: 'PUT', body: { caption: g.caption, tag: g.tag, ...edits[g.id], ...extra } });
      setEdits((x) => ({ ...x, [g.id]: undefined }));
      await done(extra.top ? 'Moved to the top.' : 'Saved.');
    } catch (e) {
      setMsg(e.message);
    }
  }

  return (
    <div className="wrap page stack" style={{ maxWidth: 760 }}>
      <h1>Photos</h1>
      <p className="muted" style={{ marginTop: -6 }}>Photos here show on the Gallery page for customers. Newest first.</p>

      <form className="card stack" onSubmit={upload}>
        <h2 style={{ margin: 0 }}>Add a photo</h2>
        <label className="btn mint" style={{ cursor: 'pointer' }}>
          {file ? 'Photo chosen ✓ (tap to change)' : 'Choose a photo'}
          <input type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
        {file && <img src={URL.createObjectURL(file)} alt="" style={{ width: 140, height: 140, objectFit: 'cover', borderRadius: 14 }} />}
        <div className="two">
          <label className="field">
            <span>What is it? (optional)</span>
            <input className="input" placeholder="E.g. Two-tier anniversary cake" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength="120" />
          </label>
          <label className="field">
            <span>Type</span>
            <select className="input" value={tag} onChange={(e) => setTag(e.target.value)}>
              {tags.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        <p className="small muted" style={{ margin: 0 }}>Tip: cover or leave out customers' full names and children's names on cakes.</p>
        <button className="btn" disabled={!file || busy}>{busy ? 'Adding…' : 'Add to gallery'}</button>
      </form>
      {msg && <p className="success" role="status">{msg}</p>}

      {list === null ? (
        <div className="skeleton" style={{ height: 300 }} />
      ) : (
        <div className="stack">
          {list.map((g) => {
            const e = edits[g.id] || {};
            const dirty = e.caption !== undefined || e.tag !== undefined;
            return (
              <div className="card flat row" key={g.id} style={{ alignItems: 'flex-start' }}>
                <img src={g.url} alt={g.caption} style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 12, flex: 'none' }} loading="lazy" />
                <div className="stack" style={{ flex: 1, minWidth: 0 }}>
                  <input className="input" value={e.caption ?? g.caption} onChange={(ev) => change(g.id, { caption: ev.target.value })} aria-label="Caption" maxLength="120" />
                  <div className="row wrap-row">
                    <select className="input" style={{ width: 'auto', minHeight: 38 }} value={e.tag ?? g.tag} onChange={(ev) => change(g.id, { tag: ev.target.value })} aria-label="Type">
                      {tags.map((t) => <option key={t}>{t}</option>)}
                    </select>
                    {dirty && <button className="btn small" onClick={() => save(g)}>Save</button>}
                    <button className="btn ghost small" onClick={() => save(g, { top: true })}>Move to top</button>
                    <button
                      className="btn danger small"
                      onClick={async () => {
                        if (!confirm('Remove this photo from the gallery?')) return;
                        await af(`/admin/gallery/${g.id}`, { method: 'DELETE' });
                        await done('Removed.');
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
