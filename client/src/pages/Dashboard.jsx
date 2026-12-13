import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, CalendarClock, History, Wallet, Download, FileText } from 'lucide-react';
import { api, download } from '../api';
import { useAuth } from '../auth.jsx';
import { Badge, Confirm, Empty, ErrorBox, Field, Skeleton, fmtDate, fmtDT, imgUrl, inr, useToast } from '../ui.jsx';

export default function Dashboard() {
  const { user, setUser } = useAuth(); const toast = useToast();
  const [tab, setTab] = useState('overview'); const [b, setB] = useState(null); const [p, setP] = useState(null); const [err, setErr] = useState(''); const [cancel, setCancel] = useState(null); const [busy, setBusy] = useState(false);
  const load = () => { setErr(''); Promise.all([api.get('/bookings/mine'), api.get('/payments/mine')]).then(([x, y]) => { setB(x.bookings); setP(y.payments); }).catch((e) => setErr(e.message)); };
  useEffect(load, []);
  const now = new Date(); const live = (b || []).filter((x) => x.status === 'confirmed');
  const upcoming = live.filter((x) => new Date(x.event.startsAt) >= now), past = live.filter((x) => new Date(x.event.startsAt) < now);
  const dl = async (x, kind) => { try { await download(`/bookings/${x._id}/pdf/${kind}`, `${kind}-${x.bookingId}.pdf`); } catch (e) { toast(e.message, 'error'); } };
  const doCancel = async () => { setBusy(true); try { const r = await api.post(`/bookings/${cancel._id}/cancel`); toast(r.message); setCancel(null); load(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const tabs = [['overview', 'Overview'], ['bookings', 'Bookings'], ['payments', 'Payments'], ['profile', 'Profile']];

  return <div className="mx-auto max-w-6xl px-4 py-10">
    <h1 className="text-3xl font-bold">Welcome back, {user.name.split(' ')[0]}</h1><p className="text-slate-400 text-sm mt-1">{user.email}</p>
    <div className="flex gap-2 my-6 overflow-x-auto">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`chip whitespace-nowrap ${tab === k ? 'chip-on' : ''}`}>{l}</button>)}</div>
    {err ? <ErrorBox message={err} retry={load} /> : !b ? <div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div> : <>
      {tab === 'overview' && <div className="space-y-8">
        <div className="grid gap-4 sm:grid-cols-3">{[[Ticket, 'Total bookings', live.length], [CalendarClock, 'Upcoming events', upcoming.length], [History, 'Past events', past.length]].map(([I, l, n]) => <div key={l} className="glass p-5 flex items-center gap-4"><I className="text-violet-400" /><div><p className="text-2xl font-bold text-white font-display">{n}</p><p className="text-xs text-slate-400">{l}</p></div></div>)}</div>
        <section><h2 className="font-semibold mb-3">Upcoming</h2>{upcoming.length ? <div className="grid gap-4 md:grid-cols-2">{upcoming.map((x) => <BookingCard key={x._id} x={x} dl={dl} onCancel={setCancel} />)}</div> : <Empty icon={Ticket} title="No upcoming events" text="Find something to look forward to." action={<Link to="/events" className="btn-primary">Browse events</Link>} />}</section>
      </div>}
      {tab === 'bookings' && (b.length ? <div className="grid gap-4 md:grid-cols-2">{b.map((x) => <BookingCard key={x._id} x={x} dl={dl} onCancel={setCancel} />)}</div> : <Empty icon={Ticket} title="No bookings yet" text="Your tickets will show up here." action={<Link to="/events" className="btn-primary">Browse events</Link>} />)}
      {tab === 'payments' && (p.length ? <div className="glass overflow-x-auto"><table className="w-full min-w-[640px]"><thead><tr><th>Date</th><th>Event</th><th>Method</th><th>Transaction</th><th>Amount</th><th>Status</th></tr></thead><tbody>
        {p.map((x) => <tr key={x._id}><td>{fmtDate(x.createdAt)}</td><td>{x.booking?.event?.title || '-'}</td><td>{x.method || '-'}{x.mode === 'simulated' && <span className="text-amber-300 text-xs"> (sim)</span>}</td><td className="font-mono text-xs">{x.txnId || '-'}</td><td>{inr(x.amount)}</td><td><Badge s={x.status} /></td></tr>)}</tbody></table></div>
        : <Empty icon={Wallet} title="No payments yet" text="Payments for your bookings will be listed here." />)}
      {tab === 'profile' && <Profile user={user} setUser={setUser} />}
    </>}
    <Confirm open={!!cancel} onClose={() => setCancel(null)} danger busy={busy} title="Cancel this booking?" confirmLabel="Cancel booking" onConfirm={doCancel} text={cancel ? `${cancel.event.title}: full refund if the event is at least 48 hours away, otherwise no refund. Seats are released immediately.` : ''} />
  </div>;
}

function BookingCard({ x, dl, onCancel }) {
  const ok = x.status === 'confirmed';
  return <div className="glass overflow-hidden flex"><img src={imgUrl(x.event.image)} alt="" className="w-28 object-cover hidden sm:block" />
    <div className="p-4 flex-1 space-y-2 min-w-0">
      <div className="flex justify-between gap-2"><Link to={`/booking/${x._id}`} className="font-semibold text-white hover:underline truncate">{x.event.title}</Link><Badge s={x.status} /></div>
      <p className="text-xs text-slate-400">{fmtDT(x.event.startsAt)} · {x.quantity} × {x.ticketType} · {inr(x.total)}</p>
      <p className="text-xs text-slate-500 font-mono">{x.bookingId}</p>
      {x.refundStatus !== 'none' && <p className="text-xs text-slate-400 flex gap-2 items-center">Refund <Badge s={x.refundStatus} />{x.refundAmount > 0 && inr(x.refundAmount)}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {ok && <><button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => dl(x, 'ticket')}><Download size={14} />Tickets</button><button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => dl(x, 'invoice')}><FileText size={14} />Invoice</button>{new Date(x.event.startsAt) > new Date() && <button className="btn-ghost !py-1.5 !px-3 text-xs text-rose-300" onClick={() => onCancel(x)}>Cancel</button>}</>}
        {x.status === 'pending' && <Link to={`/events/${x.event._id || ''}`} className="text-xs text-amber-300">Awaiting payment</Link>}
      </div></div></div>;
}

function Profile({ user, setUser }) {
  const toast = useToast(); const [f, setF] = useState({ name: user.name, phone: user.phone || '', currentPassword: '', password: '' }); const [busy, setBusy] = useState(false);
  const save = async (e) => { e.preventDefault(); setBusy(true); try { const body = { name: f.name, phone: f.phone }; if (f.password) Object.assign(body, { password: f.password, currentPassword: f.currentPassword }); const r = await api.put('/auth/me', body); setUser(r.user); setF({ ...f, currentPassword: '', password: '' }); toast('Profile saved.'); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  return <form onSubmit={save} className="glass p-6 max-w-lg space-y-4"><Field label="Full name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
    <Field label="Email"><input className="input opacity-60" value={user.email} disabled /></Field>
    <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
    <p className="text-xs text-slate-400 pt-2">Change password (optional)</p>
    <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
    <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
    <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></form>;
}
