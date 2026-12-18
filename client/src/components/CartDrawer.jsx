import { AnimatePresence, motion } from 'framer-motion';
import { X, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { toggle, setQty, remove } from '../store';
import { quote } from '../pricing';
import { useDialog } from '../hooks';
import { inr } from '../api';
import { ease, Price } from './ui';

export const cartTotals = (items, promo) => quote(items, promo);
export function Lines({ t }) {
  return <dl className="space-y-1.5 text-sm"><div className="flex justify-between"><dt className="text-ink/70">Subtotal</dt><dd>{inr(t.sub)}</dd></div>{t.pair > 0 && <div className="flex justify-between text-green-700"><dt>Pair deal (2+ pizzas)</dt><dd>−{inr(t.pair)}</dd></div>}{t.code > 0 && <div className="flex justify-between text-green-700"><dt>FIRST10 code</dt><dd>−{inr(t.code)}</dd></div>}<div className="flex justify-between"><dt className="text-ink/70">Delivery</dt><dd>{t.fee ? inr(t.fee) : 'Free'}</dd></div><div className="flex justify-between pt-2 text-lg font-bold"><dt>Total <span className="text-xs font-normal text-ink/70">incl. GST</span></dt><dd><Price value={t.total} /></dd></div></dl>;
}
export function CartLines({ items, dark }) {
  const d = useDispatch();
  return (
    <AnimatePresence initial={false}>
      {items.map(i => (
        <motion.li key={i.key} layout initial={{ opacity: 0, x: 40, height: 0 }} animate={{ opacity: 1, x: 0, height: 'auto' }} exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0 }} transition={{ duration: .4, ease }} className="mb-3 overflow-hidden">
          <div className={`flex gap-4 rounded-2xl p-3 ${dark ? 'bg-white/5' : 'bg-white shadow-soft'}`}>
            <img src={i.image} alt="" className="h-20 w-20 rounded-xl bg-[#221c17] object-contain p-1" />
            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div className="flex justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold">{i.name}</p>{i.summary && <p className="line-clamp-1 text-xs opacity-60">{i.summary}</p>}</div>
                <button onClick={() => d(remove(i.key))} aria-label={`Remove ${i.name}`} className="opacity-50 transition hover:text-fire hover:opacity-100"><Trash2 size={16} /></button></div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 rounded-full bg-ink/8 p-1">
                  <button aria-label="Decrease" onClick={() => i.qty > 1 ? d(setQty({ key: i.key, qty: i.qty - 1 })) : d(remove(i.key))} className="grid h-7 w-7 place-items-center rounded-full bg-white text-ink"><Minus size={14} /></button>
                  <AnimatePresence mode="popLayout"><motion.span key={i.qty} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} className="w-6 text-center text-sm font-bold">{i.qty}</motion.span></AnimatePresence>
                  <button aria-label="Increase" onClick={() => d(setQty({ key: i.key, qty: i.qty + 1 }))} className="grid h-7 w-7 place-items-center rounded-full bg-white text-ink"><Plus size={14} /></button>
                </div>
                <span className="font-display text-lg font-extrabold">{inr(i.price * i.qty)}</span>
              </div>
            </div>
          </div>
        </motion.li>))}
    </AnimatePresence>
  );
}
export default function CartDrawer() {
  const open = useSelector(s => s.cart.open), items = useSelector(s => s.cart.items), promo = useSelector(s => s.cart.promo), d = useDispatch(); const t = cartTotals(items, promo); const ref = useDialog(open, () => d(toggle(false)));
  return (
    <AnimatePresence>
      {open && <>
        <motion.div key="bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => d(toggle(false))} className="fixed inset-0 z-[70] bg-ink/60 backdrop-blur-sm" />
        <motion.aside ref={ref} key="panel" role="dialog" aria-modal="true" aria-label="Your bag" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: .55, ease }} className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-[440px] flex-col bg-paper shadow-2xl">
          <div className="flex items-center justify-between px-6 py-5"><h2 className="text-2xl font-extrabold">Your bag <span className="text-fire">({items.reduce((a, i) => a + i.qty, 0)})</span></h2><button data-autofocus onClick={() => d(toggle(false))} aria-label="Close bag" className="grid h-10 w-10 place-items-center rounded-full bg-ink/8"><X size={18} /></button></div>
          <ul className="no-scrollbar flex-1 overflow-y-auto px-6">
            <CartLines items={items} />
            {!items.length && <div className="grid h-full place-items-center text-center"><div><ShoppingBag className="mx-auto text-ink/25" size={56} /><p className="mt-4 font-display text-2xl font-bold">Your bag is empty</p><p className="mt-1 text-ink/70">Pick a pizza from the menu or build your own.</p><Link to="/menu" onClick={() => d(toggle(false))} className="btn-fire mt-6">Browse the menu</Link></div></div>}
          </ul>
          {items.length > 0 && <div className="border-t border-ink/10 bg-white px-6 py-5">
            <Lines t={t} />
            <p className="mt-2 text-xs text-ink/65">{t.qty < 2 ? 'Add a second pizza to get ₹100 off automatically. ' : ''}{t.toFree > 0 ? `Add ${inr(t.toFree)} more for free delivery (free from ₹799 after discounts).` : 'You have free delivery.'}</p>
            <div className="mt-4 grid grid-cols-2 gap-3"><Link to="/cart" onClick={() => d(toggle(false))} className="btn-ghost">View bag</Link><Link to="/checkout" onClick={() => d(toggle(false))} className="btn-fire">Checkout</Link></div>
          </div>}
        </motion.aside>
      </>}
    </AnimatePresence>
  );
}
