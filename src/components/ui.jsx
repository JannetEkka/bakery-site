import { Link, NavLink } from 'react-router-dom';
import { isIllustration, photoUrl, priceLabel, sizeLine, useCart, useMenu, useToast } from '../lib.jsx';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const Icon = {
  home: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></svg>),
  menu: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M4 7h16M4 12h16M4 17h10" /></svg>),
  cake: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z" /><path d="M4 16c2 1.5 4 1.5 5.3 0 1.4 1.5 3.4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0" /><path d="M12 11V7" /><path d="M12 7c-1 0-1.5-.8-1.5-1.6S12 3 12 3s1.5 1.6 1.5 2.4S13 7 12 7z" /></svg>),
  bag: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>),
  receipt: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>),
  calendar: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" /></svg>),
  photo: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>),
  heart: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>),
  plus: (p) => (<svg width="20" height="20" viewBox="0 0 24 24" {...S} strokeWidth="2.4" {...p}><path d="M12 5v14M5 12h14" /></svg>),
  back: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><path d="M15 18 9 12l6-6" /></svg>),
  wa: (p) => (<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3z" /></svg>),
  bell: (p) => (<svg width="22" height="22" viewBox="0 0 24 24" {...S} {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>),
  oven: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 8h18" /><rect x="7" y="11" width="10" height="6" rx="1" /><path d="M7 6h.01M10 6h.01" /></svg>),
  gear: (p) => (<svg width="24" height="24" viewBox="0 0 24 24" {...S} {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>),
  insta: (p) => (<svg width="20" height="20" viewBox="0 0 24 24" {...S} {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></svg>),
};

// Drawn placeholders, used until Mom adds a real photo.
const ART = {
  christmas: (
    <svg viewBox="0 0 64 64" fill="none" stroke="#5b2e1e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 34h44v14a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z" fill="#8a4a2c" stroke="#5b2e1e" />
      <path d="M10 34c0-6 10-10 22-10s22 4 22 10c-3 3-6 1-8 3s-5-1-7 1-5-1-7 1-5-1-7 1-5-1-7 1-5-1-8-3z" fill="#fbf3e6" />
      <circle cx="21" cy="42" r="1.6" fill="#c0392b" stroke="none" /><circle cx="30" cy="46" r="1.6" fill="#e2b04a" stroke="none" />
      <circle cx="40" cy="41" r="1.6" fill="#c0392b" stroke="none" /><circle cx="46" cy="47" r="1.6" fill="#e2b04a" stroke="none" />
      <path d="M32 24c-2-6 2-10 6-12M32 24c3-4 8-4 11-2" stroke="#2e7d4f" />
      <circle cx="31" cy="21" r="2.6" fill="#c0392b" stroke="none" /><circle cx="35" cy="22" r="2.6" fill="#c0392b" stroke="none" />
    </svg>
  ),
  loaves: (
    <svg viewBox="0 0 64 64" fill="none" stroke="#5b2e1e" strokeWidth="2.2" strokeLinejoin="round">
      <path d="M8 30c0-6 6-10 12-10h24c6 0 12 4 12 10v18a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="#d9a066" />
      <path d="M8 30c0-6 6-10 12-10h24c6 0 12 4 12 10" fill="#b8733f" />
      <path d="M20 28c2-2 4-2 6 0M30 27c2-2 4-2 6 0M40 28c2-2 4-2 6 0" strokeLinecap="round" />
    </svg>
  ),
  sweet: (
    <svg viewBox="0 0 64 64" fill="none" stroke="#5b2e1e" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M16 34h32l-4 20H20z" fill="#f2d3a8" />
      <path d="M20 34l2 20M28 34l1 20M36 34l-1 20M44 34l-2 20" strokeWidth="1.4" />
      <path d="M14 34c-2-8 4-14 10-14 2-6 14-6 16 0 6 0 12 6 10 14z" fill="#6b3a24" />
      <circle cx="26" cy="27" r="1.6" fill="#fbf3e6" stroke="none" /><circle cx="36" cy="25" r="1.6" fill="#fbf3e6" stroke="none" /><circle cx="42" cy="30" r="1.6" fill="#fbf3e6" stroke="none" />
    </svg>
  ),
  savoury: (
    <svg viewBox="0 0 64 64" fill="none" stroke="#5b2e1e" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M32 12 54 50H10z" fill="#e3a94f" />
      <path d="M32 12 40 50" />
      <path d="M18 44c4-2 8-2 12 0M36 42c4-2 8-2 12 0" strokeWidth="1.6" />
      <path d="M50 14c2 2 2 5 0 7M55 12c3 4 3 8 0 12" stroke="#2e7d4f" strokeWidth="1.8" />
    </svg>
  ),
  beverages: (
    <svg viewBox="0 0 64 64" fill="none" stroke="#5b2e1e" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      <path d="M18 16h28l-4 38H22z" fill="#7b3f8c" fillOpacity="0.8" />
      <path d="M19 26h26" stroke="#fbf3e6" />
      <circle cx="44" cy="16" r="7" fill="#a8d672" />
      <path d="M30 10l6 30" stroke="#2e7d4f" />
    </svg>
  ),
};
export function Art({ category, big }) {
  return <div className={'art' + (big ? ' big' : '')} aria-hidden="true">{ART[category] || ART.sweet}</div>;
}

export function Photo({ item, big, label = true }) {
  const src = photoUrl(item);
  if (!src) return <Art category={item.category} big={big} />;
  return (
    <>
      <img src={src} alt={item.name} loading="lazy" />
      {label && isIllustration(item) && <span className="illus">Picture for illustration</span>}
    </>
  );
}

export function Diet({ diet }) {
  if (!diet) return null;
  const label = diet === 'veg' ? 'Vegetarian' : diet === 'nonveg' ? 'Non-vegetarian' : 'Contains egg';
  return <span className={'diet ' + diet} title={label} aria-label={label} role="img" />;
}

export function ItemCard({ item }) {
  const cart = useCart();
  const toast = useToast();
  const price = priceLabel(item);
  const single = item.variants.length === 1 ? item.variants[0] : null;
  const canQuickAdd = item.available && single && single.price != null;
  const tag = item.tags.includes('speciality') ? 'Our speciality' : item.tags.includes('eggless') ? 'Eggless' : item.tags.includes('alcohol-free') ? 'Alcohol-free' : null;
  return (
    <Link to={`/menu/${item.id}`} className="item">
      <div className="ph">
        <Photo item={item} />
        {tag && <span className="pill choc tag">{tag}</span>}
      </div>
      <div className="body">
        <div className="row" style={{ alignItems: 'flex-start', gap: 6 }}>
          <Diet diet={item.diet} />
          <span className="name">{item.name}</span>
        </div>
        {item.description && <p className="desc">{item.description}</p>}
        {sizeLine(item) && (
          <span className="sizes-mini" aria-label={`Sizes: ${sizeLine(item)}`}>
            {sizeLine(item).split(' · ').map((l) => <span key={l}>{l}</span>)}
          </span>
        )}
        <div className="foot">
          {!item.available ? (
            <span className="small muted">Not on online orders yet</span>
          ) : price ? (
            <span className="price">{price}</span>
          ) : (
            <span className="small muted">Price coming soon</span>
          )}
          {item.available && (
            <button
              className="add-mini"
              aria-label={`Add ${item.name}`}
              disabled={!price}
              onClick={(e) => {
                if (!canQuickAdd) return; // multi-size items open the item page to choose a size
                e.preventDefault();
                cart.add(item.id, single.id, 1);
                toast(`Added ${item.name}`);
              }}
            >
              <Icon.plus />
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

export function Qty({ value, onChange, small, min = 1 }) {
  return (
    <div className={'qty' + (small ? ' small' : '')}>
      <button type="button" aria-label="Less" onClick={() => onChange(value - 1)} disabled={value <= min - 1}>−</button>
      <span aria-live="polite">{value}</span>
      <button type="button" aria-label="More" onClick={() => onChange(Math.min(50, value + 1))}>+</button>
    </div>
  );
}

export function NavItem({ to, icon, label, badge, end }) {
  const I = Icon[icon];
  return (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
      <I />
      <span>{label}</span>
      {badge ? <span className="badge">{badge}</span> : null}
    </NavLink>
  );
}

export function Loading() {
  return (
    <div className="grid" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="skeleton" style={{ aspectRatio: '3/4' }} />
      ))}
    </div>
  );
}

export function CakeGallery({ limit = 8 }) {
  const { gallery = [], loading } = useMenu();
  if (loading) return <div className="skeleton" style={{ height: 300 }} />;
  return (
    <div className="shots" role="list" aria-label="Cakes and hampers made by Manju">
      {gallery.slice(0, limit).map((g) => (
        <Link key={g.id} to={`/gallery?photo=${g.id}`} role="listitem" className="shot">
          <img src={g.url} alt={g.caption} loading="lazy" />
          <span>{g.caption}</span>
        </Link>
      ))}
      {gallery.length > limit && (
        <Link to="/gallery" className="shot more" role="listitem">
          <b>+{gallery.length - limit}</b>
          <span>See all photos</span>
        </Link>
      )}
    </div>
  );
}

export function useConfig() {
  return useMenu().config || {};
}
