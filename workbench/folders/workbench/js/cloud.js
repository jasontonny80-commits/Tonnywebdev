// Cloud layer: Supabase email sign-in, usernames, build upload, sharing, community feed, reports.
// Everything here is optional. If config.js is empty or the library cannot load, the app stays local-only.
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
export const cloudConfigured = /^https:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const PAGE = 10;

let sb = null, status = cloudConfigured ? 'loading' : 'off';   // 'off' | 'loading' | 'ready' | 'offline'
let userId = null, email = null, profile = null, seen;
let starting = null;
const subs = new Set();

export const cloudState = () => status;
export const cloudUser = () => userId ? { id: userId, email, username: profile?.username || null } : null;
export const onCloudChange = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

// ---------- start-up ----------
export function initCloud() {
  if (!cloudConfigured) return Promise.resolve(false);
  return starting ||= (async () => {
    try {
      const { createClient } = await import(SDK);
      sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      // Never await other Supabase calls inside this callback (it can deadlock), so defer.
      sb.auth.onAuthStateChange((_event, session) => setTimeout(() => setSession(session), 0));
      const { data } = await sb.auth.getSession();
      status = 'ready';
      await setSession(data.session);
      emit();
      return true;
    } catch (e) {
      console.warn('Cloud unavailable:', e);
      sb = null; status = 'offline'; emit();
      return false;
    }
  })();
}

async function setSession(session) {
  const id = session?.user?.id || null;
  if (id === seen) return;                       // token refreshes and tab focus events change nothing
  seen = id; userId = id; email = session?.user?.email || null; profile = null;
  if (id) {
    const { data } = await sb.from('profiles').select('id,username').eq('id', id).maybeSingle();
    profile = data;
  }
  emit();
}

// ---------- helpers ----------
const need = () => { if (!sb) throw new Error('The cloud is not reachable right now.'); return sb; };
function fail(error) {
  if (!error) return;
  const m = error.message || String(error);
  if (error.code === '23503') throw new Error('Pick a username first.');
  if (/row-level security/i.test(m)) throw new Error('You do not have permission to do that.');
  if (/failed to fetch|networkerror/i.test(m)) throw new Error('Could not reach the cloud. Check your connection.');
  throw new Error(m);
}

// Reject anything that is not shaped like a saved build before it reaches restore().
export function validBuild(d) {
  if (!d || !Array.isArray(d.parts) || !Array.isArray(d.wires) || typeof d.code !== 'string') return false;
  if (d.parts.length > 300 || d.wires.length > 600 || d.code.length > 20000) return false;
  if (!d.parts.every(p => p && typeof p.t === 'string' && p.t.length <= 24 && Number.isFinite(p.x) && Number.isFinite(p.z))) return false;
  const n = d.parts.length;
  return d.wires.every(w => Array.isArray(w) && w.length === 2 && w.every(e => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= -1 && e[0] < n));
}

// ---------- sign-in (email only) ----------
export async function sendCode(addr) {
  addr = addr.trim();
  if (!/^\S+@\S+\.\S+$/.test(addr)) throw new Error('Enter a valid email address.');
  const { error } = await need().auth.signInWithOtp({ email: addr, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error && /rate limit/i.test(error.message)) throw new Error('Too many emails sent. Wait a while, or sign in with a username and password.');
  fail(error);
}
export async function verifyCode(addr, token) {
  const { error } = await need().auth.verifyOtp({ email: addr.trim(), token: token.trim(), type: 'email' });
  fail(error);
}

// ---------- sign-in (username + password; no email is sent) ----------
// Supabase needs an email per account, so the username is turned into a private placeholder address.
const asEmail = name => `${name}@workbench-users.app`;
function checkCreds(name, pw) {
  name = name.trim().toLowerCase();
  if (!USERNAME_RE.test(name)) throw new Error('Username: 3 to 20 letters, numbers or underscores.');
  if (pw.length < 6) throw new Error('Password must be at least 6 characters.');
  return name;
}
export async function signUpName(name, pw) {
  name = checkCreds(name, pw);
  const s = need();
  const { data: taken, error: e0 } = await s.from('profiles').select('id').eq('username', name).maybeSingle();
  fail(e0);
  if (taken) throw new Error('That username is taken.');
  const { data, error } = await s.auth.signUp({ email: asEmail(name), password: pw });
  fail(error);
  if (!data.session) throw new Error('Account created, but Supabase still wants email confirmation. Turn off "Confirm email" in Authentication > Sign In / Providers > Email.');
  const { error: e2 } = await s.from('profiles').insert({ id: data.user.id, username: name });
  if (e2?.code === '23505') throw new Error('That username is taken.');
  fail(e2);
}
export async function signInName(name, pw) {
  name = name.trim().toLowerCase();
  const { error } = await need().auth.signInWithPassword({ email: asEmail(name), password: pw });
  if (error && /invalid login/i.test(error.message)) throw new Error('Wrong username or password.');
  fail(error);
}
export async function signOut() { await need().auth.signOut(); }

export async function saveUsername(name) {
  name = name.trim().toLowerCase();
  if (!USERNAME_RE.test(name)) throw new Error('Use 3 to 20 letters, numbers or underscores.');
  const s = need();
  const { error } = profile
    ? await s.from('profiles').update({ username: name }).eq('id', userId)
    : await s.from('profiles').insert({ id: userId, username: name });
  if (error?.code === '23505') throw new Error('That username is taken.');
  fail(error);
  profile = { id: userId, username: name };
  emit();
}

// ---------- my builds ----------
export async function uploadBuild(save) {
  const s = need();
  if (!validBuild(save.data)) throw new Error('This save looks damaged and cannot be uploaded.');
  const name = save.name.slice(0, 80);
  if (save.cloudId) {
    const { data, error } = await s.from('builds').update({ name, data: save.data }).eq('id', save.cloudId).select('id,visibility,hidden');
    fail(error);
    if (data.length) return data[0];            // otherwise the cloud copy was deleted elsewhere: upload anew
  }
  const { data, error } = await s.from('builds').insert({ name, data: save.data }).select('id,visibility,hidden').single();
  fail(error);
  return data;
}
export async function setVisibility(id, visibility) {
  const { data, error } = await need().from('builds').update({ visibility }).eq('id', id).select('id,visibility,hidden').single();
  fail(error);
  return data;
}
export async function deleteBuild(id) {
  const { error } = await need().from('builds').delete().eq('id', id);
  fail(error);
}
export async function listMine() {
  const { data, error } = await need().from('builds').select('id,visibility,hidden').eq('owner', userId);
  fail(error);
  return data;
}

// ---------- shared with me and community ----------
export async function listShared() {
  const { data, error } = await need().from('build_shares')
    .select('created_at, builds(id,name,profiles(username))').eq('user_id', userId).order('created_at', { ascending: false });
  fail(error);
  return data.filter(r => r.builds).map(r => ({ id: r.builds.id, name: r.builds.name, author: r.builds.profiles?.username || '?' }));
}
export async function listSent() {
  const { data, error } = await need().from('build_shares')
    .select('build_id,user_id,builds!inner(name,owner),profiles(username)').eq('builds.owner', userId);
  fail(error);
  const by = new Map();
  data.forEach(r => {
    const e = by.get(r.build_id) || { id: r.build_id, name: r.builds.name, to: [] };
    e.to.push({ userId: r.user_id, username: r.profiles?.username || '?' });
    by.set(r.build_id, e);
  });
  return [...by.values()];
}
export async function listCommunity(page) {
  const from = page * PAGE;
  const { data, error } = await need().from('builds')
    .select('id,name,owner,profiles(username)').eq('visibility', 'public').eq('hidden', false)
    .order('published_at', { ascending: false }).range(from, from + PAGE);   // one extra row tells us whether another page exists
  fail(error);
  return { items: data.slice(0, PAGE).map(b => ({ id: b.id, name: b.name, author: b.profiles?.username || '?', mine: b.owner === userId })), more: data.length > PAGE };
}
export async function fetchBuild(id) {
  const { data, error } = await need().from('builds').select('name,data,profiles(username)').eq('id', id).single();
  fail(error);
  if (!validBuild(data.data)) throw new Error('This build looks damaged.');
  return { name: data.name, data: data.data, author: data.profiles?.username };
}

// ---------- sharing ----------
export async function listShares(buildId) {
  const { data, error } = await need().from('build_shares').select('user_id,profiles(username)').eq('build_id', buildId);
  fail(error);
  return data.map(r => ({ userId: r.user_id, username: r.profiles?.username || '?' }));
}
export async function addShare(buildId, username) {
  const name = username.trim().toLowerCase().replace(/^@/, '');
  if (!USERNAME_RE.test(name)) throw new Error('That is not a valid username.');
  const s = need();
  const { data: p, error: e1 } = await s.from('profiles').select('id').eq('username', name).maybeSingle();
  fail(e1);
  if (!p) throw new Error(`No user called @${name}.`);
  const { error } = await s.from('build_shares').insert({ build_id: buildId, user_id: p.id });
  if (error?.code === '23505') throw new Error(`Already shared with @${name}.`);
  fail(error);
}
export async function removeShare(buildId, uid) {
  const { error } = await need().from('build_shares').delete().eq('build_id', buildId).eq('user_id', uid);
  fail(error);
}

// ---------- reports ----------
export async function reportBuild(buildId, reason) {
  const { error } = await need().from('reports').insert({ build_id: buildId, reason: (reason || '').slice(0, 300) });
  if (error?.code === '23505') throw new Error('You already reported this build.');
  fail(error);
}


// ---------- community messages ----------
export async function listCommunityMessages(page = 0) {
  const from = page * PAGE;
  const { data, error } = await need().from('community_messages')
    .select('id,message,created_at,owner,profiles(username)')
    .order('created_at', { ascending: false }).range(from, from + PAGE);
  fail(error);
  return { items: data.slice(0, PAGE).map(m => ({ id: m.id, message: m.message, createdAt: m.created_at, author: m.profiles?.username || '?', mine: m.owner === userId })), more: data.length > PAGE };
}
export async function postCommunityMessage(message) {
  message = String(message || '').trim();
  if (!message || message.length > 500) throw new Error('Write a message of 1 to 500 characters.');
  const { error } = await need().from('community_messages').insert({ message });
  fail(error);
}
export async function deleteCommunityMessage(id) {
  const { error } = await need().from('community_messages').delete().eq('id', id);
  fail(error);
}
