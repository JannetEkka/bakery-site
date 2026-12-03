import { Link } from 'react-router-dom';
import { useMenu } from '../lib.jsx';
import { CakeGallery, Icon, ItemCard, Loading } from '../components/ui.jsx';
import { CHRISTMAS_BOX, HAMPER } from '../gallery.js';
import { rupees } from '../lib.jsx';

export default function Home() {
  const { items, loading, error, config } = useMenu();
  const featured = items.filter((i) => i.featured);
  const xmasPrices = items.filter((i) => i.category === 'christmas' && i.available).flatMap((i) => i.variants.map((v) => v.price)).filter((p) => p != null);
  const delivered = config.orders_delivered || 0;
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <span className="pill" style={{ background: 'rgba(255,255,255,.75)' }}>🎄 Christmas pre-orders are open</span>
            <h1 style={{ marginTop: 14 }}>
              Homebaked with love, <em>in Kolkata.</em>
            </h1>
            <p className="lead">Christmas rum and plum cakes, pound cakes, cookies and savouries, baked fresh for the date you choose. Eggless and sugar-free options.</p>
            <div className="cta">
              <Link className="btn" to="/menu?c=christmas">Order Christmas cakes</Link>
              <Link className="btn ghost" to="/menu">See full menu</Link>
            </div>
            <div className="trust">
              {delivered > 0 && <span className="pill">🎂 {delivered.toLocaleString('en-IN')} orders delivered</span>}
              <span className="pill">Pre-order only</span>
              <span className="pill">FSSAI registered</span>
              <span className="pill">Custom cakes</span>
            </div>
          </div>
          <img className="logo-big" src="/img/logo.webp" alt="Divine Confections logo" width="300" height="300" />
        </div>
      </section>

      <div className="wrap">
        <section className="section">
          <div className="section-head">
            <h2>For Christmas</h2>
            <Link to="/menu?c=christmas">All →</Link>
          </div>
          <Link to="/menu?c=christmas" className="xmas-banner">
            <img src={CHRISTMAS_BOX.src} alt={CHRISTMAS_BOX.alt} />
            <div>
              <b>Christmas cakes &amp; gift boxes</b>
              <span className="small">{xmasPrices.length ? `500 g cakes from ${rupees(Math.min(...xmasPrices))}. Pre-order now.` : 'Pre-order now.'}</span>
            </div>
          </Link>
          {loading ? <Loading /> : error ? <p className="error">{error}</p> : (
            <div className="grid">
              {featured.map((i) => (
                <ItemCard key={i.id} item={i} />
              ))}
            </div>
          )}
        </section>

        <section className="section card">
          <h2>How ordering works</h2>
          <div className="steps" style={{ marginTop: 12 }}>
            <div className="step"><span className="num">1</span><div><b>Pick your treats</b><span className="muted small">Add items from the menu to your cart.</span></div></div>
            <div className="step"><span className="num">2</span><div><b>Choose a date</b><span className="muted small">Pre-orders only. We bake fresh for that day.</span></div></div>
            <div className="step"><span className="num">3</span><div><b>Pay by UPI</b><span className="muted small">Scan the QR or open your UPI app. You get an order number.</span></div></div>
            <div className="step"><span className="num">4</span><div><b>We bake &amp; deliver</b><span className="muted small">Delivery by Porter or Uber. We send you the fare on WhatsApp.</span></div></div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Custom cakes</h2>
            <Link to="/gallery">All photos →</Link>
          </div>
          <p className="muted small" style={{ marginTop: -6 }}>Some of Manju's cakes. Swipe to see more.</p>
          <CakeGallery />
          <p className="muted small" style={{ marginTop: 10 }}>Tell us the occasion, size and flavour. We can make it diabetic-friendly, eggless or vegan, or adjust it for allergies.</p>
          <Link className="btn mint block" to="/custom"><Icon.cake /> Request a custom cake</Link>
        </section>

        <section className="section card hamper">
          <img src={HAMPER.src} alt={HAMPER.alt} loading="lazy" />
          <div>
            <h3 style={{ marginBottom: 4 }}>Gift hampers</h3>
            <p className="small muted" style={{ marginBottom: 10 }}>Made to order. Tell us how many you need and your budget, and we'll WhatsApp you a price.</p>
            <Link className="btn mint small" to="/custom?type=hamper">Ask for a hamper</Link>
          </div>
        </section>

        <section className="section card baker" style={{ gridTemplateColumns: 'auto 1fr', display: 'grid', gap: 16, alignItems: 'center' }}>
          <img src="/img/manju.jpg" alt="Manju Rani Ekka smiling behind three glasses of mango dessert" style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover', objectPosition: '50% 22%' }} />
          <div>
            <h3 style={{ marginBottom: 4 }}>Meet the baker</h3>
            <p className="small" style={{ marginBottom: 6 }}>Manju Rani Ekka started baking professionally at 60, after training at Bakeflix.</p>
            <Link to="/about" style={{ fontWeight: 800 }}>Read her story →</Link>
          </div>
        </section>

        <section className="section card flat" style={{ background: 'var(--cream)' }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span style={{ fontSize: 28 }} aria-hidden="true">📦</span>
            <div>
              <h3 style={{ marginBottom: 4 }}>Pan-India shipping: coming soon</h3>
              <p className="small muted" style={{ margin: 0 }}>For now we deliver within Kolkata and West Bengal. Want a plum cake sent elsewhere? <a href="https://www.instagram.com/divine__confections/" target="_blank" rel="noreferrer">Follow us on Instagram</a> to hear when it starts.</p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
