// Client for partner invites (server/worker.js /pair/*). Every call returns { ok, ...data } or { ok:false, error }.
import { API_URL } from '../config.js';

async function post(path, data) {
  if (!API_URL) return { ok: false, error: 'no_server' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(API_URL.replace(/\/$/, '') + path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: ctrl.signal,
    });
    const body = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, ...body } : { ok: false, error: body.error || `http_${res.status}` };
  } catch {
    return { ok: false, error: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export const pairApi = {
  enabled: () => !!API_URL,
  create: (role, shared, part) => post('/pair/create', { role, shared, part }),
  join: (code) => post('/pair/join', { code }),
  submit: (code, token, part) => post('/pair/submit', { code, token, part }),
  status: (code, token) => post('/pair/status', { code, token }),
};
