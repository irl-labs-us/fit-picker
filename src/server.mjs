import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { closetRoute } from './closet.mjs';
import { login, profile } from './views.mjs';
import { parseProfile } from './shared/profile.mjs';

const origin = new URL(process.env.FITS_ORIGIN).origin;
const base = new URL(process.env.SUPABASE_URL).origin;
const apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!apiKey || !base.startsWith('https://')) throw new Error('Supabase configuration required.');
const css = readFileSync(new URL('./style.css', import.meta.url));
const sessions = new Map();
const token = () => randomBytes(32).toString('hex');
const cookieName = '__Host-fits';
const cookie = value => cookieName + '=' + value + '; Secure; HttpOnly; SameSite=Lax; Path=/';
const cleanup = setInterval(() => {
  for (const [id, session] of sessions) if (session.until <= Date.now()) sessions.delete(id);
}, 60000);
cleanup.unref();

async function api(path, method, accessToken, body, prefer) {
  const headers = { apikey: apiKey, 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  if (prefer) headers.Prefer = prefer;
  return fetch(base + path, { method, headers, redirect: 'error',
    signal: AbortSignal.timeout(10000), body: body === undefined ? undefined : JSON.stringify(body) });
}

async function formFields(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) return null;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString());
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' blob: data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  function reply(status, body, type = 'text/plain; charset=utf-8') {
    res.writeHead(status, { 'Content-Type': type });
    res.end(body);
  }
  function html(body, status = 200) { reply(status, body, 'text/html; charset=utf-8'); }
  function redirect(location) { res.writeHead(303, { Location: location }); res.end(); }

  try {
    const url = new URL(req.url, origin);
    const path = url.pathname;
    if (req.method === 'GET' && path === '/health') return reply(200, 'OK');
    if (url.origin !== origin || req.headers.host !== new URL(origin).host) return reply(403, 'Invalid host.');
    const id = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    let user = sessions.get(id);
    if (user && user.until <= Date.now()) { sessions.delete(id); user = undefined; }
    if (path === '/closet' || path.startsWith('/closet/')) {
      return await closetRoute({ req, path, user, origin, api, formFields, reply, html, redirect });
    }
    if (req.method === 'GET' && path === '/style.css') return reply(200, css, 'text/css');
    if (req.method === 'GET' && path === '/') return redirect(user ? '/profile' : '/login');
    const destinations = new Map([['closet', '/closet'], ['outfits', '/closet/outfits']]);
    const afterLogin = destinations.get(url.searchParams.get('next')) || '/profile';
    if (req.method === 'GET' && path === '/login') return user ? redirect(afterLogin) : html(login('', afterLogin));
    if (!['/login', '/profile', '/logout'].includes(path)) return reply(404, 'Page unavailable.');
    if (req.method !== 'GET' && req.method !== 'POST') return reply(405, 'Method unavailable.');
    let form;
    if (req.method === 'POST') {
      if (req.headers.origin !== origin) return reply(403, 'Invalid request origin.');
      form = await formFields(req);
      if (!form) return reply(400, 'Invalid form.');
      if (path === '/login') {
        const email = (form.get('email') || '').trim().toLowerCase();
        const auth = await api('/auth/v1/token?grant_type=password', 'POST', null, { email, password: form.get('password') });
        if (!auth.ok) return html(login(auth.status === 429 ? 'Too many attempts. Try again later.' : 'Unable to sign in with those details.', afterLogin), auth.status === 429 ? 429 : 401);
        const result = await auth.json();
        if (result.user.app_metadata?.fits_pilot !== true) return html(login('This account does not have pilot access.'), 403);
        const next = token();
        sessions.delete(id);
        sessions.set(next, { name: email, csrf: token(), uid: result.user.id, access: result.access_token,
          until: Date.now() + result.expires_in * 1000 });
        res.setHeader('Set-Cookie', cookie(next) + '; Max-Age=' + result.expires_in);
        return redirect(afterLogin);
      }
    }
    if (!user) return req.method === 'GET' ? redirect('/login') : reply(401, 'Sign in again.');
    if (form && form.get('csrf') !== user.csrf) return reply(403, 'Reopen your profile and try again.');
    if (form && path === '/logout') {
      sessions.delete(id);
      res.setHeader('Set-Cookie', cookie('') + '; Max-Age=0');
      await api('/auth/v1/logout?scope=local', 'POST', user.access);
      return redirect('/login');
    }
    if (path !== '/profile' || [...url.searchParams.keys()].some(k => k !== 'saved') || (form && url.search)) return reply(404, 'Page unavailable.');
    const table = '/rest/v1/fits_profiles';
    const mine = '?account_id=eq.' + encodeURIComponent(user.uid);
    async function read() {
      const r = await api(table + mine + '&select=data,version', 'GET', user.access);
      if (!r.ok) throw new Error('Read failed');
      const [row] = await r.json();
      return { data: JSON.stringify(row?.data || {}), version: row?.version || 0 };
    }
    if (!form) return html(profile(user, await read(), url.searchParams.get('saved') === '1' ? 'Profile saved.' : ''));
    const data = parseProfile(form);
    const version = Number(form.get('version'));
    if (!Number.isSafeInteger(version) || version < 0) return reply(400, 'Invalid version.');
    if (!data) {
      const cityError = form.get('locationMode') === 'city' && !form.get('location')?.trim();
      return html(profile(user, { data: JSON.stringify(Object.fromEntries(form)), version }, cityError ? '' : 'Check the values and try again.', true, cityError), 400);
    }
    const write = version === 0
      ? await api(table, 'POST', user.access, { account_id: user.uid, data, version: 1 }, 'return=representation')
      : await api(table + mine + '&version=eq.' + version, 'PATCH', user.access, { data, version: version + 1 }, 'return=representation');
    if (write.status !== 409 && !write.ok) throw new Error('Save failed');
    if (write.status === 409 || !(await write.json()).length) {
      return html(profile(user, await read(), 'This profile changed. Review the latest values before saving again.', true), 409);
    }
    return redirect('/profile?saved=1');
  } catch {
    return reply(503, 'Fits could not complete this request. Please try again.');
  }
});
server.listen(Number(process.env.PORT || 8080), process.env.FITS_BIND_HOST || '0.0.0.0');
