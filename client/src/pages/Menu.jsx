import { useMemo, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, Minus, Plus, ArrowLeft, Flame, Search, X, SlidersHorizontal } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { PageShell, PizzaCard, Spinner, Reveal, ease, SkeletonGrid, EmptyState, ErrorState, DietBadge } from '../components/ui';
import { useFetch } from '../hooks';
import { api, inr } from '../api';
import { add, showBag, bake } from '../store';
import { SPICE, ALLERGEN_LABEL } from '../pricing';

const SORTS = [['popular', 'Recommended'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['spice', 'Spiciest first']];
const AVOID = ['milk', 'gluten', 'crustaceans', 'nuts'];

export function Menu() {
  const { data, loading, error, reload } = useFetch(() => api('/products')); const [sp, setSp] = useSearchParams(); const [showF, setShowF] = useState(false);
  const q = sp.get('q') || '', sort = sp.get('sort') || 'popular', diet = sp.get('diet') || '', spicy = sp.get('spicy') === '1', avoid = (sp.get('avoid') || '').split(',').filter(Boolean), cat = sp.get('cat') || '';
  const set = (k, v) => { const n = new URLSearchParams(sp); (v === '' || v === false || v == null) ? n.delete(k) : n.set(k, v === true ? '1' : v); setSp(n, { replace: true }); };
  const toggleAvoid = a => set('avoid', (avoid.includes(a) ? avoid.filter(x => x !== a) : [...avoid, a]).join(','));
  const active = [q, diet, spicy, avoid.length, cat].filter(Boolean).length;
  const list = useMemo(() => {
    let l = (data || []).filter(p => (!cat || p.category === cat) && (!q || `${p.name} ${p.desc} ${p.ingredients.join(' ')}`.toLowerCase().includes(q.toLowerCase())) && (diet !== 'vegetarian' || p.vegetarian) && (diet !== 'vegan' || p.vegan) && (!spicy || p.spice >= 2) && !avoid.some(a => p.allergens.includes(a)));
    if (sort === 'price-asc') l = [...l].sort((a, b) => a.price - b.price); if (sort === 'price-desc') l = [...l].sort((a, b) => b.price - a.price); if (sort === 'spice') l = [...l].sort((a, b) => b.spice - a.spice);
    return l;
  }, [data, q, sort, diet, spicy, avoid.join(','), cat]); // eslint-disable-line
  const chip = (on, onClick, label) => <button key={label} onClick={onClick} aria-pressed={on} className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${on ? 'bg-ink text-cream' : 'bg-white text-ink/80 ring-1 ring-ink/10 hover:bg-ink/5'}`}>{label}</button>;
  return (
    <PageShell className="min-h-screen bg-cream pb-24 pt-32">
      <div className="container-x"><p className="eyebrow">The menu</p><h1 className="h1 mt-3">Pick your pie.</h1>
        <p className="mt-3 max-w-2xl text-ink/70">Every pizza is 12 inch, cut into 8 slices, and feeds one hungry person or two light eaters. Prices include GST. Allergen and diet details are worked out from each pizza's actual ingredients.</p>
        <div className="mt-8 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1"><label htmlFor="menu-search" className="sr-only">Search pizzas or ingredients</label><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/65" /><input id="menu-search" type="search" value={q} onChange={e => set('q', e.target.value)} placeholder="Search pizzas or ingredients, e.g. mushroom" className="field !pl-11" /></div>
          <div className="flex gap-3"><div><label htmlFor="sort" className="sr-only">Sort pizzas</label><select id="sort" value={sort} onChange={e => set('sort', e.target.value === 'popular' ? '' : e.target.value)} className="field !w-auto">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <button onClick={() => setShowF(v => !v)} aria-expanded={showF} aria-controls="filters" className="btn-ghost !bg-white"><SlidersHorizontal size={17} />Filters{active ? ` (${active})` : ''}</button></div>
        </div>
        <div id="filters" hidden={!showF} className="mt-4 space-y-4 rounded-2xl bg-white p-5 shadow-soft">
          <fieldset><legend className="label">Type</legend><div className="flex flex-wrap gap-2">{[['', 'All'], ['classic', 'Classics'], ['veg', 'Veg'], ['meat', 'Meat'], ['seafood', 'Seafood']].map(([k, l]) => chip(cat === k, () => set('cat', k), l))}</div></fieldset>
          <fieldset><legend className="label">Diet</legend><div className="flex flex-wrap gap-2">{chip(!diet, () => set('diet', ''), 'Any')}{chip(diet === 'vegetarian', () => set('diet', 'vegetarian'), 'Vegetarian')}{chip(diet === 'vegan', () => set('diet', 'vegan'), 'Vegan')}{chip(spicy, () => set('spicy', !spicy), 'Spicy (medium or hot)')}</div></fieldset>
          <fieldset><legend className="label">Leave out allergens</legend><div className="flex flex-wrap gap-2">{AVOID.map(a => chip(avoid.includes(a), () => toggleAvoid(a), `No ${ALLERGEN_LABEL[a].toLowerCase()}`))}</div><p className="mt-2 text-xs text-ink/65">Every pizza uses a wheat dough or is made in a kitchen that handles gluten, so “no gluten” may show few or no results. Ask us before ordering if an allergy is severe.</p></fieldset>
          {active > 0 && <button onClick={() => setSp({})} className="text-sm font-semibold text-fire">Clear all filters</button>}
        </div>
        <p className="mt-6 text-sm text-ink/70" role="status" aria-live="polite">{loading ? 'Loading menu…' : `${list.length} of ${data?.length || 0} pizzas`}</p>
        {loading ? <div className="mt-4"><SkeletonGrid n={8} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" /></div> : error ? <ErrorState onRetry={reload} /> : <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map(p => <motion.div key={p.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, ease }}><PizzaCard p={p} /></motion.div>)}</div>}
        {!loading && !error && !list.length && <div className="text-center"><EmptyState title="No pizzas match those filters" text={avoid.includes('gluten') ? 'Every pizza contains gluten. Try the builder with the gluten-free base instead.' : 'Try removing a filter or searching for something else.'} /><div className="-mt-8 flex justify-center gap-3"><button className="btn-dark" onClick={() => setSp({})}><X size={16} />Clear filters</button><Link to="/builder" className="btn-ghost">Build your own</Link></div></div>}
        <Reveal className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-xl3 bg-ink p-8 text-cream"><div><h2 className="text-3xl font-extrabold">Can't decide, or avoiding something?</h2><p className="mt-1 text-cream/70">Build it yourself: five bases (including gluten-free), five sauces, five cheeses (including plant-based) and nine toppings.</p></div><Link to="/builder" className="btn-fire">Open the builder</Link></Reveal>
      </div>
    </PageShell>
  );
}

const Fact = ({ k, children }) => <div className="flex justify-between gap-6 border-b border-white/10 py-3 text-sm"><dt className="text-cream/65">{k}</dt><dd className="text-right font-semibold">{children}</dd></div>;
export function PizzaDetail() {
  const { id } = useParams(); const { data: p, loading, error } = useFetch(() => api(`/products/${id}`), [id]); const [q, setQ] = useState(1); const d = useDispatch();
  if (loading) return <PageShell className="min-h-screen bg-ink pt-32"><Spinner /></PageShell>;
  if (error || !p) return <PageShell className="min-h-screen bg-cream pt-40 text-center"><h1 className="text-4xl font-extrabold">Pizza not found</h1><Link to="/menu" className="btn-dark mt-6">Back to menu</Link></PageShell>;
  return (
    <PageShell className="min-h-screen bg-ink pb-20 pt-28 text-cream">
      <div className="container-x"><Link to="/menu" className="inline-flex items-center gap-2 text-sm text-cream/70 hover:text-white"><ArrowLeft size={16} />Menu</Link>
        <div className="mt-6 grid items-start gap-12 lg:grid-cols-2">
          <motion.div initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease }} className="relative overflow-hidden rounded-[2.5rem] bg-[radial-gradient(ellipse_at_50%_40%,#3b2b1f_0%,#1c1511_72%)] shadow-[0_0_120px_-20px_rgba(255,90,31,.45)]"><img src={p.image} alt={`${p.name}: ${p.ingredients.slice(1).join(', ')}`} className="aspect-square w-full object-contain p-4" /></motion.div>
          <div><p className="eyebrow">{p.kind}</p><h1 className="h1 mt-3">{p.name}</h1>
            <div className="mt-5 flex flex-wrap items-center gap-3"><DietBadge p={p} className="!bg-white/10" /><span className="chip gap-1.5 bg-white/10"><Flame size={13} className={p.spice ? 'text-fire' : ''} />{SPICE[p.spice]}</span><span className="chip gap-1.5 bg-white/10"><Clock size={13} />Usually ready in ~{p.mins} min</span></div>
            <p className="mt-6 max-w-lg text-lg text-cream/80">{p.desc}</p>
            <dl className="mt-6 max-w-lg"><Fact k="Ingredients">{p.ingredients.join(', ')}</Fact><Fact k="Size">{p.size}</Fact><Fact k="Allergens">{p.allergens.map(a => ALLERGEN_LABEL[a]).join(', ') || 'None of the 14 major allergens'}</Fact><Fact k="Diet">{p.vegan ? 'Vegan' : p.vegetarian ? 'Vegetarian (contains dairy)' : 'Contains meat or seafood'}</Fact></dl>
            <p className="mt-3 max-w-lg text-xs text-cream/65">Prepared in a kitchen that also handles gluten, dairy, nuts and shellfish, so we can't guarantee any pizza is free from traces. Price includes GST; delivery is free from ₹799.</p>
            <div className="mt-8 flex flex-wrap items-center gap-5"><div className="flex items-center gap-1 rounded-full bg-white/10 p-1.5" role="group" aria-label="Quantity"><button aria-label="Decrease quantity" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" onClick={() => setQ(Math.max(1, q - 1))}><Minus size={16} /></button><span className="w-8 text-center font-bold" aria-live="polite">{q}</span><button aria-label="Increase quantity" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" onClick={() => setQ(q + 1)}><Plus size={16} /></button></div>
              <span className="font-display text-4xl font-extrabold">{inr(p.price * q)}</span>
              <button className="btn-fire !px-8 !py-4" onClick={() => { d(add({ productId: p.id, name: p.name, price: p.price, image: p.image, qty: q })); d(bake({ product: p, name: p.name, image: p.image })); d(showBag(`${p.name} added to your bag`)); }}>Add to bag</button></div>
            <Link to="/builder" className="mt-8 inline-block text-sm text-ember underline-offset-4 hover:underline">Want different toppings? Build your own →</Link></div>
        </div></div>
    </PageShell>
  );
}
