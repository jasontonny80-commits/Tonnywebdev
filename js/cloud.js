// Cloud layer: Supabase email sign-in, usernames, build upload, sharing, community feed, reports.
// Everything here is optional. If config.js is empty or the library cannot load, the app stays local-only.
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { Capacitor } from '@capacitor/core';
import { avatarBlob, dataUrlToBlob } from './images.js';
import { offlineDelete, offlineGet, offlinePut } from './offline.js';

const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
export const cloudConfigured = /^https:\/\//.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['master', 'Master']];
export const PLANS = { free: { name: 'Free', perks: ['Save builds on this device', 'Up to 50 cloud backups', 'Share with chosen people', 'Publish to the community'] } };
const PAGE = 10;
const pictureUrl = (bucket, path, at) => `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${path}?v=${encodeURIComponent(at)}`;
export const avatarUrl = (uid, at) => at ? pictureUrl('avatars', `${uid}/avatar.webp`, at) : null;
export const buildImageUrl = (owner, id, at) => at ? pictureUrl('build-images', `${owner}/${id}.webp`, at) : null;
const userSnapshotKey = id => `user:${id}`;
const feedCacheKey = (kind, page) => `feed:${userId || 'guest'}:${kind}:${page}`;

let sb = null, status = cloudConfigured ? 'loading' : 'off';   // 'off' | 'loading' | 'ready' | 'offline'
let userId = null, email = null, profile = null, details = null, seen;
let unreachable = false;
let starting = null;
const subs = new Set();

export const cloudState = () => status;
export const cloudOffline = () => status === 'offline' || unreachable || (typeof navigator !== 'undefined' && !navigator.onLine);
export const cloudUser = () => userId ? {
  id: userId, email, username: profile?.username || null, avatar: avatarUrl(userId, profile?.avatar_at),
  name: details?.full_name || '', level: details?.level || 'beginner', plan: details?.plan || 'free',
} : null;
export const onCloudChange = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = () => subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => { unreachable = true; emit(); });
  window.addEventListener('online', () => {
    unreachable = false;
    if (status === 'offline') { starting = null; status = 'loading'; initCloud(); }
    emit();
  });
}

// ---------- start-up ----------
export function initCloud() {
  if (!cloudConfigured) return Promise.resolve(false);
  return starting ||= (async () => {
    try {
      const lastUser = await offlineGet('last-user');
      if (lastUser?.id) {
        userId = lastUser.id;
        email = lastUser.email || null;
        const snapshot = await offlineGet(userSnapshotKey(userId));
        profile = snapshot?.profile || null;
        details = snapshot?.details || null;
        if (cloudOffline()) status = 'offline';
        emit();
      }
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
  seen = id; userId = id; email = session?.user?.email || null; profile = null; details = null;
  if (!id) { await offlineDelete('last-user'); emit(); return; }
  await offlinePut('last-user', { id, email });
  const snapshot = await offlineGet(userSnapshotKey(id));
  profile = snapshot?.profile || null;
  details = snapshot?.details || null;
  if (id) {
    try {
      let { data, error } = await sb.from('profiles').select('id,username,avatar_at').eq('id', id).maybeSingle();
      if (error && !cloudOfflineError(error)) ({ data, error } = await sb.from('profiles').select('id,username').eq('id', id).maybeSingle());   // pictures not set up yet
      if (!error && data) profile = data;
    } catch (error) { if (!cloudOfflineError(error)) throw error; }
    await loadRanks();
    // New account: the username typed on the sign-up form travels in the sign-in link's metadata.
    const wanted = session.user.user_metadata?.username;
    if (!profile && wanted) { try { await saveUsername(wanted, true); } catch (e) { console.warn('Username not saved yet:', e.message); } }
    if (profile) await loadDetails();
    if (profile) sb.rpc('touch_seen').then(() => {}, () => {});   // for the active-members count
    await cacheUserSnapshot();
  }
  emit();
}
async function cacheUserSnapshot() {
  if (userId) await offlinePut(userSnapshotKey(userId), { profile, details, email });
}
async function loadDetails() {
  try {
    const { data, error } = await sb.from('profile_details').select('full_name,level,plan').eq('id', userId).maybeSingle();
    if (!error) details = data;
    else if (!cloudOfflineError(error)) throw error;
  } catch (error) { if (!cloudOfflineError(error)) throw error; }
  await cacheUserSnapshot();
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
function cloudOfflineError(error) {
  const message = error?.message || String(error);
  const offline = cloudOffline() || error?.status === 0 || /failed to fetch|networkerror|network request failed|could not reach the cloud|cloud is not reachable|load failed|timeout/i.test(message);
  if (offline && typeof navigator !== 'undefined' && navigator.onLine && !unreachable) {
    unreachable = true;
    setTimeout(emit, 0);
  }
  return offline;
}
async function cachedResult(key, fetchOnline, empty) {
  if (status === 'offline' || (typeof navigator !== 'undefined' && !navigator.onLine)) return await offlineGet(key) ?? empty;
  try {
    const result = await fetchOnline();
    await offlinePut(key, result);
    if (unreachable) { unreachable = false; emit(); }
    return result;
  } catch (error) {
    if (!cloudOfflineError(error)) throw error;
    return await offlineGet(key) ?? empty;
  }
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
export const cleanUsername = n => String(n || '').trim().toLowerCase().replace(/^@/, '');
export async function usernameFree(name) {
  const { data, error } = await need().from('profiles').select('id').eq('username', name).maybeSingle();
  fail(error);
  return !data;
}
// signup = { username } when creating an account; omit it to sign in to an existing one.
export async function sendCode(addr, signup = null) {
  addr = addr.trim();
  if (!/^\S+@\S+\.\S+$/.test(addr)) throw new Error('Enter a valid email address.');
  const options = {
    emailRedirectTo: Capacitor.isNativePlatform()
      ? 'com.tonnydev.electricalworkbench://auth-callback'
      : location.origin + location.pathname,
  };
  if (signup) {
    const name = cleanUsername(signup.username);
    if (!USERNAME_RE.test(name)) throw new Error('Username: 3 to 20 letters, numbers or underscores.');
    if (!(await usernameFree(name))) throw new Error('That username is taken.');
    options.data = { username: name };
  }
  const { error } = await need().auth.signInWithOtp({ email: addr, options });
  fail(error);
}
export async function verifyCode(addr, token) {
  const { error } = await need().auth.verifyOtp({ email: addr.trim(), token: token.trim(), type: 'email' });
  fail(error);
}
export async function completeAuthCallback(callbackUrl) {
  await initCloud();
  const callback = new URL(callbackUrl);
  if (callback.protocol !== 'com.tonnydev.electricalworkbench:' || callback.hostname !== 'auth-callback') {
    throw new Error('This sign-in link is not for Electrical Workbench.');
  }
  const params = new URLSearchParams(callback.hash.slice(1));
  const accessToken = callback.searchParams.get('access_token') || params.get('access_token');
  const refreshToken = callback.searchParams.get('refresh_token') || params.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await need().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    fail(error);
    return;
  }
  const code = callback.searchParams.get('code');
  if (code) {
    const { error } = await need().auth.exchangeCodeForSession(code);
    fail(error);
    return;
  }
  const tokenHash = callback.searchParams.get('token_hash');
  const type = callback.searchParams.get('type');
  if (tokenHash && type) {
    const { error } = await need().auth.verifyOtp({ token_hash: tokenHash, type });
    fail(error);
    return;
  }
  const description = callback.searchParams.get('error_description') || params.get('error_description');
  throw new Error(description || 'The sign-in link is expired or incomplete. Request a new link.');
}
export async function signOut() { await need().auth.signOut(); }

export async function saveUsername(name, quiet = false) {
  name = cleanUsername(name);
  if (!USERNAME_RE.test(name)) throw new Error('Use 3 to 20 letters, numbers or underscores.');
  const s = need();
  const { error } = profile
    ? await s.from('profiles').update({ username: name }).eq('id', userId)
    : await s.from('profiles').insert({ id: userId, username: name });
  if (error?.code === '23505') throw new Error('That username is taken.');
  fail(error);
  profile = { id: userId, username: name };
  await cacheUserSnapshot();
  if (!quiet) emit();
}

// Name is shared on community posts; level stays private. The plan is set by the server.
export async function saveDetails({ name, level }) {
  name = String(name || '').trim().slice(0, 60);
  if (!LEVELS.some(([v]) => v === level)) throw new Error('Pick a level.');
  if (!profile) throw new Error('Pick a username first.');
  const row = { id: userId, full_name: name, level };
  const { error } = details
    ? await need().from('profile_details').update({ full_name: name, level }).eq('id', userId)
    : await need().from('profile_details').insert(row);
  fail(error);
  const { error: publicNameError } = await need().from('community_names').upsert({ id: userId, full_name: name });
  fail(publicNameError);
  details = { ...(details || { plan: 'free' }), full_name: name, level };
  await cacheUserSnapshot();
  emit();
}

// ---------- my builds ----------
export async function uploadBuild(save) {
  const s = need();
  if (!validBuild(save.data)) throw new Error('This save looks damaged and cannot be uploaded.');
  const name = save.name.slice(0, 80);
  let row = null;
  if (save.cloudId) {
    const { data, error } = await s.from('builds').update({ name, data: save.data }).eq('id', save.cloudId).select('id,visibility,hidden');
    fail(error);
    if (data.length) row = data[0];             // otherwise the cloud copy was deleted elsewhere: upload anew
  }
  if (!row) {
    const { data, error } = await s.from('builds').insert({ name, data: save.data }).select('id,visibility,hidden').single();
    fail(error);
    row = data;
  }
  // The picture is a bonus: if it fails (or pictures are not set up yet) the build itself is still uploaded.
  let thumbSent = !!save.thumbSent && row.id === save.cloudId;
  if (save.thumb && !thumbSent) {
    try { await setBuildImage(row.id, await dataUrlToBlob(save.thumb)); thumbSent = true; } catch (e) { console.warn('Picture not uploaded:', e.message); }
  }
  return { ...row, thumbSent };
}
async function setBuildImage(id, blob) {
  const s = need(), path = `${userId}/${id}.webp`;
  let r = await s.storage.from('build-images').upload(path, blob, { upsert: true, contentType: blob.type, cacheControl: '3600' });
  fail(r.error);
  r = await s.from('builds').update({ image_at: new Date().toISOString() }).eq('id', id);
  fail(r.error);
}
export async function setVisibility(id, visibility) {
  const { data, error } = await need().from('builds').update({ visibility }).eq('id', id).select('id,visibility,hidden').single();
  fail(error);
  return data;
}
export async function deleteBuild(id) {
  try { await need().storage.from('build-images').remove([`${userId}/${id}.webp`]); } catch { /* no picture, or pictures not set up */ }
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
  return cachedResult(`shared:${userId}`, async () => {
    const run = cols => need().from('build_shares').select(cols).eq('user_id', userId).order('created_at', { ascending: false });
    const { data, error } = await firstWorking(run, [
      'created_at, builds(id,name,owner,data,image_at,profiles!builds_owner_fkey(username,avatar_at))',
      'created_at, builds(id,name,owner,data,profiles!builds_owner_fkey(username))',
      'created_at, builds(id,name,owner,image_at,profiles!builds_owner_fkey(username,avatar_at))',
      'created_at, builds(id,name,profiles!builds_owner_fkey(username))',
    ]);
    fail(error);
    const items = data.filter(r => r.builds).map(r => ({
      id: r.builds.id, name: r.builds.name, author: r.builds.profiles?.username || '?',
      avatar: avatarUrl(r.builds.owner, r.builds.profiles?.avatar_at), image: buildImageUrl(r.builds.owner, r.builds.id, r.builds.image_at),
      data: validBuild(r.builds.data) ? r.builds.data : null,
    }));
    await Promise.all(items.filter(b => b.data).map(b => offlinePut(`build:${userId}:${b.id}`, { name: b.name, data: b.data, author: b.author })));
    return items;
  }, []);
}
export async function listSent() {
  return cachedResult(`sent:${userId}`, async () => {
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
  }, []);
}
export async function fetchBuild(id) {
  return cachedResult(`build:${userId}:${id}`, async () => {
    const { data, error } = await need().from('builds').select('name,data,profiles!builds_owner_fkey(username)').eq('id', id).single();
    fail(error);
    if (!validBuild(data.data)) throw new Error('This build looks damaged.');
    return { name: data.name, data: data.data, author: data.profiles?.username };
  }, null).then(result => {
    if (!result) throw new Error('This build is not saved for offline use yet. Open it while online first.');
    return result;
  });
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

// ---------- profile photo ----------
export async function uploadAvatar(file) {
  if (!userId || !profile) throw new Error('Pick a username first.');
  const blob = await avatarBlob(file), s = need();
  let r = await s.storage.from('avatars').upload(`${userId}/avatar.webp`, blob, { upsert: true, contentType: blob.type, cacheControl: '3600' });
  fail(r.error);
  const at = new Date().toISOString();
  r = await s.from('profiles').update({ avatar_at: at }).eq('id', userId);
  fail(r.error);
  profile = { ...profile, avatar_at: at };
  await cacheUserSnapshot();
  emit();
}
export async function removeAvatar() {
  if (!userId || !profile) return;
  const s = need();
  try { await s.storage.from('avatars').remove([`${userId}/avatar.webp`]); } catch { /* already gone */ }
  const { error } = await s.from('profiles').update({ avatar_at: null }).eq('id', userId);
  fail(error);
  profile = { ...profile, avatar_at: null };
  await cacheUserSnapshot();
  emit();
}

// ---------- likes and views ----------
// Run supabase/community_engagement.sql once. Until then the lists below still work, without likes and views.
const likeTable = kind => kind === 'build' ? ['build_likes', 'build_id'] : ['community_likes', 'message_id'];
async function likedIds(kind, ids) {
  if (!userId || !ids.length) return new Set();
  const [table, col] = likeTable(kind);
  const { data } = await need().from(table).select(col).eq('user_id', userId).in(col, ids);
  return new Set((data || []).map(r => r[col]));
}
export async function setLike(kind, id, on) {
  const client = need();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) {
    if (cloudOfflineError(authError)) throw new Error('Likes need an internet connection. This post remains saved for offline viewing.');
    throw new Error('Could not verify your Supabase sign-in. Sign out and sign in again.');
  }
  if (!user) throw new Error('Your Supabase session has expired. Sign in again to like posts.');
  const [table, col] = likeTable(kind);
  const q = client.from(table);
  const { error } = on ? await q.insert({ [col]: id, user_id: user.id }) : await q.delete().eq(col, id).eq('user_id', user.id);
  if (error && error.code !== '23505') {
    if (/row-level security|permission denied/i.test(error.message || '')) {
      throw new Error('Supabase rejected this like because of row-level security. Confirm that you are signed in and that the community_engagement.sql insert policy is installed.');
    }
    if (cloudOfflineError(error)) throw new Error('Likes need an internet connection. This post remains saved for offline viewing.');
    fail(error);                                           // 23505: already liked, nothing to do
  }
}
// Each post counts once per device, and never your own.
export async function recordViews(kind, ids) {
  if (!sb || cloudOffline() || !ids.length) return;
  const key = `wb-views-${kind}-${userId || 'guest'}`;   // remembered per account
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* ignore */ }
  const fresh = ids.map(String).filter(id => !seen.includes(id));
  if (!fresh.length) return;
  try {
    const { error } = await sb.rpc('bump_views', { kind, ids: fresh });
    if (error) { console.warn('Could not record post views:', error.message); return; }
    try { localStorage.setItem(key, JSON.stringify(seen.concat(fresh).slice(-500))); } catch { /* ignore */ }
  } catch (e) { console.warn('Could not record post views:', e); }
}
// Tries the richest select first and falls back to simpler ones, so the app keeps working before each SQL file is run.
async function firstWorking(run, selects) {
  let last;
  for (const cols of selects) { const r = await run(cols); if (!r.error) return r; last = r; }
  return last;
}
const likeCount = row => Array.isArray(row.likes) ? (row.likes[0]?.count ?? 0) : null;   // null: likes are not set up yet
async function communityNames(ids) {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  await loadRanks();
  const { data, error } = await need().from('community_names').select('id,full_name').in('id', unique);
  if (error?.code === '42P01' || error?.code === 'PGRST205') {
    console.warn('Community names are not set up yet. Run supabase/profile_details.sql.');
    return new Map();
  }
  fail(error);
  return new Map((data || []).map(row => [row.id, row.full_name]));
}

export async function listCommunity(page) {
  return cachedResult(feedCacheKey('builds', page), async () => {
    const from = page * PAGE;
    const run = cols => need().from('builds').select(cols).eq('visibility', 'public').eq('hidden', false)
      .order('published_at', { ascending: false }).range(from, from + PAGE);          // one extra row tells us whether another page exists
    const who = a => `profiles!builds_owner_fkey(${a})`, likes = 'likes:build_likes(count)';
    const { data, error } = await firstWorking(run, [
      `id,name,owner,data,published_at,image_at,views,${likes},${who('username,avatar_at')}`,
      `id,name,owner,data,published_at,views,${likes},${who('username')}`,
      `id,name,owner,data,published_at,${who('username')}`,
    ]);
    fail(error);
    const rows = data.slice(0, PAGE), liked = await likedIds('build', rows.map(b => b.id)).catch(() => new Set());
    const names = await communityNames(rows.map(b => b.owner));
    const items = rows.map(b => ({
      id: b.id, name: b.name, author: b.profiles?.username || '?', mine: b.owner === userId,
      authorName: names.get(b.owner) || (b.owner === userId ? details?.full_name : '') || b.profiles?.username || '?',
      avatar: avatarUrl(b.owner, b.profiles?.avatar_at), image: buildImageUrl(b.owner, b.id, b.image_at),
      date: b.published_at, views: b.views ?? 0, likes: likeCount(b) ?? 0, liked: liked.has(b.id),
      data: validBuild(b.data) ? b.data : null,
    }));
    await Promise.all(items.filter(b => b.data).map(b => offlinePut(`build:${userId}:${b.id}`, { name: b.name, data: b.data, author: b.author })));
    return { items, more: data.length > PAGE };
  }, { items: [], more: false });
}
export async function listCommunityMessages(page = 0) {
  return cachedResult(feedCacheKey('messages', page), async () => {
    const from = page * PAGE;
    const run = cols => need().from('community_messages').select(cols)
      .order('created_at', { ascending: false }).range(from, from + PAGE);
    const who = a => `profiles!community_messages_owner_fkey(${a})`, likes = 'likes:community_likes(count)';
    const { data, error } = await firstWorking(run, [
      `id,message,created_at,owner,views,${likes},${who('username,avatar_at')}`,
      `id,message,created_at,owner,views,${likes},${who('username')}`,
      `id,message,created_at,owner,${who('username')}`,
    ]);
    fail(error);
    const rows = data.slice(0, PAGE), liked = await likedIds('message', rows.map(m => m.id)).catch(() => new Set());
    const names = await communityNames(rows.map(m => m.owner));
    return { items: rows.map(m => ({
      id: m.id, message: m.message, date: m.created_at, author: m.profiles?.username || '?', mine: m.owner === userId,
      authorName: names.get(m.owner) || (m.owner === userId ? details?.full_name : '') || m.profiles?.username || '?',
      avatar: avatarUrl(m.owner, m.profiles?.avatar_at),
      views: m.views ?? 0, likes: likeCount(m) ?? 0, liked: liked.has(m.id),
    })), more: data.length > PAGE };
  }, { items: [], more: false });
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

// ---------- ranks ----------
let ranks = null;   // username -> points
export async function loadRanks() {
  try {
    const { data, error } = await need().from('ranks').select('points,profiles(username)');
    if (!error) ranks = new Map(data.map(r => [r.profiles?.username, r.points]));
  } catch (e) { console.warn('Ranks not loaded:', e); }
}
export const pointsOf = name => ranks ? ranks.get(name) ?? 10 : null;
export const tag = name => pointsOf(name) === null ? '@' + name : `@${name} (${pointsOf(name)})`;
export async function submitBuild(build) {
  const { data, error } = await need().functions.invoke('score', { body: build });
  if (error) throw error;
  await loadRanks();
  return data;
}

export async function listMembers() {
  await initCloud();
  const { data, error } = await need().rpc('members');
  if (error) throw new Error(error.message);
  return data.map(m => ({ username: m.username, name: m.full_name, avatar: avatarUrl(m.id, m.avatar_at), points: m.points, active: m.active }));
}
