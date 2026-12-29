// The sidebar in an Incognito window: a plain list of that window's tabs, in Chrome's own order. No Spaces,
// Favorites or Pinned there on purpose: they are saved, and nothing from Incognito may be. This file only
// reads Chrome's tabs and draws them; it stores nothing and tells the background nothing.
import { esc, favicon } from './shared.js';
import { icon } from './icons.js';

const isPlain = (src) => { try { return decodeURIComponent(src).includes('data-spaces="plain"'); } catch { return false; } };
const iconOf = (t) => (t.favIconUrl && /^(https?|data):/.test(t.favIconUrl) && !isPlain(t.favIconUrl) ? t.favIconUrl : favicon(t.url || t.pendingUrl));
const newTab = (windowId) => chrome.tabs.create({ windowId, active: true });

let drawn = '';
let seen = null;
let dragId = null;

const row = (t) => `<div class="row tab${t.active ? ' active' : ''}${t.discarded ? ' asleep' : ''}" draggable="true" data-ptab="${t.id}" title="${esc(`${t.title || ''}\n${t.url || t.pendingUrl || ''}`)}">
    <span class="ico-wrap"><img class="ico" src="${esc(iconOf(t))}" alt=""></span>
    <span class="title">${esc(t.title || t.url || 'New Tab')}</span>
    ${t.audible || t.mutedInfo?.muted ? `<button class="aud${t.mutedInfo?.muted ? ' muted' : ''}" data-pact="mute" title="${t.mutedInfo?.muted ? 'Unmute' : 'Mute'} tab">${icon(t.mutedInfo?.muted ? 'speaker-slash' : 'speaker-high')}</button>` : ''}
    <button class="btn-icon" data-pact="copy" title="Copy link">${icon('link')}</button>
    <button class="btn-icon" data-pact="close" title="Close tab">×</button>
  </div>`;

/** Draws the list and returns true, or returns false when this isn't an Incognito window. */
export async function renderPrivate(el, windowId) {
  const win = await chrome.windows.get(windowId, { populate: true }).catch(() => null);
  if (!win?.incognito || win.type !== 'normal') return false;
  if (dragId != null) return true; // not while dragging: Chrome would lose the row
  if (!el._ready) listen(el, windowId);
  const html = `<div class="space-head"><span class="space-title"><span class="space-ico">${icon('detective-line')}</span><span class="space-name">Incognito</span></span></div>
    <p class="private-note">Only this window’s tabs. Atrium saves nothing from here, so there are no Spaces.</p>
    <button class="row ghost" data-pact="new" title="New Incognito tab">New Tab</button>
    <div class="private-list">${win.tabs.map(row).join('')}</div>`;
  if (html !== drawn) { drawn = html; el.innerHTML = html; }
  const active = win.tabs.find((t) => t.active)?.id;
  if (active !== seen) { seen = active; el.querySelector('.row.active')?.scrollIntoView({ block: 'nearest' }); }
  return true;
}

function listen(el, windowId) {
  el._ready = true;
  const idOf = (e) => Number(e.target.closest('[data-ptab]')?.dataset.ptab) || null;
  el.addEventListener('click', async (e) => {
    const what = e.target.closest('[data-pact]')?.dataset.pact;
    const id = idOf(e);
    if (what === 'new') return void newTab(windowId);
    if (id == null) return;
    const t = await chrome.tabs.get(id).catch(() => null);
    if (!t) return;
    if (what === 'mute') return void chrome.tabs.update(id, { muted: !t.mutedInfo?.muted });
    if (what === 'copy') return void navigator.clipboard.writeText(t.url || t.pendingUrl || '').catch(() => {});
    if (what === 'close') return void chrome.tabs.remove(id);
    chrome.tabs.update(id, { active: true });
  });
  el.addEventListener('auxclick', (e) => { if (e.button === 1 && idOf(e)) chrome.tabs.remove(idOf(e)); });
  // Drag a row to another place: the tab moves in Chrome's strip too.
  el.addEventListener('dragstart', (e) => { dragId = idOf(e); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; });
  el.addEventListener('dragend', () => { dragId = null; });
  el.addEventListener('dragover', (e) => { if (dragId != null && idOf(e)) e.preventDefault(); });
  el.addEventListener('drop', async (e) => {
    const to = idOf(e), from = dragId;
    dragId = null;
    if (to == null || from == null || to === from) return;
    e.preventDefault();
    const target = await chrome.tabs.get(to).catch(() => null);
    if (target) chrome.tabs.move(from, { index: target.index }).catch(() => {});
  });
}
