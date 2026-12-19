import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, ShoppingBag, User, Menu, X, ChevronDown } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toggle } from '../store';
import { useDialog } from '../hooks';
import { Logo, ease } from './ui';
import { BIZ } from '../content';
import { LiquidTabs, useIOSLayout } from './LiquidTabBar';

const links = [['/', 'Home'], ['/menu', 'Menu'], ['/builder', 'Build your own'], ['/offers', 'Offers']];
export default function Navbar() {
  const [scrolled, setScrolled] = useState(false), [open, setOpen] = useState(false);
  const { pathname } = useLocation(); const d = useDispatch();
  const count = useSelector(s => s.cart.items.reduce((a, i) => a + i.qty, 0)); const bump = useSelector(s => s.cart.bump);
  const user = useSelector(s => s.auth.user);
  const { ios, wide } = useIOSLayout(); const iosTop = ios && wide, iosBottom = ios && !wide; // iPad landscape: glass top tabs; iPhone / iPad portrait: bottom tab bar
  const menuRef = useDialog(open, () => setOpen(false));
  const dark = (['/', '/builder', '/offers', '/catering', '/help'].includes(pathname) || pathname.startsWith('/menu/')) && !scrolled; // pages with a dark top banner
  useEffect(() => { const f = () => setScrolled(window.scrollY > 40); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-[padding,background-color,box-shadow] duration-300 ${scrolled ? (ios ? 'bg-paper/45 py-2.5 shadow-[0_1px_0_rgba(0,0,0,.05)] backdrop-blur-xl backdrop-saturate-150' : 'bg-paper/90 py-2.5 shadow-[0_1px_0_rgba(0,0,0,.06)] backdrop-blur-md') : 'py-5'}`}>
        <div className="container-x flex items-center justify-between gap-4">
          <Logo light={dark} />
          {iosTop ? <nav aria-label="Primary"><LiquidTabs variant="top" /></nav> : !iosBottom && <nav aria-label="Primary" className={`hidden items-center gap-1 rounded-full p-1.5 lg:flex ${dark ? 'bg-white/10 text-white backdrop-blur' : 'bg-ink/5'}`}>
            {links.map(([to, l]) => <NavLink key={l} to={to} end={to === '/'} className={({ isActive }) => `rounded-full px-5 py-2 text-sm font-semibold transition ${isActive && !to.includes('#') ? (dark ? 'bg-white text-ink' : 'bg-ink text-cream') : dark ? 'hover:bg-white/15' : 'hover:bg-ink/8'}`}>{l}</NavLink>)}
          </nav>}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link to="/help#delivery" className={`hidden items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold xl:flex ${dark ? 'bg-white/10 text-white' : 'bg-ink/5'}`} aria-label={`Delivery areas: ${BIZ.place}, see coverage`}><MapPin size={16} className="text-fire" />Delivering in {BIZ.city}<ChevronDown size={14} /></Link>
            <Link to={user ? (user.role === 'admin' ? '/admin' : '/account') : '/login'} aria-label="Account" className="hidden h-11 w-11 sm:grid place-items-center rounded-full bg-fire text-white transition hover:scale-105"><User size={19} /></Link>
            {!iosBottom && <motion.button key={bump} animate={{ scale: [1, 1.18, 1] }} transition={{ duration: .45 }} onClick={() => d(toggle(true))} aria-label={`Open bag, ${count} items`} className="relative grid h-11 w-11 place-items-center rounded-full bg-ink text-cream ring-1 ring-white/10 transition hover:bg-char2">
              <ShoppingBag size={19} />
              <AnimatePresence>{count > 0 && <motion.span key={count} initial={{ scale: 0, y: 6 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-fire px-1 text-xs font-bold text-white">{count}</motion.span>}</AnimatePresence>
            </motion.button>}
            <button className={`grid h-11 w-11 place-items-center rounded-full ${iosBottom ? '' : 'lg:hidden'} ${dark ? 'bg-white/10 text-white' : 'bg-ink/5'}`} onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          </div>
        </div>
      </header>
      <AnimatePresence>
        {open && <motion.div ref={menuRef} role="dialog" aria-modal="true" aria-label="Menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] bg-ink/95 px-6 py-6 text-cream backdrop-blur">
          <div className="flex items-center justify-between"><Logo light /><button data-autofocus onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-11 w-11 place-items-center rounded-full bg-white/10"><X size={20} /></button></div>
          <nav className="mt-14 flex flex-col gap-2">{[...links, ['/help', 'Help'], ['/login', 'Account']].map(([to, l], i) => <motion.div key={l} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .08 * i, ease }}><Link to={to} className="block border-b border-white/10 py-4 font-display text-4xl font-bold">{l}</Link></motion.div>)}</nav>
        </motion.div>}
      </AnimatePresence>
    </>
  );
}
