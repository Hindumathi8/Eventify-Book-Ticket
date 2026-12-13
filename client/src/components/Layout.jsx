import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, Ticket, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../auth.jsx';

export default function Layout() {
  const { user, logout } = useAuth(); const nav = useNavigate(); const [open, setOpen] = useState(false);
  const link = ({ isActive }) => `text-sm ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`;
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold text-white"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-600 to-sky-400"><Ticket size={18} /></span>Eventify</Link>
          <nav className="hidden md:flex items-center gap-7"><NavLink to="/" end className={link}>Home</NavLink><NavLink to="/events" className={link}>Events</NavLink>{user?.role === 'user' && <NavLink to="/dashboard" className={link}>My bookings</NavLink>}</nav>
          <div className="hidden md:flex items-center gap-3">
            {!user && <><Link to="/login" className="btn-ghost">Log in</Link><Link to="/register" className="btn-primary">Sign up</Link></>}
            {user?.role === 'user' && <><Link to="/dashboard" className="btn-ghost"><LayoutDashboard size={16} />{user.name.split(' ')[0]}</Link><button className="btn-ghost" onClick={() => { logout(); nav('/'); }}><LogOut size={16} />Log out</button></>}
            {user?.role === 'admin' && <Link to="/admin" className="btn-primary">Admin dashboard</Link>}
          </div>
          <button className="md:hidden text-white" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && <div className="md:hidden border-t border-white/10 px-4 py-4 flex flex-col gap-3 bg-navy" onClick={() => setOpen(false)}>
          <Link to="/">Home</Link><Link to="/events">Events</Link>
          {!user && <><Link to="/login">Log in</Link><Link to="/register">Sign up</Link></>}
          {user?.role === 'user' && <><Link to="/dashboard">My bookings</Link><button className="text-left" onClick={() => { logout(); nav('/'); }}>Log out</button></>}
          {user?.role === 'admin' && <Link to="/admin">Admin dashboard</Link>}
        </div>}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-white/10 mt-20">
        <div className="mx-auto max-w-7xl px-4 py-10 grid gap-8 sm:grid-cols-3 text-sm text-slate-400">
          <div><p className="font-display text-white text-lg font-bold mb-2">Eventify</p><p>Tickets to concerts, tech, sport, comedy and more. Booked in a minute.</p></div>
          <div className="flex flex-col gap-2"><Link to="/events">Browse events</Link><Link to="/dashboard">My bookings</Link><Link to="/forgot-password">Reset password</Link></div>
          <div className="flex flex-col gap-2"><p>Free cancellation up to 48 hours before the event.</p><Link to="/admin/login" className="text-slate-500 hover:text-slate-300">Organizer login</Link></div>
        </div>
        <p className="text-center text-xs text-slate-600 pb-8">© {new Date().getFullYear()} Eventify</p>
      </footer>
    </div>
  );
}
