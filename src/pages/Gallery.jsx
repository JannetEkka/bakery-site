import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMenu } from '../lib.jsx';
import { Icon, Loading } from '../components/ui.jsx';

// Photos of cakes and hampers Manju has made. Manju adds more from Admin → Photos.
export default function Gallery() {
  const { gallery = [], gallery_tags = [], loading, error } = useMenu();
  const [params, setParams] = useSearchParams();
  const tag = params.get('tag') || 'All';
  const open = gallery.find((g) => g.id === params.get('photo'));
  const tags = ['All', ...gallery_tags.filter((t) => gallery.some((g) => g.tag === t))];
  const list = tag === 'All' ? gallery : gallery.filter((g) => g.tag === tag);
  const go = (patch, replace) => {
    const next = { ...(tag !== 'All' ? { tag } : {}), ...patch };
    Object.keys(next).forEach((k) => next[k] == null && delete next[k]);
    setParams(next, { replace });
  };

  // Close goes "back" when the photo was opened from this site, so the phone's back button also closes it.
  const close = () => (window.history.state && window.history.state.idx > 0 ? window.history.back() : go({ photo: null }, true));

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <div className="wrap page">
      <h1>Gallery</h1>
      <p className="muted">Cakes and hampers Manju has made for our customers. See one you like? Tap it and ask for one like it.</p>
      <div className="row wrap-row" style={{ margin: '4px 0 14px' }}>
        <Link className="btn" to="/custom"><Icon.cake /> Request a custom cake</Link>
        <Link className="btn ghost" to="/custom?type=hamper">Request a gift hamper</Link>
      </div>

      {tags.length > 2 && (
        <div className="chips" role="tablist" aria-label="Filter photos">
          {tags.map((t) => (
            <button key={t} role="tab" aria-selected={tag === t} className={'chip' + (tag === t ? ' active' : '')} onClick={() => setParams(t === 'All' ? {} : { tag: t }, { replace: true })}>
              {t}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <div className="masonry" style={{ marginTop: 6 }}>
          {list.map((g) => (
            <button key={g.id} type="button" className="tile" onClick={() => go({ photo: g.id })} aria-label={`Open photo: ${g.caption}`}>
              <img src={g.url} alt={g.caption} loading="lazy" />
              {g.caption && <span>{g.caption}</span>}
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={open.caption} onClick={(e) => e.target === e.currentTarget && close()}>
          <button className="close" aria-label="Close" onClick={close}>✕</button>
          <img src={open.url} alt={open.caption} />
          {open.caption && <div className="cap">{open.caption}</div>}
          <div className="nav">
            <Link className="btn" to={`/custom?like=${open.id}${open.tag === 'Hampers' ? '&type=hamper' : ''}`}>Ask for one like this</Link>
          </div>
        </div>
      )}
    </div>
  );
}
