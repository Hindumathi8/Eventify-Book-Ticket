import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, BadgeX } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth.jsx';
import { Badge, Spinner, fmtDT, useToast } from '../ui.jsx';

export default function Verify() {
  const { code } = useParams(); const { user } = useAuth(); const toast = useToast(); const [t, setT] = useState(null); const [busy, setBusy] = useState(false);
  const load = () => api.get(`/tickets/verify/${code}`).then(setT).catch((e) => setT({ valid: false, status: 'invalid', message: e.message }));
  useEffect(() => { load(); }, [code]);
  const checkin = async () => { setBusy(true); try { await api.post(`/tickets/checkin/${code}`); toast('Checked in.'); load(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  if (!t) return <Spinner />;
  return <div className="mx-auto max-w-md px-4 py-16"><div className="glass p-8 text-center space-y-3">
    {t.valid ? <BadgeCheck className="mx-auto text-emerald-400" size={52} /> : <BadgeX className="mx-auto text-rose-400" size={52} />}
    <h1 className="text-2xl font-bold">{t.valid ? 'Valid ticket' : t.status === 'used' ? 'Already used' : 'Not valid'}</h1>
    {t.message && <p className="text-sm text-slate-400">{t.message}</p>}
    {t.event && <div className="text-sm text-slate-300 space-y-1"><p className="font-medium text-white">{t.event.title}</p><p>{fmtDT(t.event.startsAt)}</p><p>{t.event.venue}</p><p>{t.attendee} · {t.ticketType}</p><Badge s={t.status} /></div>}
    {t.valid && user?.role === 'admin' && <button className="btn-primary w-full" disabled={busy} onClick={checkin}>Check in attendee</button>}
  </div></div>;
}
