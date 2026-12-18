import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, XCircle, Lock, MapPin, CreditCard, X, Tag, ShieldCheck, Mail, ChefHat, Radio } from 'lucide-react';
import { PageShell, ease, EmptyState } from '../components/ui';
import { CartLines, cartTotals, Lines } from '../components/CartDrawer';
import { api, inr } from '../api';
import { clear, show, setPromo } from '../store';
import { useDialog } from '../hooks';
import { BIZ } from '../content';

function PromoBox() {
  const promo = useSelector(s => s.cart.promo), user = useSelector(s => s.auth.user), d = useDispatch(); const [code, setCode] = useState(''); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false);
  const apply = async e => {
    e.preventDefault(); if (!code.trim()) return;
    if (!user) return setMsg({ bad: true, t: 'Sign in first so we can check the code is valid for your account.' });
    setBusy(true); try { const r = await api('/promo/validate', { method: 'POST', body: { code } }); d(setPromo(r.code)); setMsg({ t: r.message }); setCode(''); } catch (x) { setMsg({ bad: true, t: x.message }); } finally { setBusy(false); }
  };
  if (promo) return <div className="flex items-center justify-between rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-800"><span className="flex items-center gap-2"><Tag size={16} />{promo} applied</span><button onClick={() => { d(setPromo(null)); setMsg(null); }} className="font-semibold underline">Remove</button></div>;
  return (
    <form onSubmit={apply}><label htmlFor="promo" className="label">Promo code</label><div className="flex gap-2"><input id="promo" className="field !py-3 uppercase" placeholder="FIRST10" value={code} onChange={e => setCode(e.target.value)} aria-describedby="promo-msg" /><button disabled={busy} className="btn-dark !px-5">Apply</button></div>
      <p id="promo-msg" role="status" className={`mt-2 min-h-5 text-sm ${msg?.bad ? 'text-red-700' : 'text-green-700'}`}>{msg?.t}</p></form>
  );
}

export function Cart() {
  const items = useSelector(s => s.cart.items), promo = useSelector(s => s.cart.promo); const t = cartTotals(items, promo);
  return (
    <PageShell className="min-h-screen bg-cream pb-24 pt-32"><div className="container-x"><h1 className="h1">Your bag</h1>
      {!items.length ? <EmptyState title="Your bag is empty" text="Pick a pizza from the menu or build your own." action="Browse the menu" to="/menu" /> :
        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_400px]"><ul aria-label="Items in your bag"><CartLines items={items} /></ul>
          <aside className="card space-y-5 p-7 lg:sticky lg:top-28"><h2 className="text-xl font-bold">Summary</h2><PromoBox /><Lines t={t} />
            <p className="text-xs text-ink/65">{t.qty < 2 ? 'Add a second pizza for ₹100 off. ' : ''}{t.toFree > 0 ? `${inr(t.toFree)} more for free delivery.` : 'Free delivery applied.'} Prices include GST.</p>
            <Link to="/checkout" className="btn-fire w-full">Continue to checkout</Link></aside></div>}
    </div></PageShell>
  );
}

function RazorpayTest({ amount, onClose, onResult }) {
  const ref = useDialog(true, onClose);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div ref={ref} role="dialog" aria-modal="true" aria-labelledby="pay-title" onClick={e => e.stopPropagation()} initial={{ y: 40, scale: .96 }} animate={{ y: 0, scale: 1 }} transition={{ ease, duration: .5 }} className="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0b2447] px-6 py-5 text-white"><div><p className="text-xs opacity-80">Razorpay · Test mode</p><p id="pay-title" className="font-display text-2xl font-bold">{inr(amount)}</p></div><button onClick={onClose} aria-label="Close payment window" className="grid h-9 w-9 place-items-center rounded-full bg-white/10"><X size={16} /></button></div>
        <div className="space-y-3 p-6"><p className="text-sm text-ink/70">Razorpay keys aren't configured on this server, so this is a simulated payment and no real money moves.</p>
          <button data-autofocus onClick={() => onResult(true)} className="btn-fire w-full">Pay with test card 4111 1111 1111 1111</button>
          <button onClick={() => onResult(false)} className="btn-ghost w-full">Simulate a failed payment</button></div></motion.div></motion.div>
  );
}

const pinArea = pin => BIZ.areas.find(a => a[1] === pin)?.[0];
let rzpScript;
const loadRazorpay = () => rzpScript ??= new Promise((ok, fail) => {
  if (window.Razorpay) return ok();
  const s = Object.assign(document.createElement('script'), { src: 'https://checkout.razorpay.com/v1/checkout.js', async: true });
  s.onload = ok; s.onerror = () => { rzpScript = null; fail(new Error('Could not load the payment window. Check your connection and try again.')); }; document.body.appendChild(s);
});
export function Checkout() {
  const items = useSelector(s => s.cart.items), promo = useSelector(s => s.cart.promo), user = useSelector(s => s.auth.user); const t = cartTotals(items, promo); const d = useDispatch(), nav = useNavigate();
  const def = user?.addresses?.find(a => a.default) || user?.addresses?.[0];
  const [addr, setAddr] = useState(def?.line || ''); const [pin, setPin] = useState(def?.pin || ''); const [note, setNote] = useState(''); const [mock, setMock] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [step, setStep] = useState(0); const placed = useRef(false);
  if (!user) return <Navigate to="/login?next=/checkout" replace />;
  if (!items.length && !placed.current) return <Navigate to="/menu" replace />;
  const area = pinArea(pin);
  const next = () => {
    if (addr.trim().length < 8) return setErr('Enter your full address: flat or house number, street and landmark.');
    if (!/^\d{6}$/.test(pin)) return setErr('Enter a 6-digit PIN code.');
    if (!area) return setErr(`Sorry, we don't deliver to ${pin} yet. We currently cover ${BIZ.areas.map(a => a[0]).join(', ')}.`);
    setErr(''); setStep(1);
  };
  const success = id => { placed.current = true; nav(`/payment/result?status=success&order=${id}`); d(clear()); d(show('')); };
  /** 1) server creates the order and a Razorpay order  2) Razorpay Checkout takes payment  3) server checks the signature. */
  const startPayment = async () => {
    setBusy(true); setErr('');
    try {
      const { order, payment } = await api('/orders', { method: 'POST', body: { items: items.map(i => ({ productId: i.productId, custom: i.custom, qty: i.qty })), address: addr + (note ? ` (${note})` : ''), pin, promo } });
      if (payment.provider === 'mock') { setMock({ order, amount: payment.amount / 100 }); return; }
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: payment.key, order_id: payment.orderId, amount: payment.amount, currency: payment.currency, name: payment.name, description: payment.description,
        prefill: payment.prefill, notes: { order: order.id }, theme: { color: '#ff5a1f' },
        handler: async resp => {
          setBusy(true);
          try { await api('/payments/verify', { method: 'POST', body: { orderId: order.id, ...resp } }); success(order.id); }
          catch (e) { setErr(`${e.message} Order ${order.id}.`); setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); setErr('Payment window closed. Nothing was charged and your bag is saved.'); }, confirm_close: true },
      });
      rz.on('payment.failed', r => { api('/payments/failed', { method: 'POST', body: { orderId: order.id } }).catch(() => {}); setErr(`Payment didn't go through: ${r.error?.description || 'please try another method'}. Nothing was charged.`); });
      rz.open();
    } catch (e) {
      setBusy(false);
      setErr(e.code === 'unverified' ? 'unverified' : e.message);
    }
  };
  const onMock = async ok => {
    const { order } = mock; setMock(null); setBusy(true);
    try { await api('/payments/mock', { method: 'POST', body: { orderId: order.id, ok } }); success(order.id); }
    catch { nav('/payment/result?status=failed'); } finally { setBusy(false); }
  };
  return (
    <PageShell className="min-h-screen bg-cream pb-24 pt-32"><div className="container-x"><h1 className="h1">Checkout</h1>
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <ol className="flex items-center gap-3" aria-label="Checkout progress">{['Address', 'Payment & confirm'].map((l, i) => <li key={l} aria-current={i === step ? 'step' : undefined} className="flex flex-1 items-center gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors ${i <= step ? 'bg-fire text-white' : 'bg-ink/10 text-ink/70'}`}>{i < step ? '✓' : i + 1}</span><span className={`text-sm font-semibold ${i <= step ? '' : 'text-ink/70'}`}>{l}</span><span className="h-0.5 flex-1 overflow-hidden rounded bg-ink/10"><span className="block h-full bg-fire transition-all duration-500" style={{ width: i < step ? '100%' : '0%' }} /></span></li>)}</ol>
          <AnimatePresence mode="wait" initial={false}>
            {step === 0 ? <motion.section key="a" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: .3 }} className="card p-7"><h2 className="flex items-center gap-2 text-xl font-bold"><MapPin size={20} className="text-fire" />Delivery address</h2>
              <p className="mt-1 text-sm text-ink/70">We deliver {BIZ.radius}, usually in {BIZ.eta}.</p>
              {user.addresses?.length > 0 && <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Saved addresses">{user.addresses.map(a => <button key={a.id} onClick={() => { setAddr(a.line); setPin(a.pin || ''); }} className="chip bg-ink/10 !px-4 !py-2 hover:bg-fire hover:text-white">{a.label}</button>)}</div>}
              <label className="label mt-4" htmlFor="addr">Address</label><textarea id="addr" rows={3} className="field" value={addr} onChange={e => setAddr(e.target.value)} placeholder="Flat, building, street, landmark" autoComplete="street-address" />
              <label className="label mt-4" htmlFor="pin">PIN code</label><input id="pin" inputMode="numeric" maxLength={6} className="field max-w-[200px]" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} aria-describedby="pin-help" autoComplete="postal-code" />
              <p id="pin-help" className={`mt-1.5 text-sm ${area ? 'text-green-700' : 'text-ink/65'}`}>{area ? `✓ We deliver to ${area}.` : `Delivery areas: ${BIZ.areas.map(a => `${a[0]} (${a[1]})`).join(', ')}.`}</p>
              <label className="label mt-4" htmlFor="note">Delivery note (optional)</label><input id="note" className="field" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Ring the bell twice, gate code 1234" />
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{err}</p>}<button onClick={next} className="btn-fire mt-6">Continue to payment</button></motion.section>
            : <motion.section key="b" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: .3 }} className="space-y-6">
              <div className="card p-7"><h2 className="flex items-center gap-2 text-xl font-bold"><CreditCard size={20} className="text-fire" />Payment</h2>
                <p className="mt-3 flex gap-2 text-sm text-ink/80"><MapPin size={16} className="mt-0.5 shrink-0" /><span>{addr}, {area} {pin}{note ? ` (${note})` : ''}</span></p><button onClick={() => setStep(0)} className="mt-1 text-sm font-semibold text-fire">Change address</button>
                <ul className="mt-5 space-y-2 text-sm text-ink/80"><li className="flex gap-2"><Lock size={15} className="mt-0.5 shrink-0" />Pay online with Razorpay: cards, UPI, netbanking and wallets. Cash on delivery isn't available.</li><li className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0" />Card details go to the payment provider, never to Casa Fornella.</li></ul>
                {!user.verified && <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Verify your email to place an order. <Link to="/verify" className="font-semibold underline">Enter your code</Link></p>}
                {err === 'unverified' ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">Verify your email before ordering. <Link to="/verify" className="font-semibold underline">Enter your code</Link></p> : err && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{err}</p>}
                <button onClick={startPayment} disabled={busy || !user.verified} className="btn-fire mt-6 w-full !py-4 sm:w-auto">{busy ? 'Opening secure payment…' : `Pay ${inr(t.total)}`}</button>
                <p className="mt-3 text-xs text-ink/65">If payment fails, nothing is charged and your bag is kept so you can try again.</p></div>
              <div className="card p-7"><h2 className="text-xl font-bold">What happens next</h2><ol className="mt-4 space-y-3 text-sm text-ink/80">{[[Mail, 'You get an order confirmation by email.'], [ChefHat, 'The kitchen starts on it within a few minutes. You can cancel for a full refund until then.'], [Radio, 'Follow each stage live on the tracking page: order received, in kitchen, sent to delivery, delivered.'], [MapPin, `Delivery usually takes ${BIZ.eta}. Our rider will call if they can't find you.`]].map(([I, x]) => <li key={x} className="flex gap-3"><I size={17} className="mt-0.5 shrink-0 text-fire" />{x}</li>)}</ol></div>
            </motion.section>}
          </AnimatePresence>
        </div>
        <aside className="card space-y-5 p-7 lg:sticky lg:top-28"><h2 className="text-xl font-bold">Order summary</h2><ul className="space-y-3" aria-label="Items">{items.map(i => <li key={i.key} className="flex justify-between gap-3 text-sm"><span>{i.qty} × {i.name}{i.summary && <span className="block text-xs text-ink/65">{i.summary}</span>}</span><span className="font-semibold">{inr(i.price * i.qty)}</span></li>)}</ul>
          <PromoBox /><div className="border-t border-ink/10 pt-4"><Lines t={t} /></div></aside>
      </div></div>
      <AnimatePresence>{mock && <RazorpayTest amount={mock.amount} onClose={() => { setMock(null); setBusy(false); }} onResult={onMock} />}</AnimatePresence>
    </PageShell>
  );
}

export function PaymentResult() {
  const [sp] = useSearchParams(); const ok = sp.get('status') === 'success'; const order = sp.get('order');
  return (
    <PageShell className="grid min-h-screen place-items-center bg-cream px-5 pb-16 pt-28"><motion.div initial={{ scale: .96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ease, duration: .7 }} className="card max-w-lg p-8 text-center md:p-10">
      <motion.div initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: .2, type: 'spring', stiffness: 220, damping: 14 }}>{ok ? <CheckCircle2 size={72} className="mx-auto text-sage" aria-hidden /> : <XCircle size={72} className="mx-auto text-fire" aria-hidden />}</motion.div>
      <h1 className="mt-5 text-4xl font-extrabold">{ok ? 'Order confirmed' : 'Payment didn\'t go through'}</h1>
      {ok ? <><p className="mt-3 text-ink/75">Order <b>{order}</b> is with the kitchen. A confirmation email is on its way.</p>
        <ol className="mt-6 space-y-2 rounded-2xl bg-ink/5 p-5 text-left text-sm text-ink/80"><li><b>Next:</b> the kitchen starts preparing it within a few minutes.</li><li><b>Tracking:</b> the page below updates live as it moves from order received to in kitchen to sent to delivery.</li><li><b>Changed your mind?</b> You can cancel from the tracking page until the kitchen starts. Paid orders are refunded in 5–7 working days.</li><li><b>Arrival:</b> usually {BIZ.eta}.</li></ol></>
        : <><p className="mt-3 text-ink/75">Nothing was charged and your bag is saved.</p>
          <ul className="mt-6 space-y-2 rounded-2xl bg-ink/5 p-5 text-left text-sm text-ink/80"><li>Check the card details, or try UPI or another card.</li><li>Make sure your bank hasn't blocked the payment, and that your card allows online use.</li><li>If money was deducted, it is returned automatically in 5–7 working days. Questions? Call {BIZ.phone} or email {BIZ.email}.</li></ul></>}
      <div className="mt-8 flex flex-col gap-3">{ok ? <Link to={`/account/track/${order}`} className="btn-fire">Track my order</Link> : <Link to="/checkout" className="btn-fire">Try payment again</Link>}<Link to="/menu" className="btn-ghost">Back to menu</Link></div></motion.div></PageShell>
  );
}
