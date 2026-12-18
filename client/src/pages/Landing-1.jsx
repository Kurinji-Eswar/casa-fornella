import { lazy, Suspense, useEffect, useRef, useState } from 'react';
const HeroCanvas = lazy(() => import('../components/hero3d/HeroCanvas'));
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight, Truck, Flame, Leaf, Quote, Wheat, Tag, MapPin, Clock, MousePointerClick, ChefHat, Bike } from 'lucide-react';
import { PageShell, Reveal, Stagger, Item, PizzaCard, ease, Spinner, SkeletonGrid } from '../components/ui';
import PizzaPreview from '../components/PizzaPreview';
import { useFetch } from '../hooks';
import { api } from '../api';
import { BIZ, DEMO_NOTE } from '../content';
gsap.registerPlugin(ScrollTrigger);

const words = ['Pizza,', 'built', 'your', 'way.'];
const cats = [['veg', 'Vegetarian', 'garden'], ['meat', 'Meat lovers', 'diavola'], ['seafood', 'Seafood', 'seafood'], ['classic', 'Classics', 'margherita']];
const reviews = [
  ['Sample reviewer A', 'Bandra West', 'Example: the builder made it easy to skip mushrooms and add extra basil, and the summary showed exactly what I was getting.'],
  ['Sample reviewer B', 'Khar', 'Example: clear allergen details on every pizza, which matters when ordering for guests.'],
  ['Sample reviewer C', 'Juhu', 'Example: the tracking page told me what stage my pizza was at, so I knew when to expect the doorbell.'],
];
const why = [
  [Wheat, 'Dough, 48 hours', 'Flour, water, salt and yeast only. It rests cold for 48 hours, then is stretched by hand to 12 inches.'],
  [Flame, '480°C oven', 'Baked in about two minutes so the crust blisters and the cheese just melts. Every pizza is made after you order.'],
  [Leaf, 'Short ingredient lists', 'San Marzano tomatoes with salt and basil, fior di latte mozzarella, fresh toppings. No added sugar in the sauce.'],
  [Tag, 'Facts, not guesses', 'Allergens, spice level and veg or vegan status on every pizza are generated from its actual ingredients.'],
];
const steps = [
  [MousePointerClick, 'Choose', 'Pick from eight pizzas or build your own with live pricing.'],
  [Tag, 'Check the bag', 'Discounts and the delivery fee are shown line by line before you pay.'],
  [ChefHat, 'We bake', 'You can cancel until the kitchen starts. After that, track every stage live.'],
  [Bike, 'Delivered', `Usually ${BIZ.eta} within our delivery area. Pay online by card, UPI or netbanking.`],
];

export default function Landing() {
  const root = useRef(null), reduce = useReducedMotion();
  const { data: products } = useFetch(() => api('/products'));
  const { data: builder } = useFetch(() => api('/builder'));
  useEffect(() => {
    if (reduce) return;
    const ctx = gsap.context(() => {
      gsap.to('.parallax-hero', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 } });
      gsap.utils.toArray('.parallax-img').forEach(el => gsap.fromTo(el, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
      gsap.from('.marquee-track', { xPercent: 0 }); gsap.to('.marquee-track', { xPercent: -50, duration: 45, ease: 'none', repeat: -1 });
    }, root);
    return () => ctx.revert();
  }, [reduce, products]);
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 15000); return () => clearTimeout(t); }, []); // safety net if 3D never loads
  const inn = (d, y = 20) => ({ initial: { opacity: 0, y }, animate: ready ? { opacity: 1, y: 0, transition: { delay: d, duration: .75, ease } } : { opacity: 0, y } });
  const featured = products?.slice(0, 4);
  const demo = { base: 'sourdough', sauce: 'marinara', cheese: 'buffalo', veg: ['mushroom', 'olive', 'basil', 'tomato'] };
  return (
    <PageShell>
      <div ref={root}>
        {/* HERO */}
        <section className="hero relative isolate overflow-hidden bg-ink text-cream">
          <div className="parallax-glow pointer-events-none absolute -right-[10%] top-[5%] -z-10 h-[90vh] w-[90vh] rounded-full bg-[radial-gradient(circle,rgba(255,90,31,.55)_0%,rgba(255,90,31,.12)_45%,transparent_70%)]" aria-hidden />
          <div className="container-x grid min-h-[100svh] items-center gap-8 pb-16 pt-32 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <motion.p {...inn(0, 12)} className="eyebrow mb-6 flex items-center gap-2"><Flame size={14} />Wood-fired · Mumbai, Bandra and nearby</motion.p>
              <h1 className="text-[clamp(3.2rem,8.2vw,7.2rem)] font-extrabold leading-[.92]" aria-label="Pizza, built your way.">
                {words.map((w, i) => <span key={w} className="mr-[.22em] inline-block overflow-hidden align-bottom"><motion.span className={`inline-block ${i === 3 ? 'text-fire' : ''}`} initial={{ y: '110%' }} animate={{ y: ready ? 0 : '110%' }} transition={{ delay: ready ? .12 + i * .12 : 0, duration: .95, ease }}>{w}</motion.span></span>)}
              </h1>
              <motion.p {...inn(.65)} className="mt-7 max-w-md text-lg text-cream/65">Dough rested for 48 hours, San Marzano tomato sauce and mozzarella, baked at 480°C after you order. Choose one of eight pizzas, or build your own and watch it assemble.</motion.p>
              <div className="mt-9 flex flex-wrap gap-4">
                <motion.div {...inn(.85)}><Link to="/menu" className="btn-fire !px-8 !py-4 text-base">Order now <ArrowRight size={18} /></Link></motion.div>
                <motion.div {...inn(.95)}><Link to="/builder" className="btn-ghost-light !px-8 !py-4 text-base">Explore builder</Link></motion.div>
              </div>
              <motion.div {...inn(1.15, 0)} className="mt-12 flex items-center gap-6 text-sm text-cream/75">
                <span className="flex items-center gap-2"><MapPin size={16} className="text-fire" />Delivering to 8 Mumbai neighbourhoods</span><span className="hidden items-center gap-2 sm:flex"><Truck size={16} className="text-fire" />Free delivery from ₹799</span>
              </motion.div>
            </div>
            <div className="relative order-first mx-auto aspect-square w-full max-w-[680px] lg:order-none">
              <div className="parallax-hero absolute -inset-[8%] lg:-inset-x-[24%] lg:-bottom-[12%] lg:-top-[30%]"><Suspense fallback={null}><HeroCanvas onCue={() => setReady(true)} /></Suspense></div>
              <motion.div {...inn(1.05)} className="absolute -left-2 bottom-[6%] rounded-2xl bg-white/10 px-5 py-4 backdrop-blur-xl ring-1 ring-white/15 sm:-left-8">
                <p className="text-xs text-cream/70">From the menu</p><p className="font-display text-lg font-bold">Margherita Fresca</p><p className="text-sm text-cream/80">Vegetarian · ₹399</p></motion.div>
            </div>
          </div>
          <div className="overflow-hidden border-y border-white/10 py-4 text-sm font-bold uppercase tracking-[.25em] text-cream/70" aria-hidden>
            <div className="marquee-track flex w-max gap-10 whitespace-nowrap">{Array.from({ length: 2 }).map((_, k) => <div key={k} className="flex gap-10">{['48-hour dough', 'San Marzano tomatoes', 'Fior di latte', '480°C oven', 'Made to order', 'Allergens on every pizza'].map(t => <span key={t} className="flex items-center gap-10">{t}<Flame size={14} className="text-fire" /></span>)}</div>)}</div>
          </div>
        </section>

        {/* WHY FORNO */}
        <section className="bg-paper section"><div className="container-x"><Reveal><p className="eyebrow">What makes Forno different</p><h2 className="h2 mt-3 max-w-2xl">Few ingredients, made properly.</h2></Reveal>
          <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{why.map(([I, t, x]) => <Item key={t}><div className="h-full rounded-xl3 bg-cream p-7"><span className="grid h-12 w-12 place-items-center rounded-full bg-fire text-white"><I size={22} /></span><h3 className="mt-5 text-xl font-bold">{t}</h3><p className="mt-2 text-ink/75">{x}</p></div></Item>)}</Stagger></div></section>

        {/* FEATURED */}
        <section className="bg-cream section">
          <div className="container-x">
            <Reveal className="flex flex-wrap items-end justify-between gap-6"><div><p className="eyebrow">Featured collection</p><h2 className="mt-3 max-w-xl h2">From the menu.</h2></div><Link to="/menu" className="btn-dark">Full menu <ArrowUpRight size={18} /></Link></Reveal>
            {!featured ? <div className="mt-14"><SkeletonGrid /></div> : <Stagger className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{featured.map(p => <Item key={p.id}><PizzaCard p={p} /></Item>)}</Stagger>}
          </div>
        </section>

        {/* CATEGORIES */}
        <section className="bg-paper section">
          <div className="container-x">
            <Reveal><p className="eyebrow">Popular categories</p><h2 className="mt-3 h2">What are you in the mood for?</h2></Reveal>
            <Stagger className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">{cats.map(([k, l, img]) => <Item key={k}><Link to={`/menu?cat=${k}`} className="group relative block aspect-[3/4] overflow-hidden rounded-xl3 bg-ink">
              <img loading="lazy" src={`/img/pizza/${img}.webp`} alt="" className="h-full w-full object-cover opacity-90 transition duration-[900ms] group-hover:scale-110" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between text-white"><span className="font-display text-2xl font-bold leading-none">{l}</span><span className="grid h-10 w-10 place-items-center rounded-full bg-fire transition group-hover:rotate-45"><ArrowUpRight size={18} /></span></div></Link></Item>)}</Stagger>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="bg-cream section"><div className="container-x"><Reveal><p className="eyebrow">How ordering works</p><h2 className="h2 mt-3 max-w-2xl">From tap to doorstep in four steps.</h2></Reveal>
          <Stagger className="mt-12 grid gap-5 md:grid-cols-4">{steps.map(([I, t, x], i) => <Item key={t}><div className="h-full rounded-xl3 bg-white p-7 shadow-soft"><div className="flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-full bg-ink text-cream"><I size={20} /></span><span className="font-display text-4xl font-extrabold text-ink/15">{i + 1}</span></div><h3 className="mt-5 text-xl font-bold">{t}</h3><p className="mt-2 text-ink/75">{x}</p></div></Item>)}</Stagger></div></section>

        {/* OFFERS */}
        <section id="offers" className="bg-paper section"><div className="container-x">
          <Reveal className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Offers</p><h2 className="h2 mt-3">Current offers, with the fine print.</h2></div><Link to="/offers" className="btn-dark">All offers and terms <ArrowUpRight size={17} /></Link></Reveal>
          <Stagger className="mt-10 grid gap-5 lg:grid-cols-3">
            <Item><div className="h-full rounded-xl3 bg-ink p-8 text-cream"><span className="chip bg-fire text-white">Automatic</span><h3 className="mt-5 text-3xl font-extrabold">₹100 off 2+ pizzas</h3><p className="mt-3 text-cream/75">Add any two or more pizzas (menu or custom) and ₹100 comes off the subtotal in your bag. No code needed.</p></div></Item>
            <Item><div className="h-full rounded-xl3 bg-fire p-8 text-white"><span className="chip bg-white/20 text-white">Code FIRST10</span><h3 className="mt-5 text-3xl font-extrabold">10% off your first order</h3><p className="mt-3 text-white/90">Up to ₹150. Enter the code in your bag or at checkout. One use per account; stacks with the pair deal.</p></div></Item>
            <Item><div className="h-full rounded-xl3 bg-cream p-8"><span className="chip bg-ink/10">Delivery</span><h3 className="mt-5 text-3xl font-extrabold">Free delivery from ₹799</h3><p className="mt-3 text-ink/75">Below that, delivery is a flat ₹39. The ₹799 is counted after discounts.</p></div></Item>
          </Stagger></div></section>

        {/* DELIVERY */}
        <section className="section bg-ink text-cream"><div className="container-x grid gap-12 lg:grid-cols-2">
          <Reveal><p className="eyebrow">Delivery area and hours</p><h2 className="h2 mt-3">We deliver {BIZ.radius}.</h2><p className="mt-5 max-w-md text-cream/75">Estimated time is {BIZ.eta}, depending on distance and how busy the kitchen is. At checkout we check your PIN code against the list on the right.</p>
            <dl className="mt-8 max-w-md space-y-3">{BIZ.hours.map(([d, h]) => <div key={d} className="flex justify-between border-b border-white/10 pb-3"><dt className="flex items-center gap-2 text-cream/75"><Clock size={16} className="text-fire" />{d}</dt><dd className="font-semibold">{h}</dd></div>)}</dl><p className="mt-3 text-sm text-cream/70">Last orders {BIZ.lastOrder}.</p></Reveal>
          <Reveal delay={.1}><ul className="grid grid-cols-2 gap-3">{BIZ.areas.map(([n, pin]) => <li key={pin} className="rounded-2xl bg-white/[.06] p-4"><b className="block">{n}</b><span className="text-sm text-cream/70">PIN {pin}</span></li>)}</ul><Link to="/help#delivery" className="mt-6 inline-flex items-center gap-2 font-semibold text-ember">Delivery, cancellation and refund details <ArrowRight size={16} /></Link></Reveal></div></section>

        {/* BUILDER PROMO */}
        <section className="relative overflow-hidden bg-ink py-24 text-cream md:py-32">
          <div className="pointer-events-none absolute -left-40 top-10 h-[600px] w-[600px] rounded-full bg-fire/25 blur-[120px]" aria-hidden />
          <div className="container-x grid items-center gap-14 lg:grid-cols-2">
            <div className="order-2 lg:order-1 relative">{builder ? <Reveal y={60}><PizzaPreview cfg={demo} builder={builder} className="mx-auto w-full max-w-[560px]" /></Reveal> : <Spinner />}
              <span className="chip absolute right-0 top-4 bg-white/10 text-white backdrop-blur">Live preview</span></div>
            <div className="order-1 lg:order-2"><Reveal><p className="eyebrow">Signature experience</p><h2 className="mt-3 text-5xl font-extrabold leading-[.98] md:text-7xl">Design it.<br />Watch it <span className="text-fire">bake.</span></h2>
              <p className="mt-6 max-w-md text-lg text-cream/65">Five bases, five sauces, five cheeses and nine toppings. Each choice appears on the pizza as you pick it, and the price and allergen list update as you go.</p>
              <ul className="mt-8 grid max-w-md grid-cols-2 gap-3 text-sm font-semibold">{['5 bases, 1 gluten-free', '5 sauces', '5 cheeses, 1 plant-based', '9 toppings'].map(t => <li key={t} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-fire" />{t}</li>)}</ul>
              <Link to="/builder" className="btn-fire mt-10 !px-8 !py-4">Start building <ArrowRight size={18} /></Link></Reveal></div>
          </div>
        </section>

        {/* TESTIMONIALS */}
        <section className="bg-cream section">
          <div className="container-x"><Reveal className="text-center"><p className="eyebrow">Sample reviews</p><h2 className="h2 mx-auto mt-3 max-w-2xl">What reviews will look like.</h2><p className="mx-auto mt-3 max-w-xl text-sm text-ink/70">Demo content: placeholder examples written for this prototype, not feedback from real customers.</p></Reveal>
            <Stagger className="mt-14 grid gap-6 md:grid-cols-3">{reviews.map(([n, a, t]) => <Item key={n}><figure className="card h-full p-8"><Quote className="text-fire" size={30} /><blockquote className="mt-4 text-lg leading-relaxed">{t}</blockquote><figcaption className="mt-6 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-ink font-bold text-cream">{n[0]}</span><span><b className="block">{n}</b><span className="text-sm text-ink/70">{a}</span></span></figcaption></figure></Item>)}</Stagger>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
