import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Download, FileText, QrCode, XCircle } from 'lucide-react';
import { api, download } from '../api';
import { Badge, Confirm, ErrorBox, Skeleton, fmtDT, imgUrl, inr, useToast } from '../ui.jsx';

export default function Booking() {
  const { id } = useParams(); const toast = useToast(); const [d, setD] = useState(null); const [err, setErr] = useState(''); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const load = () => { setErr(''); api.get(`/bookings/${id}`).then(setD).catch((e) => setErr(e.message)); };
  useEffect(load, [id]);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorBox message={err} retry={load} /></div>;
  if (!d) return <div className="mx-auto max-w-3xl px-4 py-10 space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  const { booking: b, event: e, payment: p, tickets, invoice } = d;
  const dl = async (kind) => { try { await download(`/bookings/${b._id}/pdf/${kind}`, `${kind}-${b.bookingId}.pdf`); } catch (x) { toast(x.message, 'error'); } };
  const cancel = async () => { setBusy(true); try { const r = await api.post(`/bookings/${b._id}/cancel`); toast(r.message); setAsk(false); load(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  const ok = b.status === 'confirmed';
  return <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
    <div className="glass p-6 text-center">{ok ? <CheckCircle2 className="mx-auto text-emerald-400" size={44} /> : <XCircle className="mx-auto text-rose-400" size={44} />}
      <h1 className="text-2xl font-bold mt-3">{ok ? 'Booking confirmed' : `Booking ${b.status}`}</h1><p className="text-sm text-slate-400 mt-1">Booking ID <span className="text-white font-mono">{b.bookingId}</span></p></div>
    <div className="glass overflow-hidden"><img src={imgUrl(e.image)} alt="" className="h-40 w-full object-cover" />
      <div className="p-5 grid gap-4 sm:grid-cols-2 text-sm">
        <div><p className="text-slate-400 text-xs">Event</p><Link to={`/events/${e._id}`} className="font-medium text-white hover:underline">{e.title}</Link></div>
        <div><p className="text-slate-400 text-xs">When</p><p>{fmtDT(e.startsAt)}</p></div>
        <div><p className="text-slate-400 text-xs">Where</p><p>{e.venue}, {e.city}</p></div>
        <div><p className="text-slate-400 text-xs">Tickets</p><p>{b.quantity} × {b.ticketType}</p></div>
        <div><p className="text-slate-400 text-xs">Total paid</p><p className="font-semibold text-white">{inr(b.total)}</p></div>
        <div><p className="text-slate-400 text-xs">Payment</p><p className="flex gap-2 items-center">{p ? <><Badge s={p.status} />{p.method}{p.mode === 'simulated' && <span className="text-amber-300 text-xs">(simulated)</span>}</> : 'n/a'}</p></div>
        {p?.txnId && <div className="sm:col-span-2"><p className="text-slate-400 text-xs">Transaction ID</p><p className="font-mono text-xs">{p.txnId}</p></div>}
        {b.refundStatus !== 'none' && <div><p className="text-slate-400 text-xs">Refund</p><p className="flex gap-2"><Badge s={b.refundStatus} />{b.refundAmount > 0 && inr(b.refundAmount)}</p></div>}
      </div></div>
    {ok && <div className="flex flex-wrap gap-3"><button className="btn-primary" onClick={() => dl('ticket')}><Download size={16} />Download tickets</button><button className="btn-ghost" onClick={() => dl('invoice')}><FileText size={16} />Download invoice</button><button className="btn-danger ml-auto" onClick={() => setAsk(true)}>Cancel booking</button></div>}
    {tickets.length > 0 && <section><h2 className="font-semibold mb-3">Tickets</h2><div className="grid gap-3 sm:grid-cols-2">{tickets.map((t) => <div key={t._id} className="glass p-4 flex gap-3 items-center"><QrCode className="text-violet-400 shrink-0" /><div className="min-w-0"><p className="text-sm font-medium text-white truncate">{t.attendeeName}</p><p className="text-xs font-mono text-slate-400 truncate">{t.code}</p></div><Badge s={t.status} /></div>)}</div></section>}
    {invoice && <p className="text-xs text-slate-500">Invoice {invoice.number}</p>}
    <Confirm open={ask} onClose={() => setAsk(false)} danger busy={busy} title="Cancel this booking?" confirmLabel="Cancel booking" onConfirm={cancel} text="Bookings cancelled at least 48 hours before the event get a full refund. After that, no refund is given. Seats are released immediately and this can't be undone." />
  </div>;
}
