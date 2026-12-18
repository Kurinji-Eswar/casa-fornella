import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Clock } from 'lucide-react';
import { Logo } from './ui';
import { BIZ, DEMO_NOTE } from '../content';
export default function Footer() {
  const col = (t, items) => <nav aria-label={t}><h2 className="font-display text-sm font-bold uppercase tracking-widest text-ember">{t}</h2><ul className="mt-5 space-y-3 text-cream/80">{items.map(([to, l]) => <li key={l}><Link className="transition hover:text-white" to={to}>{l}</Link></li>)}</ul></nav>;
  const tel = BIZ.phone.replace(/\s/g, '');
  return (
    <footer className="bg-ink text-cream">
      <div className="container-x grid gap-12 py-20 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div><Logo light /><p className="mt-5 max-w-xs text-cream/75">Wood-fired pizza made to order from 48-hour dough. Delivering across Thillai Nagar, Tennur, Woraiyur, K.K. Nagar, Srirangam and nearby areas of Tiruchirappalli, Tamil Nadu.</p>
          <div className="mt-6 flex flex-wrap gap-3"><a href={`tel:${tel}`} className="btn-ghost-light !px-4 !py-2.5 text-sm"><Phone size={15} />Call us</a><a href={`mailto:${BIZ.email}`} className="btn-ghost-light !px-4 !py-2.5 text-sm"><Mail size={15} />Email</a></div></div>
        {col('Order', [['/menu', 'Menu'], ['/builder', 'Pizza builder'], ['/offers', 'Offers'], ['/catering', 'Catering']])}
        {col('Help', [['/help#delivery', 'Delivery areas'], ['/help#payments', 'Payment options'], ['/help#cancel', 'Cancellations and refunds'], ['/help#allergens', 'Allergens'], ['/account', 'Your account'], ['/admin/login', 'Staff login']])}
        <div><h2 className="font-display text-sm font-bold uppercase tracking-widest text-ember">Visit and contact</h2>
          <ul className="mt-5 space-y-3 text-cream/80"><li className="flex gap-3"><MapPin size={18} className="mt-0.5 shrink-0 text-fire" />{BIZ.address}</li><li className="flex gap-3"><Phone size={18} className="shrink-0 text-fire" /><a href={`tel:${tel}`} className="hover:text-white">{BIZ.phone}</a></li><li className="flex gap-3"><Mail size={18} className="shrink-0 text-fire" /><a href={`mailto:${BIZ.email}`} className="hover:text-white">{BIZ.email}</a></li>
            <li className="flex gap-3"><Clock size={18} className="mt-0.5 shrink-0 text-fire" /><span>{BIZ.hours.map(([d, h]) => <span key={d} className="block">{d}: {h}</span>)}</span></li></ul></div>
      </div>
      <div className="border-t border-white/10 py-6 text-center text-sm text-cream/70"><div className="container-x">© 2026 Casa Fornella Pizzeria. Prices in INR, including GST. {DEMO_NOTE}</div></div>
    </footer>
  );
}
