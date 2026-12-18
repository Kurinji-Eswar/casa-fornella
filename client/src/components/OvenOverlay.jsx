import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { ovenDone, toggle } from '../store';

const KEY = 'forno-oven-seen';
const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const mark = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } };

function flyToBag(src) {
  const bag = document.querySelector('[aria-label^="Open bag"]'); if (!bag || !src) return;
  const r = bag.getBoundingClientRect(), dx = r.left + r.width / 2 - innerWidth / 2, dy = r.top + r.height / 2 - innerHeight / 2;
  const img = document.createElement('img'); img.src = src; img.alt = '';
  Object.assign(img.style, { position: 'fixed', left: '50%', top: '50%', width: '200px', height: '160px', objectFit: 'contain', zIndex: 100, pointerEvents: 'none', transform: 'translate(-50%,-50%)' });
  document.body.appendChild(img);
  img.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.14)`, opacity: 0.7 }], { duration: 700, easing: 'cubic-bezier(.55,0,.2,1)' }).onfinish = () => img.remove();
}

function OvenStage({ job, quick, onDone }) {
  const host = useRef(null), api = useRef(null);
  useEffect(() => {
    let off = false;
    Promise.all([import('./pizza3d/ovenScene'), import('./pizza3d/kit')]).then(([{ createOvenScene }, { specFromProduct }]) => {
      if (off) return;
      const spec = job.product ? specFromProduct(job.product) : job.custom;
      try { api.current = createOvenScene(host.current, { spec, quick, onDone }); window.__fornoOven = api.current; } catch { onDone(); }
    }).catch(onDone);
    return () => { off = true; api.current?.dispose(); };
  }, []); // eslint-disable-line
  return (
    <>
      <div ref={host} className="absolute inset-0" />
      <button onClick={() => (api.current ? api.current.skip() : onDone())} className="absolute bottom-6 right-6 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-cream ring-1 ring-white/20 transition-colors hover:bg-white/20">Skip</button>
    </>
  );
}

/** After an add to bag, the pizza is carried into the wood-fired oven, then flies to the bag icon. */
export default function OvenOverlay() {
  const job = useSelector(s => s.oven.job), n = useSelector(s => s.oven.n); const d = useDispatch(); const reduce = useReducedMotion();
  const [active, setActive] = useState(null);
  useEffect(() => {
    if (!job) return;
    if (reduce || active) { if (!active) { if (job.openBag) d(toggle(true)); d(ovenDone()); } return; }
    const quick = seen(); mark(); setActive({ job, quick, n });
  }, [n]); // eslint-disable-line
  const finish = () => {
    const j = active?.job; setActive(null); d(ovenDone());
    if (j) { flyToBag(j.image); if (j.openBag) setTimeout(() => d(toggle(true)), 650); }
  };
  return (
    <AnimatePresence>
      {active && (
        <motion.div key={active.n} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35 } }} transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[95] bg-[radial-gradient(ellipse_at_50%_55%,#2a1a10_0%,#0d0b09_70%)]" role="dialog" aria-modal="true" aria-label={`Sending ${active.job.name} into the oven`}>
          <OvenStage job={active.job} quick={active.quick} onDone={finish} />
          <p className="pointer-events-none absolute inset-x-0 top-8 text-center font-display text-sm font-bold uppercase tracking-[.22em] text-ember" aria-live="polite">Into the oven · {active.job.name}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
