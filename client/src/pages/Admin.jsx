import { useEffect, useState, useCallback } from 'react';
import { NavLink, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Ticket, Users, CreditCard, LogOut, Plus, Pencil, Trash2, Eye, EyeOff, Ban, CheckCircle2, Upload } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { Badge, Confirm, Empty, ErrorBox, Field, Modal, Skeleton, fmtDate, fmtDT, imgUrl, inr, toLocalInput, useToast } from '../ui.jsx';

const nav = [['/admin', 'Overview', LayoutDashboard, true], ['/admin/events', 'Events', CalendarDays], ['/admin/bookings', 'Bookings', Ticket], ['/admin/users', 'Users', Users], ['/admin/payments', 'Payments', CreditCard]];

export default function Admin() {
  const { logout, user } = useAuth(); const go = useNavigate();
  return <div className="min-h-screen md:flex">
    <aside className="md:w-60 md:min-h-screen border-b md:border-b-0 md:border-r border-white/10 bg-navy/80 p-4 flex md:flex-col gap-2 overflow-x-auto md:sticky md:top-0 md:h-screen">
      <Link to="/admin" className="hidden md:block font-display text-xl font-bold text-white px-3 py-2 mb-4">Eventify <span className="text-xs text-violet-300 font-sans">admin</span></Link>
      {nav.map(([to, l, I, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm whitespace-nowrap ${isActive ? 'bg-violet-600/25 text-white' : 'text-slate-400 hover:bg-white/5'}`}><I size={17} />{l}</NavLink>)}
      <div className="md:mt-auto flex md:flex-col gap-2"><p className="hidden md:block text-xs text-slate-500 px-3 truncate">{user.email}</p><Link to="/" className="px-3 py-2 text-sm text-slate-400 hover:text-white whitespace-nowrap">View site</Link>
        <button className="flex items-center gap-3 px-3 py-2 text-sm text-slate-400 hover:text-white whitespace-nowrap" onClick={() => { logout(); go('/admin/login'); }}><LogOut size={17} />Log out</button></div>
    </aside>
    <main className="flex-1 p-5 md:p-8 min-w-0"><Routes><Route index element={<Overview />} /><Route path="events" element={<Events />} /><Route path="bookings" element={<Bookings />} /><Route path="users" element={<UsersPage />} /><Route path="payments" element={<Payments />} /></Routes></main>
  </div>;
}

function useLoad(path, deps = []) {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); api.get(path).then(setD).catch((e) => setErr(e.message)); }, [path]);
  useEffect(load, [load, ...deps]);
  return [d, err, load, setD];
}
const Title = ({ children, right }) => <div className="flex items-center justify-between mb-6 gap-3 flex-wrap"><h1 className="text-2xl font-bold">{children}</h1>{right}</div>;
const Table = ({ children }) => <div className="glass overflow-x-auto"><table className="w-full min-w-[720px]">{children}</table></div>;
const Wait = ({ d, err, load, children }) => err ? <ErrorBox message={err} retry={load} /> : !d ? <Skeleton className="h-64" /> : children;

function Overview() {
  const [s, err, load] = useLoad('/admin/stats');
  return <><Title>Overview</Title><Wait d={s} err={err} load={load}>{s && <div className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Total events', s.events], ['Registered users', s.users], ['Confirmed bookings', s.bookings], ['Total revenue', inr(s.revenue)], ['Successful payments', s.successful], ['Pending payments', s.pendingPayments]].map(([l, v]) => <div key={l} className="glass p-5"><p className="text-xs text-slate-400">{l}</p><p className="text-2xl font-bold text-white font-display mt-1">{v}</p></div>)}</div>
    <div className="glass p-5"><h2 className="font-semibold mb-4">Revenue, last 30 days</h2>{s.daily.length ? <div className="h-64"><ResponsiveContainer><AreaChart data={s.daily}><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b5cf6" stopOpacity={.6} /><stop offset="1" stopColor="#8b5cf6" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#ffffff12" /><XAxis dataKey="date" stroke="#64748b" fontSize={11} /><YAxis stroke="#64748b" fontSize={11} /><Tooltip contentStyle={{ background: '#0c1124', border: '1px solid #ffffff20', borderRadius: 12 }} formatter={(v) => inr(v)} /><Area dataKey="revenue" stroke="#8b5cf6" fill="url(#g)" /></AreaChart></ResponsiveContainer></div> : <p className="text-sm text-slate-400">No successful payments in this period yet.</p>}</div>
    <div><h2 className="font-semibold mb-3">Recent bookings</h2>{s.recent.length ? <Table><thead><tr><th>Booking</th><th>Customer</th><th>Event</th><th>Total</th><th>Status</th></tr></thead><tbody>{s.recent.map((b) => <tr key={b._id}><td className="font-mono text-xs">{b.bookingId}</td><td>{b.user?.name}</td><td>{b.event?.title}</td><td>{inr(b.total)}</td><td><Badge s={b.status} /></td></tr>)}</tbody></Table> : <Empty title="No bookings yet" text="Bookings will appear here." />}</div></div>}</Wait></>;
}

const blank = () => ({ title: '', description: '', category: 'Concerts', venue: '', city: '', startsAt: '', endsAt: '', image: '', featured: false, published: true, organizer: { name: 'Eventify Live', email: '' }, terms: 'Tickets are non-transferable. Free cancellation up to 48 hours before the event. Carry a valid photo ID.', ticketTypes: [{ name: 'General Admission', price: 500, total: 100 }] });
function Events() {
  const toast = useToast(); const [d, err, load] = useLoad('/admin/events'); const [form, setForm] = useState(null); const [del, setDel] = useState(null);
  const open = (e) => setForm(e ? { ...e, startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt) } : blank());
  const toggle = async (e) => { try { await api.patch(`/admin/events/${e._id}/publish`, { published: !e.published }); toast(e.published ? 'Event unpublished.' : 'Event published.'); load(); } catch (x) { toast(x.message, 'error'); } };
  const remove = async () => { try { await api.del(`/admin/events/${del._id}`); toast('Event deleted.'); setDel(null); load(); } catch (x) { toast(x.message, 'error'); setDel(null); } };
  return <><Title right={<button className="btn-primary" onClick={() => open()}><Plus size={16} />New event</button>}>Events</Title>
    <Wait d={d} err={err} load={load}>{d && (d.events.length ? <Table><thead><tr><th>Event</th><th>Date</th><th>Seats left</th><th>Status</th><th></th></tr></thead><tbody>{d.events.map((e) => <tr key={e._id}>
      <td><div className="flex items-center gap-3"><img src={imgUrl(e.image)} alt="" className="h-10 w-14 rounded-lg object-cover" /><div><p className="font-medium text-white">{e.title}</p><p className="text-xs text-slate-400">{e.venue}, {e.city}</p></div></div></td>
      <td>{fmtDT(e.startsAt)}</td><td>{e.ticketTypes.reduce((a, t) => a + t.available, 0)} / {e.ticketTypes.reduce((a, t) => a + t.total, 0)}</td><td><Badge s={e.published ? 'confirmed' : 'expired'} /><span className="sr-only">{e.published ? 'published' : 'draft'}</span> <span className="text-xs text-slate-400">{e.published ? 'Published' : 'Draft'}</span></td>
      <td><div className="flex gap-1 justify-end"><button className="btn-ghost !p-2" aria-label="Edit" onClick={() => open(e)}><Pencil size={15} /></button><button className="btn-ghost !p-2" aria-label={e.published ? 'Unpublish' : 'Publish'} onClick={() => toggle(e)}>{e.published ? <EyeOff size={15} /> : <Eye size={15} />}</button><button className="btn-ghost !p-2 text-rose-300" aria-label="Delete" onClick={() => setDel(e)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></Table>
      : <Empty title="No events" text="Create your first event." action={<button className="btn-primary" onClick={() => open()}>New event</button>} />)}</Wait>
    {form && <EventForm init={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    <Confirm open={!!del} onClose={() => setDel(null)} danger title="Delete event?" confirmLabel="Delete" onConfirm={remove} text={`"${del?.title}" will be permanently removed. Events with active bookings can't be deleted; unpublish them instead.`} /></>;
}

function EventForm({ init, onClose, onSaved }) {
  const toast = useToast(); const [f, setF] = useState(init); const [busy, setBusy] = useState(false); const [up, setUp] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setT = (i, k, v) => setF({ ...f, ticketTypes: f.ticketTypes.map((t, j) => j === i ? { ...t, [k]: v } : t) });
  const used = f.ticketTypes.map((t) => t.name); const free = ['General Admission', 'VIP', 'Premium'].filter((n) => !used.includes(n));
  const upload = async (e) => { const file = e.target.files[0]; if (!file) return; setUp(true); try { const r = await api.upload('/admin/upload', file); setF((x) => ({ ...x, image: r.url })); } catch (x) { toast(x.message, 'error'); } finally { setUp(false); } };
  const save = async (e) => {
    e.preventDefault();
    if (!f.title.trim() || !f.description.trim() || !f.venue.trim() || !f.city.trim() || !f.startsAt || !f.endsAt) return toast('Fill in the title, description, venue, city and times.', 'error');
    if (new Date(f.endsAt) <= new Date(f.startsAt)) return toast('End time must be after the start time.', 'error');
    if (f.ticketTypes.some((t) => !(+t.price >= 0) || !(+t.total >= 1))) return toast('Each ticket category needs a price and at least 1 seat.', 'error');
    setBusy(true);
    try { const body = { ...f, startsAt: new Date(f.startsAt).toISOString(), endsAt: new Date(f.endsAt).toISOString() }; f._id ? await api.put(`/admin/events/${f._id}`, body) : await api.post('/admin/events', body); toast(f._id ? 'Event updated.' : 'Event created.'); onSaved(); }
    catch (x) { toast(x.message, 'error'); } finally { setBusy(false); }
  };
  return <Modal open onClose={onClose} wide title={f._id ? 'Edit event' : 'New event'}><form onSubmit={save} className="space-y-4">
    <Field label="Title"><input className="input" value={f.title} onChange={set('title')} /></Field>
    <Field label="Description"><textarea className="input min-h-24" value={f.description} onChange={set('description')} /></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Category"><select className="input" value={f.category} onChange={set('category')}>{['Concerts', 'Technology', 'Sports', 'Workshops', 'Festivals', 'Comedy'].map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="City"><input className="input" value={f.city} onChange={set('city')} /></Field><Field label="Venue"><input className="input" value={f.venue} onChange={set('venue')} /></Field><div />
      <Field label="Starts"><input type="datetime-local" className="input" value={f.startsAt} onChange={set('startsAt')} /></Field><Field label="Ends"><input type="datetime-local" className="input" value={f.endsAt} onChange={set('endsAt')} /></Field>
      <Field label="Organizer name"><input className="input" value={f.organizer?.name || ''} onChange={(e) => setF({ ...f, organizer: { ...f.organizer, name: e.target.value } })} /></Field><Field label="Organizer email"><input className="input" value={f.organizer?.email || ''} onChange={(e) => setF({ ...f, organizer: { ...f.organizer, email: e.target.value } })} /></Field></div>
    <Field label="Banner image"><div className="flex gap-3 items-center">{f.image && <img src={imgUrl(f.image)} alt="" className="h-14 w-24 rounded-lg object-cover" />}<label className="btn-ghost cursor-pointer"><Upload size={15} />{up ? 'Uploading…' : 'Upload'}<input type="file" accept="image/*" hidden onChange={upload} /></label><input className="input" placeholder="or paste an image URL" value={f.image} onChange={set('image')} /></div></Field>
    <div><div className="flex justify-between items-center mb-2"><p className="label !mb-0">Ticket categories</p>{free.length > 0 && <button type="button" className="text-xs text-sky-400" onClick={() => setF({ ...f, ticketTypes: [...f.ticketTypes, { name: free[0], price: 1000, total: 50 }] })}>+ Add category</button>}</div>
      {f.ticketTypes.map((t, i) => <div key={i} className="grid grid-cols-[1.3fr_1fr_1fr_auto] gap-2 mb-2"><select className="input" value={t.name} onChange={(e) => setT(i, 'name', e.target.value)}>{[t.name, ...free].map((n) => <option key={n}>{n}</option>)}</select><input className="input" type="number" min="0" placeholder="Price ₹" value={t.price} onChange={(e) => setT(i, 'price', e.target.value)} /><input className="input" type="number" min="1" placeholder="Seats" value={t.total} onChange={(e) => setT(i, 'total', e.target.value)} />{f.ticketTypes.length > 1 ? <button type="button" className="btn-ghost !p-2" aria-label="Remove" onClick={() => setF({ ...f, ticketTypes: f.ticketTypes.filter((_, j) => j !== i) })}><Trash2 size={15} /></button> : <span />}</div>)}</div>
    <Field label="Terms and conditions"><textarea className="input min-h-16" value={f.terms} onChange={set('terms')} /></Field>
    <div className="flex gap-6 text-sm"><label className="flex gap-2 items-center"><input type="checkbox" checked={f.featured} onChange={(e) => setF({ ...f, featured: e.target.checked })} />Featured</label><label className="flex gap-2 items-center"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} />Published</label></div>
    <div className="flex justify-end gap-3 pt-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button></div></form></Modal>;
}

function Bookings() {
  const toast = useToast(); const [q, setQ] = useState({ search: '', event: '', status: '', from: '', to: '' }); const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  const [d, err, load] = useLoad(`/admin/bookings?${qs}`); const [evs] = useLoad('/admin/events'); const [sel, setSel] = useState(null); const [busy, setBusy] = useState(false);
  const cancel = async (force) => { setBusy(true); try { const r = await api.post(`/admin/bookings/${sel._id}/cancel`, { force }); toast(r.message); setSel(null); load(); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  return <><Title>Bookings</Title>
    <div className="glass p-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mb-5"><input className="input" placeholder="Booking ID" value={q.search} onChange={(e) => setQ({ ...q, search: e.target.value })} />
      <select className="input" value={q.event} onChange={(e) => setQ({ ...q, event: e.target.value })}><option value="">All events</option>{evs?.events.map((e) => <option key={e._id} value={e._id}>{e.title}</option>)}</select>
      <select className="input" value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value })}><option value="">All statuses</option>{['pending', 'confirmed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
      <input type="date" className="input" aria-label="From" value={q.from} onChange={(e) => setQ({ ...q, from: e.target.value })} /><input type="date" className="input" aria-label="To" value={q.to} onChange={(e) => setQ({ ...q, to: e.target.value })} /></div>
    <Wait d={d} err={err} load={load}>{d && (d.bookings.length ? <Table><thead><tr><th>Booking</th><th>Customer</th><th>Event</th><th>Tickets</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>{d.bookings.map((b) => <tr key={b._id}>
      <td className="font-mono text-xs">{b.bookingId}<br /><span className="text-slate-500">{fmtDate(b.createdAt)}</span></td><td>{b.user?.name}<br /><span className="text-xs text-slate-400">{b.user?.email}</span></td><td>{b.event?.title}</td><td>{b.quantity} × {b.ticketType}</td><td>{inr(b.total)}</td>
      <td>{b.payment ? <Badge s={b.payment.status} /> : '-'}</td><td><Badge s={b.status} /></td><td>{b.status === 'confirmed' && <button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => setSel(b)}>Cancel</button>}</td></tr>)}</tbody></Table> : <Empty title="No bookings found" text="Adjust the filters." />)}</Wait>
    <Modal open={!!sel} onClose={() => setSel(null)} title="Cancel booking"><p className="text-sm text-slate-300 mb-5">{sel?.bookingId} for {sel?.user?.name}. Policy: refund only if the event is 48+ hours away. As admin you can override and refund in full.</p>
      <div className="flex flex-wrap justify-end gap-3"><button className="btn-ghost" onClick={() => cancel(false)} disabled={busy}>Cancel per policy</button><button className="btn-danger" onClick={() => cancel(true)} disabled={busy}>Cancel and refund in full</button></div></Modal></>;
}

function UsersPage() {
  const toast = useToast(); const [s, setS] = useState(''); const [d, err, load] = useLoad(`/admin/users?search=${encodeURIComponent(s)}`); const [hist, setHist] = useState(null);
  const block = async (u) => { try { await api.patch(`/admin/users/${u._id}/block`, { blocked: !u.blocked }); toast(u.blocked ? 'User unblocked.' : 'User blocked.'); load(); } catch (x) { toast(x.message, 'error'); } };
  const view = async (u) => { try { const r = await api.get(`/admin/users/${u._id}/bookings`); setHist({ u, bookings: r.bookings }); } catch (x) { toast(x.message, 'error'); } };
  return <><Title>Users</Title><input className="input max-w-sm mb-5" placeholder="Search name or email" value={s} onChange={(e) => setS(e.target.value)} />
    <Wait d={d} err={err} load={load}>{d && (d.users.length ? <Table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Bookings</th><th>Status</th><th></th></tr></thead><tbody>{d.users.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{fmtDate(u.createdAt)}</td><td>{u.bookings}</td><td><Badge s={u.blocked ? 'cancelled' : 'confirmed'} /> <span className="text-xs text-slate-400">{u.blocked ? 'Blocked' : 'Active'}</span></td>
      <td><div className="flex gap-2 justify-end"><button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => view(u)}>History</button><button className={`btn-ghost !py-1 !px-3 text-xs ${u.blocked ? '' : 'text-rose-300'}`} onClick={() => block(u)}>{u.blocked ? <><CheckCircle2 size={13} />Unblock</> : <><Ban size={13} />Block</>}</button></div></td></tr>)}</tbody></Table> : <Empty title="No users found" text="Try a different search." />)}</Wait>
    <Modal open={!!hist} onClose={() => setHist(null)} wide title={`${hist?.u.name}'s bookings`}>{hist?.bookings.length ? <ul className="space-y-2 text-sm">{hist.bookings.map((b) => <li key={b._id} className="flex justify-between gap-3 border-b border-white/5 pb-2"><span>{b.event?.title}<br /><span className="text-xs text-slate-400 font-mono">{b.bookingId}</span></span><span className="text-right">{inr(b.total)}<br /><Badge s={b.status} /></span></li>)}</ul> : <p className="text-sm text-slate-400">No bookings.</p>}</Modal></>;
}

function Payments() {
  const [st, setSt] = useState(''); const [d, err, load] = useLoad(`/admin/payments?status=${st}`); const [rep] = useLoad('/admin/reports/revenue');
  return <><Title>Payments</Title>
    <section className="mb-8"><h2 className="font-semibold mb-3">Revenue report</h2>{rep?.report.length ? <Table><thead><tr><th>Month</th><th>Transactions</th><th>Gross</th><th>Refunded</th><th>Net</th></tr></thead><tbody>{rep.report.map((r) => <tr key={r.month}><td>{r.month}</td><td>{r.transactions}</td><td>{inr(r.gross)}</td><td>{inr(r.refunded)}</td><td className="font-semibold text-white">{inr(r.net)}</td></tr>)}</tbody></Table> : <p className="text-sm text-slate-400">No revenue yet.</p>}</section>
    <div className="flex items-center justify-between mb-3"><h2 className="font-semibold">Transactions</h2><select className="input !w-auto" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All</option>{['success', 'failed', 'created', 'refunded'].map((s) => <option key={s}>{s}</option>)}</select></div>
    <Wait d={d} err={err} load={load}>{d && (d.payments.length ? <Table><thead><tr><th>Date</th><th>Customer</th><th>Booking</th><th>Method</th><th>Transaction ID</th><th>Amount</th><th>Status</th></tr></thead><tbody>{d.payments.map((p) => <tr key={p._id}><td>{fmtDate(p.createdAt)}</td><td>{p.user?.name}</td><td className="font-mono text-xs">{p.booking?.bookingId}</td><td>{p.method || '-'}{p.mode === 'simulated' && <span className="text-amber-300 text-xs"> (sim)</span>}</td><td className="font-mono text-xs">{p.txnId || '-'}</td><td>{inr(p.amount)}</td><td><Badge s={p.status} /></td></tr>)}</tbody></Table> : <Empty title="No transactions" text="Payments will be listed here." />)}</Wait></>;
}
