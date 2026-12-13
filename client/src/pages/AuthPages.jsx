import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, Ticket, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { api } from '../api';
import { Field, useToast } from '../ui.jsx';
import Layout from '../components/Layout.jsx';

const emailOk = (e) => /^\S+@\S+\.\S+$/.test(e);
const pwOk = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

function Pw({ value, onChange, placeholder = 'Password', autoComplete }) {
  const [show, setShow] = useState(false);
  return <div className="relative"><input className="input pr-11" type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} />
    <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>;
}
const Shell = ({ title, sub, children, admin }) => (
  <div className="grid place-items-center px-4 py-16 min-h-[70vh]"><div className="glass w-full max-w-md p-8">
    <div className="mb-6">{admin && <ShieldCheck className="text-violet-400 mb-2" />}<h1 className="text-2xl font-bold">{title}</h1><p className="text-sm text-slate-400 mt-1">{sub}</p></div>{children}</div></div>
);
const Err = ({ m }) => m ? <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">{m}</div> : null;

function useSubmit(fn) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const run = async (e) => { e.preventDefault(); if (busy) return; setError(''); setBusy(true); try { await fn(); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  return { busy, error, run, setError };
}

export function Login() {
  const { user, login } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const s = useSubmit(async () => {
    if (!emailOk(f.email)) throw new Error('Enter a valid email address.');
    if (!f.password) throw new Error('Enter your password.');
    await login(f.email, f.password); nav(loc.state?.from || '/dashboard', { replace: true, state: loc.state?.fromState });
  });
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : loc.state?.from || '/dashboard'} replace state={loc.state?.fromState} />;
  return <Shell title="Welcome back" sub="Log in to book tickets and manage your bookings.">
    <form onSubmit={s.run} className="space-y-4" noValidate>
      <Err m={s.error} />
      <Field label="Email"><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" /></Field>
      <Field label="Password"><Pw value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></Field>
      <div className="text-right"><Link to="/forgot-password" className="text-xs text-sky-400 hover:underline">Forgot password?</Link></div>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? 'Logging in…' : 'Log in'}</button>
      <p className="text-sm text-slate-400 text-center">New to Eventify? <Link to="/register" state={loc.state} className="text-sky-400 hover:underline">Create an account</Link></p>
    </form></Shell>;
}

export function Register() {
  const { user, register } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const s = useSubmit(async () => {
    if (f.name.trim().length < 2) throw new Error('Enter your full name.');
    if (!emailOk(f.email)) throw new Error('Enter a valid email address.');
    if (!pwOk(f.password)) throw new Error('Password needs at least 8 characters with a letter and a number.');
    if (f.password !== f.confirm) throw new Error('Passwords do not match.');
    await register({ name: f.name, email: f.email, phone: f.phone, password: f.password }); nav(loc.state?.from || '/dashboard', { replace: true, state: loc.state?.fromState });
  });
  if (user) return <Navigate to="/dashboard" replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return <Shell title="Create your account" sub="It takes under a minute.">
    <form onSubmit={s.run} className="space-y-4" noValidate>
      <Err m={s.error} />
      <Field label="Full name"><input className="input" value={f.name} onChange={set('name')} autoComplete="name" /></Field>
      <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>
      <Field label="Phone (optional)"><input className="input" value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
      <Field label="Password"><Pw value={f.password} onChange={set('password')} placeholder="8+ characters, letter and number" autoComplete="new-password" /></Field>
      <Field label="Confirm password"><Pw value={f.confirm} onChange={set('confirm')} placeholder="Repeat password" autoComplete="new-password" /></Field>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? 'Creating account…' : 'Create account'}</button>
      <p className="text-sm text-slate-400 text-center">Already registered? <Link to="/login" state={loc.state} className="text-sky-400 hover:underline">Log in</Link></p>
    </form></Shell>;
}

export function Forgot() {
  const [email, setEmail] = useState(''); const [out, setOut] = useState(null);
  const s = useSubmit(async () => { if (!emailOk(email)) throw new Error('Enter a valid email address.'); setOut(await api.post('/auth/forgot', { email })); });
  return <Shell title="Reset your password" sub="We'll generate a reset link for your account.">
    {out ? <div className="space-y-3 text-sm"><p className="text-emerald-300">{out.message}</p>
      {out.devResetLink && <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3"><p className="text-amber-200 mb-1">Demo mode: no email service is connected, so the link is shown here.</p><Link className="text-sky-400 break-all underline" to={new URL(out.devResetLink).pathname}>Open reset link</Link></div>}</div>
    : <form onSubmit={s.run} className="space-y-4" noValidate><Err m={s.error} /><Field label="Email"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field><button className="btn-primary w-full" disabled={s.busy}>{s.busy ? 'Sending…' : 'Send reset link'}</button></form>}
    <p className="text-sm text-slate-400 text-center mt-5"><Link to="/login" className="text-sky-400 hover:underline">Back to log in</Link></p></Shell>;
}

export function Reset() {
  const { token } = useParams(); const nav = useNavigate(); const toast = useToast(); const [p, setP] = useState(''); const [c, setC] = useState('');
  const s = useSubmit(async () => {
    if (!pwOk(p)) throw new Error('Password needs at least 8 characters with a letter and a number.');
    if (p !== c) throw new Error('Passwords do not match.');
    await api.post('/auth/reset', { token, password: p }); toast('Password updated. Log in with your new password.'); nav('/login');
  });
  return <Shell title="Choose a new password" sub="Use at least 8 characters with a letter and a number."><form onSubmit={s.run} className="space-y-4" noValidate><Err m={s.error} /><Field label="New password"><Pw value={p} onChange={(e) => setP(e.target.value)} autoComplete="new-password" /></Field><Field label="Confirm password"><Pw value={c} onChange={(e) => setC(e.target.value)} autoComplete="new-password" /></Field><button className="btn-primary w-full" disabled={s.busy}>{s.busy ? 'Saving…' : 'Save password'}</button></form></Shell>;
}

export function AdminLogin() {
  const { user, adminLogin } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '' });
  const s = useSubmit(async () => {
    if (!emailOk(f.email) || !f.password) throw new Error('Enter your admin email and password.');
    await adminLogin(f.email, f.password); nav(loc.state?.from?.startsWith('/admin') ? loc.state.from : '/admin', { replace: true });
  });
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  return <div className="min-h-screen"><Shell admin title="Admin sign in" sub="Organizer access only.">
    <form onSubmit={s.run} className="space-y-4" noValidate><Err m={s.error} />
      <Field label="Admin email"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="username" /></Field>
      <Field label="Password"><Pw value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></Field>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="text-sm text-center"><Link to="/" className="text-slate-400 hover:text-white">← Back to Eventify</Link></p></form></Shell></div>;
}
