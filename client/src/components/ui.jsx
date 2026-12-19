import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, Clock, Pizza, WifiOff, Flame, Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect } from 'react';
import { add, toggle, show, showBag, setQty, remove, bake } from '../store';
import { inr } from '../api';
import { useCountUp } from '../hooks';
import { SPICE, ALLERGEN_LABEL } from '../pricing';

export const ease = [0.22, 1, 0.36, 1];

export function Reveal({ children, delay = 0, y = 36, className = '', as = 'div' }) {
  const r = useReducedMotion(); const M = motion[as];
  return <M className={className} initial={r ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: .8, delay, ease }}>{children}</M>;
}
export const Stagger = ({ children, className = '', gap = .09 }) => {
  const r = useReducedMotion();
  return <motion.div className={className} initial={r ? 'show' : 'hide'} whileInView="show" viewport={{ once: true, margin: '-60px' }} transition={{ staggerChildren: gap }}>{children}</motion.div>;
};
export const Item = ({ children, className = '' }) => <motion.div className={className} variants={{ hide: { opacity: 0, y: 40, scale: .97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: .75, ease } } }}>{children}</motion.div>;

export function Price({ value, className = '' }) { const v = useCountUp(value); return <span className={className}>{inr(v)}</span>; }

/** Casa Fornella brand mark: a wood-fired dome oven (wedge-stone arch, chimney, flame) on a fire-orange badge. */
export const LogoMark = ({ size = 42, className = '' }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} className={className} aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#ff5a1f" />
    <circle cx="24" cy="24" r="21.2" fill="none" stroke="#fbf7f0" strokeOpacity=".35" strokeWidth=".8" />
    <rect x="27.6" y="9.2" width="5.2" height="7.4" rx="1" fill="#fbf7f0" />
    <rect x="26.9" y="8.4" width="6.6" height="1.8" rx=".9" fill="#fbf7f0" />
    <path d="M9.5 34C9.5 21.6 16.2 14.6 24 14.6S38.5 21.6 38.5 34Z" fill="#fbf7f0" />
    <path d="M15.6 34v-5.4a8.4 8.4 0 0 1 16.8 0V34" fill="none" stroke="#ff5a1f" strokeWidth="1.1" strokeDasharray="2.1 1.5" />
    <path d="M17.6 34v-5.2a6.4 6.4 0 0 1 12.8 0V34Z" fill="#1c110b" />
    <path d="M24 33.4c-3.2-1.3-2.9-4.4-1.2-6 .1 1.6 1.2 2.1 1.7 1 .9-1.9.1-3.5.1-3.5 3.4 1.9 3.6 6.8-.6 8.5Z" fill="#ffb347" />
    <path d="M24 33.4c-1.4-.6-1.3-2-.5-2.8.1.8.6 1 .8.5.4-.9 0-1.6 0-1.6 1.6.9 1.7 3.1-.3 3.9Z" fill="#fff1c9" />
    <rect x="7.5" y="34" width="33" height="3.2" rx="1.6" fill="#fbf7f0" />
  </svg>
);
export function Logo({ light, compact }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Casa Fornella Pizzeria, home">
      <motion.span initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ duration: .9, ease }} className="grid shrink-0 place-items-center rounded-full shadow-glow"><LogoMark size={42} /></motion.span>
      {!compact && <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .35, duration: .7, ease }} className={`flex flex-col leading-none ${light ? 'text-white' : 'text-ink'}`}>
        <span className="font-display text-[1.35rem] font-extrabold tracking-tight">Casa Fornella</span>
        <span className={`mt-1 text-[.6rem] font-bold uppercase tracking-[.42em] ${light ? 'text-ember' : 'text-fire'}`}>Pizzeria</span>
      </motion.span>}
    </Link>
  );
}

export const DietBadge = ({ p, className = '' }) => (
  <span className={`chip gap-1 bg-black/60 text-white backdrop-blur ${className}`}><Leaf size={12} className={p.vegan || p.vegetarian ? 'text-green-400' : 'text-red-400'} />{p.vegan ? 'Vegan' : p.vegetarian ? 'Vegetarian' : 'Contains meat or fish'}</span>
);
/** Indian-style veg / non-veg mark. */
export const VegMark = ({ veg, className = '' }) => (
  <span role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} title={veg ? 'Vegetarian' : 'Contains meat or seafood'} className={`grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border-2 bg-white ${veg ? 'border-green-600' : 'border-[#9a3412]'} ${className}`}>
    <span className={`h-2 w-2 rounded-full ${veg ? 'bg-green-600' : 'bg-[#9a3412]'}`} />
  </span>
);
export const SpiceMeter = ({ level = 0, className = '' }) => (
  <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`Spice: ${SPICE[level]}`} title={SPICE[level]}>
    {[1, 2, 3].map(i => <Flame key={i} size={13} className={i <= level ? 'text-fire' : 'text-ink/20'} fill={i <= level ? 'currentColor' : 'none'} />)}
  </span>
);

/** Product tile: rendered pizza on a dark plate, facts row, and Add that becomes a quantity stepper. */
export function PizzaCard({ p }) {
  const d = useDispatch(); const line = useSelector(s => s.cart.items.find(i => i.key === p.id));
  const addIt = () => { d(add({ productId: p.id, name: p.name, price: p.price, image: p.image })); d(bake({ product: p, name: p.name, image: p.image })); d(showBag(`${p.name} added to your bag`)); };
  const allergens = p.allergens.map(a => ALLERGEN_LABEL[a]).join(', ');
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-ink/[.06] shadow-[0_18px_40px_-28px_rgba(40,20,5,.45)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_30px_60px_-30px_rgba(40,20,5,.55)]">
      <Link to={`/menu/${p.id}`} className="relative block aspect-[5/4] overflow-hidden bg-[radial-gradient(ellipse_at_50%_40%,#3b2b1f_0%,#1c1511_72%)]" aria-label={`${p.name}, details`}>
        <img loading="lazy" decoding="async" src={p.image} alt={`${p.name}: ${p.ingredients.slice(1).join(', ')}`} className="absolute inset-0 h-full w-full object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-[1.06]" />
        {p.tags[0] && <span className="chip absolute left-4 top-4 bg-fire text-white">{p.tags[0]}</span>}
        <VegMark veg={p.vegetarian} className="absolute right-4 top-4" />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-bold uppercase tracking-[.18em] text-fire">{p.kind}</p>
        <h3 className="mt-1 text-xl font-bold leading-tight"><Link to={`/menu/${p.id}`} className="hover:text-fire">{p.name}</Link></h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-ink/70">{p.desc}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/65">
          <SpiceMeter level={p.spice} /><span className="flex items-center gap-1"><Clock size={12} />~{p.mins} min</span><span>{allergens ? `Contains ${allergens.toLowerCase()}` : 'No major allergens'}</span>
        </div>
        <div className="mt-auto flex items-center justify-between pt-5">
          <span className="font-display text-2xl font-extrabold">{inr(p.price)}</span>
          {line ? (
            <div className="flex items-center gap-1 rounded-full bg-ink p-1 text-cream" role="group" aria-label={`${p.name} quantity`}>
              <button onClick={() => line.qty > 1 ? d(setQty({ key: line.key, qty: line.qty - 1 })) : d(remove(line.key))} aria-label={`One fewer ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-white/15"><Minus size={15} /></button>
              <span className="w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">{line.qty}</span>
              <button onClick={() => d(setQty({ key: line.key, qty: line.qty + 1 }))} aria-label={`One more ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full bg-fire text-white transition-colors hover:bg-[#ff6e3a]"><Plus size={15} /></button>
            </div>
          ) : (
            <button onClick={addIt} aria-label={`Add ${p.name} to bag`} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-fire px-5 text-sm font-bold text-white transition-[background-color,transform] duration-200 hover:bg-[#ff6e3a] active:scale-95"><Plus size={16} />Add</button>
          )}
        </div>
      </div>
    </article>
  );
}

export function Toast() {
  const { msg, n, bag } = useSelector(s => s.toast); const d = useDispatch();
  useEffect(() => { if (!msg) return; const t = setTimeout(() => d(show('')), 2400); return () => clearTimeout(t); }, [n]); // eslint-disable-line
  return (
    <div role="status" aria-live="polite" className="toast-dock pointer-events-none fixed bottom-6 left-1/2 z-[80] -translate-x-1/2">
      <AnimatePresence>{msg && <motion.div key={n} initial={{ y: 30, opacity: 0, scale: .95 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: .4, ease }} className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink px-5 py-3 text-sm font-medium text-cream shadow-2xl">
        <span className="h-2 w-2 rounded-full bg-fire" />{msg}{bag && <button onClick={() => d(toggle(true))} className="font-bold text-ember">View bag</button>}</motion.div>}</AnimatePresence>
    </div>
  );
}

export const Spinner = () => <div role="status" className="grid place-items-center py-24"><div className="h-9 w-9 animate-spin rounded-full border-[3px] border-fire/25 border-t-fire" /></div>;
export const PageShell = ({ children, className = '' }) => (
  <motion.main id="main" tabIndex={-1} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10, transition: { duration: .22 } }} transition={{ duration: .5, ease }} className={className}>{children}</motion.main>
);

export const SkeletonCard = () => (
  <div className="overflow-hidden rounded-xl3 bg-white shadow-soft" aria-hidden>
    <div className="aspect-[5/4] animate-pulse bg-ink/10" />
    <div className="space-y-3 p-5 pb-6"><div className="h-3 w-1/3 animate-pulse rounded bg-ink/10" /><div className="h-6 w-2/3 animate-pulse rounded bg-ink/10" /><div className="h-3 w-full animate-pulse rounded bg-ink/10" /><div className="flex justify-between pt-2"><div className="h-7 w-20 animate-pulse rounded bg-ink/10" /><div className="h-11 w-11 animate-pulse rounded-full bg-ink/10" /></div></div>
  </div>
);
export const SkeletonGrid = ({ n = 4, className = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-4' }) => <div role="status" aria-label="Loading" className={className}>{Array.from({ length: n }).map((_, i) => <SkeletonCard key={i} />)}</div>;
export function EmptyState({ title, text, action, to, icon: Icon = Pizza }) {
  return (
    <div className="mx-auto max-w-sm py-16 text-center"><span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-fire/10 text-fire"><Icon size={34} /></span><h2 className="mt-5 font-display text-2xl font-bold">{title}</h2><p className="mt-1.5 text-ink/70">{text}</p>
      {action && (to ? <Link to={to} className="btn-fire mt-6">{action}</Link> : null)}</div>
  );
}
export const ErrorState = ({ onRetry }) => <div className="mx-auto max-w-sm py-16 text-center" role="alert"><span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-red-100 text-red-600"><WifiOff size={34} /></span><h2 className="mt-5 font-display text-2xl font-bold">Couldn't load this</h2><p className="mt-1.5 text-ink/70">Check your connection and try again.</p>{onRetry && <button onClick={onRetry} className="btn-dark mt-6">Try again</button>}</div>;
