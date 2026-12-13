const BASE = import.meta.env.VITE_API_URL || '/api';
const KEY = 'eventify_token';
export const tokenStore = { get: () => localStorage.getItem(KEY), set: (t) => localStorage.setItem(KEY, t), clear: () => localStorage.removeItem(KEY) };
export class ApiError extends Error { constructor(m, status, data) { super(m); this.status = status; this.data = data; } }
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (f) => { onUnauthorized = f; };
const SESSION_CODES = ['NO_TOKEN', 'TOKEN_EXPIRED', 'BAD_TOKEN', 'BLOCKED'];

async function request(path, { method = 'GET', body, form, blob } = {}) {
  const headers = {}; const t = tokenStore.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try { res = await fetch(BASE + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) }); }
  catch { throw new ApiError('Cannot reach the server. Make sure the backend is running.', 0); }
  if (blob && res.ok) return res.blob();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (t && SESSION_CODES.includes(data.code)) onUnauthorized(data);
    throw new ApiError(data.message || 'Something went wrong. Please try again.', res.status, data);
  }
  return data;
}
export const api = {
  get: (p) => request(p), post: (p, body) => request(p, { method: 'POST', body: body || {} }),
  put: (p, body) => request(p, { method: 'PUT', body }), patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }), blob: (p) => request(p, { blob: true }),
  upload: (p, file) => { const f = new FormData(); f.append('image', file); return request(p, { method: 'POST', form: f }); },
};
export async function download(path, filename) {
  const b = await api.blob(path); const url = URL.createObjectURL(b);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
