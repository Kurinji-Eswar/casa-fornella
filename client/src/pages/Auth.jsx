import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { PageShell, Logo, ease } from '../components/ui';
import { api, DEMO } from '../api';
import { setUser, logout } from '../store';

function Shell({ title, sub, children, foot, admin }) {
  return (
    <PageShell className="grid min-h-screen lg:grid-cols-2">
      {admin ? <div className="hidden bg-ink p-12 text-cream lg:flex lg:flex-col lg:justify-between"><Logo light /><div><p className="eyebrow">Operations</p><h2 className="mt-3 max-w-sm text-5xl font-extrabold leading-none">Kitchen, stock and orders in one place.</h2><ul className="mt-8 space-y-3 text-cream/75"><li>Live incoming orders</li><li>Ingredient stock and low-stock alerts</li><li>Menu and pricing</li></ul></div><p className="text-sm text-cream/75">Staff access only.</p></div> :
      <div className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-ink p-12 text-cream lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_55%_46%,rgba(255,90,31,.32),transparent_58%)]" aria-hidden />
        <div className="relative"><Logo light /></div>
        <motion.img src="/img/pizza/margherita.webp" alt="" initial={{ opacity: 0, y: 30, rotate: -10 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 1.1, ease }} className="relative mx-auto my-6 w-[84%] max-w-[560px] drop-shadow-[0_40px_50px_rgba(0,0,0,.55)]" />
        <div className="relative"><h2 className="max-w-md text-5xl font-extrabold leading-[.98]">Hot, fast and made your way.</h2><p className="mt-3 max-w-sm text-cream/70">Sign in to order, follow every pizza live from oven to door, and see your past orders.</p></div></div>}
      <div className="flex min-h-screen items-center justify-center bg-paper px-6 py-16">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7, ease }} className="w-full max-w-md"><div className="mb-10 lg:hidden"><Logo /></div><h1 className="text-4xl font-extrabold">{title}</h1><p className="mt-2 text-ink/70">{sub}</p><div className="mt-8">{children}</div><p className="mt-8 text-center text-sm text-ink/70">{foot}</p></motion.div></div>
    </PageShell>
  );
}
const F = ({ label, id, hint, ...p }) => <div><label htmlFor={id} className="label">{label}</label><input id={id} className="field" aria-describedby={hint ? `${id}-hint` : undefined} {...p} />{hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink/60">{hint}</p>}</div>;
const Err = ({ m }) => m ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{m}</p> : null;
const GOOGLE_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** "Continue with Google" via Google Identity Services. Hidden when no client ID is configured. */
function GoogleButton({ onUser, onError }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!GOOGLE_ID) return;
    const init = () => {
      window.google.accounts.id.initialize({ client_id: GOOGLE_ID, ux_mode: 'popup', callback: async ({ credential }) => { try { onUser((await api('/auth/google', { method: 'POST', body: { credential } })).user); } catch (x) { onError(x.message); } } });
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(400, ref.current.offsetWidth || 400) });
    };
    if (window.google?.accounts?.id) return init();
    let tag = document.getElementById('gsi-script');
    if (!tag) { tag = Object.assign(document.createElement('script'), { id: 'gsi-script', src: 'https://accounts.google.com/gsi/client', async: true }); document.head.appendChild(tag); }
    tag.addEventListener('load', init); return () => tag.removeEventListener('load', init);
  }, []); // eslint-disable-line
  if (!GOOGLE_ID) return null;
  return <><div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink/50"><span className="h-px flex-1 bg-ink/10" />or<span className="h-px flex-1 bg-ink/10" /></div><div ref={ref} className="flex min-h-11 justify-center" /></>;
}

export function Login({ admin }) {
  const [f, setF] = useState(DEMO ? { email: admin ? 'admin@forno.test' : 'aria@forno.test', password: admin ? 'Admin@123' : 'Pizza@123' } : { email: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const d = useDispatch(), nav = useNavigate(); const [sp] = useSearchParams();
  const done = user => {
    if (admin && user.role !== 'admin') { api('/auth/logout', { method: 'POST' }); return setErr('This account is not a staff account.'); }
    d(setUser(user)); nav(user.role === 'admin' ? '/admin' : !user.verified ? '/verify' : sp.get('next') || '/account');
  };
  const submit = async e => { e.preventDefault(); setBusy(true); setErr(''); try { done((await api('/auth/login', { method: 'POST', body: f })).user); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return <Shell admin={admin} title={admin ? 'Staff sign in' : 'Welcome back'} sub={admin ? 'Casa Fornella operations dashboard.' : 'Sign in to your Casa Fornella account.'} foot={admin ? <Link to="/login" className="font-semibold text-fire">Customer login</Link> : <>New here? <Link to="/register" className="font-semibold text-fire">Create an account</Link></>}>
    <form onSubmit={submit} className="space-y-4"><F label="Email" id="email" type="email" required autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /><F label="Password" id="pw" type="password" required autoComplete="current-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
      {!admin && <div className="text-right"><Link to="/forgot" className="text-sm font-semibold text-ink/70 hover:text-fire">Forgot password?</Link></div>}<Err m={err} /><button disabled={busy} className="btn-fire w-full !py-4">{busy ? 'Signing in…' : 'Sign in'}</button>
      {DEMO && <p className="rounded-xl bg-ink/5 px-4 py-3 text-xs text-ink/70">Demo credentials are pre-filled.</p>}</form>
    {!admin && <GoogleButton onUser={done} onError={setErr} />}</Shell>;
}
export function Register() {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const d = useDispatch(), nav = useNavigate();
  const submit = async e => { e.preventDefault(); setBusy(true); setErr(''); try { const r = await api('/auth/register', { method: 'POST', body: f }); d(setUser(r.user)); nav('/verify', { state: { devCode: r.devCode } }); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return <Shell title="Create your account" sub="Order faster and track every pizza." foot={<>Already have one? <Link to="/login" className="font-semibold text-fire">Sign in</Link></>}>
    <form onSubmit={submit} className="space-y-4"><F label="Full name" id="n" required autoComplete="name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /><F label="Email" id="e" type="email" required autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /><F label="Phone (for the rider)" id="p" type="tel" autoComplete="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /><F label="Password" id="pw" type="password" minLength={8} required autoComplete="new-password" hint="At least 8 characters." value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /><Err m={err} /><button disabled={busy} className="btn-fire w-full !py-4">{busy ? 'Creating…' : 'Create account'}</button></form>
    <GoogleButton onUser={u => { d(setUser(u)); nav('/account'); }} onError={setErr} /></Shell>;
}
export function Verify() {
  const { state } = useLocation(); const user = useSelector(s => s.auth.user); const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [note, setNote] = useState(state?.devCode ? { dev: state.devCode } : null); const [busy, setBusy] = useState(false); const d = useDispatch(), nav = useNavigate();
  if (!user) return <Navigate to="/login?next=/verify" replace />;
  if (user.verified) return <Navigate to="/account" replace />;
  const submit = async e => { e.preventDefault(); setBusy(true); setErr(''); try { d(setUser((await api('/auth/verify', { method: 'POST', body: { code } })).user)); nav('/account'); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  const resend = async () => { setErr(''); try { const r = await api('/auth/verify/resend', { method: 'POST' }); setNote({ t: r.message, dev: r.devCode }); } catch (x) { setErr(x.message); } };
  return <Shell title="Verify your email" sub={`We sent a 6-digit code to ${user.email}. It expires in 15 minutes.`} foot={<>Didn't get it? Check spam, or <button type="button" onClick={resend} className="font-semibold text-fire">send a new code</button>.</>}>
    <form onSubmit={submit} className="space-y-4"><F label="Verification code" id="c" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} className="field text-center font-display text-3xl tracking-[.5em]" /><Err m={err} />
      {note?.t && <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">{note.t}</p>}
      {note?.dev && <p className="rounded-xl bg-ink/5 px-4 py-3 text-xs text-ink/70">Local demo mode: the email is printed in the server console. Your code is <b>{note.dev}</b>.</p>}
      <button disabled={busy || code.length !== 6} className="btn-fire w-full !py-4">{busy ? 'Checking…' : 'Verify'}</button></form></Shell>;
}
export function Forgot() {
  const [email, setEmail] = useState(''); const [res, setRes] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return <Shell title="Reset your password" sub="Enter your account email and we'll send a reset link, valid for one hour." foot={<Link to="/login" className="font-semibold text-fire">Back to sign in</Link>}>
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { setRes(await api('/auth/forgot', { method: 'POST', body: { email } })); } catch (x) { setErr(x.message); } finally { setBusy(false); } }} className="space-y-4"><F label="Email" id="e" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /><Err m={err} />
      {res && <div role="status" className="space-y-2 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800"><p>{res.message}</p>{res.devLink && <p className="rounded-lg bg-white/70 p-2 text-xs text-ink/75">Local demo mode: <Link to={res.devLink} className="font-semibold text-fire underline">open your reset link</Link></p>}</div>}<button disabled={busy} className="btn-fire w-full !py-4">{busy ? 'Sending…' : 'Send reset link'}</button></form></Shell>;
}
export function Reset() {
  const [sp] = useSearchParams(); const [pw, setPw] = useState(''); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false); const nav = useNavigate(); const d = useDispatch();
  return <Shell title="Choose a new password" sub="Use at least 8 characters. You'll be signed out on other devices." foot={<Link to="/forgot" className="font-semibold text-fire">Need a new link?</Link>}>
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); try { const r = await api('/auth/reset', { method: 'POST', body: { token: sp.get('token') || '', password: pw } }); d(logout()); setMsg({ t: r.message }); setTimeout(() => nav('/login'), 1800); } catch (x) { setMsg({ bad: true, t: x.message }); } finally { setBusy(false); } }} className="space-y-4"><F label="New password" id="np" type="password" minLength={8} required autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} />
      {msg && <p role={msg.bad ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${msg.bad ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>{msg.t}</p>}<button disabled={busy} className="btn-fire w-full !py-4">Update password</button></form></Shell>;
}
