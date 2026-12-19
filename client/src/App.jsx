import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { api } from './api';
import { setUser, logout } from './store';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import LiquidTabBar, { useIOSLayout } from './components/LiquidTabBar';
import { Toast } from './components/ui';
import OvenOverlay from './components/OvenOverlay';
import Landing from './pages/Landing';
import Builder from './pages/Builder';
import { Offers, Catering, Help } from './pages/Info';
import { Menu, PizzaDetail } from './pages/Menu';
import { Cart, Checkout, PaymentResult } from './pages/Shop';
import { Login, Register, Verify, Forgot, Reset } from './pages/Auth';
import { AccountLayout, Dashboard, Orders, Track, Profile } from './pages/Account';
import { AdminLayout, Overview, AdminOrders, Inventory, AdminProducts } from './pages/admin/Admin';

function useSession() {
  const d = useDispatch();
  useEffect(() => {
    api('/auth/me').then(r => d(setUser(r.user))).catch(e => { if (e.status === 401) d(logout()); });
    const out = () => d(logout()); window.addEventListener('cf-signed-out', out); return () => window.removeEventListener('cf-signed-out', out);
  }, []); // eslint-disable-line
}

export default function App() {
  useSession();
  const { ios, wide } = useIOSLayout();
  const loc = useLocation(); const admin = loc.pathname.startsWith('/admin'); const bare = ['/login', '/register', '/verify', '/forgot', '/reset', '/admin/login'].includes(loc.pathname);
  useEffect(() => { if (loc.hash) setTimeout(() => document.querySelector(loc.hash)?.scrollIntoView({ behavior: 'smooth' }), 120); else window.scrollTo(0, 0); }, [loc.pathname, loc.hash]);
  return (
    <>
      <a href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); document.getElementById('main')?.scrollIntoView(); }} className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-full bg-fire px-5 py-3 font-semibold text-white focus:translate-y-0">Skip to content</a>
      {!admin && !bare && <Navbar />}
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={loc} key={loc.pathname.startsWith('/account') ? '/account' : loc.pathname.startsWith('/admin') ? '/admin' : loc.pathname}>
          <Route path="/" element={<Landing />} />
          <Route path="/menu" element={<Menu />} /><Route path="/menu/:id" element={<PizzaDetail />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/offers" element={<Offers />} /><Route path="/catering" element={<Catering />} /><Route path="/help" element={<Help />} /><Route path="/reset" element={<Reset />} />
          <Route path="/cart" element={<Cart />} /><Route path="/checkout" element={<Checkout />} /><Route path="/payment/result" element={<PaymentResult />} />
          <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} /><Route path="/verify" element={<Verify />} /><Route path="/forgot" element={<Forgot />} />
          <Route path="/account" element={<AccountLayout />}><Route index element={<Dashboard />} /><Route path="orders" element={<Orders />} /><Route path="track/:id" element={<Track />} /><Route path="profile" element={<Profile />} /></Route>
          <Route path="/admin/login" element={<Login admin />} />
          <Route path="/admin" element={<AdminLayout />}><Route index element={<Overview />} /><Route path="orders" element={<AdminOrders />} /><Route path="inventory" element={<Inventory />} /><Route path="products" element={<AdminProducts />} /></Route>
          <Route path="*" element={<div className="grid min-h-screen place-items-center bg-cream text-center"><div><h1 className="text-7xl font-extrabold">404</h1><a href="/" className="btn-fire mt-6">Back home</a></div></div>} />
        </Routes>
      </AnimatePresence>
      {!admin && !bare && loc.pathname !== '/builder' && <Footer />}
      {!admin && <CartDrawer />}
      {!admin && !bare && ios && !wide && <LiquidTabBar />}
      <OvenOverlay />
      <Toast />
    </>
  );
}
