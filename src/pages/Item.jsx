import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { rupees, useCart, useMenu, useToast } from '../lib.jsx';
import { Diet, Icon, Photo, Qty } from '../components/ui.jsx';

export default function Item() {
  const { id } = useParams();
  const { items, categories, loading } = useMenu();
  const cart = useCart();
  const toast = useToast();
  const nav = useNavigate();
  const item = items.find((i) => i.id === id);
  const firstPriced = item && (item.variants.find((v) => v.price != null) || item.variants[0]);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  useEffect(() => {
    setVariantId(firstPriced ? firstPriced.id : null);
  }, [id, firstPriced && firstPriced.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="wrap page"><div className="skeleton" style={{ height: 320 }} /></div>;
  if (!item)
    return (
      <div className="wrap page empty">
        <h1>Item not found</h1>
        <Link className="btn" to="/menu">Back to menu</Link>
      </div>
    );

  const variant = item.variants.find((v) => v.id === variantId) || firstPriced;
  const cat = categories.find((c) => c.id === item.category);
  const canBuy = item.available && variant && variant.price != null;

  return (
    <div className="wrap page">
      <button className="linkbtn row" style={{ textDecoration: 'none', marginBottom: 10 }} onClick={() => (window.history.length > 1 ? nav(-1) : nav('/menu'))}>
        <Icon.back /> Back
      </button>
      <div className="item-page">
        <div className="photo">
          <Photo item={item} big />
        </div>
        <div className="stack">
          {cat && <Link to={`/menu?c=${cat.id}`} className="pill" style={{ textDecoration: 'none' }}>{cat.name}</Link>}
          <h1 className="row" style={{ alignItems: 'center' }}>
            {item.name} <Diet diet={item.diet} />
          </h1>
          <div className="row wrap-row">
            {item.tags.map((t) => (
              <span key={t} className="pill gold">{t === 'speciality' ? 'Our speciality' : t}</span>
            ))}
          </div>
          {item.description && <p>{item.description}</p>}
          {item.note && <p className="muted small">{item.note}</p>}

          {item.variants.length > 1 || item.variants[0].label ? (
            <div>
              <b style={{ color: 'var(--ink)' }}>Choose a size</b>
              <div className="sizes" style={{ marginTop: 8 }}>
                {item.variants.map((v) => (
                  <button key={v.id} type="button" className={'size' + (variant && v.id === variant.id ? ' active' : '')} onClick={() => setVariantId(v.id)} disabled={v.price == null} aria-pressed={variant && v.id === variant.id}>
                    <b>{v.label}</b>
                    <span>{v.price != null ? rupees(v.price) : 'Price soon'}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="amount" style={{ fontSize: '1.8rem' }}>{variant.price != null ? rupees(variant.price) : ''}</div>
          )}

          {!item.available ? (
            <p className="card flat small">This item isn't on online orders yet. Message us on WhatsApp to ask about it.</p>
          ) : variant.price == null ? (
            <p className="card flat small">The price for this item is coming soon. Message us on WhatsApp if you'd like to order it now.</p>
          ) : (
            <div className="row" style={{ marginTop: 6 }}>
              <Qty value={qty} onChange={(n) => setQty(Math.max(1, n))} />
              <span className="muted">= <b style={{ color: 'var(--choc)' }}>{rupees(variant.price * qty)}</b></span>
            </div>
          )}

          <div className="card flat small muted">
            Pre-order only: you'll choose the date at checkout. Delivery in Kolkata and West Bengal; the Porter or Uber fare is shared on WhatsApp.
          </div>

          {canBuy && (
            <div className="actionbar">
              <button
                className="btn"
                onClick={() => {
                  cart.add(item.id, variant.id, qty);
                  toast(`Added ${qty} × ${item.name}${variant.label ? ' ' + variant.label : ''}`);
                  nav('/menu' + (cat ? `?c=${cat.id}` : ''));
                }}
              >
                Add to cart · {rupees(variant.price * qty)}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
