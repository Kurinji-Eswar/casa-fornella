import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { createHeroScene } from './scene';

const KEY = 'forno-hero-intro';
// soften the canvas edges so nothing ever shows a hard frame line against the page
const EDGE_FADE = { WebkitMaskImage: 'radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)', maskImage: 'radial-gradient(ellipse 72% 70% at 50% 50%, #000 62%, transparent 100%)' };
const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
const mark = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } };

/** Realistic 3D pizza intro. Plays once per browser session (add ?intro=1 to the URL to replay). */
export default function HeroCanvas({ onCue }) {
  const host = useRef(null), api = useRef(null); const reduce = useReducedMotion();
  const [failed, setFailed] = useState(false), [done, setDone] = useState(false);
  useEffect(() => {
    const force = new URLSearchParams(location.search).get('intro') === '1';
    const cue = () => { setDone(true); mark(); onCue?.(); };
    try { api.current = createHeroScene(host.current, { onCue: cue, instant: !force && seen(), reduce: !!reduce }); window.__fornoHero = api.current; }
    catch (e) { console.warn('3D hero unavailable, showing photo instead', e); setFailed(true); cue(); }
    return () => { api.current?.dispose(); api.current = null; };
  }, []); // eslint-disable-line
  if (failed) return <img src="/img/hero-board.webp" alt="Wood-fired pizza on a board with tomatoes, basil and chilli" className="h-full w-full object-contain" />;
  return (
    <div className="relative h-full w-full">
      <div ref={host} className="absolute inset-0" style={EDGE_FADE} role="img" aria-label="A pizza being made: dough, tomato sauce, melted cheese, tomato, basil and chilli on a wooden board, with steam rising" />
      {!done && <button onClick={() => api.current?.skip()} className="absolute bottom-[14%] right-[12%] z-10 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-cream ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20">Skip intro</button>}
    </div>
  );
}
