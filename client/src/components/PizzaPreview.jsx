import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useMemo } from 'react';

const SIZE = { pepperoni: 12.5, olive: 6.2, tomato: 10, onion: 9, mushroom: 9.5, basil: 8, chilli: 15, pepper: 7, parsley: 9 };
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 7) + 1;

function spots(id, count) {
  const r = rng(hash(id)); const out = [];
  for (let i = 0; i < count; i++) { const a = i * 2.39996 + r() * .6, d = Math.sqrt((i + .6) / count) * 36 + r() * 3; out.push({ x: 50 + Math.cos(a) * d, y: 50 + Math.sin(a) * d, rot: r() * 360, s: .88 + r() * .26, delay: i * .035 }); }
  return out;
}
const Layer = ({ src, k, z, scale = .94 }) => (
  <AnimatePresence>
    <motion.img key={k} src={src} alt="" draggable={false} initial={{ opacity: 0, scale }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.03 }} transition={{ duration: .55, ease: [.22, 1, .36, 1] }} className="pointer-events-none absolute inset-0 h-full w-full select-none" style={{ zIndex: z }} />
  </AnimatePresence>
);

export default function PizzaPreview({ cfg, builder, className = '', spin = true, speed = 90 }) {
  const reduce = useReducedMotion();
  const veg = useMemo(() => (cfg.veg || []).map(id => ({ id, def: builder.veg.find(v => v.id === id), pts: spots(id, builder.veg.find(v => v.id === id)?.count || 8) })), [cfg.veg, builder]);
  return (
    <div className={`relative aspect-square ${className}`}>
      <div className="absolute -inset-[2%] rounded-full bg-[radial-gradient(circle,rgba(0,0,0,.5)_40%,transparent_70%)]" aria-hidden />
      <div className="absolute inset-0 motion-reduce:animate-none" style={{ animation: `forno-spin ${speed}s linear infinite`, animationPlayState: spin && !reduce ? 'running' : 'paused' }}>
        <Layer k={'b' + cfg.base} src={`/img/layers/base-${cfg.base}.webp`} z={1} scale={.9} />
        {cfg.sauce && <Layer k={'s' + cfg.sauce} src={`/img/layers/sauce-${cfg.sauce}.webp`} z={2} />}
        {cfg.cheese && <Layer k={'c' + cfg.cheese} src={`/img/layers/cheese-${cfg.cheese}.webp`} z={3} />}
        <AnimatePresence>
          {veg.map(({ id, pts }) => pts.map((p, i) => (
            <motion.img key={id + i} src={`/img/toppings/${id}.webp`} alt="" draggable={false} loading="eager"
              initial={{ opacity: 0, scale: 1.9, y: -40 }} animate={{ opacity: 1, scale: p.s, y: 0, rotate: p.rot }} exit={{ opacity: 0, scale: .4, transition: { duration: .22 } }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: reduce ? 0 : p.delay }}
              className="pointer-events-none absolute select-none drop-shadow-[0_3px_3px_rgba(0,0,0,.35)]" style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${SIZE[id] || 9}%`, translate: '-50% -50%', zIndex: 4 + (i % 3) }} />
          )))}
        </AnimatePresence>
      </div>
    </div>
  );
}
