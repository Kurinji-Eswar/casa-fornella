import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform, useVelocity, AnimatePresence } from 'framer-motion';
import { House, Pizza, ChefHat, BadgePercent, ShoppingBag } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toggle } from '../store';

/** iPhone / iPad only: is this an iOS device (iPadOS reports itself as a Mac with touch)? */
export const isIOS = () => typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const TABS = [['/', 'Home', House], ['/menu', 'Menu', Pizza], ['/builder', 'Build', ChefHat], ['/offers', 'Offers', BadgePercent]];
const HIDE_ON = ['/builder', '/checkout', '/cart'];            // pages with their own bottom actions
const PAD = 5;                                                 // inner padding of the glass pill
const indexFor = p => p === '/' ? 0 : p.startsWith('/menu') ? 1 : p.startsWith('/builder') ? 2 : p.startsWith('/offers') ? 3 : -1;

/**
 * iOS-style "liquid glass" tab bar. A glass lens sits on the active tab; press and slide along the bar and the
 * lens follows your finger, stretching with the speed of the drag, then settles on the tab you let go of.
 */
export default function LiquidTabBar() {
  const { pathname } = useLocation(); const nav = useNavigate(); const d = useDispatch();
  const count = useSelector(s => s.cart.items.reduce((a, i) => a + i.qty, 0));
  const pill = useRef(null); const [w, setW] = useState(0); const [press, setPress] = useState(false);
  const active = indexFor(pathname); const [hover, setHover] = useState(active);
  const tabW = w ? (w - PAD * 2) / TABS.length : 0;
  const x = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 520, damping: 40, mass: 0.7 });
  const vel = useVelocity(sx);
  const stretch = useTransform(vel, v => 1 + Math.min(Math.abs(v) / 2600, 0.32));
  const squash = useTransform(stretch, s => 1 - (s - 1) * 0.45);

  useLayoutEffect(() => {
    const el = pill.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect();
  }, []);
  useEffect(() => { setHover(active); if (tabW && active >= 0) x.set(PAD + active * tabW); }, [active, tabW]); // eslint-disable-line

  const at = clientX => { const r = pill.current.getBoundingClientRect(); return Math.min(Math.max(clientX - r.left - tabW / 2, PAD), PAD + tabW * (TABS.length - 1)); };
  const follow = e => { const px = at(e.clientX); x.set(px); setHover(Math.round((px - PAD) / tabW)); };
  const down = e => { if (!tabW) return; e.currentTarget.setPointerCapture?.(e.pointerId); setPress(true); follow(e); };
  const move = e => { if (press) follow(e); };
  const up = e => {
    if (!press) return; setPress(false);
    const i = Math.round((at(e.clientX) - PAD) / tabW); x.set(PAD + i * tabW); setHover(i);
    if (TABS[i][0] !== pathname) nav(TABS[i][0]);
  };
  const cancel = () => { setPress(false); setHover(active); if (active >= 0) x.set(PAD + active * tabW); };

  const show = !HIDE_ON.includes(pathname);
  useEffect(() => { document.documentElement.classList.toggle('has-tabbar', show); return () => document.documentElement.classList.remove('has-tabbar'); }, [show]);

  return (
    <AnimatePresence>
      {show && <motion.nav key="tabbar" aria-label="Tab bar" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }} className="lg-bar lg-light">
        <div ref={pill} className="lg-glass lg-pill" role="tablist" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
          {tabW > 0 && (active >= 0 || press) && <motion.div aria-hidden className={`lg-lens ${press ? 'is-press' : ''}`}
            style={{ x: sx, width: tabW, scaleX: stretch, scaleY: squash }} animate={{ scale: press ? 1.14 : 1 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }} />}
          {TABS.map(([to, label, Icon], i) => (
            <button key={to} role="tab" aria-selected={i === active} aria-label={label} tabIndex={0} className={`lg-tab ${i === hover ? 'is-on' : ''}`}
              onClick={e => { if (e.detail === 0) nav(to); }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(to); } }}>
              <motion.span animate={{ scale: press && i === hover ? 1.18 : 1, y: press && i === hover ? -1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }} className="grid place-items-center">
                <Icon size={22} strokeWidth={i === hover ? 2.4 : 2} />
              </motion.span>
              <span className="lg-label">{label}</span>
            </button>
          ))}
        </div>
        <motion.button whileTap={{ scale: 0.88 }} onClick={() => d(toggle(true))} aria-label={`Open bag, ${count} items`} className="lg-glass lg-round">
          <ShoppingBag size={22} />
          {count > 0 && <span className="lg-badge">{count}</span>}
        </motion.button>
      </motion.nav>}
    </AnimatePresence>
  );
}
