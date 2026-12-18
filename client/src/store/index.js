import { configureStore, createSlice } from '@reduxjs/toolkit';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const key = i => i.custom ? 'c:' + JSON.stringify(i.custom) : i.productId;

const cart = createSlice({
  name: 'cart', initialState: { items: load('forno-cart', []), open: false, bump: 0, promo: load('forno-promo', null) },
  reducers: {
    add(s, { payload }) { const k = key(payload); const f = s.items.find(i => key(i) === k); f ? (f.qty += payload.qty || 1) : s.items.push({ ...payload, qty: payload.qty || 1, key: k }); s.bump++; },
    setQty(s, { payload: { key: k, qty } }) { const f = s.items.find(i => i.key === k); if (f) f.qty = Math.max(1, qty); },
    remove(s, { payload }) { s.items = s.items.filter(i => i.key !== payload); },
    clear(s) { s.items = []; s.promo = null; },
    setPromo(s, { payload }) { s.promo = payload; },
    toggle(s, { payload }) { s.open = payload ?? !s.open; },
  },
});
const auth = createSlice({
  name: 'auth', initialState: { user: load('forno-user', null) },
  reducers: { setUser(s, { payload }) { s.user = payload; }, logout(s) { s.user = null; } },
});
const oven = createSlice({ name: 'oven', initialState: { job: null, n: 0 }, reducers: { bake(s, { payload }) { s.job = payload; s.n++; }, ovenDone(s) { s.job = null; } } });
const toast = createSlice({ name: 'toast', initialState: { msg: '', bag: false, n: 0 }, reducers: { show(s, { payload }) { s.msg = payload; s.bag = false; s.n++; }, showBag(s, { payload }) { s.msg = payload; s.bag = true; s.n++; } } });

export const { add, setQty, remove, clear, toggle, setPromo } = cart.actions;
export const { setUser, logout } = auth.actions;
export const { show, showBag } = toast.actions;
export const { bake, ovenDone } = oven.actions;
export const store = configureStore({ reducer: { cart: cart.reducer, auth: auth.reducer, toast: toast.reducer, oven: oven.reducer } });
store.subscribe(() => {
  const { cart: c, auth: a } = store.getState();
  localStorage.setItem('forno-cart', JSON.stringify(c.items)); localStorage.setItem('forno-user', JSON.stringify(a.user)); localStorage.setItem('forno-promo', JSON.stringify(c.promo));
});
