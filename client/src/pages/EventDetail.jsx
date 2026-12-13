import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Calendar, Clock, MapPin, Minus, Plus, User, ScrollText } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { calc, fmtDate, fmtTime, imgUrl, inr, Skeleton, ErrorBox, useToast } from '../ui.jsx';

export default function EventDetail() {
  const { id } = useParams(); const nav = useNavigate(); const { user } = useAuth(); const toast = useToast();
  const [e, setE] = useState(null); const [err, setErr] = useState(''); const [sel, setSel] = useState({ typeId: null, qty: 1 });
  const load = () => { setErr(''); api.get(`/events/${id}`).then((r) => { setE(r.event); setSel((s) => s.typeId ? s : { typeId: (r.event.ticketTypes.find((t) => t.available > 0) || r.event.ticketTypes[0])._id, qty: 1 }); }).catch((x) => setErr(x.message)); };
  useEffect(load, [id]);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-20"><ErrorBox message={err} retry={load} /></div>;
  if (!e) return <div className="mx-auto max-w-5xl px-4 py-10 space-y-4"><Skeleton className="h-80" /><Skeleton className="h-8 w-1/2" /><Skeleton className="h-40" /></div>;
  const t = e.ticketTypes.find((x) => x._id === sel.typeId); const price = t ? calc(t.price, sel.qty) : null;
  const max = t ? Math.min(10, t.available) : 0;
  const choose = (tt) => tt.available > 0 && setSel({ typeId: tt._id, qty: Math.min(sel.qty, Math.min(10, tt.available)) || 1 });
  const step = (tt, d) => { if (tt._id !== sel.typeId) return choose(tt); const q = sel.qty + d; if (q < 1) return; if (q > Math.min(10, tt.available)) return toast(tt.available < 10 ? `Only ${tt.available} seats left in ${tt.name}.` : 'You can book up to 10 tickets at once.', 'error'); setSel({ ...sel, qty: q }); };
  const proceed = () => nav(`/checkout/${e._id}`, { state: { typeId: sel.typeId, qty: sel.qty } });
  const past = new Date(e.startsAt) < new Date();

  return <div className="pb-16">
    <div className="relative h-[46vh] min-h-[300px]"><img src={imgUrl(e.image)} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/20" />
      <div className="absolute bottom-0 inset-x-0"><div className="mx-auto max-w-6xl px-4 pb-8"><span className="rounded-full bg-violet-600 px-3 py-1 text-xs text-white">{e.category}</span><h1 className="text-3xl sm:text-5xl font-extrabold mt-3">{e.title}</h1></div></div></div>
    <div className="mx-auto max-w-6xl px-4 mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <div className="glass p-5 grid gap-4 sm:grid-cols-3 text-sm">
          <p className="flex gap-2"><Calendar size={18} className="text-violet-400 shrink-0" /><span>{fmtDate(e.startsAt)}</span></p>
          <p className="flex gap-2"><Clock size={18} className="text-violet-400 shrink-0" /><span>{fmtTime(e.startsAt)} to {fmtTime(e.endsAt)}</span></p>
          <p className="flex gap-2"><MapPin size={18} className="text-violet-400 shrink-0" /><span>{e.venue}, {e.city}</span></p></div>
        <section><h2 className="text-xl font-semibold mb-3">About this event</h2><p className="text-slate-300 leading-relaxed whitespace-pre-line max-w-prose">{e.description}</p></section>
        <section className="glass p-5 flex gap-3 items-center"><User className="text-sky-400" /><div><p className="text-xs text-slate-400">Organized by</p><p className="font-medium text-white">{e.organizer?.name}</p>{e.organizer?.email && <p className="text-xs text-slate-400">{e.organizer.email}</p>}</div></section>
        <section><h2 className="text-xl font-semibold mb-3 flex items-center gap-2"><ScrollText size={18} />Terms and conditions</h2><p className="text-sm text-slate-400 leading-relaxed max-w-prose">{e.terms}</p></section>
      </div>
      <aside className="lg:sticky lg:top-24 self-start glass p-5 space-y-4">
        <h2 className="text-lg font-semibold">Select tickets</h2>
        {e.ticketTypes.map((tt) => { const on = tt._id === sel.typeId; const out = tt.available === 0;
          return <div key={tt._id} onClick={() => choose(tt)} className={`rounded-xl border p-4 transition ${out ? 'opacity-50' : 'cursor-pointer'} ${on ? 'border-violet-400 bg-violet-500/10' : 'border-white/10 hover:border-white/25'}`}>
            <div className="flex justify-between"><div><p className="font-medium text-white">{tt.name}</p><p className={`text-xs mt-0.5 ${out ? 'text-rose-400' : tt.available < 20 ? 'text-amber-300' : 'text-slate-400'}`}>{out ? 'Sold out' : `${tt.available} left`}</p></div><p className="font-display font-semibold text-white">{inr(tt.price)}</p></div>
            {!out && <div className="mt-3 flex items-center gap-3" onClick={(x) => x.stopPropagation()}>
              <button aria-label={`Fewer ${tt.name}`} className="btn-ghost !p-1.5" onClick={() => step(tt, -1)} disabled={!on || sel.qty <= 1}><Minus size={16} /></button>
              <span className="w-6 text-center font-medium text-white">{on ? sel.qty : 0}</span>
              <button aria-label={`More ${tt.name}`} className="btn-ghost !p-1.5" onClick={() => step(tt, 1)}><Plus size={16} /></button></div>}
          </div>; })}
        {price && t.available > 0 && <dl className="text-sm space-y-1.5 border-t border-white/10 pt-4">
          <div className="flex justify-between"><dt className="text-slate-400">{sel.qty} × {inr(t.price)}</dt><dd>{inr(price.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-400">GST (18%)</dt><dd>{inr(price.tax)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-400">Convenience fee (3%)</dt><dd>{inr(price.fee)}</dd></div>
          <div className="flex justify-between text-base font-semibold text-white pt-2"><dt>Total</dt><dd>{inr(price.total)}</dd></div></dl>}
        {past ? <p className="text-sm text-rose-300">This event has ended.</p> : <button className="btn-primary w-full" disabled={!t || max === 0} onClick={proceed}>{!t || max === 0 ? 'Sold out' : user ? 'Continue to booking' : 'Log in to book'}</button>}
        {!user && <p className="text-xs text-slate-500 text-center">You'll be asked to <Link className="text-sky-400" to="/login" state={{ from: `/events/${e._id}` }}>log in</Link> first.</p>}
      </aside>
    </div></div>;
}
