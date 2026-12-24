// Home screen and its CSS 3D workbench model.
import { drawLeads } from './meter.js';
import { cloudConfigured, cloudState, cloudUser, initCloud, listShared, onCloudChange } from './cloud.js';
import { pictureBlob, blobToDataURL } from './images.js';
import { accountBar, attachCloud, avatarEl, communitySection, sentSection, sharedSection } from './cloudUI.js';
import { membersButton } from './members.js';
import { PROJECTS, guide, readSaves, restore, writeSaves } from './projects.js';
import { sim, state } from './state.js';
import { $, el } from './ui.js';
import { renderer } from './core.js';

// ---------- CSS 3D model of the workbench ----------
function cuboid(world, w, h, d, x, y, z, color) {
  const box = document.createElement('div'); box.className = 'box';
  box.style.transform = `translate3d(${x}px,${y}px,${z}px)`;
  const face = (fw, fh, transform, light) => {
    const f = document.createElement('i');
    f.style.cssText = `width:${fw}px;height:${fh}px;margin:${-fh/2}px 0 0 ${-fw/2}px;background:${color};filter:brightness(${light});transform:${transform}`;
    box.appendChild(f);
  };
  face(w,h,`translateZ(${d/2}px)`,1); face(w,h,`rotateY(180deg) translateZ(${d/2}px)`,.7);
  face(d,h,`rotateY(90deg) translateZ(${w/2}px)`,.8); face(d,h,`rotateY(-90deg) translateZ(${w/2}px)`,.85);
  face(w,d,`rotateX(90deg) translateZ(${h/2}px)`,1.25); face(w,d,`rotateX(-90deg) translateZ(${h/2}px)`,.5);
  world.appendChild(box);
}
export function model(stage) {
  const w = document.createElement('div'); w.className = 'world'; stage.appendChild(w);
  cuboid(w,240,14,160,0,40,0,'#9a6233');
  for (const x of [-105,105]) for (const z of [-65,65]) cuboid(w,12,60,12,x,77,z,'#6b4424');
  cuboid(w,180,8,116,0,29,0,'#cf9250'); cuboid(w,162,3,100,0,24.5,0,'#1b6a3b');
  cuboid(w,34,44,34,-55,3,-15,'#1f2937'); cuboid(w,34,12,34,-55,-25,-15,'#d97706');
  cuboid(w,60,12,36,10,19,15,'#111827');
  for (let i = 0; i < 5; i++) for (const z of [-7,37]) cuboid(w,5,5,8,-12+i*11,23,z,'#d1d5db');
  cuboid(w,22,22,22,55,3,-20,'#ff3b30');
  w.lastChild.style.filter = 'drop-shadow(0 0 12px #ff3b30)';
  w.lastChild.style.transformStyle = 'preserve-3d';
  cuboid(w,100,4,4,0,21,-32,'#dc2626'); cuboid(w,4,4,45,-50,21,12,'#111');
}

const make = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.appendChild(e); return e; };

// Hero picture of the bench (a wide image; the bench should sit on the right side).
const HERO_IMAGE = 'bench.jpg';

// Human-readable names for the parts used in a project.
const PART_NAME = {
  battery: 'Battery', sla: '12V battery', switch: '1-gang switch', switch2: '2-way switch',
  inter: 'Intermediate switch', resistor: 'Resistor', led: 'LED', dcbulb: 'DC bulb',
  acbulb: 'AC bulb', npn: 'NPN transistor', button: 'Push button', buzzer: 'Buzzer',
  arduino: 'Arduino board', solar: 'Solar panel', cc: 'Charge controller',
  inverter: 'Inverter', cu: 'Consumer unit', jbox: 'Joint box', socket: '13A socket',
  motor: 'Motor', zener: 'Zener diode', fuse: 'Fuse', transformer: 'Transformer', gate: 'Logic gate', seg7: '7-segment display', ne555: '555 timer', pot: 'Potentiometer', ldr: 'Light sensor',
};

// One image per project (resized copies of your artwork in images/cards).
const IMAGE = {
  'First light':            'images/cards/first-light.jpg',
  'Parallel lamps':         'images/cards/parallel-lamps.jpg',
  'Staircase light':        'images/cards/staircase-light.jpg',
  'Transistor switch':      'images/cards/transistor-switch.jpg',
  'Door bell':              'images/cards/door-bell.jpg',
  'Solar lamp':             'images/cards/solar-lamp.jpg',
  'Solar with inverter':    'images/cards/solar-inverter.jpg',
  'Consumer unit & socket': 'images/cards/consumer-unit.jpg',
  'Arduino blink':          'images/cards/arduino-blink.jpg',
};

const FALLBACK_IMG = 'bench.jpg';

// Level and rough build time for each project (shown on its card).
const META = {
  'First light': ['Beginner', 5], 'Parallel lamps': ['Beginner', 10], 'Door bell': ['Beginner', 5],
  'Staircase light': ['Intermediate', 15], 'Transistor switch': ['Intermediate', 15], 'Solar lamp': ['Intermediate', 15], 'Arduino blink': ['Intermediate', 20],
  'Solar with inverter': ['Advanced', 25], 'Consumer unit & socket': ['Advanced', 30],
};
const LEVEL = { Beginner: 'lv-green', Intermediate: 'lv-orange', Advanced: 'lv-red' };

// Small inline icons (static strings only).
const I = {
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', chev: '<path d="m9 6 6 6-6 6"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
  cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9"/>',
  bolt: '<path d="M13 3 6 13.5h5L10 21l7-10.5h-5z"/>', code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.500 2 7.500 6"/>',
  home: '<path d="M3 11.500 12 4l9 7.500"/><path d="M5.500 10v9.500h13V10"/><path d="M10 19.500v-5h4v5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  bench: '<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M6 13v7M18 13v7M7 9V5h10v4"/>',
  meter: '<rect x="5" y="2.500" width="14" height="19" rx="2.500"/><rect x="8" y="5.500" width="8" height="4" rx="1"/><circle cx="12" cy="15" r="3"/>',
};
const icon = (parent, name, cls = '') => { parent.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 24 24" class="ic ${cls}" aria-hidden="true">${I[name]}</svg>`); };

function projectCard(p, onStart) {
  const [name, parts, steps] = p;
  const [level, mins] = META[name] || ['Beginner', 10];
  const count = steps.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  const card = make('article', 'card');

  const media = make('div', 'card-media', '', card);
  const img = new Image();
  img.className = 'card-img'; img.loading = 'lazy'; img.alt = name;
  img.src = IMAGE[name] || FALLBACK_IMG;
  img.onerror = () => { img.onerror = null; img.src = FALLBACK_IMG; };
  media.appendChild(img);
  const badge = make('span', `badge ${LEVEL[level]}`, '', media);
  make('i', '', '', badge); badge.append(level);

  const body = make('div', 'card-body', '', card);
  make('h3', '', name, body);
  make('p', 'card-desc', steps, body);

  const list = make('div', 'card-parts', '', body);
  icon(list, 'chip');
  const tally = {}; parts.forEach(t => { const n = PART_NAME[t] || t; tally[n] = (tally[n] || 0) + 1; });
  make('span', '', Object.entries(tally).map(([n, c]) => (c > 1 ? `${c}× ` : '') + n).join(', '), list);

  const meta = make('div', 'card-meta', '', body);
  for (let i = 1; i <= Math.min(count, 3); i++) make('b', 'step-dot', String(i), meta);
  make('span', '', `${count} step${count > 1 ? 's' : ''} • ~${mins} min`, meta);

  const btn = make('button', 'card-btn', '', body);
  btn.append('Start project '); icon(btn, 'arrow');
  btn.onclick = onStart;
  return card;
}

// ==================== Home hub and its pages ====================
// The hub shows five cards. Each card opens its own page; the Back button (or the phone's back key) returns.
let view = 'hub';
let noticeClosed = false;
const close = () => { $('home').classList.add('hidden'); document.querySelector('nav.tabbar')?.classList.add('hidden'); window.WBSetOrientation?.(true); document.dispatchEvent(new Event('board-opened')); };

function openData(data) {
  try { restore(data); guide(null); close(); }
  catch (e) {
    console.error(e);
    const where = [...String(e?.stack || '').matchAll(/([\w.-]+\.js:\d+:\d+)/g)].slice(0, 3).map(m => m[1]).join(' < ');
    throw new Error('Could not open this build (' + (e?.message || e) + (where ? ' at ' + where : '') + ').');
  }
}
function orientationButton(parent) {
  const b = make('button', 'home-orientation', $('rotBtn').classList.contains('on') ? '↔ Landscape' : '↕ Portrait', parent);
  b.type = 'button'; b.setAttribute('aria-label', 'Switch screen orientation');
  b.onclick = () => { $('rotBtn').click(); setTimeout(() => { b.textContent = $('rotBtn').classList.contains('on') ? '↔ Landscape' : '↕ Portrait'; }, 120); };
  return b;
}

const note = (parent, text, goTo, label) => {
  const box = make('div', 'page-note', '', parent);
  make('p', 'home-empty', text, box);
  if (goTo) { const b = make('button', 'home-btn small', label, box); b.onclick = () => go(goTo); }
};

function pageShell(h, title, blurb) {
  const bar = make('div', 'page-bar', '', h);
  const back = make('button', 'back-btn', '← Back', bar); back.onclick = () => go('hub');
  orientationButton(bar);
  make('h2', 'page-title', title, h);
  if (blurb) make('p', 'page-blurb', blurb, h);
}

// ---- hub (the home page) ----
function hubPage(h) {
  const u = cloudUser();

  // header: app name, notifications (received builds) and account
  const top = make('div', 'app-head', '', h);
  const brand = make('div', 'brand', '', top);
  brand.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" class="logo" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#0f6cbd"/><path d="M13.200 3.800 6.800 13h4.600l-.8 7.200 6.600-9.400h-4.600z" fill="#fff"/></svg>');
  const nm = make('div', 'brand-name', '', brand); make('span', '', 'Electrical', nm); make('span', 'blue', 'Workbench', nm);
  const right = make('div', 'head-actions', '', top);
  orientationButton(right);
  const bell = make('button', 'round-btn', '', right); icon(bell, 'bell'); bell.setAttribute('aria-label', 'Received and sent builds');
  const dot = make('i', 'dot hidden', '', bell); bell.onclick = () => go('exchange');
  const me = make('button', 'round-btn avatar', '', right); me.setAttribute('aria-label', u ? 'Account' : 'Sign in');
  if (u?.username) me.appendChild(avatarEl(u.avatar, u.name || u.username, 'round-avatar')); else icon(me, 'user');
  me.onclick = () => go('account');
  if (u?.username && cloudState() === 'ready') listShared().then(a => { if (a.length) dot.classList.remove('hidden'); }).catch(() => {});

  if (renderer.is2D && !noticeClosed) {
    const notice = make('div', 'render-notice', '', h);
    const message = renderer.renderNote || (renderer.hasRenderFailure
      ? '3D could not run smoothly on this device, so the flat 2D view is used.'
      : 'The flat 2D view is on. You can switch to 3D at any time.');
    make('p', '', message, notice);
    const retry = make('button', '', 'Try 3D', notice);
    retry.onclick = () => $('renderMode').click();
    const shut = make('button', 'notice-close', '×', notice);
    shut.type = 'button'; shut.setAttribute('aria-label', 'Close this message');
    shut.onclick = () => { noticeClosed = true; notice.remove(); };
  }

  // hero
  const hero = make('section', 'hero', '', h);
  const art = new Image(); art.className = 'hero-img'; art.alt = ''; art.src = HERO_IMAGE; art.onerror = () => art.remove();
  hero.appendChild(art);
  make('div', 'hero-fade', '', hero);
  const copy = make('div', 'hero-copy', '', hero);
  const t = make('h1', '', '', copy); make('span', '', 'Electrical', t); make('span', 'blue', 'Workbench', t);
  make('p', '', 'Build, wire, measure and program circuits on a 3D bench.', copy);
  const free = make('button', 'free-btn', '', copy); icon(free, 'play'); make('span', '', 'Free build (empty board)', free); icon(free, 'chev');
  free.onclick = () => { $('clearBtn').click(); sim.probes = []; drawLeads(); guide(null); close(); };
  if (state.placed.length) { const r = make('button', 'resume-btn', 'Resume your build', copy); r.onclick = close; }
  const chips = make('div', 'hero-chips', '', copy);
  [['cube', '3D bench'], ['bolt', 'Real parts'], ['code', 'Wiring + code']].forEach(([ic, tx]) => { const c = make('span', '', '', chips); icon(c, ic); c.append(tx); });

  // projects
  const row = make('div', 'sec-head', '', h);
  make('h2', '', 'Projects', row);
  const all = make('button', 'see-all', 'See all ', row); icon(all, 'chev'); all.onclick = () => go('ideas');
  const grid = make('div', 'cards', '', h);
  PROJECTS.slice(0, 4).forEach(p => grid.appendChild(projectCard(p, () => startProject(p))));

  // tools banner
  const tools = make('div', 'tools', '', h);
  const ti = make('span', 'tools-ic', '', tools); icon(ti, 'meter');
  const tt = make('div', 'tools-text', '', tools); make('b', '', 'Measure like a pro', tt); make('span', '', 'Multimeter and Arduino code editor', tt);
  const go2 = make('button', 'tools-btn', 'Explore tools ', tools); icon(go2, 'chev');
  go2.onclick = () => { close(); $('meterBtn').click(); };
}
function startProject(p) { $('clearBtn').click(); sim.probes = []; drawLeads(); guide(p); close(); }

// bottom tab bar, shown on every page
const tabs = () => [['hub', 'home', 'Home'], ['ideas', 'folder', 'Projects'], ['community', 'globe', 'Community'], ['projects', 'bench', 'My bench'], ['account', 'user', cloudUser()?.username ? 'Account' : 'Sign in']];
function tabBar() {
  // Keep the navigation outside #home: #home is a scrolling/zoomed container,
  // which otherwise becomes the containing block for position:fixed on mobile.
  document.querySelector('nav.tabbar')?.remove();
  const bar = make('nav', 'tabbar', '', document.body);
  tabs().forEach(([page, ic, label]) => {
    const t = make('button', 'tab' + (view === page ? ' on' : ''), '', bar);
    t.dataset.page = page; icon(t, ic); make('span', '', label, t);
    t.onclick = () => go(page);
  });
}

// ---- project ideas (the original cards) ----
function ideasPage(h) {
  pageShell(h, 'Projects', 'Pick a circuit to build. Every card lists the parts you need.');
  const grid = make('div', 'cards', '', h);
  PROJECTS.forEach(p => grid.appendChild(projectCard(p, () => startProject(p))));
}

// ---- my projects (saves on this device, with cloud actions when signed in) ----
function projectsPage(h) {
  pageShell(h, 'My bench', 'Your saved builds, on this device. Sign in to back them up to the cloud.');
  if (cloudConfigured && !cloudUser()?.username) note(h, 'You are not signed in. Sign in now to back up your builds and share them with the community.', 'account', 'Sign in now');

  const saves = readSaves();
  if (!saves.length) make('p', 'home-empty', 'Nothing saved yet. Build something and tap Save.', h);
  const list = make('div', 'saves', '', h);
  const items = [];
  saves.forEach((s, i) => {
    const item = make('article', 'save-item save-card', '', list);
    items.push({ save: s, item });
    const top = make('div', 'save-top', '', item);          // redrawn on edit; cloud actions are added below it

    const show = () => {
      top.replaceChildren();
      if (s.thumb) { const pic = make('img', 'save-thumb', '', top); pic.src = s.thumb; pic.alt = ''; pic.onclick = () => { restore(s.data); guide(null); close(); }; }
      make('h3', 'save-name', s.name, top);
      if (s.desc) make('p', 'save-desc', s.desc, top);
      const act = make('div', 'save-actions', '', top);
      const open = make('button', 'save-open', 'Open', act);
      open.onclick = () => { restore(s.data); guide(null); close(); };
      const edit = make('button', 'save-act', 'Edit', act);
      edit.onclick = editing;
      const del = make('button', 'save-act', 'Delete', act);
      del.onclick = () => {
        if (!confirm(s.cloudId ? 'Delete this build from this device? Its cloud copy stays until you delete it from the cloud.' : 'Delete this build from this device?')) return;
        saves.splice(i, 1); writeSaves(saves); render();
      };
    };
    const editing = () => {
      top.replaceChildren();
      const name = make('input', 'cloud-input', '', top); name.value = s.name; name.maxLength = 80; name.placeholder = 'Name';
      const desc = make('textarea', 'cloud-input', '', top); desc.value = s.desc || ''; desc.maxLength = 200; desc.rows = 3; desc.placeholder = 'Description (optional)';
      // Picture: taken automatically when you save, or choose your own. It is shrunk on this phone first.
      let thumb = s.thumb;
      const pic = make('div', 'pic-edit', '', top), preview = make('img', 'save-thumb', '', pic), perr = make('p', 'acct-text', '', pic);
      const drawPic = () => { preview.hidden = !thumb; if (thumb) preview.src = thumb; };
      const chooser = make('input', '', '', pic); chooser.type = 'file'; chooser.accept = 'image/*'; chooser.hidden = true;
      const pbar = make('div', 'save-actions', '', pic);
      const choose = make('button', 'save-act', 'Choose picture', pbar); choose.onclick = () => chooser.click();
      const drop = make('button', 'save-act', 'Remove picture', pbar); drop.onclick = () => { thumb = undefined; drawPic(); };
      chooser.onchange = async () => {
        const f = chooser.files[0]; chooser.value = ''; if (!f) return;
        perr.textContent = 'Shrinking picture…';
        try { thumb = await blobToDataURL(await pictureBlob(f)); perr.textContent = ''; drawPic(); }
        catch (e) { perr.textContent = e.message; }
      };
      drawPic();
      const act = make('div', 'save-actions', '', top);
      const ok = make('button', 'save-open', 'Save', act);
      ok.onclick = () => {
        s.name = name.value.trim() || s.name; s.desc = desc.value.trim() || undefined;
        if (thumb !== s.thumb) { s.thumb = thumb; s.thumbSent = false; }          // changed picture: "Update cloud" sends it again
        try { writeSaves(saves); } catch { perr.textContent = 'Not enough space on this device for that picture.'; return; }
        render();
      };
      const cancel = make('button', 'save-act', 'Cancel', act); cancel.onclick = show;
      name.focus();
    };
    show();
  });
  attachCloud(saves, items, render);
}

// ---- community ----
function communityPage(h) {
  pageShell(h, 'Community', 'Builds published by other people. Open one to look around, or save a copy to edit.');
  if (cloudConfigured) membersButton(h);
  if (!cloudConfigured) return note(h, 'The community is not set up yet.');
  communitySection(h, openData, render, false);
}

// ---- received and sent ----
function exchangePage(h) {
  pageShell(h, 'Received & sent builds', 'Private builds shared with you, and the ones you shared with others.');
  if (!cloudConfigured) return note(h, 'Sharing is not set up yet.');
  if (!cloudUser()?.username) return note(h, 'You are not signed in. Sign in now to see builds shared with you.', 'account', 'Sign in now');
  sharedSection(h, openData, render);
  sentSection(h, openData);
}

// ---- sign in / account ----
function accountPage(h) {
  pageShell(h, cloudUser() ? 'Account' : 'Sign in', cloudUser()?.username ? 'Your profile and plan.' : 'With an account you can back up builds, share them with other people and publish to the community.');
  if (!cloudConfigured) return note(h, 'The cloud is not set up yet. Everything still works on this device.');
  if (!cloudUser()?.username) note(h, 'You are not signed in. Sign in now to back up your work, share projects and join the community.', null, null);
  accountBar(h, render);
}

const PAGES = { hub: hubPage, ideas: ideasPage, projects: projectsPage, community: communityPage, exchange: exchangePage, account: accountPage };

function render() {
  const h = $('home');
  h.replaceChildren();
  const shell = make('div', 'shell', '', h);
  (PAGES[view] || hubPage)(shell);
  tabBar();
}
// Back button: from any page one press returns to Home; on Home, press back twice to leave the app.
// The app keeps exactly two history entries: a "root" entry and the one the person is on.
let guarded = false;
function guard() { if (guarded) return; guarded = true; history.replaceState({ wb: 'root' }, ''); history.pushState({ wb: 'app' }, ''); }
function restoreGuard() { if (guarded && history.state?.wb === 'root') history.pushState({ wb: 'app' }, ''); }
function toast(text) {
  document.getElementById('back-toast')?.remove();
  const t = make('div', '', text, document.body); t.id = 'back-toast';
  setTimeout(() => t.remove(), 2200);
}
function go(next) {
  if (next === view) return;
  guard(); restoreGuard();
  view = next; render(); $('home').scrollTop = 0;
}
addEventListener('popstate', e => {
  if (!guarded || e.state?.wb !== 'root') return;
  if ($('home').classList.contains('hidden')) { home(); return; }               // from the board: back goes Home
  if (view !== 'hub') { view = 'hub'; render(); $('home').scrollTop = 0; restoreGuard(); return; }
  toast('Press back again to exit');                                           // on Home: stay on the root entry, the next back leaves
  setTimeout(restoreGuard, 2500);
});
document.addEventListener('pointerdown', restoreGuard, true);                  // any tap re-arms the guard

export function home() {
  view = 'hub';
  guard(); restoreGuard();
  $('home').classList.remove('hidden');
  window.WBSetOrientation?.(false);
  render(); $('home').scrollTop = 0;
}

window.addEventListener('wb-render-mode-changed', () => {
  if (!$('home').classList.contains('hidden')) render();
});

// Start the cloud once; redraw the current page when sign-in state changes.
if (cloudConfigured) {
  initCloud();
  onCloudChange(() => { if (!$('home').classList.contains('hidden')) render(); });
}

$('homeBtn').onclick = () => home();
