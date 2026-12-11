import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// ---------- API ----------
export async function api(path, { method = 'GET', body, headers, raw } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: raw ? headers : body ? { 'content-type': 'application/json', ...headers } : headers,
    body: raw ? body : body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {}
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- safe storage ----------
export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch (_) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  },
};

// ---------- formatting ----------
export const rupees = (n) => (n == null ? '' : '₹' + Number(n).toLocaleString('en-IN'));
export const fmtDate = (ymd, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  ymd ? new Date(ymd + 'T00:00:00Z').toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' }) : '';
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';
// Mom's own photo first; otherwise the picture from the menu card (shown with "Picture for illustration").
export const photoUrl = (item) => (item && item.photo_id ? `/api/img/${item.photo_id}` : (item && item.image) || null);
export const isIllustration = (item) => !!item && !item.photo_id && !!item.image && item.image_note === 'illustration';
export const sizeLine = (item) => (item.variants.length > 1 ? item.variants.map((v) => v.label).filter(Boolean).join(' · ') : item.variants[0]?.label || '');
export const priceLabel = (item) => {
  const prices = item.variants.map((v) => v.price).filter((p) => p != null);
  if (!prices.length) return null;
  const min = Math.min(...prices);
  return item.variants.length > 1 && prices.length > 1 && Math.max(...prices) !== min ? `from ${rupees(min)}` : rupees(min);
};
export const waLink = (number, text) => `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

export const STATUS_LABEL = {
  enquiry: 'Request received',
  awaiting_payment: 'Waiting for payment',
  payment_claimed: 'Payment being checked',
  paid: 'Paid · confirmed',
  baking: 'Baking',
  sent: 'On the way / ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
export const STATUS_PILL = {
  enquiry: 'gold',
  awaiting_payment: 'warn',
  payment_claimed: 'warn',
  paid: 'ok',
  baking: 'ok',
  sent: 'ok',
  delivered: 'ok',
  cancelled: 'bad',
};

// ---------- menu (fetched once) ----------
const MenuCtx = createContext(null);
export function MenuProvider({ children }) {
  const [state, setState] = useState({ loading: true, error: null, items: [], categories: [], config: {} });
  const load = useCallback(() => {
    api('/menu')
      .then((d) => setState({ loading: false, error: null, ...d }))
      .catch((e) => setState((s) => ({ ...s, loading: false, error: e.message })));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return <MenuCtx.Provider value={{ ...state, reload: load }}>{children}</MenuCtx.Provider>;
}
export const useMenu = () => useContext(MenuCtx);

// ---------- cart ----------
const CartCtx = createContext(null);
export function CartProvider({ children }) {
  const [lines, setLines] = useState(() => store.get('dc_cart', []));
  useEffect(() => {
    store.set('dc_cart', lines);
  }, [lines]);
  const api_ = useMemo(
    () => ({
      lines,
      count: lines.reduce((a, l) => a + l.qty, 0),
      add(itemId, variantId, qty = 1) {
        setLines((ls) => {
          const i = ls.findIndex((l) => l.itemId === itemId && l.variantId === variantId);
          if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: Math.min(50, l.qty + qty) } : l));
          return [...ls, { itemId, variantId, qty }];
        });
      },
      setQty(itemId, variantId, qty) {
        setLines((ls) => (qty <= 0 ? ls.filter((l) => !(l.itemId === itemId && l.variantId === variantId)) : ls.map((l) => (l.itemId === itemId && l.variantId === variantId ? { ...l, qty: Math.min(50, qty) } : l))));
      },
      clear() {
        setLines([]);
      },
    }),
    [lines]
  );
  return <CartCtx.Provider value={api_}>{children}</CartCtx.Provider>;
}
export const useCart = () => useContext(CartCtx);

// Lines joined with menu data; drops lines whose item vanished.
export function useCartDetails() {
  const { items } = useMenu();
  const cart = useCart();
  return useMemo(() => {
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    const rows = cart.lines
      .map((l) => {
        const item = byId[l.itemId];
        const variant = item && item.variants.find((v) => v.id === l.variantId);
        if (!item || !variant) return null;
        const ok = item.available && variant.price != null;
        return { ...l, item, variant, ok, total: ok ? variant.price * l.qty : 0 };
      })
      .filter(Boolean);
    const subtotal = rows.reduce((a, r) => a + r.total, 0);
    const loads = rows.reduce((a, r) => a + (r.ok && r.variant.perLoad > 0 ? r.qty / r.variant.perLoad : 0), 0);
    return { rows, subtotal, loads: Math.round(loads * 100) / 100, hasProblem: rows.some((r) => !r.ok) };
  }, [items, cart.lines]);
}

// ---------- my orders on this phone ----------
export const myOrders = {
  list: () => store.get('dc_orders', []),
  add(id, token, kind) {
    const l = store.get('dc_orders', []).filter((o) => o.id !== id);
    l.unshift({ id, token, kind, at: new Date().toISOString() });
    store.set('dc_orders', l.slice(0, 30));
  },
};

// ---------- toast ----------
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), 2600);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <ToastCtx.Provider value={setT}>
      {children}
      {t && (
        <div className="toast" role="status">
          {t}
        </div>
      )}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
