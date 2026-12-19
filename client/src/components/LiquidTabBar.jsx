import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform, useVelocity, AnimatePresence } from 'framer-motion';
import { House, Pizza, ChefHat, BadgePercent, ShoppingBag } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toggle } from '../store';

/** iPhone / iPad only (iPadOS reports itself as a Mac with touch). */
export const isIOS = () => typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const WIDE = '(min-width: 1024px) and (orientation: landscape)';
/** On iOS: { ios, wide }. wide = iPad in landscape, which uses the glass top bar instead of the bottom tab bar. */
export function useIOSLayout() {
  const [ios] = useState(isIOS);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(WIDE).matches);
  useEffect(() => {
    if (!ios) return; const m = window.matchMedia(WIDE); const f = () => setWide(m.matches);
    f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f);
  }, [ios]);
  return { ios, wide };
}

export const TABS = [['/', 'Home', House], ['/menu', 'Menu', Pizza], ['/builder', 'Build', ChefHat, 'Build your own'], ['/offers', 'Offers', BadgePercent]];
const indexFor = p => p === '/' ? 0 : p.startsWith('/menu') ? 1 : p.startsWith('/builder') ? 2 : p.startsWith('/offers') ? 3 : -1;

/**
 * Picks dark or light ink for the glass from whatever is behind it, like iOS does: walks up from the element
 * under the bar to the first opaque background and checks how bright it is.
 */
function useTone(ref, deps) {
  const [tone, setTone] = useState(null); // null = not measured yet: neutral glass, never a white flash
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); return a < 0.35 ? null : (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  const measure = () => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    let total = 0, n = 0;
    for (const fx of [0.2, 0.5, 0.8]) {
      // topmost-first paint stack under the point: the first thing with a visible background is what shows through the glass
      let l = null;
      for (const node of document.elementsFromPoint(r.left + r.width * fx, r.top + r.height / 2)) {
        if (el.contains(node) || node.closest?.('.lg-bar')) continue;
        if (node === document.body || node === document.documentElement) break; // page not rendered here yet
        if (node.tagName === 'CANVAS' || node.tagName === 'IMG' || node.tagName === 'VIDEO') { l = 0.3; break; }
        const cs = getComputedStyle(node); l = lum(cs.backgroundColor);
        if (l === null && cs.backgroundImage !== 'none' && !cs.backgroundImage.includes('radial')) l = 0.3;
        if (l !== null) break;
      }
      if (l !== null) { total += l; n++; }
    }
    if (!n) return; // nothing rendered behind the bar yet: keep the neutral glass
    const next = total / n < 0.5 ? 'dark' : 'light';
    setTone(t => t === next ? t : next);
  };
  // measure before the browser paints, then again as the new page finishes rendering
  useLayoutEffect(() => { measure(); }); // eslint-disable-line
  useEffect(() => {
    let raf = 0; const q = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
    const timers = [30, 150, 400, 900].map(t => setTimeout(q, t));
    window.addEventListener('scroll', q, { passive: true }); window.addEventListener('resize', q);
    const id = setInterval(q, 1000);
    // re-measure the moment the page renders or changes (lazy pages, data arriving, intro finishing)
    const mo = new MutationObserver(list => { if (list.some(m => m.type === 'childList')) measure(); else q(); }); const root = document.getElementById('root');
    if (root) mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    return () => { mo.disconnect(); timers.forEach(clearTimeout); clearInterval(id); cancelAnimationFrame(raf); window.removeEventListener('scroll', q); window.removeEventListener('resize', q); };
  }, deps); // eslint-disable-line
  return tone;
}

/**
 * Liquid glass segmented control. A glass lens sits on the active tab; press and slide and the lens follows the
 * finger, stretching with the drag speed, then settles on the tab under the finger when you let go.
 */
export function LiquidTabs({ variant = 'bar', className = '' }) {
  const { pathname } = useLocation(); const nav = useNavigate();
  const pill = useRef(null); const [w, setW] = useState(0); const [press, setPress] = useState(false);
  const active = indexFor(pathname); const [hover, setHover] = useState(active);
  const PAD = variant === 'bar' ? 5 : 4;
  const tabW = w ? (w - PAD * 2) / TABS.length : 0;
  const x = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 520, damping: 40, mass: 0.7 });
  const vel = useVelocity(sx);
  const stretch = useTransform(vel, v => 1 + Math.min(Math.abs(v) / 2400, 0.34));
  const squash = useTransform(stretch, s => 1 - (s - 1) * 0.5);
  const lensOpacity = useMotionValue(active >= 0 ? 1 : 0);

  useLayoutEffect(() => {
    const el = pill.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect();
  }, []);
  useEffect(() => { setHover(active); lensOpacity.set(active >= 0 ? 1 : 0); if (tabW && active >= 0) x.set(PAD + active * tabW); }, [active, tabW]); // eslint-disable-line

  const at = cx => { const r = pill.current.getBoundingClientRect(); return Math.min(Math.max(cx - r.left - tabW / 2, PAD), PAD + tabW * (TABS.length - 1)); };
  const follow = e => { const px = at(e.clientX); x.set(px); setHover(Math.round((px - PAD) / tabW)); };
  const down = e => {
    if (!tabW || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId); setPress(true); lensOpacity.set(1);
    if (active < 0) sx.jump(at(e.clientX)); follow(e);
  };
  const move = e => { if (press) follow(e); };
  const up = e => {
    if (!press) return; setPress(false);
    const i = Math.round((at(e.clientX) - PAD) / tabW); x.set(PAD + i * tabW); setHover(i);
    if (TABS[i][0] !== pathname) nav(TABS[i][0]);
  };
  const cancel = () => { setPress(false); setHover(active); lensOpacity.set(active >= 0 ? 1 : 0); if (active >= 0) x.set(PAD + active * tabW); };
  const tone = useTone(pill, [pathname]);

  return (
    <div ref={pill} className={`lg-glass lg-tabs lg-v-${variant} ${tone ? 'on-' + tone : 'on-auto'} ${className}`} role="tablist" aria-label="Main sections"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
      {tabW > 0 && <motion.div aria-hidden className={`lg-lens ${press ? 'is-press' : ''}`}
        style={{ x: sx, width: tabW, scaleX: stretch, scaleY: squash, opacity: lensOpacity }} animate={{ scale: press ? (variant === 'bar' ? 1.16 : 1.1) : 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }} />}
      {TABS.map(([to, label, Icon, long], i) => (
        <button key={to} role="tab" aria-selected={i === active} aria-label={long || label} className={`lg-tab ${i === hover ? 'is-on' : ''}`}
          onClick={e => { if (e.detail === 0) nav(to); }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nav(to); } }}>
          <motion.span animate={{ scale: press && i === hover ? 1.15 : 1, y: press && i === hover ? -1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }} className="lg-tab-in">
            <Icon size={variant === 'bar' ? 22 : 17} strokeWidth={i === hover ? 2.4 : 2} />
            <span className="lg-label">{variant === 'top' ? (long || label) : label}</span>
          </motion.span>
        </button>
      ))}
    </div>
  );
}

/** Bottom tab bar: iPhone, and iPad in portrait. */
export default function LiquidTabBar() {
  const d = useDispatch(); const { pathname } = useLocation();
  const count = useSelector(s => s.cart.items.reduce((a, i) => a + i.qty, 0));
  const round = useRef(null); const tone = useTone(round, [pathname]);
  useEffect(() => { document.documentElement.classList.add('has-tabbar'); return () => document.documentElement.classList.remove('has-tabbar'); }, []);
  return (
    <AnimatePresence>
      <motion.nav key="tabbar" aria-label="Tab bar" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }} className="lg-bar">
        <LiquidTabs variant="bar" />
        <motion.button ref={round} whileTap={{ scale: 0.86 }} onClick={() => d(toggle(true))} aria-label={`Open bag, ${count} items`} className={`lg-glass lg-round ${tone ? 'on-' + tone : 'on-auto'}`}>
          <ShoppingBag size={22} />
          {count > 0 && <span className="lg-badge">{count}</span>}
        </motion.button>
      </motion.nav>
    </AnimatePresence>
  );
}
