import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, X, CalendarX, MapPin, Calendar, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

export const GST = 0.18, FEE = 0.03;
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const fmtTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const fmtDT = (d) => `${fmtDate(d)}, ${fmtTime(d)}`;
export const toLocalInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
export const calc = (unit, qty) => { const r = (n) => Math.round(n * 100) / 100; const subtotal = r(unit * qty), tax = r(subtotal * GST), fee = r(subtotal * FEE); return { subtotal, tax, fee, total: r(subtotal + tax + fee) }; };
export const minPrice = (e) => Math.min(...e.ticketTypes.map((t) => t.price));
export const seatsLeft = (e) => e.ticketTypes.reduce((a, t) => a + t.available, 0);
export const imgUrl = (u) => u || 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1400&q=70';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, set] = useState([]);
  const push = useCallback((message, type = 'success') => { const id = Math.random(); set((s) => [...s, { id, message, type }]); setTimeout(() => set((s) => s.filter((x) => x.id !== id)), 4500); }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(92vw,360px)]" aria-live="polite">
        <AnimatePresence>{items.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="glass !bg-navy/95 px-4 py-3 flex gap-3 items-start text-sm">
            {t.type === 'error' ? <AlertCircle className="text-rose-400 shrink-0" size={18} /> : <CheckCircle2 className="text-emerald-400 shrink-0" size={18} />}
            <span className="flex-1 text-slate-100">{t.message}</span>
          </motion.div>))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => { if (!open) return; const f = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [open, onClose]);
  return (
    <AnimatePresence>{open && (
      <motion.div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <motion.div role="dialog" aria-modal="true" initial={{ scale: .96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .96 }} className={`glass !bg-navy w-full ${wide ? 'max-w-3xl' : 'max-w-md'} p-6 my-8`}>
          <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold">{title}</h3><button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-white"><X size={20} /></button></div>
          {children}
        </motion.div>
      </motion.div>)}
    </AnimatePresence>
  );
}
export function Confirm({ open, title, text, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }) {
  return <Modal open={open} onClose={onClose} title={title}><p className="text-sm text-slate-300 mb-6">{text}</p><div className="flex justify-end gap-3"><button className="btn-ghost" onClick={onClose}>Keep it</button><button className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy} onClick={onConfirm}>{busy ? 'Working…' : confirmLabel}</button></div></Modal>;
}
export const Skeleton = ({ className = 'h-40' }) => <div className={`skeleton ${className}`} />;
export const CardSkeletons = ({ n = 4 }) => <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: n }).map((_, i) => <div key={i} className="space-y-3"><Skeleton className="h-44" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>)}</div>;
export const Empty = ({ icon: I = CalendarX, title, text, action }) => (
  <div className="glass p-10 text-center"><I className="mx-auto text-violet-400 mb-3" size={36} /><h3 className="text-lg font-semibold">{title}</h3><p className="text-sm text-slate-400 mt-1 mb-4">{text}</p>{action}</div>
);
export const ErrorBox = ({ message, retry }) => <div className="glass p-8 text-center"><AlertCircle className="mx-auto text-rose-400 mb-2" /><p className="text-slate-300 text-sm mb-3">{message}</p>{retry && <button className="btn-ghost" onClick={retry}>Try again</button>}</div>;
export const Spinner = () => <div className="grid place-items-center py-24"><div className="h-9 w-9 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" /></div>;

const badge = { confirmed: 'bg-emerald-500/15 text-emerald-300', success: 'bg-emerald-500/15 text-emerald-300', pending: 'bg-amber-500/15 text-amber-300', created: 'bg-amber-500/15 text-amber-300', cancelled: 'bg-rose-500/15 text-rose-300', failed: 'bg-rose-500/15 text-rose-300', refunded: 'bg-sky-500/15 text-sky-300', processed: 'bg-sky-500/15 text-sky-300', expired: 'bg-slate-500/20 text-slate-300', not_eligible: 'bg-slate-500/20 text-slate-300', none: 'bg-slate-500/20 text-slate-300', valid: 'bg-emerald-500/15 text-emerald-300', used: 'bg-slate-500/20 text-slate-300' };
export const Badge = ({ s }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge[s] || badge.expired}`}>{String(s).replace('_', ' ')}</span>;

export function EventCard({ e }) {
  const left = seatsLeft(e);
  return (
    <Link to={`/events/${e._id}`} className="group glass overflow-hidden flex flex-col hover:border-violet-400/50 transition">
      <div className="relative h-44 overflow-hidden"><img src={imgUrl(e.image)} alt="" loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition duration-500" />
        <span className="absolute top-3 left-3 rounded-full bg-black/60 backdrop-blur px-3 py-1 text-xs text-white">{e.category}</span></div>
      <div className="p-4 flex-1 flex flex-col gap-2">
        <h3 className="font-semibold leading-snug line-clamp-2">{e.title}</h3>
        <p className="text-xs text-slate-400 flex items-center gap-1.5"><Calendar size={13} />{fmtDate(e.startsAt)}</p>
        <p className="text-xs text-slate-400 flex items-center gap-1.5"><MapPin size={13} />{e.venue}, {e.city}</p>
        <div className="mt-auto pt-3 flex items-end justify-between"><div><p className="text-[11px] text-slate-500">From</p><p className="font-display font-semibold text-white">{inr(minPrice(e))}</p></div>
          <p className={`text-xs flex items-center gap-1 ${left === 0 ? 'text-rose-400' : left < 50 ? 'text-amber-300' : 'text-slate-400'}`}><Ticket size={13} />{left === 0 ? 'Sold out' : `${left} seats left`}</p></div>
      </div>
    </Link>
  );
}
export const Field = ({ label, error, children }) => <div><label className="label">{label}</label>{children}{error && <p className="text-xs text-rose-400 mt-1">{error}</p>}</div>;
