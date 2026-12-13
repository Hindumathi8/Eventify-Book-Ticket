import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../api';
import { EventCard, CardSkeletons, Empty, ErrorBox } from '../ui.jsx';

const CATS = ['All', 'Concerts', 'Technology', 'Sports', 'Workshops', 'Festivals', 'Comedy'];
export default function Events() {
  const [sp, setSp] = useSearchParams(); const [data, setData] = useState(null); const [err, setErr] = useState(''); const [cities, setCities] = useState([]);
  const [text, setText] = useState(sp.get('search') || '');
  const get = (k, d = '') => sp.get(k) || d;
  const set = (patch) => { const n = new URLSearchParams(sp); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); if (!('page' in patch)) n.delete('page'); setSp(n); };
  useEffect(() => { api.get('/events/cities').then(setCities).catch(() => {}); }, []);
  useEffect(() => { setData(null); setErr(''); api.get(`/events?${sp}`).then(setData).catch((e) => setErr(e.message)); }, [sp]);
  useEffect(() => { setText(sp.get('search') || ''); }, [sp]);
  const cat = get('category', 'All'); const page = +get('page', 1);
  return <div className="mx-auto max-w-7xl px-4 py-10">
    <h1 className="text-3xl font-bold mb-6">Explore events</h1>
    <div className="glass p-3 grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <form onSubmit={(e) => { e.preventDefault(); set({ search: text.trim() }); }} className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" /><input className="input pl-10" placeholder="Search events, venues, cities" aria-label="Search" value={text} onChange={(e) => setText(e.target.value)} /></form>
      <select className="input" aria-label="City" value={get('city')} onChange={(e) => set({ city: e.target.value })}><option value="">Any city</option>{cities.map((c) => <option key={c}>{c}</option>)}</select>
      <input className="input" type="date" aria-label="Date" value={get('date')} onChange={(e) => set({ date: e.target.value })} />
      <select className="input" aria-label="Sort" value={get('sort', 'date')} onChange={(e) => set({ sort: e.target.value === 'date' ? '' : e.target.value })}><option value="date">Soonest first</option><option value="price">Lowest price</option></select>
    </div>
    <div className="flex flex-wrap gap-2 my-6">{CATS.map((c) => <button key={c} onClick={() => set({ category: c === 'All' ? '' : c })} className={`chip ${cat === c ? 'chip-on' : ''}`}>{c}</button>)}</div>
    {err ? <ErrorBox message={err} retry={() => setSp(new URLSearchParams(sp))} /> : !data ? <CardSkeletons n={8} /> : data.events.length === 0
      ? <Empty title="No events match" text="Try a different date, city or category." action={<button className="btn-primary" onClick={() => { setText(''); setSp({}); }}>Clear filters</button>} />
      : <>
        <p className="text-sm text-slate-400 mb-4">{data.total} event{data.total === 1 ? '' : 's'}</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{data.events.map((e) => <EventCard key={e._id} e={e} />)}</div>
        {data.pages > 1 && <div className="flex justify-center gap-3 mt-8"><button className="btn-ghost" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Previous</button><span className="self-center text-sm text-slate-400">Page {page} of {data.pages}</span><button className="btn-ghost" disabled={page >= data.pages} onClick={() => set({ page: String(page + 1) })}>Next</button></div>}
      </>}
  </div>;
}
