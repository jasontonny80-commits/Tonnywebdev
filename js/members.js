// Community members: a button in the page header that opens the ranked list.
import { listMembers } from './cloud.js';
import { avatarEl } from './cloudUI.js';

const make = (tag, cls, text, parent) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent?.appendChild(e); return e; };
const KEY = 'wb-members';   // last list, so it still opens offline
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };

export function membersButton(home) {
  const bar = home.querySelector('.page-bar'), box = make('div', 'members-box', '', bar);
  bar.insertBefore(box, bar.querySelector('.home-orientation').nextSibling);
  const button = make('button', 'home-orientation', 'Community members', box);
  button.type = 'button';
  const count = make('small', 'members-count', '', box);
  let list = saved();
  const showCount = () => { if (list.length) count.textContent = `${list.filter(m => m.active).length} active this week`; };
  showCount();
  const loading = listMembers().then(fresh => {
    list = fresh; showCount();
    try { localStorage.setItem(KEY, JSON.stringify(fresh)); } catch (e) { console.warn(e); }
  }).catch(e => console.warn('Members not loaded:', e));
  button.onclick = async () => {
    if (!list.length) await loading;
    open(document.getElementById('home'), list);   // the whole page, not just the short content block
  };
}

function open(home, list) {
  home.querySelector('.members-back')?.remove();
  const back = make('div', 'members-back', '', home);
  back.style.top = home.scrollTop + 'px'; back.style.height = home.clientHeight + 'px';
  const overflow = home.style.overflowY; home.style.overflowY = 'hidden';
  const close = () => { back.remove(); home.style.overflowY = overflow; };
  back.onclick = e => { if (e.target === back) close(); };
  const card = make('div', 'members-card', '', back);
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Community members');
  const head = make('div', 'members-head', '', card);
  make('b', '', `Community members (${list.length})`, head);
  const x = make('button', 'members-close', '×', head); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.onclick = close;
  if (!list.length) return make('p', '', 'Could not load members. Check your connection.', card);
  list.forEach(m => {
    const row = make('div', 'members-row', '', card);
    row.appendChild(avatarEl(m.avatar, m.name || m.username, 'avatar-sm'));
    const who = make('div', '', '', row);
    make('b', '', m.name || m.username, who);
    make('span', '', `@${m.username} (${m.points})`, who);
  });
}
