import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Guard } from './auth.jsx';
import Home from './pages/Home.jsx';
import Events from './pages/Events.jsx';
import EventDetail from './pages/EventDetail.jsx';
import Checkout from './pages/Checkout.jsx';
import Booking from './pages/Booking.jsx';
import Dashboard from './pages/Dashboard.jsx';
import { Login, Register, Forgot, Reset, AdminLogin } from './pages/AuthPages.jsx';
import Verify from './pages/Verify.jsx';
import Admin from './pages/Admin.jsx';
import { Empty } from './ui.jsx';
import { Link } from 'react-router-dom';

export default function App() {
  return (
    <Routes>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/*" element={<Guard role="admin"><Admin /></Guard>} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/checkout/:id" element={<Guard><Checkout /></Guard>} />
        <Route path="/booking/:id" element={<Guard><Booking /></Guard>} />
        <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/reset-password/:token" element={<Reset />} />
        <Route path="/verify/:code" element={<Verify />} />
        <Route path="*" element={<div className="mx-auto max-w-xl px-4 py-24"><Empty title="Page not found" text="That page doesn't exist or has moved." action={<Link to="/" className="btn-primary">Back to home</Link>} /></div>} />
      </Route>
    </Routes>
  );
}
