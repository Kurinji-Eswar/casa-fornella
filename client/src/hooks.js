import { useEffect, useRef, useState } from 'react';
import { useReducedMotion, animate } from 'framer-motion';
export function useFetch(fn, deps = []) {
  const [state, set] = useState({ data: null, loading: true, error: null });
  useEffect(() => { let live = true; set(s => ({ ...s, loading: true })); fn().then(d => live && set({ data: d, loading: false, error: null })).catch(e => live && set({ data: null, loading: false, error: e })); return () => { live = false; }; }, deps); // eslint-disable-line
  return { ...state, reload: () => fn().then(d => set({ data: d, loading: false, error: null })) };
}
export function useCountUp(value, dur = .6) {
  const [v, setV] = useState(value); const prev = useRef(value); const reduce = useReducedMotion();
  useEffect(() => { if (reduce) { setV(value); return; } const c = animate(prev.current, value, { duration: dur, ease: 'easeOut', onUpdate: setV }); prev.current = value; return () => c.stop(); }, [value]); // eslint-disable-line
  return v;
}

/** Keyboard-friendly dialogs: focus moves in, Tab is trapped, Esc closes, focus returns on close. */
export function useDialog(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement; const node = ref.current; const sel = 'a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])';
    const t = setTimeout(() => (node?.querySelector('[data-autofocus]') || node?.querySelector(sel))?.focus(), 30);
    const key = e => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key !== 'Tab' || !node) return;
      const f = [...node.querySelectorAll(sel)].filter(el => el.offsetParent !== null); if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { clearTimeout(t); document.removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [open]); // eslint-disable-line
  return ref;
}
