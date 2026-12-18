import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { createBuilderScene } from './builderScene';

/** 3D tray that assembles the custom pizza step by step. Calls onFail if WebGL is unavailable. */
export default function BuilderStage({ cfg, layers, spin, onFail }) {
  const host = useRef(null), api = useRef(null); const reduce = useReducedMotion();
  useEffect(() => {
    try { api.current = createBuilderScene(host.current, { reduce: !!reduce }); window.__fornoBuilder = api.current; }
    catch (e) { console.warn('3D builder unavailable', e); onFail?.(); }
    return () => { api.current?.dispose(); api.current = null; };
  }, []); // eslint-disable-line
  useEffect(() => { api.current?.update(cfg, layers, spin); }, [cfg, layers.sauce, layers.cheese, layers.toppings, spin]); // eslint-disable-line
  return <div ref={host} className="absolute inset-0" role="img" aria-label="Your pizza being assembled on a baking tray" />;
}
