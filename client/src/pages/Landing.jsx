import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Truck, Flame, MapPin, Clock, MousePointerClick, ChefHat, Bike, Tag, Copy, Check, Gift, Search } from 'lucide-react';
import { PageShell, Reveal, PizzaCard, ease, SkeletonGrid, ErrorState } from '../components/ui';
import PizzaPreview from '../components/PizzaPreview';
import { useFetch } from '../hooks';
import { api } from '../api';
import { BIZ } from '../content';
const HeroCanvas = lazy(() => import('../components/hero3d/HeroCanvas'));

const words = ['Pizza,', 'built', 'your', 'way.'];
const TABS = [['', 'All'], ['classic', 'Classics'], ['veg', 'Veg'], ['meat', 'Meat'], ['seafood', 'Seafood']];
const FACTS = [['48 h', 'Cold-rested dough'], ['480°C', 'Wood-fired, ~2 minutes'], ['30–40 min', 'Typical delivery'], [String(BIZ.areas.length), 'Areas across Tiruchirappalli']];
const STEPS = [
  [MousePointerClick, 'Choose', 'Pick one of eight pizzas or build your own, with the price updating as you go.'],
  [Tag, 'Check the bag', 'Discounts and the delivery fee are shown line by line before you pay.'],
  [ChefHat, 'We bake', 'You can cancel until the kitchen starts. After that, follow every stage live.'],
  [Bike, 'Delivered', `Usually ${BIZ.eta} in our delivery area. Pay by card, UPI or netbanking.`],
];

function Heading({ eyebrow, title, children, light }) {
  return <Reveal><p className="eyebrow">{eyebrow}</p><h2 className={`h2 mt-3 max-w-2xl ${light ? 'text-cream' : ''}`}>{title}</h2>{children}</Reveal>;
}

function MenuShowcase() {
  const { data, loading, error, reload } = useFetch(() => api('/products'));
  const [cat, setCat] = useState(''); const reduce = useReducedMotion();
  const list = useMemo(() => (data || []).filter(p => !cat || p.category === cat), [data, cat]);
  return (
    <section className="section bg-paper" aria-labelledby="menu-h">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal><p className="eyebrow">The menu</p><h2 id="menu-h" className="h2 mt-3">Eight pizzas, made to order.</h2></Reveal>
          <Link to="/menu" className="btn-dark">Full menu and filters <ArrowUpRight size={18} /></Link>
        </div>
        <LayoutGroup>
          <div role="tablist" aria-label="Pizza type" className="no-scrollbar -mx-5 mt-10 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
            {TABS.map(([k, l]) => (
              <button key={l} role="tab" aria-selected={cat === k} onClick={() => setCat(k)} className={`relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${cat === k ? 'text-cream' : 'text-ink/70 hover:text-ink'}`}>
                {cat === k && <motion.span layoutId="menu-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
          {loading ? <div className="mt-8"><SkeletonGrid n={4} /></div> : error ? <ErrorState onRetry={reload} /> : (
            <motion.ul layout={!reduce} className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <AnimatePresence mode="popLayout" initial={false}>
                {list.map(p => (
                  <motion.li key={p.id} layout={!reduce} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .96 }} transition={{ duration: .35, ease }}>
                    <PizzaCard p={p} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </LayoutGroup>
      </div>
    </section>
  );
}

function BuilderPanel() {
  const { data: builder } = useFetch(() => api('/builder'));
  const demo = { base: 'sourdough', sauce: 'marinara', cheese: 'buffalo', veg: ['mushroom', 'olive', 'basil', 'tomato'] };
  return (
    <section className="relative overflow-hidden bg-ink py-24 text-cream md:py-28" aria-labelledby="builder-h">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_50%,rgba(255,90,31,.28),transparent_55%)]" aria-hidden />
      <div className="container-x relative grid items-center gap-14 lg:grid-cols-2">
        <Reveal className="order-2 lg:order-1">{builder ? <PizzaPreview cfg={demo} builder={builder} spin speed={26} className="mx-auto w-full max-w-[520px]" /> : <div className="mx-auto aspect-square w-full max-w-[520px]" />}</Reveal>
        <div className="order-1 lg:order-2">
          <Reveal><p className="eyebrow">Build your own</p><h2 id="builder-h" className="mt-3 text-5xl font-extrabold leading-[.98] md:text-6xl">Design it.<br />Watch it <span className="text-fire">come together.</span></h2>
            <p className="mt-6 max-w-md text-lg text-cream/70">Every choice appears on the pizza as you pick it. Price, allergens and spice update live, so you know exactly what you're ordering.</p></Reveal>
          <Reveal delay={.08}><dl className="mt-8 grid max-w-md grid-cols-2 gap-3 sm:grid-cols-4">
            {[['5', 'Bases'], ['5', 'Sauces'], ['5', 'Cheeses'], ['9', 'Toppings']].map(([n, l]) => <div key={l} className="rounded-2xl bg-white/[.06] p-4 ring-1 ring-white/10"><dt className="text-xs text-cream/65">{l}</dt><dd className="font-display text-3xl font-extrabold">{n}</dd></div>)}
          </dl><p className="mt-3 text-sm text-cream/65">Includes a gluten-free base and a plant-based cheese.</p>
            <Link to="/builder" className="btn-fire mt-8 !px-8 !py-4">Start building <ArrowRight size={18} /></Link></Reveal>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="section bg-cream" aria-labelledby="how-h">
      <div className="container-x">
        <Reveal><p className="eyebrow">How ordering works</p><h2 id="how-h" className="h2 mt-3 max-w-2xl">From tap to doorstep in four steps.</h2></Reveal>
        <ol className="relative mt-14 grid gap-10 md:grid-cols-4 md:gap-6">
          <span className="absolute left-6 top-6 hidden h-0.5 w-[calc(75%+1.125rem)] -translate-y-1/2 bg-ink/10 md:block" aria-hidden>
            <motion.span className="block h-full origin-left bg-fire" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, margin: '-120px' }} transition={{ duration: 1.4, ease }} />
          </span>
          {STEPS.map(([I, t, x], i) => (
            <motion.li key={t} className="relative flex gap-5 md:block" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-120px' }} transition={{ duration: .6, delay: .15 + i * .2, ease }}>
              <span className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-cream ring-8 ring-cream"><I size={20} /></span>
              <div className="md:mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-fire">Step {i + 1}</p><h3 className="mt-1 text-xl font-bold">{t}</h3><p className="mt-2 text-ink/75">{x}</p></div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CodeChip({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ } };
  return <button onClick={copy} className="inline-flex items-center gap-2 rounded-full border-2 border-dashed border-white/50 px-4 py-2 font-display text-lg font-extrabold tracking-wider transition-colors hover:bg-white/10" aria-label={`Copy code ${code}`}>{code}{copied ? <Check size={16} /> : <Copy size={16} />}<span className="sr-only" aria-live="polite">{copied ? 'Copied' : ''}</span></button>;
}

function Offers() {
  const card = 'flex h-full flex-col rounded-[1.75rem] p-8';
  return (
    <section className="section bg-paper" aria-labelledby="offers-h">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-6"><Reveal><p className="eyebrow">Offers</p><h2 id="offers-h" className="h2 mt-3">Current offers, with the fine print.</h2></Reveal><Link to="/offers" className="btn-dark">All offers and terms <ArrowUpRight size={17} /></Link></div>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          <Reveal><article className={`${card} bg-fire text-white`}><Gift size={26} /><h3 className="mt-5 text-3xl font-extrabold">10% off your first order</h3><p className="mt-3 text-white/90">Up to ₹150. Enter the code in your bag or at checkout. One use per account; stacks with the pair deal.</p><div className="mt-auto pt-6"><CodeChip code="FIRST10" /></div></article></Reveal>
          <Reveal delay={.06}><article className={`${card} bg-ink text-cream`}><Tag size={26} className="text-fire" /><h3 className="mt-5 text-3xl font-extrabold">₹100 off 2+ pizzas</h3><p className="mt-3 text-cream/75">Add any two pizzas, menu or custom, and ₹100 comes off the subtotal automatically.</p><p className="mt-auto pt-6 text-sm font-semibold text-ember">No code needed</p></article></Reveal>
          <Reveal delay={.12}><article className={`${card} bg-white ring-1 ring-ink/[.06]`}><Truck size={26} className="text-fire" /><h3 className="mt-5 text-3xl font-extrabold">Free delivery from ₹799</h3><p className="mt-3 text-ink/75">Below that, delivery is a flat ₹39. The ₹799 is counted after discounts.</p><p className="mt-auto pt-6 text-sm font-semibold text-ink/60">All delivery areas</p></article></Reveal>
        </div>
      </div>
    </section>
  );
}

function Delivery() {
  const [pin, setPin] = useState(''); const area = BIZ.areas.find(a => a[1] === pin);
  return (
    <section className="section bg-cream" aria-labelledby="del-h">
      <div className="container-x">
        <Reveal className="grid overflow-hidden rounded-[2rem] bg-white ring-1 ring-ink/[.06] lg:grid-cols-[1.1fr_1fr]">
          <div className="p-8 md:p-12">
            <p className="eyebrow">Delivery area and hours</p><h2 id="del-h" className="mt-3 text-4xl font-extrabold leading-[1.02] md:text-5xl">Do we deliver to you?</h2>
            <p className="mt-4 max-w-md text-ink/75">We deliver {BIZ.radius}, usually in {BIZ.eta}.</p>
            <form className="mt-8 max-w-sm" onSubmit={e => e.preventDefault()}>
              <label htmlFor="pin-check" className="label">Your PIN code</label>
              <div className="relative"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/50" /><input id="pin-check" inputMode="numeric" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 620018" className="field !pl-11 font-semibold tracking-wider" aria-describedby="pin-result" /></div>
              <p id="pin-result" role="status" aria-live="polite" className={`mt-3 min-h-6 text-sm font-semibold ${pin.length === 6 ? (area ? 'text-green-700' : 'text-red-700') : 'text-ink/60'}`}>
                {pin.length < 6 ? 'Enter all 6 digits.' : area ? `Yes, we deliver to ${area[0]}.` : `Sorry, ${pin} isn't in our area yet.`}
              </p>
            </form>
            <ul className="mt-6 flex flex-wrap gap-2">{BIZ.areas.map(([n, p]) => <li key={p}><button type="button" onClick={() => setPin(p)} className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${pin === p ? 'bg-ink text-cream' : 'bg-ink/5 text-ink/80 hover:bg-ink/10'}`}>{n}</button></li>)}</ul>
          </div>
          <div className="bg-ink p-8 text-cream md:p-12">
            <h3 className="flex items-center gap-2 text-xl font-bold"><Clock size={20} className="text-fire" />Opening hours</h3>
            <dl className="mt-6 space-y-3">{BIZ.hours.map(([d, h]) => <div key={d} className="flex justify-between gap-4 border-b border-white/10 pb-3"><dt className="text-cream/75">{d}</dt><dd className="font-semibold">{h}</dd></div>)}</dl>
            <p className="mt-3 text-sm text-cream/65">Last orders {BIZ.lastOrder}.</p>
            <p className="mt-8 flex gap-2 text-sm text-cream/75"><MapPin size={17} className="mt-0.5 shrink-0 text-fire" />Kitchen: {BIZ.address}</p>
            <Link to="/help#delivery" className="mt-6 inline-flex items-center gap-2 font-semibold text-ember">Delivery, cancellation and refund details <ArrowRight size={16} /></Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Landing() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 15000); return () => clearTimeout(t); }, []); // safety net if 3D never loads
  const inn = (d, y = 20) => ({ initial: { opacity: 0, y }, animate: ready ? { opacity: 1, y: 0, transition: { delay: d, duration: .75, ease } } : { opacity: 0, y } });
  return (
    <PageShell>
      {/* HERO */}
      <section className="hero relative isolate overflow-hidden bg-ink text-cream">
        <div className="pointer-events-none absolute -right-[10%] top-[5%] -z-10 h-[90vh] w-[90vh] rounded-full bg-[radial-gradient(circle,rgba(255,90,31,.5)_0%,rgba(255,90,31,.1)_45%,transparent_70%)]" aria-hidden />
        <div className="container-x grid min-h-[min(100svh,960px)] items-center gap-8 pb-12 pt-28 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <motion.p {...inn(0, 12)} className="eyebrow mb-6 flex items-center gap-2"><Flame size={14} />Wood-fired · {BIZ.place}</motion.p>
            <h1 className="text-[clamp(3.2rem,8.2vw,7.2rem)] font-extrabold leading-[.92]" aria-label="Pizza, built your way.">
              {words.map((w, i) => <span key={w} className="mr-[.22em] inline-block overflow-hidden align-bottom"><motion.span className={`inline-block ${i === 3 ? 'text-fire' : ''}`} initial={{ y: '110%' }} animate={{ y: ready ? 0 : '110%' }} transition={{ delay: ready ? .12 + i * .12 : 0, duration: .95, ease }}>{w}</motion.span></span>)}
            </h1>
            <motion.p {...inn(.65)} className="mt-7 max-w-md text-lg text-cream/70">Dough rested for 48 hours, San Marzano tomato sauce and mozzarella, baked at 480°C after you order. Choose one of eight pizzas, or build your own and watch it assemble.</motion.p>
            <div className="mt-9 flex flex-wrap gap-4">
              <motion.div {...inn(.85)}><Link to="/menu" className="btn-fire !px-8 !py-4 text-base">Order now <ArrowRight size={18} /></Link></motion.div>
              <motion.div {...inn(.95)}><Link to="/builder" className="btn-ghost-light !px-8 !py-4 text-base">Explore builder</Link></motion.div>
            </div>
            <motion.div {...inn(1.15, 0)} className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-cream/75">
              <span className="flex items-center gap-2"><MapPin size={16} className="text-fire" />Delivering to {BIZ.areas.length} areas of {BIZ.city}</span><span className="flex items-center gap-2"><Truck size={16} className="text-fire" />Free delivery from ₹799</span>
            </motion.div>
          </div>
          <div className="relative order-first mx-auto aspect-square w-full max-w-[680px] lg:order-none">
            <div className="absolute -inset-[8%] lg:-inset-x-[24%] lg:-bottom-[12%] lg:-top-[30%]"><Suspense fallback={null}><HeroCanvas onCue={() => setReady(true)} /></Suspense></div>
            <motion.div {...inn(1.05)} className="absolute -left-2 bottom-[6%] rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/15 backdrop-blur-md sm:-left-8">
              <p className="text-xs text-cream/70">From the menu</p><p className="font-display text-lg font-bold">Margherita Fresca</p><p className="text-sm text-cream/80">Vegetarian · ₹399</p></motion.div>
          </div>
        </div>
        {/* PROOF STRIP */}
        <div className="border-t border-white/10">
          <dl className="container-x grid grid-cols-2 gap-y-6 py-8 md:grid-cols-4">
            {FACTS.map(([n, l], i) => <motion.div key={l} {...inn(1.3 + i * .08, 10)} className={`px-1 md:px-6 ${i ? 'md:border-l md:border-white/10' : ''}`}><dt className="sr-only">{l}</dt><dd className="font-display text-3xl font-extrabold text-cream md:text-4xl">{n}</dd><dd className="mt-1 text-sm text-cream/65">{l}</dd></motion.div>)}
          </dl>
        </div>
      </section>

      <MenuShowcase />
      <BuilderPanel />
      <HowItWorks />
      <Offers />
      <Delivery />

      {/* FINAL CTA */}
      <section className="bg-fire text-white">
        <div className="container-x flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center md:py-20">
          <Reveal><h2 className="text-4xl font-extrabold leading-[1.02] md:text-6xl">Hungry?<br className="hidden md:block" /> Your pizza is {BIZ.eta} away.</h2></Reveal>
          <div className="flex flex-wrap gap-3"><Link to="/menu" className="btn bg-ink text-cream hover:bg-char2 !px-8 !py-4">Order now <ArrowRight size={18} /></Link><Link to="/builder" className="btn border-2 border-white/70 text-white hover:bg-white/10 !px-8 !py-4">Build your own</Link></div>
        </div>
      </section>
    </PageShell>
  );
}
