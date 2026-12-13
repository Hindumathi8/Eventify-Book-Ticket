import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, tokenStore, setUnauthorizedHandler } from './api';
import { useToast, Spinner } from './ui.jsx';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const toast = useToast();

  useEffect(() => {
    setUnauthorizedHandler((d) => { tokenStore.clear(); setUser(null); toast(d.message, 'error'); });
    if (!tokenStore.get()) { setReady(true); return; }
    // restore the session after a refresh by asking the server who the token belongs to
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => {}).finally(() => setReady(true));
  }, []); // eslint-disable-line

  const finish = (r) => { tokenStore.set(r.token); setUser(r.user); return r.user; };
  const login = async (email, password) => finish(await api.post('/auth/login', { email, password }));
  const adminLogin = async (email, password) => finish(await api.post('/auth/admin/login', { email, password }));
  const register = async (f) => finish(await api.post('/auth/register', f));
  const logout = useCallback(() => { tokenStore.clear(); setUser(null); }, []);
  return <Ctx.Provider value={{ user, setUser, ready, login, adminLogin, register, logout }}>{children}</Ctx.Provider>;
}

export function Guard({ role = 'user', children }) {
  const { user, ready } = useAuth(); const loc = useLocation();
  if (!ready) return <Spinner />;
  const loginPath = role === 'admin' ? '/admin/login' : '/login';
  if (!user) return <Navigate to={loginPath} state={{ from: loc.pathname + loc.search, fromState: loc.state }} replace />;
  if (user.role !== role) return <Navigate to={role === 'admin' ? '/admin/login' : '/admin'} replace />;
  return children;
}
