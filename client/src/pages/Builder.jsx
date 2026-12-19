import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, ShoppingBag, X, Shuffle } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { PageShell, Price, Spinner, ease } from '../components/ui';
import PizzaPreview from '../components/PizzaPreview';
const BuilderStage = lazy(() => import('../components/pizza3d/BuilderStage'));
import { useFetch } from '../hooks';
import { api, inr } from '../api';
import { add, showBag, bake } from '../store';
import { ALLERGEN_LABEL, SPICE } from '../pricing';

const STEPS = [
  ['base', 'Base', 'Choose your dough', 'The base sets the texture. Every pizza is 12 inch with 8 slices. Classic is included in the price; the others add a small extra.'],
  ['sauce', 'Sauce', 'Pick a sauce', 'One sauce per pizza. San Marzano and olive oil are included; the others add a small extra.'],
  ['cheese', 'Cheese', 'Choose your cheese', 'One cheese per pizza. Fior di latte is included. Choose plant-based if you avoid dairy.'],
  ['veg', 'Toppings', 'Choose your toppings', 'Pick as many as you like, each priced separately. Tap a selected topping again to remove it.'],
  ['summary', 'Summary', 'Check your pizza', 'Review the ingredients, allergens and price before adding it to your bag.'],
];
const PRESETS = [
  ['Margherita', { base: 'classic', sauce: 'marinara', cheese: 'mozzarella', veg: ['basil', 'tomato'] }],
  ['Veggie', { base: 'sourdough', sauce: 'marinara', cheese: 'cheddar', veg: ['mushroom', 'olive', 'onion', 'pepper', 'basil'] }],
  ['Loaded', { base: 'thin', sauce: 'arrabbiata', cheese: 'buffalo', veg: ['pepperoni', 'mushroom', 'olive', 'chilli', 'onion', 'tomato'] }],
];
const pick = a => a[Math.floor(Math.random() * a.length)];
const SAVE_KEY = 'cf-builder-v2';
const EMPTY = { base: null, sauce: null, cheese: null, veg: [] };
const NEED = [['base', 'Choose a base'], ['sauce', 'Choose a sauce'], ['cheese', 'Choose a cheese']];
// plain empty tray for when 3D is unavailable and nothing is chosen yet
const EmptyPlate = () => <div className="absolute inset-0 grid place-items-center" aria-hidden><div className="aspect-square w-[78%] rounded-full bg-[radial-gradient(circle,#2b2624_0%,#231e1c_62%,#3a3330_70%,#1a1614_74%,transparent_75%)] opacity-90" /></div>;
const slide = { enter: d => ({ x: d * 60, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: d => ({ x: d * -60, opacity: 0 }) };

function Option({ o, active, onClick, img, multi }) {
  return (
    <motion.button whileHover={{ y: -3 }} whileTap={{ scale: .97 }} onClick={onClick} aria-pressed={active} className={`relative flex w-full items-center gap-4 rounded-2xl p-3.5 pr-4 text-left transition-colors ${active ? 'bg-fire text-white shadow-glow' : 'bg-white/[.06] text-cream hover:bg-white/10'}`}>
      <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-ink/60">{img && <img src={img} alt="" loading="lazy" className="h-full w-full scale-110 object-contain" />}</span>
      <span className="min-w-0 flex-1"><b className="block text-[15px]">{o.name}</b>{o.note && <span className={`block text-xs ${active ? 'text-white/85' : 'text-cream/70'}`}>{o.note}</span>}<span className={`block text-xs ${active ? 'text-white/85' : 'text-cream/75'}`}>{o.allergens.length ? `Contains ${o.allergens.map(a => ALLERGEN_LABEL[a].toLowerCase()).join(', ')}` : 'No major allergens'}{o.spice ? ` · ${SPICE[o.spice].toLowerCase()} heat` : ''}</span></span>
      <span className="text-right text-sm font-bold">{o.price ? <>+{inr(o.price)}<span className={`block text-xs font-medium ${active ? 'text-white/85' : 'text-cream/65'}`}>extra</span></> : 'Included'}</span>
      <AnimatePresence>{active && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-fire shadow">{multi ? <Check size={14} /> : <Check size={14} />}</motion.span>}</AnimatePresence>
    </motion.button>
  );
}

export default function Builder() {
  const { data: B, loading } = useFetch(() => api('/builder'));
  // the build in progress survives a page refresh (kept in this browser only)
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } }, []);
  const [step, setStep] = useState(saved.step ?? 0), [dir, setDir] = useState(1), [qty, setQty] = useState(saved.qty ?? 1);
  const [reached, setReached] = useState(saved.reached ?? 0), [no3d, setNo3d] = useState(false);
  const [quick, setQuick] = useState(!!saved.quick);
  const [stageKey, setStageKey] = useState(0);         // bumping it gives a fresh, empty tray   // a preset or "Surprise me" was used: Next goes straight to the review
  const [cfg, setCfg] = useState({ ...EMPTY, ...(saved.cfg || {}) });
  // each layer appears only once it has been chosen
  const layers = useMemo(() => ({ sauce: !!cfg.sauce, cheese: !!cfg.cheese, toppings: true }), [cfg.sauce, cfg.cheese]);
  useEffect(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ cfg, step, reached, quick, qty })); } catch {} }, [cfg, step, reached, quick, qty]);
  const ctrl = useRef(null);
  useEffect(() => { ctrl.current?.scrollTo?.({ top: 0, behavior: 'smooth' }); }, [step]);
  const d = useDispatch(), nav = useNavigate();
  const [idle, setIdle] = useState(true); const t = useRef();
  useEffect(() => { setIdle(false); clearTimeout(t.current); t.current = setTimeout(() => setIdle(true), 4000); return () => clearTimeout(t.current); }, [cfg, step]);
  const price = useMemo(() => { if (!B) return 0; const f = (l, k) => l.find(x => x.id === k)?.price || 0; return B.basePrice + f(B.bases, cfg.base) + f(B.sauces, cfg.sauce) + f(B.cheeses, cfg.cheese) + cfg.veg.reduce((s, v) => s + f(B.veg, v), 0); }, [B, cfg]);
  if (loading || !B) return <PageShell className="min-h-screen bg-ink pt-32"><Spinner /></PageShell>;
  const usePreset = c => { setCfg(c); setReached(STEPS.length - 1); setQuick(true); };
  const surprise = () => usePreset({ base: pick(B.bases).id, sauce: pick(B.sauces).id, cheese: pick(B.cheeses).id, veg: [...B.veg].sort(() => Math.random() - .5).slice(0, 3 + Math.floor(Math.random() * 4)).map(v => v.id) });
  const missing = step < NEED.length && !cfg[NEED[step][0]] ? NEED[step][1] : null;
  const canReach = n => NEED.slice(0, Math.min(n, NEED.length)).every(([k]) => cfg[k]);
  const go = n => { if (n < 0 || !canReach(n)) return; setDir(n > step ? 1 : -1); setStep(n); setReached(r => Math.max(r, n)); };
  const name = (list, k) => list.find(x => x.id === k)?.name;
  const last = STEPS.length - 1, nextStep = quick ? last : step + 1;
  const nextLabel = missing || (quick && step < last ? 'Review & checkout' : step === 3 ? 'Review order' : 'Next');
  const restart = () => { setCfg(EMPTY); setQuick(false); setReached(0); setDir(-1); setStep(0); setQty(1); setStageKey(k => k + 1); };
  const toggleVeg = id => setCfg(c => ({ ...c, veg: c.veg.includes(id) ? c.veg.filter(v => v !== id) : [...c.veg, id] }));
  const [key, title, sub, help] = STEPS[step];
  const picked = [B.bases.find(x => x.id === cfg.base), B.sauces.find(x => x.id === cfg.sauce), B.cheeses.find(x => x.id === cfg.cheese), ...cfg.veg.map(v => B.veg.find(x => x.id === v))].filter(Boolean);
  const allergens = [...new Set(picked.flatMap(x => x.allergens))].sort(); const vegetarian = !picked.some(x => x.meat), vegan = vegetarian && !picked.some(x => x.dairy);
  const spice = Math.min(3, Math.max(0, ...picked.map(x => x.spice)) + (picked.filter(x => x.spice).length > 1 ? 1 : 0));
  const lines = [['Pizza base price (12 inch, 8 slices)', B.basePrice], ...[['Base', B.bases, cfg.base], ['Sauce', B.sauces, cfg.sauce], ['Cheese', B.cheeses, cfg.cheese]].map(([l, list, k]) => { const o = list.find(x => x.id === k); return o ? [`${l}: ${o.name}`, o.price] : null; }).filter(Boolean), ...cfg.veg.map(v => { const o = B.veg.find(x => x.id === v); return [`Topping: ${o.name}`, o.price]; })];
  const summary = `${name(B.bases, cfg.base)} · ${name(B.sauces, cfg.sauce)} · ${name(B.cheeses, cfg.cheese)}${cfg.veg.length ? ' · ' + cfg.veg.map(v => name(B.veg, v)).join(', ') : ''}`;
  const addToBag = (openBag = true) => { const image = `/img/layers/base-${cfg.base}.webp`; d(add({ custom: { ...cfg }, name: 'Custom pizza', price, qty, image, summary })); d(bake({ custom: { ...cfg }, name: 'Your custom pizza', image, openBag })); d(showBag('Your custom pizza is in the bag')); restart(); };
  const lists = { base: [B.bases, 'base'], sauce: [B.sauces, 'sauce'], cheese: [B.cheeses, 'cheese'] };
  return (
    <PageShell className="bld min-h-screen overflow-hidden bg-ink pb-16 pt-28 text-cream">
      <div className="pointer-events-none fixed -right-40 top-20 h-[700px] w-[700px] rounded-full bg-[radial-gradient(circle,rgba(255,90,31,.25),transparent_65%)]" aria-hidden />
      <div className="bld-grid container-x relative grid gap-8 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-12 xl:grid-cols-[minmax(0,500px)_1fr]">
        {/* controls */}
        <section ref={ctrl} className="bld-ctrl order-2 pb-20 lg:order-1 lg:pb-0" aria-label="Pizza customiser">
          <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
          <h1 className="mt-2 h2">{title}</h1><p className="mt-1 text-lg text-cream/80">{sub}</p><p className="mt-2 text-sm text-cream/70">{help}</p>
          <ol className="mt-6 flex gap-2" aria-label="Progress">{STEPS.map(([k, l], i) => <li key={k} className="flex-1"><button onClick={() => go(i)} className="group w-full text-left" aria-current={i === step}><span className="block h-1.5 overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full rounded-full bg-fire" initial={false} animate={{ width: i <= step ? '100%' : '0%' }} transition={{ duration: .5, ease }} /></span><span className={`mt-1.5 block text-xs font-bold uppercase tracking-wider ${i === step ? 'text-white' : 'text-cream/65'}`}>{l}</span></button></li>)}</ol>
          <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Start from a preset">
            <span className="text-xs font-bold uppercase tracking-wider text-cream/65">Start from</span>
            {PRESETS.map(([l, c]) => <button key={l} onClick={() => usePreset(c)} className="chip bg-white/10 !px-4 !py-2 text-cream transition hover:bg-white/20">{l}</button>)}
            <button onClick={surprise} className="chip gap-1.5 bg-fire/90 !px-4 !py-2 text-white transition hover:bg-fire"><Shuffle size={13} />Surprise me</button>
          </div>
          <div className="relative mt-6 min-h-[420px]">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.div key={key} custom={dir} variants={slide} initial="enter" animate="center" exit="exit" transition={{ duration: .38, ease }}>
                {lists[key] && <div className="space-y-3">{lists[key][0].map(o => <Option key={o.id} o={o} active={cfg[lists[key][1]] === o.id} img={`/img/layers/${lists[key][1]}-${o.id}.webp`} onClick={() => setCfg(c => ({ ...c, [lists[key][1]]: o.id }))} />)}</div>}
                {key === 'veg' && <div className="grid grid-cols-2 gap-3">{B.veg.map(v => { const on = cfg.veg.includes(v.id); return (
                  <motion.button key={v.id} whileTap={{ scale: .94 }} whileHover={{ y: -3 }} onClick={() => toggleVeg(v.id)} aria-pressed={on} className={`relative flex flex-col items-center rounded-2xl p-4 text-center transition-colors ${on ? 'bg-fire text-white shadow-glow' : 'bg-white/[.06] hover:bg-white/10'}`}>
                    <img src={`/img/toppings/${v.id}.webp`} alt="" className="h-16 w-16 object-contain drop-shadow-lg" /><b className="mt-2 text-sm">{v.name}</b><span className={`text-xs ${on ? 'text-white/90' : 'text-cream/70'}`}>+{inr(v.price)} extra{v.spice ? ` · ${SPICE[v.spice].toLowerCase()}` : ''}</span>
                    <AnimatePresence>{on && <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-white text-fire"><Check size={14} /></motion.span>}</AnimatePresence></motion.button>); })}</div>}
                {key === 'summary' && <div className="rounded-3xl bg-white/[.06] p-6 ring-1 ring-white/10">
                  <h3 className="text-xl font-bold">Your pizza</h3>
                  <ul className="mt-4 divide-y divide-white/10 text-sm">{lines.map(([l, p], i) => <li key={i} className="flex justify-between gap-4 py-2.5"><span className="text-cream/85">{l}</span><span className="font-semibold">{p ? inr(p) : 'Included'}</span></li>)}</ul>
                  <dl className="mt-4 space-y-2 rounded-2xl bg-black/25 p-4 text-sm">
                    <div className="flex justify-between gap-4"><dt className="text-cream/70">Diet</dt><dd className="text-right font-semibold">{vegan ? 'Vegan' : vegetarian ? 'Vegetarian (contains dairy)' : 'Contains meat'}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-cream/70">Spice</dt><dd className="font-semibold">{SPICE[spice]}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-cream/70">Allergens</dt><dd className="text-right font-semibold">{allergens.map(a => ALLERGEN_LABEL[a]).join(', ') || 'None of the major allergens'}</dd></div>
                  </dl>
                  <p className="mt-2 text-xs text-cream/65">Made in a kitchen that also handles gluten, dairy, nuts and shellfish. Prices include GST.</p>
                  <div className="mt-4 flex items-center justify-between"><div className="flex items-center gap-1 rounded-full bg-white/10 p-1" role="group" aria-label="Quantity"><button aria-label="Decrease quantity" className="h-9 w-9 rounded-full hover:bg-white/10" onClick={() => setQty(q => Math.max(1, q - 1))}>−</button><span className="w-8 text-center font-bold" aria-live="polite">{qty}</span><button aria-label="Increase quantity" className="h-9 w-9 rounded-full hover:bg-white/10" onClick={() => setQty(q => q + 1)}>+</button></div><div className="text-right"><p className="text-xs text-cream/65">{qty > 1 ? `${qty} × ${inr(price)}` : 'Total'}</p><Price value={price * qty} className="font-display text-3xl font-extrabold" /></div></div>
                  <button onClick={() => addToBag()} className="btn-fire mt-5 w-full !py-4"><ShoppingBag size={18} />Add to bag</button>
                  <button onClick={() => { addToBag(false); nav('/checkout'); }} className="btn-ghost-light mt-3 w-full">Add and go to checkout</button>
                  <button onClick={restart} className="mt-3 w-full text-center text-sm font-semibold text-cream/70 underline-offset-4 hover:text-cream hover:underline">Start a new pizza</button></div>}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="mt-6 flex items-center justify-between">
            <button onClick={() => go(step - 1)} disabled={!step} className="btn-ghost-light disabled:invisible"><ArrowLeft size={17} />Back</button>
            {step < STEPS.length - 1 && <button onClick={() => go(nextStep)} disabled={!!missing} className="btn-fire disabled:cursor-not-allowed disabled:opacity-50">{nextLabel}<ArrowRight size={17} /></button>}
          </div>
        </section>

        {/* preview */}
        <section className="bld-prev order-1 lg:sticky lg:top-28 lg:order-2 lg:self-start" aria-label="Pizza preview">
          <div className="bld-prev-inner relative mx-auto w-full lg:max-w-[640px]">
            <div className="relative aspect-square w-full">{no3d ? (cfg.base ? <PizzaPreview cfg={cfg} builder={B} spin={idle} className="w-full" /> : <EmptyPlate />) : <Suspense fallback={null}><BuilderStage key={stageKey} cfg={cfg} layers={layers} spin={step === STEPS.length - 1} onFail={() => setNo3d(true)} /></Suspense>}</div>
            <div className="absolute -left-1 top-0 hidden rounded-2xl bg-white/10 px-3 py-2 backdrop-blur-xl ring-1 ring-white/15 lg:left-0 lg:block lg:px-5 lg:py-3"><p className="text-xs text-cream/75 lg:text-xs">Total amount</p><Price value={price} className="font-display text-xl font-extrabold lg:text-3xl" /></div>
          </div>
          <div className="mx-auto mt-4 hidden max-w-[640px] flex-wrap justify-center gap-2 lg:flex" aria-label="Selected ingredients">
            {[name(B.bases, cfg.base), name(B.sauces, cfg.sauce), name(B.cheeses, cfg.cheese)].filter(Boolean).map(t => <span key={t} className="chip bg-white/10 text-cream">{t}</span>)}
            <AnimatePresence>{cfg.veg.map(v => <motion.button key={v} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} onClick={() => toggleVeg(v)} aria-label={`Remove ${name(B.veg, v)}`} className="chip gap-1 bg-fire/90 text-white">{name(B.veg, v)}<X size={12} /></motion.button>)}</AnimatePresence>
          </div>
        </section>
      </div>
      {step < STEPS.length - 1 && <div className="bld-actions fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink/90 px-5 py-3 backdrop-blur-xl lg:hidden"><div className="flex items-center justify-between gap-4"><div><p className="text-xs text-cream/75">Total</p><Price value={price} className="font-display text-2xl font-extrabold" /></div><button onClick={() => go(nextStep)} disabled={!!missing} className="btn-fire !px-7 disabled:cursor-not-allowed disabled:opacity-50">{missing || (quick ? 'Review' : step === 3 ? 'Review' : 'Next')}<ArrowRight size={16} /></button></div></div>}
    </PageShell>
  );
}
