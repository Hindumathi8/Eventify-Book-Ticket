import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Smartphone, CreditCard, Landmark, ShieldCheck, Timer, FlaskConical } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { calc, fmtDT, imgUrl, inr, Field, Skeleton, ErrorBox, useToast } from '../ui.jsx';

const METHODS = [['UPI', Smartphone], ['Card', CreditCard], ['Net banking', Landmark]];
const loadRzp = () => new Promise((res, rej) => { if (window.Razorpay) return res(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load Razorpay. Check your connection.')); document.body.appendChild(s); });

export default function Checkout() {
  const { id } = useParams(); const { state } = useLocation(); const nav = useNavigate(); const { user } = useAuth(); const toast = useToast();
  const [e, setE] = useState(null); const [err, setErr] = useState(''); const [cfg, setCfg] = useState(null);
  const [att, setAtt] = useState([]); const [booking, setBooking] = useState(null); const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState('UPI'); const [left, setLeft] = useState(0); const [errs, setErrs] = useState({});
  const paid = useRef(false);
  const qty = state?.qty;

  useEffect(() => {
    if (!state) return;
    api.get(`/events/${id}`).then((r) => setE(r.event)).catch((x) => setErr(x.message));
    api.get('/payments/config').then(setCfg).catch(() => {});
    setAtt(Array.from({ length: state.qty }, (_, i) => i === 0 ? { name: user.name, email: user.email } : { name: '', email: '' }));
  }, []); // eslint-disable-line
  useEffect(() => {
    if (!booking) return; const t = setInterval(() => setLeft(Math.max(0, Math.floor((new Date(booking.expiresAt) - Date.now()) / 1000))), 1000); return () => clearInterval(t);
  }, [booking]);

  if (!state) return <Navigate to={`/events/${id}`} replace />;
  if (err) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorBox message={err} /></div>;
  if (!e || !cfg) return <div className="mx-auto max-w-5xl px-4 py-10 space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-72" /></div>;
  const tt = e.ticketTypes.find((t) => t._id === state.typeId);
  if (!tt) return <Navigate to={`/events/${id}`} replace />;
  const price = booking || calc(tt.price, qty); const expired = booking && left === 0;

  const reserve = async () => {
    const x = {}; att.forEach((a, i) => { if (a.name.trim().length < 2) x[`n${i}`] = 'Enter the attendee name.'; if (!/^\S+@\S+\.\S+$/.test(a.email)) x[`e${i}`] = 'Enter a valid email.'; });
    setErrs(x); if (Object.keys(x).length) return;
    setBusy(true);
    try { const r = await api.post('/bookings', { eventId: e._id, ticketTypeId: tt._id, quantity: qty, attendees: att }); setBooking(r.booking); setLeft(900); }
    catch (x) { toast(x.message, 'error'); if (x.status === 409) setTimeout(() => nav(`/events/${e._id}`), 1500); } finally { setBusy(false); }
  };
  const done = (r) => { paid.current = true; toast(r.message); nav(`/booking/${r.bookingId}`, { replace: true }); };
  const pay = async (simFail = false) => {
    setBusy(true);
    try {
      const o = await api.post('/payments/order', { bookingId: booking._id });
      if (o.mode === 'simulated') { done(await api.post('/payments/simulate', { bookingId: booking._id, method, outcome: simFail ? 'failure' : 'success' })); return; }
      await loadRzp();
      const rz = new window.Razorpay({ key: o.keyId, amount: Math.round(o.amount * 100), currency: 'INR', name: 'Eventify', description: `${e.title} (${tt.name} × ${qty})`, order_id: o.orderId, prefill: { name: o.name, email: o.email },
        theme: { color: '#7c3aed' }, modal: { ondismiss: () => setBusy(false) },
        handler: async (resp) => { try { done(await api.post('/payments/verify', { bookingId: booking._id, ...resp, method })); } catch (x) { toast(x.message, 'error'); setBusy(false); } } });
      rz.on('payment.failed', (r) => { toast(r.error?.description || 'Payment failed. You can try again.', 'error'); setBusy(false); });
      rz.open(); return;
    } catch (x) { toast(x.message, 'error'); }
    setBusy(false);
  };
  const mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');

  return <div className="mx-auto max-w-5xl px-4 py-10">
    <ol className="flex gap-3 text-sm mb-8"><li className={`chip ${!booking ? 'chip-on' : ''}`}>1. Attendees</li><li className={`chip ${booking ? 'chip-on' : ''}`}>2. Payment</li></ol>
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {!booking ? <section className="glass p-6 space-y-5"><h1 className="text-xl font-semibold">Attendee details</h1>
          <p className="text-sm text-slate-400">One ticket is issued per attendee. You can download them right after payment.</p>
          {att.map((a, i) => <div key={i} className="grid gap-4 sm:grid-cols-2"><Field label={`Attendee ${i + 1} name`} error={errs[`n${i}`]}><input className="input" value={a.name} onChange={(x) => setAtt(att.map((q, j) => j === i ? { ...q, name: x.target.value } : q))} /></Field><Field label={`Attendee ${i + 1} email`} error={errs[`e${i}`]}><input className="input" type="email" value={a.email} onChange={(x) => setAtt(att.map((q, j) => j === i ? { ...q, email: x.target.value } : q))} /></Field></div>)}
          <button className="btn-primary" disabled={busy} onClick={reserve}>{busy ? 'Reserving seats…' : 'Reserve seats and continue'}</button></section>
        : <section className="glass p-6 space-y-5"><div className="flex items-center justify-between"><h1 className="text-xl font-semibold">Payment</h1><p className={`flex items-center gap-1.5 text-sm ${left < 120 ? 'text-rose-300' : 'text-amber-300'}`}><Timer size={16} />Seats held {mm}:{ss}</p></div>
          {cfg.mode === 'simulated' && <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100 flex gap-2"><FlaskConical size={18} className="shrink-0 mt-0.5" /><p><b>Demo mode: simulated payment.</b> No real money is charged or transferred. Add Razorpay test keys on the server to use the Razorpay test gateway.</p></div>}
          {cfg.mode === 'simulated' ? <div className="grid gap-3 sm:grid-cols-3">{METHODS.map(([m, I]) => <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-xl border p-4 flex flex-col items-center gap-2 text-sm transition ${method === m ? 'border-violet-400 bg-violet-500/10 text-white' : 'border-white/10 text-slate-300 hover:border-white/25'}`}><I size={22} />{m}</button>)}</div>
            : <p className="text-sm text-slate-300 flex gap-2"><ShieldCheck className="text-emerald-400 shrink-0" size={18} />You'll pay through Razorpay (test mode): UPI, cards and net banking are available in their window. Your booking is confirmed only after our server verifies the payment.</p>}
          {expired ? <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">Your seat hold expired. <button className="underline" onClick={() => nav(`/events/${e._id}`)}>Select tickets again</button></div>
            : <div className="flex flex-wrap gap-3"><button className="btn-primary" disabled={busy} onClick={() => pay(false)}>{busy ? 'Processing…' : cfg.mode === 'simulated' ? `Pay ${inr(price.total)} (simulated)` : `Pay ${inr(price.total)} with Razorpay`}</button>
              {cfg.mode === 'simulated' && <button className="btn-ghost" disabled={busy} onClick={() => pay(true)}>Simulate a failed payment</button>}</div>}
        </section>}
      </div>
      <aside className="glass p-5 h-fit space-y-4 lg:sticky lg:top-24">
        <img src={imgUrl(e.image)} alt="" className="h-32 w-full rounded-xl object-cover" />
        <div><h2 className="font-semibold text-white">{e.title}</h2><p className="text-xs text-slate-400 mt-1">{fmtDT(e.startsAt)}<br />{e.venue}, {e.city}</p></div>
        <dl className="text-sm space-y-1.5 border-t border-white/10 pt-4">
          <div className="flex justify-between"><dt className="text-slate-400">{tt.name} × {qty}</dt><dd>{inr(price.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-400">GST (18%)</dt><dd>{inr(price.tax)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-400">Convenience fee (3%)</dt><dd>{inr(price.fee)}</dd></div>
          <div className="flex justify-between text-base font-semibold text-white pt-2 border-t border-white/10"><dt>Payable</dt><dd>{inr(price.total)}</dd></div></dl>
        <p className="text-xs text-slate-500">Final amount is calculated by our server.</p>
      </aside></div></div>;
}
