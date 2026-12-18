import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Clock, Tag, Truck, CreditCard, RotateCcw, ShieldAlert } from 'lucide-react';
import { PageShell, Reveal } from '../components/ui';
import { api } from '../api';
import { BIZ, DEMO_NOTE } from '../content';

const Hero = ({ eyebrow, title, text }) => <div className="bg-ink pb-16 pt-36 text-cream"><div className="container-x"><p className="eyebrow">{eyebrow}</p><h1 className="h1 mt-3 max-w-3xl">{title}</h1><p className="mt-5 max-w-2xl text-lg text-cream/75">{text}</p></div></div>;

export function Offers() {
  const offers = [
    ['Pair deal', '₹100 off when you order 2 or more pizzas', ['Applies automatically in your bag; no code.', 'Counts menu pizzas and custom pizzas together.', 'Taken off the subtotal before the delivery fee is worked out.', 'Can be combined with FIRST10.']],
    ['FIRST10', '10% off your first order, up to ₹150', ['Enter FIRST10 in your bag or at checkout. You need to be signed in.', 'One use per account, and only if you have no earlier non-cancelled order.', 'Calculated on the subtotal after the pair deal.', 'If you cancel the order, it is refunded in full and the code can be used again.']],
    ['Free delivery', 'Free from ₹799, otherwise ₹39', ['The ₹799 is counted after discounts are taken off.', 'Applies to all delivery areas.', 'The bag always shows the delivery line, or “Free”.']],
  ];
  return (
    <PageShell><Hero eyebrow="Offers" title="Offers, and exactly how they work." text="Discounts appear as separate lines in your bag and at checkout, so you can see what you saved. We don't run hidden or time-limited prices." />
      <section className="section bg-cream"><div className="container-x grid gap-6 lg:grid-cols-3">{offers.map(([k, t, rules]) => <Reveal key={k}><article className="card h-full p-8"><span className="chip bg-fire text-white">{k}</span><h2 className="mt-4 text-2xl font-extrabold">{t}</h2><ul className="mt-5 space-y-2 text-ink/80">{rules.map(r => <li key={r} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fire" />{r}</li>)}</ul></article></Reveal>)}</div>
        <div className="container-x mt-10"><Link to="/menu" className="btn-fire">Start an order</Link><p className="mt-6 text-sm text-ink/65">Prices in Indian rupees and include GST. Casa Fornella can change or withdraw offers; the price you see at checkout is the price you pay.</p></div></section></PageShell>
  );
}

export function Catering() {
  const [f, setF] = useState({ name: '', email: '', date: '', guests: '', notes: '' }); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false);
  const submit = async e => { e.preventDefault(); setBusy(true); setMsg(null); try { const r = await api('/catering', { method: 'POST', body: { ...f, guests: +f.guests } }); setMsg({ t: r.message }); setF({ name: '', email: '', date: '', guests: '', notes: '' }); } catch (x) { setMsg({ bad: true, t: x.message }); } finally { setBusy(false); } };
  const inp = (k, label, extra = {}) => <div><label className="label" htmlFor={'c-' + k}>{label}</label><input id={'c-' + k} className="field" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} /></div>;
  return (
    <PageShell><Hero eyebrow="Catering" title="Pizza for parties and offices." text="We bake for groups of 10 to 80 across our delivery area. Tell us the date and headcount and we'll email a quote within one working day." />
      <section className="section bg-cream"><div className="container-x grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div><h2 className="text-3xl font-extrabold">What to expect</h2><ul className="mt-5 space-y-3 text-ink/80"><li>Roughly one 12-inch pizza per 2 guests; we'll adjust for appetites.</li><li>Vegetarian, vegan and gluten-free bases available. Tell us about allergies in the notes.</li><li>Orders of 10+ pizzas need 48 hours' notice.</li><li>Pricing is quoted per event. Delivery is included within the standard area.</li></ul>
          <p className="mt-6 text-sm text-ink/65">Prefer to talk? Call {BIZ.phone}.</p></div>
        <form onSubmit={submit} className="card space-y-4 p-7"><h2 className="text-xl font-bold">Request a quote</h2>{inp('name', 'Your name', { required: true })}{inp('email', 'Email', { type: 'email', required: true })}<div className="grid gap-4 sm:grid-cols-2">{inp('date', 'Event date', { type: 'date' })}{inp('guests', 'Number of guests', { type: 'number', min: 10, required: true })}</div>
          <div><label className="label" htmlFor="c-notes">Notes (allergies, address, timing)</label><textarea id="c-notes" rows={4} className="field" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></div>
          {msg && <p role={msg.bad ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${msg.bad ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>{msg.t}</p>}<button disabled={busy} className="btn-fire w-full">{busy ? 'Sending…' : 'Send enquiry'}</button></form></div></section></PageShell>
  );
}

const Block = ({ id, icon: I, title, children }) => <section id={id} className="scroll-mt-28 rounded-xl3 bg-white p-8 shadow-soft"><h2 className="flex items-center gap-3 text-2xl font-extrabold"><span className="grid h-10 w-10 place-items-center rounded-full bg-fire text-white"><I size={19} /></span>{title}</h2><div className="mt-4 space-y-3 text-ink/80">{children}</div></section>;
export function Help() {
  return (
    <PageShell><Hero eyebrow="Help and policies" title="Delivery, payments, refunds and contact." text="The practical details, in one place." />
      <section className="section bg-cream"><div className="container-x grid gap-6 lg:grid-cols-2">
        <Block id="delivery" icon={Truck} title="Delivery"><p>We deliver {BIZ.radius}. Estimated time is {BIZ.eta}; busy evenings can run longer, and the tracking page shows where your order is.</p><ul className="grid grid-cols-2 gap-1 text-sm">{BIZ.areas.map(([n, p]) => <li key={p}>{n} <span className="text-ink/65">({p})</span></li>)}</ul><p>Delivery is ₹39, or free from ₹799 after discounts. If your PIN code isn't listed, checkout will tell you before you pay.</p></Block>
        <Block id="hours" icon={Clock} title="Opening hours"><dl>{BIZ.hours.map(([d, h]) => <div key={d} className="flex justify-between border-b border-ink/10 py-2"><dt>{d}</dt><dd className="font-semibold">{h}</dd></div>)}</dl><p className="text-sm">Last orders {BIZ.lastOrder}.</p></Block>
        <Block id="payments" icon={CreditCard} title="Payment options"><p>Pay online at checkout through Razorpay: credit and debit cards, UPI, netbanking and wallets. Cash on delivery isn't available. Card details are handled by the payment provider and never stored by Casa Fornella. Prices include GST.</p><p className="text-sm text-ink/70">In this demo, payments run in test mode and no money moves.</p></Block>
        <Block id="cancel" icon={RotateCcw} title="Cancellations and refunds"><ul className="list-disc space-y-1.5 pl-5"><li>Cancel from your order's tracking page any time before the kitchen starts preparing it. You'll get a full refund.</li><li>Once preparation starts we can't cancel, because the pizza is already being made.</li><li>Refunds go to the original payment method in 5–7 working days.</li><li>Wrong, missing or damaged items: call or email within 24 hours with your order number and we'll remake or refund.</li><li>If payment fails, nothing is charged. A deduction without an order is reversed automatically in 5–7 working days.</li></ul></Block>
        <Block id="allergens" icon={ShieldAlert} title="Allergens"><p>Allergens, spice level and veg or vegan status are shown on every pizza and in the builder, and come from the actual ingredients. We cover gluten, milk, tree nuts and shellfish. Our kitchen also handles all of these, so we can't promise there are no traces. If an allergy is severe, call us before ordering.</p></Block>
        <Block id="contact" icon={Phone} title="Contact"><p className="flex items-center gap-2"><Phone size={16} className="text-fire" /><a className="font-semibold underline" href={`tel:${BIZ.phone.replace(/\s/g, '')}`}>{BIZ.phone}</a></p><p className="flex items-center gap-2"><Mail size={16} className="text-fire" /><a className="font-semibold underline" href={`mailto:${BIZ.email}`}>{BIZ.email}</a></p><p className="flex items-start gap-2"><MapPin size={16} className="mt-1 shrink-0 text-fire" />{BIZ.address}</p><p>Offers? <Link to="/offers" className="font-semibold text-fire">See current offers</Link>. Planning an event? <Link to="/catering" className="font-semibold text-fire">Ask about catering</Link>.</p></Block>
      </div><div className="container-x mt-8"><p className="rounded-2xl bg-ink/5 p-5 text-sm text-ink/75">{DEMO_NOTE}</p></div></section></PageShell>
  );
}
