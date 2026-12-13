import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight, Music, Cpu, Trophy, Wrench, PartyPopper, Laugh, Star } from 'lucide-react';
import { api } from '../api';
import { EventCard, CardSkeletons, Empty, ErrorBox, imgUrl, fmtDate, inr, minPrice } from '../ui.jsx';

const CATS = [['Concerts', Music], ['Technology', Cpu], ['Sports', Trophy], ['Workshops', Wrench], ['Festivals', PartyPopper], ['Comedy', Laugh]];
const REVIEWS = [
  ['Ananya R.', 'Booked VIP for a concert in under two minutes. The QR ticket scanned instantly at the gate.'],
  ['Karthik M.', 'Cancelled a workshop three days out and the refund showed up right away. No chasing support.'],
  ['Priya S.', 'Clear pricing with GST and fees shown before I paid. No surprises at checkout.'],
];

export default function Home() {
  const nav = useNavigate(); const [d, setD] = useState(null); const [err, setErr] = useState('');
  const [q, setQ] = useState({ search: '', city: '', category: '', date: '' }); const [cities, setCities] = useState([]);
  const rail = useRef();
  const load = () => { setErr(''); api.get('/events/home').then(setD).catch((e) => setErr(e.message)); };
  useEffect(() => { load(); api.get('/events/cities').then(setCities).catch(() => {}); }, []);
  const go = (e) => { e.preventDefault(); const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v)); nav(`/events?${p}`); };
  const scroll = (n) => rail.current?.scrollBy({ left: n * 340, behavior: 'smooth' });
  const feat = d?.featured || [];

  return (<>
    <section className="mx-auto max-w-7xl px-4 pt-16 pb-12">
      <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.05] max-w-3xl">Your Next Unforgettable Experience Starts Here.</h1>
      <p className="mt-5 text-lg text-slate-400 max-w-xl">Concerts, tech summits, matches and comedy nights. Pick your seats and pay securely.</p>
      <form onSubmit={go} className="glass mt-9 p-3 grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
        <div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" /><input className="input pl-10" placeholder="Event, artist or venue" aria-label="Search events" value={q.search} onChange={(e) => setQ({ ...q, search: e.target.value })} /></div>
        <select className="input" aria-label="City" value={q.city} onChange={(e) => setQ({ ...q, city: e.target.value })}><option value="">Any city</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input" aria-label="Category" value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })}><option value="">All categories</option>{CATS.map(([c]) => <option key={c}>{c}</option>)}</select>
        <input className="input" type="date" aria-label="Date" value={q.date} onChange={(e) => setQ({ ...q, date: e.target.value })} />
        <button className="btn-primary">Search</button>
      </form>
      <div className="mt-6 flex flex-wrap gap-2">{CATS.map(([c, I]) => <Link key={c} to={`/events?category=${c}`} className="chip inline-flex items-center gap-2"><I size={15} />{c}</Link>)}</div>
      <Link to="/events" className="btn-ghost mt-8">Explore Events</Link>
    </section>

    {err ? <div className="mx-auto max-w-7xl px-4"><ErrorBox message={err} retry={load} /></div> : <>
      {(!d || feat.length > 0) && <section className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-center justify-between mb-5"><h2 className="text-2xl font-bold">Featured events</h2>
          <div className="flex gap-2"><button className="btn-ghost !px-2.5" aria-label="Previous" onClick={() => scroll(-1)}><ChevronLeft size={18} /></button><button className="btn-ghost !px-2.5" aria-label="Next" onClick={() => scroll(1)}><ChevronRight size={18} /></button></div></div>
        {!d ? <CardSkeletons n={3} /> : <div ref={rail} className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-3 [scrollbar-width:none]">
          {feat.map((e) => <Link key={e._id} to={`/events/${e._id}`} className="snap-start shrink-0 w-[min(86vw,520px)] h-72 relative rounded-2xl overflow-hidden group">
            <img src={imgUrl(e.image)} alt="" className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
            <div className="absolute bottom-0 p-5"><p className="text-xs text-sky-300 mb-1">{e.category} · {fmtDate(e.startsAt)}</p><h3 className="text-2xl font-bold">{e.title}</h3><p className="text-sm text-slate-300 mt-1">{e.venue}, {e.city} · from {inr(minPrice(e))}</p></div></Link>)}
        </div>}
      </section>}
      <Rail title="Trending now" events={d?.trending} />
      <Rail title="Upcoming events" events={d?.upcoming} />
      {d && !d.upcoming.length && <div className="mx-auto max-w-7xl px-4"><Empty title="No events yet" text="Check back soon. New events are added regularly." /></div>}
    </>}

    <section className="mx-auto max-w-7xl px-4 py-14">
      <h2 className="text-2xl font-bold mb-6">What people say</h2>
      <div className="grid gap-5 md:grid-cols-3">{REVIEWS.map(([n, t]) => <figure key={n} className="glass p-6"><div className="flex gap-0.5 text-amber-300 mb-3">{[...Array(5)].map((_, i) => <Star key={i} size={14} fill="currentColor" />)}</div><blockquote className="text-slate-300 text-sm leading-relaxed">{t}</blockquote><figcaption className="mt-4 text-sm font-medium text-white">{n}</figcaption></figure>)}</div>
    </section>
  </>);
}
function Rail({ title, events }) {
  return <section className="mx-auto max-w-7xl px-4 py-8"><div className="flex items-end justify-between mb-5"><h2 className="text-2xl font-bold">{title}</h2><Link to="/events" className="text-sm text-sky-400 hover:underline">See all</Link></div>
    {!events ? <CardSkeletons /> : events.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{events.slice(0, 4).map((e) => <EventCard key={e._id} e={e} />)}</div> : null}</section>;
}
