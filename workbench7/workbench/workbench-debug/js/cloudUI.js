// Home-screen pieces for the cloud: account bar, per-save cloud actions, Shared with me, Community.
// All text from other users goes in with textContent, never innerHTML.
import { pointsOf, tag } from './cloud.js';
import { getScore } from './score.js';
import {
  addShare, cloudConfigured, cloudOffline, cloudState, cloudUser, deleteBuild, fetchBuild, listCommunity, listCommunityMessages, recordViews, setLike, uploadAvatar, removeAvatar, postCommunityMessage, deleteCommunityMessage, listMine, listSent, listShared,
  listShares, removeShare, reportBuild, saveUsername, saveDetails, sendCode, setVisibility, signOut, uploadBuild, verifyCode, LEVELS, PLANS,
} from './cloud.js';
import { newId, readSaves, writeSaves } from './projects.js';
import { el } from './ui.js';

const div = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent?.appendChild(d); return d; };
const btn = (text, parent, fn, cls = 'save-act') => { const b = el('button', text, parent, fn); b.type = 'button'; b.className = cls; return b; };
function field(parent, type, placeholder, extra = {}) {
  const i = document.createElement('input');
  Object.assign(i, { type, placeholder, className: 'cloud-input', autocomplete: 'off', autocapitalize: 'off', spellcheck: false }, extra);
  parent.appendChild(i);
  return i;
}
const say = (msg, text, ok = false) => { msg.textContent = text; msg.className = 'cloud-msg' + (ok ? ' ok' : text ? ' err' : ''); };
// Run an async action: disable the button, show any error in msg.
async function run(b, msg, fn) {
  b.disabled = true; say(msg, '');
  try { await fn(); } catch (e) { say(msg, e.message || 'Something went wrong.'); }
  finally { b.disabled = false; }
}
const ready = () => cloudConfigured && cloudState() === 'ready';
const signedIn = () => { const u = cloudUser(); return !!(u && u.username); };

// ---------- account: sign in / create account, profile, plan ----------
// A labelled form field (label on top, optional hint underneath).
function labelled(parent, text, control, hint) {
  const l = document.createElement('label'); l.className = 'fld';
  const t = document.createElement('span'); t.textContent = text; l.appendChild(t);
  l.appendChild(control);
  if (hint) { const h = document.createElement('small'); h.textContent = hint; l.appendChild(h); }
  parent.appendChild(l);
  return control;
}
function levelSelect(value) {
  const sel = document.createElement('select'); sel.className = 'cloud-input';
  LEVELS.forEach(([v, label]) => { const o = document.createElement('option'); o.value = v; o.textContent = label; sel.appendChild(o); });
  sel.value = value;
  return sel;
}

export function accountBar(parent, rerender) {
  if (!cloudConfigured) return;
  const box = div('acct', parent);
  const note = t => { const p = document.createElement('p'); p.className = 'acct-text'; p.textContent = t; box.appendChild(p); };

  const u = cloudUser();
  if (cloudOffline()) {
    note(u ? 'Offline mode: showing the profile saved on this device. Profile changes need an internet connection.' : 'You are offline. Sign in once while online to save this profile on this device.');
    if (u) { profileCard(box, u, rerender, true); planCard(box, u); }
    return;
  }
  if (cloudState() === 'loading') return note('Connecting to the cloud…');
  if (cloudState() === 'offline') return note('Cloud is offline. Your saves still work on this device.');

  if (u && !u.username) return usernameCard(box, u, rerender);
  if (u) { profileCard(box, u, rerender); planCard(box, u); return; }
  authCard(box);
}

// signed in but no username yet (older accounts, or the sign-up link was opened on another device)
function usernameCard(box, u, rerender) {
  const card = div('auth-card', box), msg = div('cloud-msg', card);
  const p = document.createElement('p'); p.className = 'acct-text'; p.textContent = 'One more step. Choose a username. It is shown on your community posts and shared builds, never your email.'; card.insertBefore(p, msg);
  const name = labelled(card, 'Username', field(card, 'text', 'e.g. circuit_fan', { maxLength: 20 }), '3 to 20 letters, numbers or underscores.');
  const go = btn('Save username', card, () => run(go, msg, async () => { await saveUsername(name.value); rerender(); }), 'home-btn small');
  btn('Sign out', card, () => signOut());
  card.appendChild(msg);
}

// signed out: Sign in (email) or Create account (username + email)
function authCard(box) {
  const card = div('auth-card', box);
  let mode = 'signin';
  const draw = () => {
    card.replaceChildren();
    const tabs = div('auth-tabs', card);
    [['signin', 'Sign in'], ['signup', 'Create account']].forEach(([m, label]) => {
      const b = btn(label, tabs, () => { mode = m; draw(); }, 'auth-tab' + (mode === m ? ' on' : ''));
      b.setAttribute('aria-pressed', String(mode === m));
    });
    const msg = div('cloud-msg', card);
    const intro = document.createElement('p'); intro.className = 'acct-text';
    intro.textContent = mode === 'signup'
      ? 'Pick a username (shown in the community and on shared builds) and enter your email. We email you a sign-in link, no password needed.'
      : 'Enter your email and we will send you a sign-in link.';
    card.insertBefore(intro, msg);
    const user = mode === 'signup' ? labelled(card, 'Username', field(card, 'text', 'e.g. circuit_fan', { maxLength: 20 }), 'This is what other people see. Your email stays private.') : null;
    const mail = labelled(card, 'Email', field(card, 'email', 'you@example.com', { inputMode: 'email', autocomplete: 'email' }));
    const go = btn(mode === 'signup' ? 'Create account' : 'Email me a link', card, () => run(go, msg, async () => {
      await sendCode(mail.value, user ? { username: user.value } : null); askCode(mail.value);
    }), 'home-btn small');
    card.appendChild(msg);
  };
  const askCode = addr => {
    card.replaceChildren();
    const msg = div('cloud-msg', card);
    const p = document.createElement('p'); p.className = 'acct-text'; p.textContent = `We emailed ${addr}. Tap the link in it, or type the code if the email shows one.`; card.insertBefore(p, msg);
    const code = labelled(card, 'Code', field(card, 'text', 'code', { inputMode: 'numeric', maxLength: 10 }));
    const go = btn('Verify', card, () => run(go, msg, async () => { await verifyCode(addr, code.value); }), 'home-btn small');
    btn('Use another email', card, draw);
    card.appendChild(msg);
  };
  draw();
}

// A round picture of the person, or their initial when they have no photo.
export function avatarEl(url, name, cls) {
  if (url) {
    const img = document.createElement('img'); img.className = cls; img.alt = ''; img.src = url; img.loading = 'lazy'; img.decoding = 'async';
    img.onerror = () => { const f = avatarEl(null, name, cls); img.replaceWith(f); };
    return img;
  }
  const sp = document.createElement('span'); sp.className = cls; sp.textContent = (name || '?')[0].toUpperCase();
  return sp;
}

function profileCard(box, u, rerender, offline = false) {
  const card = div('profile-card', box);
  const head = div('profile-head', card);
  head.appendChild(avatarEl(u.avatar, u.name || u.username, 'profile-avatar'));
  const id = div('profile-id', head);
  const b = document.createElement('b'); b.textContent = u.name || tag(u.username); id.appendChild(b);
  const sub = document.createElement('span'); sub.textContent = u.name ? tag(u.username) : 'Add your name below'; id.appendChild(sub);
  const photo = div('photo-actions', id), photoMsg = div('cloud-msg', card);
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.hidden = true; photo.appendChild(pick);
  const change = btn(u.avatar ? 'Change photo' : 'Add photo', photo, () => pick.click(), 'photo-btn');
  pick.onchange = () => { const f = pick.files[0]; pick.value = ''; if (f) run(change, photoMsg, async () => { await uploadAvatar(f); }); };
  if (u.avatar) { const rm = btn('Remove', photo, () => run(rm, photoMsg, async () => { await removeAvatar(); }), 'photo-btn'); }

  card.appendChild(photoMsg);
  const form = document.createElement('div'); form.style.display = 'block'; card.appendChild(form);
  const msg = div('cloud-msg', card);
  const name = labelled(form, 'Name', field(form, 'text', 'Your name', { maxLength: 60, value: u.name, autocomplete: 'name', autocapitalize: 'words' }), 'Shown in bold beside your username on public builds and posts.');
  labelled(form, 'Username', field(form, 'text', '', { value: tag(u.username), readOnly: true }), 'Shown in the community and on builds you share.');
  labelled(form, 'Email', field(form, 'email', '', { value: u.email || '', readOnly: true }), 'Private. Used only to sign you in.');
  const local = getScore(), points = pointsOf(u.username) ?? local.points, rank = document.createElement('input');
  rank.readOnly = true; rank.value = `${points >= 300 ? 'Master' : points >= 100 ? 'Intermediate' : 'Beginner'} (${points})`;
  labelled(form, 'Level and rank points', rank);
  const save = btn('Save profile', form, () => run(save, msg, async () => { await saveDetails({ name: name.value, level: u.level }); say(msg, 'Profile saved.', true); }), 'home-btn small');
  const act = div('profile-actions', card);
  const out = btn('Sign out', act, () => signOut());
  if (offline) {
    form.querySelectorAll('input, select, button').forEach(control => { control.disabled = true; });
    pick.disabled = true; change.disabled = true; out.disabled = true;
    photo.querySelectorAll('button').forEach(control => { control.disabled = true; });
  }
}

function planCard(box, u) {
  const plan = PLANS[u.plan] || PLANS.free;
  const card = div('plan-card', box);
  const h = document.createElement('h3'); h.textContent = 'Your plan'; card.appendChild(h);
  const row = div('plan-row', card);
  const n = document.createElement('span'); n.className = 'plan-name'; n.textContent = plan.name; row.appendChild(n);
  const badge = document.createElement('span'); badge.className = 'plan-badge'; badge.textContent = 'Current plan'; row.appendChild(badge);
  const ul = document.createElement('ul'); ul.className = 'plan-list';
  plan.perks.forEach(t => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
  card.appendChild(ul);
  const soon = document.createElement('p'); soon.className = 'plan-soon'; soon.textContent = 'The Free plan is the only plan for now. More plans may come later.'; card.appendChild(soon);
}

// ---------- cloud actions under each local save ----------
export function attachCloud(saves, items, rerender) {
  if (!ready() || !signedIn()) return;
  const draw = [];
  items.forEach(({ save, item }) => {
    const row = div('cloud-row', item), panel = div('share-panel hidden', item), msg = div('cloud-msg', item);
    const paint = () => {
      row.replaceChildren();
      const chip = document.createElement('span'); chip.className = 'chip';
      chip.textContent = !save.cloudId ? 'Local only' : save.cloudHidden ? 'Hidden by moderation' : save.cloudVis === 'public' ? '☁ Public' : '☁ Private';
      row.appendChild(chip);
      const store = v => { Object.assign(save, v); writeSaves(saves); paint(); };

      if (!save.cloudId) {
        const up = btn('Upload', row, () => run(up, msg, async () => {
          const r = await uploadBuild(save); store({ cloudId: r.id, cloudVis: r.visibility, cloudHidden: r.hidden, thumbSent: r.thumbSent }); say(msg, 'Uploaded as private.', true);
        }));
        return;
      }
      const upd = btn('Update cloud', row, () => run(upd, msg, async () => {
        const r = await uploadBuild(save); store({ cloudId: r.id, cloudVis: r.visibility, cloudHidden: r.hidden, thumbSent: r.thumbSent }); say(msg, 'Cloud copy updated.', true);
      }));
      const pub = save.cloudVis === 'public';
      const vis = btn(pub ? 'Unpublish' : 'Publish', row, () => run(vis, msg, async () => {
        if (!pub && !confirm('Anyone can see and copy this build, and your username is shown. Publish it?')) return;
        const r = await setVisibility(save.cloudId, pub ? 'private' : 'public'); store({ cloudVis: r.visibility, cloudHidden: r.hidden });
      }));
      btn('Share…', row, () => { panel.classList.toggle('hidden'); if (!panel.classList.contains('hidden')) sharePanel(panel, save.cloudId, msg); });
      const del = btn('Delete from cloud', row, () => run(del, msg, async () => {
        if (!confirm('Delete the cloud copy? Your copy on this device stays.')) return;
        await deleteBuild(save.cloudId); store({ cloudId: undefined, cloudVis: undefined, cloudHidden: undefined, thumbSent: undefined }); panel.classList.add('hidden');
      }));
    };
    draw.push(paint); paint();
  });

  // Reconcile with the server: pick up visibility changes and cloud copies deleted elsewhere.
  if (!saves.some(s => s.cloudId)) return;
  listMine().then(mine => {
    let changed = false;
    saves.forEach(s => {
      if (!s.cloudId) return;
      const m = mine.find(b => b.id === s.cloudId);
      const next = m ? { cloudVis: m.visibility, cloudHidden: m.hidden } : { cloudId: undefined, cloudVis: undefined, cloudHidden: undefined, thumbSent: undefined };
      if (Object.keys(next).some(k => s[k] !== next[k])) { Object.assign(s, next); changed = true; }
    });
    if (changed) { writeSaves(saves); draw.forEach(f => f()); }
  }).catch(() => {});
}

function sharePanel(panel, buildId, msg) {
  panel.replaceChildren();
  const form = div('share-form', panel), list = div('share-list', panel);
  const name = field(form, 'text', 'username to share with', { maxLength: 21 });
  const add = btn('Add', form, () => run(add, msg, async () => { await addShare(buildId, name.value); name.value = ''; await refresh(); }));
  const refresh = async () => {
    const rows = await listShares(buildId);
    list.replaceChildren();
    if (!rows.length) { const p = document.createElement('span'); p.className = 'acct-text'; p.textContent = 'Not shared with anyone yet.'; list.appendChild(p); }
    rows.forEach(r => {
      const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = tag(r.username) + ' ';
      const x = btn('✕', chip, () => run(x, msg, async () => { await removeShare(buildId, r.userId); await refresh(); }), 'chip-x');
      x.setAttribute('aria-label', 'Stop sharing with ' + r.username);
      list.appendChild(chip);
    });
  };
  refresh().catch(e => say(msg, e.message));
}

// ---------- caption under each community post: publisher, date, views and likes ----------
const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
function caption(post, p, kind, msg) {
  const cap = div('post-caption', post);
  cap.appendChild(avatarEl(p.avatar, p.author, 'avatar-sm'));
  const author = div('post-author', cap);
  const name = document.createElement('strong'); name.className = 'post-name'; name.textContent = p.authorName || p.author; author.appendChild(name);
  const by = document.createElement('span'); by.className = 'post-by'; by.textContent = tag(p.author); author.appendChild(by);
  const date = fmtDate(p.date);
  if (date) { const d = document.createElement('span'); d.className = 'post-date'; d.textContent = date; cap.appendChild(d); }
  const v = document.createElement('span'); v.className = 'post-views'; v.textContent = '👁 ' + (p.views ?? 0); v.title = 'Views'; cap.appendChild(v);
  let liked = !!p.liked, count = p.likes ?? 0;
  const like = document.createElement('button'); like.className = 'post-like'; cap.appendChild(like);
  const paint = () => {
    like.textContent = (liked ? '♥ ' : '♡ ') + count;
    like.classList.toggle('on', liked);
    like.setAttribute('aria-pressed', String(liked));
    like.setAttribute('aria-label', liked ? 'Unlike this post' : 'Like this post');
    like.title = liked ? 'Unlike' : 'Like';
  };
  paint();
  like.onclick = async () => {
    if (cloudOffline()) return say(msg, 'Likes need an internet connection. This post is saved for offline viewing.');
    if (!signedIn()) return say(msg, 'Sign in to like posts.');
    liked = !liked; count += liked ? 1 : -1; paint(); like.disabled = true;           // update the screen at once, undo if it fails
    try { await setLike(kind, p.id, liked); }
    catch (e) { liked = !liked; count += liked ? 1 : -1; paint(); say(msg, e.message); }
    like.disabled = false;
  };
}

// ---------- Shared with me and Community ----------
// open(data) loads a build onto the board; rerender() redraws the home screen.
function remoteRow(list, b, { open, rerender, msg, canReport, showWho = true }) {
  const pic = b.image ? document.createElement('img') : null;
  if (pic) { pic.className = 'post-image'; pic.alt = ''; pic.loading = 'lazy'; pic.decoding = 'async'; pic.src = b.image; pic.onerror = () => pic.remove(); list.appendChild(pic); }
  const row = div('save-row', list);
  const counted = () => { if (!b.mine && b.views !== null && b.views !== undefined) recordViews('build', [b.id]); };
  // In the community feed a view counts as soon as the post is on screen
  if (!showWho && typeof IntersectionObserver !== 'undefined') {
    const seen = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { seen.disconnect(); counted(); } }, { threshold: 0.6 });
    seen.observe(row);
  }
  const load = btn(b.name, row, () => run(load, msg, async () => { const r = await fetchBuild(b.id); counted(); open(r.data); }), 'save-load');
  if (pic) pic.onclick = () => load.click();
  if (showWho) { const who = document.createElement('span'); who.className = 'who'; who.textContent = tag(b.author); row.appendChild(who); }
  const copy = btn('Save a copy', row, () => run(copy, msg, async () => {
    const r = await fetchBuild(b.id); counted();
    const saves = readSaves();
    saves.unshift({ id: newId(), name: `${r.name} (by @${b.author})`.slice(0, 80), data: r.data });
    writeSaves(saves); rerender();
  }));
  if (b.mine && !cloudOffline()) {
    const del = btn('Delete', row, () => run(del, msg, async () => {
      if (!confirm('Delete this build from the cloud? It disappears from the community for everyone. Your copy on this device stays.')) return;
      await deleteBuild(b.id); rerender();
    }));
  }
  if (canReport && !b.mine && !cloudOffline()) {
    const rep = btn('Report', row, () => run(rep, msg, async () => {
      if (!signedIn()) throw new Error('Sign in to report a build.');
      const reason = prompt('What is wrong with this build? (spam, offensive, broken…)');
      if (reason === null) return;
      await reportBuild(b.id, reason); say(msg, 'Thanks, your report was sent.', true);
    }));
  }
}

function heading(parent, text) { const h = document.createElement('h2'); h.textContent = text; parent.appendChild(h); }

export function sharedSection(parent, open, rerender) {
  if ((!ready() && !cloudOffline()) || !signedIn()) return;
  heading(parent, 'Received');
  const list = div('saves', parent), msg = div('cloud-msg', parent);
  const info = t => { const p = document.createElement('p'); p.className = 'home-empty'; p.textContent = t; list.replaceChildren(p); };
  info('Loading…');
  listShared().then(items => {
    if (!items.length) return info(cloudOffline()
      ? 'No received builds are saved on this device yet. Connect once to download them for offline viewing.'
      : 'Nothing has been shared with you yet.');
    list.replaceChildren();
    items.forEach(b => remoteRow(list, b, { open, rerender, msg, canReport: true }));
  }).catch(e => info(e.message));
}

export function communitySection(parent, open, rerender, withHeading = true) {
  if (!cloudConfigured) return;
  if (withHeading) heading(parent, 'Community');
  const list = div('saves', parent), msg = div('cloud-msg', parent), more = div('home-actions', parent);
  const info = t => { const p = document.createElement('p'); p.className = 'home-empty'; p.textContent = t; list.replaceChildren(p); };
  if (cloudState() === 'loading' && !cloudOffline()) return info('Loading…');
  if (cloudState() !== 'ready' && !cloudOffline()) return info('The community needs an internet connection.');
  if (signedIn() && !cloudOffline()) {
    const composer = div('community-composer', parent);
    const input = document.createElement('textarea'); input.className = 'cloud-input'; input.placeholder = 'Share an update, ask a question or describe a project…'; input.maxLength = 500; input.rows = 3; composer.appendChild(input);
    const send = btn('Post message', composer, () => run(send, msg, async () => { await postCommunityMessage(input.value); input.value = ''; await load(true); say(msg, 'Your message was posted.', true); }), 'home-btn small');
    const hint = document.createElement('p'); hint.className = 'acct-text'; hint.textContent = 'You can also publish a complete project from My bench.'; composer.appendChild(hint);
  } else {
    const prompt = div('community-signin', parent);
    const p = document.createElement('p'); p.className = 'home-empty'; p.textContent = cloudOffline()
      ? 'Offline mode: showing community posts saved on this device. Posting and liking need an internet connection.'
      : 'You are not signed in. Sign in now to post a message or publish a project.';
    prompt.appendChild(p);
    if (!cloudOffline()) btn('Sign in now', prompt, () => { document.querySelector('[data-page=account]')?.click(); }, 'home-btn small');
  }
  let page = 0, messagePage = 0;
  const load = async (reset = false) => {
    if (reset) { page = 0; messagePage = 0; }
    const [projects, messages] = await Promise.all([listCommunity(page), listCommunityMessages(messagePage)]);
    if (page === 0 && messagePage === 0) list.replaceChildren();
    if (!projects.items.length && !messages.items.length && page === 0 && messagePage === 0) info(cloudOffline()
      ? 'No saved community posts yet. Connect to the internet once to download the current posts.'
      : 'No community messages or projects so far. Click to add a message, or publish a project from My bench.');
    messages.items.forEach(m => {
      const post = div('post', list), row = div('save-row community-message', post);
      const body = document.createElement('p'); body.className = 'community-message-text'; body.textContent = m.message; row.appendChild(body);
      if (m.mine) { const del = btn('Delete', row, () => run(del, msg, async () => { await deleteCommunityMessage(m.id); await load(true); })); }
      caption(post, m, 'message', msg);
    });
    recordViews('message', messages.items.filter(m => !m.mine && m.views !== null).map(m => m.id));
    projects.items.forEach(b => {
      const post = div('post', list);
      remoteRow(post, b, { open, rerender, msg, canReport: true, showWho: false });
      caption(post, b, 'build', msg);
    });
    more.replaceChildren();
    if (messages.more) btn('More messages', more, () => run(more.querySelector('button'), msg, async () => { messagePage++; await load(); }), 'home-btn small');
    if (projects.more) btn('More projects', more, () => run(more.querySelectorAll('button')[more.querySelectorAll('button').length - 1], msg, async () => { page++; await load(); }), 'home-btn small');
  };
  load().catch(e => info(e.message));
}

export function sentSection(parent, open) {
  if ((!ready() && !cloudOffline()) || !signedIn()) return;
  heading(parent, 'Sent');
  const list = div('saves', parent), msg = div('cloud-msg', parent);
  const owner = cloudUser();
  const info = t => { const p = document.createElement('p'); p.className = 'home-empty'; p.textContent = t; list.replaceChildren(p); };
  info('Loading…');
  const draw = items => {
    if (!items.length) return info(cloudOffline()
      ? 'No sent builds are saved on this device yet. Connect once to download them.'
      : 'You have not shared any build yet. Upload one in My bench, then tap Share.');
    list.replaceChildren();
    items.forEach(b => {
      const item = div('save-item', list), row = div('save-row', item);
      const load = btn(b.name, row, () => run(load, msg, async () => { const r = await fetchBuild(b.id); open(r.data); }), 'save-load');
      const byline = div('post-caption', item);
      byline.appendChild(avatarEl(owner.avatar, owner.name || owner.username, 'avatar-sm'));
      if (owner.name) { const name = document.createElement('span'); name.className = 'post-name'; name.textContent = owner.name; byline.appendChild(name); }
      const username = document.createElement('span'); username.className = 'post-by'; username.textContent = tag(owner.username); byline.appendChild(username);
      const to = div('cloud-row', item);
      const label = document.createElement('span'); label.className = 'acct-text'; label.textContent = 'Shared with'; to.appendChild(label);
      b.to.forEach(r => {
        const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = tag(r.username) + ' ';
        const x = btn('✕', chip, () => run(x, msg, async () => { await removeShare(b.id, r.userId); b.to = b.to.filter(t => t !== r); draw(items.filter(i => i.to.length)); }), 'chip-x');
        x.disabled = cloudOffline();
        x.setAttribute('aria-label', 'Stop sharing with ' + r.username);
        to.appendChild(chip);
      });
    });
  };
  listSent().then(draw).catch(e => info(e.message));
}
