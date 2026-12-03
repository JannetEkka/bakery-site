import React, { Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import './styles.css';
import { CartProvider, MenuProvider, ToastProvider, useCart, useMenu } from './lib.jsx';
import { Icon, NavItem } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Menu from './pages/Menu.jsx';
import Item from './pages/Item.jsx';
import About from './pages/About.jsx';
import Custom from './pages/Custom.jsx';
import Cart from './pages/Cart.jsx';
import Pay from './pages/Pay.jsx';
import Order from './pages/Order.jsx';
import MyOrders from './pages/MyOrders.jsx';
import Gallery from './pages/Gallery.jsx';

const Admin = lazy(() => import('./admin/Admin.jsx'));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Shop() {
  const { count } = useCart();
  const { config } = useMenu();
  return (
    <>
      {config.notice ? <div className="notice">{config.notice}</div> : null}
      <header className="topbar">
        <div className="wrap">
          <Link to="/" className="brand" aria-label="Divine Confections home">
            <img src="/img/logo-sm.webp" alt="" width="40" height="40" />
            <span>
              <b>Divine Confections</b>
              <small>Homebaked with love · Kolkata</small>
            </span>
          </Link>
          <nav className="topnav" aria-label="Main">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/menu">Menu</NavLink>
            <NavLink to="/gallery">Gallery</NavLink>
            <NavLink to="/custom">Custom cakes</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/orders">My orders</NavLink>
          </nav>
          <Link to="/cart" className="icon-btn cart-btn" aria-label={`Cart, ${count} items`}>
            <Icon.bag />
            {count ? <span className="badge">{count}</span> : null}
          </Link>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <Footer />
      <nav className="bottomnav" aria-label="Main">
        <NavItem to="/" end icon="home" label="Home" />
        <NavItem to="/menu" icon="menu" label="Menu" />
        <NavItem to="/gallery" icon="photo" label="Gallery" />
        <NavItem to="/cart" icon="bag" label="Cart" badge={count} />
        <NavItem to="/orders" icon="receipt" label="My orders" />
      </nav>
    </>
  );
}

function Footer() {
  const { config } = useMenu();
  const wa = String(config.whatsapp_number || '917003886844');
  return (
    <footer className="footer">
      <div className="wrap cols">
        <div>
          <h3>Divine Confections</h3>
          <p>A home bakery in Kolkata, run by Manju Rani Ekka since 2023. Everything is baked to order.</p>
          <p className="small">FSSAI Lic. No. 22822039000395</p>
        </div>
        <div>
          <h3>Order help</h3>
          <p className="small">
            Call / WhatsApp: <a href={`https://wa.me/${wa}`}>+91 {wa.slice(2, 7)} {wa.slice(7)}</a>
            <br />
            Instagram: <a href="https://www.instagram.com/divine__confections/" target="_blank" rel="noreferrer">@divine__confections</a>
          </p>
        </div>
        <div>
          <h3>Delivery</h3>
          <p className="small">Pre-orders only, no same-day orders. Delivery across Kolkata and West Bengal. Pan-India shipping is coming soon.</p>
          <p className="small"><Link to="/admin">Owner login</Link></p>
        </div>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="wrap page empty">
      <h1>Page not found</h1>
      <p className="muted">That page doesn't exist.</p>
      <Link className="btn" to="/menu">See the menu</Link>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollTop />
      <Routes>
        <Route element={<Shop />}>
          <Route index element={<Home />} />
          <Route path="menu" element={<Menu />} />
          <Route path="gallery" element={<Gallery />} />
          <Route path="menu/:id" element={<Item />} />
          <Route path="about" element={<About />} />
          <Route path="custom" element={<Custom />} />
          <Route path="cart" element={<Cart />} />
          <Route path="pay/:id" element={<Pay />} />
          <Route path="order/:id" element={<Order />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route
          path="admin/*"
          element={
            <Suspense fallback={<div className="wrap page">Loading…</div>}>
              <Admin />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ToastProvider>
      <MenuProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </MenuProvider>
    </ToastProvider>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
