import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from 'react-redux';
import { LayoutDashboard, Package, UserRound, LogOut, MapPin, Plus, Trash2, Check, ChefHat, Flame, Bike, PartyPopper, ClipboardCheck } from 'lucide-react';
import { PageShell, Spinner, ease, Reveal, EmptyState, ErrorState } from '../components/ui';
import { useFetch } from '../hooks';
import { api, inr, DEMO } from '../api';
import { logout, setUser, show } from '../store';
import { BIZ } from '../content';

export const STATUS = { pending_payment: 'Awaiting payment', placed: 'Order received', preparing: 'In kitchen', baking: 'In kitchen', out_for_delivery: 'Sent to delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
export const badge = s => ({ pending_payment: 'bg-ink/10 text-ink/70', placed: 'bg-blue-100 text-blue-700', preparing: 'bg-amber-100 text-amber-700', baking: 'bg-orange-100 text-orange-700', out_for_delivery: 'bg-violet-100 text-violet-700', delivered: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-700' }[s]);

export function AccountLayout() {
  const user = useSelector(s => s.auth.user), d = useDispatch(), nav = useNavigate();
  if (!user) return <Navigate to="/login?next=/account" replace />;
  const tabs = [['/account', 'Dashboard', LayoutDashboard, true], ['/account/orders', 'Orders', Package], ['/account/profile', 'Profile', UserRound]];
  return (
    <PageShell className="min-h-screen bg-cream pb-24 pt-32"><div className="container-x grid items-start gap-8 lg:grid-cols-[260px_1fr]">
      <aside className="card p-5 lg:sticky lg:top-28"><div className="flex items-center gap-3 p-2"><span className="grid h-12 w-12 place-items-center rounded-full bg-fire font-bold text-white">{user.name[0]}</span><div className="min-w-0"><b className="block truncate">{user.name}</b><span className="block truncate text-xs text-ink/70">{user.email}</span></div></div>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-col" aria-label="Account">{tabs.map(([to, l, I, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 whitespace-nowrap rounded-2xl px-4 py-3 text-sm font-semibold transition ${isActive ? 'bg-ink text-cream' : 'hover:bg-ink/5'}`}><I size={18} />{l}</NavLink>)}
          <button onClick={async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); d(logout()); nav('/'); }} className="flex items-center gap-3 whitespace-nowrap rounded-2xl px-4 py-3 text-sm font-semibold text-fire hover:bg-fire/10"><LogOut size={18} />Sign out</button></nav></aside>
      <div><Outlet /></div></div></PageShell>
  );
}
export function Dashboard() {
  const user = useSelector(s => s.auth.user); const { data: orders, loading } = useFetch(() => api('/orders/mine'));
  const active = orders?.find(o => !['delivered', 'cancelled'].includes(o.status));
  return <div className="space-y-6"><Reveal><h1 className="h2">Ciao, {user.name.split(' ')[0]}.</h1><p className="mt-1 text-ink/70">Here's what's cooking.</p></Reveal>
    {loading ? <Spinner /> : <>
      <div className="grid gap-4 sm:grid-cols-3">{[['Orders', orders.length], ['Spent', inr(orders.reduce((s, o) => s + o.total, 0))], ['Active', orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length]].map(([l, v], i) => <motion.div key={l} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .08, ease }} className="card p-6"><p className="text-sm text-ink/70">{l}</p><p className="mt-1 font-display text-4xl font-extrabold">{v}</p></motion.div>)}</div>
      {active ? <Link to={`/account/track/${active.id}`} className="card flex items-center justify-between gap-4 !bg-ink p-7 text-cream"><div><p className="eyebrow">Live order</p><p className="mt-1 font-display text-2xl font-bold">{active.id} · {STATUS[active.status]}</p><p className="text-cream/75">Tap to track in real time</p></div><span className="btn-fire">Track</span></Link>
        : <div className="card flex items-center justify-between gap-4 p-7"><p className="font-display text-xl font-bold">Nothing in the oven right now.</p><Link to="/menu" className="btn-fire">Order now</Link></div>}
      <OrderList orders={orders.slice(0, 3)} /></>}</div>;
}
function OrderList({ orders }) {
  if (!orders.length) return <div className="card"><EmptyState title="No orders yet" text="Your first pizza is a few taps away." action="Order your first pizza" to="/menu" icon={Package} /></div>;
  return <ul className="space-y-3">{orders.map((o, i) => <motion.li key={o.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }}><Link to={`/account/track/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-5 transition hover:-translate-y-0.5"><div><b className="font-display text-lg">{o.id}</b><p className="text-sm text-ink/70">{o.items.map(x => `${x.qty}× ${x.name}`).join(', ')}</p><p className="text-xs text-ink/65">{new Date(o.createdAt).toLocaleString()}</p></div><div className="text-right"><span className={`chip ${badge(o.status)}`}>{STATUS[o.status]}</span><p className="mt-1 font-bold">{inr(o.total)}</p></div></Link></motion.li>)}</ul>;
}
export function Orders() { const { data, loading } = useFetch(() => api('/orders/mine')); return <div><h1 className="mb-6 text-4xl font-extrabold">Order history</h1>{loading ? <Spinner /> : <OrderList orders={data} />}</div>; }

const STEPS = [['placed', 'Order received', ClipboardCheck], ['preparing', 'In kitchen', ChefHat], ['out_for_delivery', 'Sent to delivery', Bike], ['delivered', 'Delivered', PartyPopper]];
export function Track() {
  const { id } = useParams(); const { data, loading, error } = useFetch(() => api(`/orders/${id}`), [id]); const [order, setOrder] = useState(null); const [live, setLive] = useState(false);
  useEffect(() => { if (data) setOrder(data); }, [data]);
  useEffect(() => { const s = io({ withCredentials: true }); s.on('connect', () => { setLive(true); s.emit('track', id); }); s.on('disconnect', () => setLive(false)); s.on('order:update', o => o.id === id && setOrder(o)); return () => s.close(); }, [id]);
  if (loading) return <Spinner />; if (error || !order) return <div className="card p-10 text-center">Order not found.</div>;
  const idx = order.status === 'cancelled' ? -1 : STEPS.findIndex(s => s[0] === (order.status === 'baking' ? 'preparing' : order.status));
  return <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Real-time tracking</p><h1 className="mt-1 text-4xl font-extrabold">{order.id}</h1></div><span className="chip bg-ink/8 gap-2"><span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-green-500' : 'bg-ink/30'}`} />{live ? 'Live' : 'Connecting…'}</span></div>
    <div className="card p-7 md:p-10"><ol className="relative space-y-8">{STEPS.map(([k, l, I], i) => { const done = i <= idx; return (
      <li key={k} className="relative flex items-center gap-5">{i < STEPS.length - 1 && <span className="absolute left-6 top-12 -ml-px h-8 w-0.5 bg-ink/10"><motion.span className="block w-full bg-fire" initial={false} animate={{ height: i < idx ? '100%' : '0%' }} transition={{ duration: .7 }} /></span>}
        <motion.span initial={false} animate={{ scale: i === idx ? [1, 1.12, 1] : 1, backgroundColor: done ? '#ff5a1f' : '#ece5d8' }} transition={{ duration: 1, repeat: i === idx && idx < STEPS.length - 1 ? Infinity : 0 }} className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${done ? 'text-white' : 'text-ink/65'}`}><I size={22} /></motion.span>
        <div><b className={`font-display text-xl ${done ? '' : 'text-ink/65'}`}>{l}</b>{order.history.find(h => h.status === k) && <p className="text-sm text-ink/65">{new Date(order.history.find(h => h.status === k).at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}</div></li>); })}</ol></div>
    <p className="rounded-2xl bg-ink/5 p-4 text-sm text-ink/80">This page updates live. The stages are: order received, in kitchen, sent to delivery, delivered. Delivery usually takes {BIZ.eta} from order. Problems? Call {BIZ.phone}.</p>
    <div className="card p-7"><h2 className="font-bold">Items</h2><ul className="mt-3 space-y-1 text-sm">{order.items.map((x, i) => <li key={i} className="flex justify-between"><span>{x.qty} × {x.name}</span><span>{inr(x.price * x.qty)}</span></li>)}</ul><dl className="mt-4 space-y-1 border-t border-ink/10 pt-3 text-sm">{order.sub != null && <div className="flex justify-between"><dt className="text-ink/70">Subtotal</dt><dd>{inr(order.sub)}</dd></div>}{order.pair > 0 && <div className="flex justify-between text-green-700"><dt>Pair deal</dt><dd>−{inr(order.pair)}</dd></div>}{order.code > 0 && <div className="flex justify-between text-green-700"><dt>{order.promo}</dt><dd>−{inr(order.code)}</dd></div>}{order.fee != null && <div className="flex justify-between"><dt className="text-ink/70">Delivery</dt><dd>{order.fee ? inr(order.fee) : 'Free'}</dd></div>}<div className="flex justify-between pt-1 text-lg font-bold"><dt>Total</dt><dd>{inr(order.total)}</dd></div></dl><p className="mt-3 flex gap-2 text-sm text-ink/70"><MapPin size={16} className="shrink-0" />{order.address}</p></div>
    {order.status === 'cancelled' && <p role="status" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">This order was cancelled. {order.refund || 'No payment was taken.'}</p>}
    {order.status === 'placed' && <div className="card p-6"><p className="text-sm text-ink/80">You can cancel until the order goes into the kitchen. Paid orders are refunded in 5–7 working days.</p><button className="btn-ghost mt-3" onClick={async () => { if (confirm('Cancel this order?')) { try { setOrder(await api(`/orders/${id}/cancel`, { method: 'POST' })); } catch (x) { alert(x.message); } } }}>Cancel this order</button></div>}
    {DEMO && idx >= 0 && idx < STEPS.length - 1 && order.status !== 'cancelled' && <button className="btn-ghost" onClick={() => api(`/orders/${id}/simulate`, { method: 'POST' })}>Run live demo (auto-advance kitchen)</button>}</div>;
}
export function Profile() {
  const user = useSelector(s => s.auth.user), d = useDispatch(); const [name, setName] = useState(user.name), [phone, setPhone] = useState(user.phone || ''); const [addrs, setAddrs] = useState(user.addresses || []); const [n, setN] = useState({ label: '', line: '', city: 'Tiruchirappalli', pin: '' });
  const [note, setNote] = useState(null); const save = async (a = addrs, what = 'Profile saved') => { try { const r = await api('/auth/profile', { method: 'PUT', body: { name, phone, addresses: a } }); d(setUser(r.user)); setNote({ t: what }); d(show(what)); } catch (x) { setNote({ bad: true, t: `Couldn't save: ${x.message}` }); } };
  const addAddr = () => { if (!n.label || !n.line) return setNote({ bad: true, t: 'Add a label and an address line first.' }); if (!/^\d{6}$/.test(n.pin)) return setNote({ bad: true, t: 'Enter a 6-digit PIN code so we can check delivery.' }); const a = [...addrs, { ...n, id: Math.random().toString(36).slice(2), default: !addrs.length }]; setAddrs(a); setN({ label: '', line: '', city: 'Tiruchirappalli', pin: '' }); save(a, 'Address added'); };
  return <div className="space-y-6"><h1 className="text-4xl font-extrabold">Profile & addresses</h1>
    <div className="card grid gap-4 p-7 sm:grid-cols-2"><div><label className="label" htmlFor="pn">Name</label><input id="pn" className="field" value={name} onChange={e => setName(e.target.value)} /></div><div><label className="label" htmlFor="pp">Phone</label><input id="pp" className="field" value={phone} onChange={e => setPhone(e.target.value)} /></div><div className="sm:col-span-2"><button className="btn-dark" onClick={() => save()}>Save changes</button><p role="status" aria-live="polite" className={`mt-3 text-sm ${note?.bad ? 'text-red-700' : 'text-green-700'}`}>{note?.t}</p></div></div>
    <div className="card p-7"><h2 className="flex items-center gap-2 text-xl font-bold"><MapPin size={20} className="text-fire" />Saved addresses</h2><ul className="mt-4 space-y-3">{addrs.map(a => <li key={a.id} className="flex items-center justify-between gap-3 rounded-2xl bg-ink/5 p-4"><div><b>{a.label}{a.default && <span className="chip ml-2 bg-fire text-white">Default</span>}</b><p className="text-sm text-ink/70">{a.line}, {a.city} {a.pin}</p></div><button aria-label="Delete address" onClick={() => { const a2 = addrs.filter(x => x.id !== a.id); setAddrs(a2); save(a2, 'Address removed'); }} className="text-ink/65 hover:text-fire"><Trash2 size={18} /></button></li>)}{!addrs.length && <li className="text-ink/70">No addresses yet.</li>}</ul>
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_2fr_auto]"><input aria-label="Label" className="field" placeholder="Label (Home)" value={n.label} onChange={e => setN({ ...n, label: e.target.value })} /><input aria-label="Address line" className="field" placeholder="Flat, street, area" value={n.line} onChange={e => setN({ ...n, line: e.target.value })} /><input aria-label="PIN code" inputMode="numeric" maxLength={6} className="field sm:col-span-2 sm:max-w-[200px]" placeholder="PIN code" value={n.pin} onChange={e => setN({ ...n, pin: e.target.value.replace(/\D/g, '') })} /><button className="btn-fire sm:col-span-1" onClick={addAddr}><Plus size={18} />Add address</button></div><p className="mt-2 text-sm text-ink/65">We deliver to PIN codes in {BIZ.areas.map(a => a[0]).join(', ')}.</p></div></div>;
}
