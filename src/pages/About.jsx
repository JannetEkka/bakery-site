import { Link } from 'react-router-dom';
import { Icon } from '../components/ui.jsx';

export default function About() {
  return (
    <div className="wrap page">
      <div className="baker">
        <div className="portrait">
          <img src="/img/manju.jpg" alt="Manju Rani Ekka at home, smiling behind three glasses of layered mango dessert" />
        </div>
        <div className="stack">
          <span className="pill">Owner &amp; baker</span>
          <h1>Manju Rani Ekka</h1>
          <p className="quote">She restarted her life at 60, to follow her passion for creativity.</p>
          <p>
            Manju started Divine Confections in 2023, after completing her baking course at{' '}
            <a href="https://bakeflix.co" target="_blank" rel="noreferrer">Bakeflix.co</a> (formerly European Baking Academy). Today she bakes from her home kitchen in Kolkata, and every order is made by her.
          </p>
          <p>
            Divine Confections offers breads, dry and cream cakes, savouries, sweets and beverages. Items can be adjusted to be diabetic-friendly, for allergies, and as veg, non-veg or vegan.
          </p>
          <div className="facts">
            <div className="fact"><b>2023</b><span className="small muted">Started baking for customers</span></div>
            <div className="fact"><b>Bakeflix</b><span className="small muted">Trained baker</span></div>
            <div className="fact"><b>FSSAI</b><span className="small muted">Lic. No. 22822039000395</span></div>
          </div>
          <figure style={{ margin: '8px 0 0' }}>
            <img src="/img/manju-communion.webp" alt="Manju beside a two-tier First Holy Communion cake with a gold chalice topper" loading="lazy" style={{ width: '100%', maxWidth: 380, borderRadius: 20, boxShadow: 'var(--shadow)' }} />
            <figcaption className="small muted" style={{ marginTop: 6 }}>Manju with a First Holy Communion cake she made.</figcaption>
          </figure>
          <div className="row wrap-row" style={{ marginTop: 8 }}>
            <Link className="btn" to="/menu">See the menu</Link>
            <Link className="btn ghost" to="/gallery">Gallery</Link>
            <a className="btn ghost" href="https://www.instagram.com/divine__confections/" target="_blank" rel="noreferrer">
              <Icon.insta /> Follow on Instagram
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
