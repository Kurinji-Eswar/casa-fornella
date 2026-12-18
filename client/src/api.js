// API client. Sessions live in httpOnly cookies set by the server, so no token is ever stored in the browser.
const base = import.meta.env.VITE_API_URL || '/api';
const NO_RETRY = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout', '/auth/google', '/auth/forgot', '/auth/reset'];
let refreshing = null;

const send = (path, { method = 'GET', body } = {}) => fetch(base + path, {
  method, credentials: 'include',
  headers: body ? { 'Content-Type': 'application/json' } : {},
  body: body ? JSON.stringify(body) : undefined,
});

export async function api(path, opts = {}) {
  let res = await send(path, opts);
  if (res.status === 401 && !NO_RETRY.includes(path)) {
    const why = await res.clone().json().catch(() => ({}));
    if (why.code === 'expired') { // access cookie lapsed: rotate once, then retry
      refreshing ??= send('/auth/refresh', { method: 'POST' }).finally(() => setTimeout(() => { refreshing = null; }, 0));
      if ((await refreshing).ok) res = await send(path, opts);
    }
    if (res.status === 401) window.dispatchEvent(new Event('cf-signed-out'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Please try again.'), { status: res.status, code: data.code });
  return data;
}
export const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
export const DEMO = import.meta.env.VITE_DEMO === '1';
