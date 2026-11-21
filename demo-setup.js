
// ---------- screenshot build only (build-demo.sh appends this to background.js) ----------
// Right after install in a fresh Chrome profile, lays out a sidebar worth photographing: four Spaces,
// Favorites, Pinned folders, a tab tree, a split-view pair (Chrome 155+) and a YouTube tab for the player.
// It refuses to touch a profile that already has tabs of its own.
const DEMO_SPACES = [
  { name: 'Work', icon: 'briefcase', color: 'blue' },
  { name: 'Personal', icon: 'heart', color: 'pink' },
  { name: 'Travel', icon: 'airplane-tilt', color: 'green' },
  { name: 'Study', icon: 'graduation-cap', color: 'purple' },
];
const DEMO_FAVORITES = [
  ['https://mail.google.com/', 'Gmail'],
  ['https://calendar.google.com/', 'Google Calendar'],
  ['https://www.figma.com/', 'Figma'],
  ['https://open.spotify.com/', 'Spotify'],
  ['https://github.com/', 'GitHub'],
];
const DEMO_PINNED = [
  { folder: 'Projects', icon: 'rocket-launch', items: [['https://linear.app/', 'Linear'], ['https://www.notion.so/', 'Notion']] },
  { folder: 'Reading', icon: 'book-open', items: [['https://developer.chrome.com/docs/extensions', 'Chrome Extensions docs']] },
  { item: ['https://news.ycombinator.com/', 'Hacker News'] },
];
const DEMO_TODAY = [
  'https://www.youtube.com/watch?v=jfKfPfyJRdk',
  'https://github.com/pashaeye/atrium',
  'https://developer.chrome.com/blog/split-view-api-extensions',
  'https://developer.chrome.com/docs/extensions/reference/api/tabs',
  'https://en.wikipedia.org/wiki/Atrium_(architecture)',
];
const DEMO_CHILD = 'https://en.wikipedia.org/wiki/Ancient_Roman_architecture';

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') setTimeout(() => serial(demoSetup).catch((e) => console.warn('[atrium demo]', e)), 2000);
});

async function demoSetup() {
  if ((await chrome.storage.local.get('demoDone')).demoDone) return;
  const win = await chrome.windows.getLastFocused({ windowTypes: ['normal'], populate: true });
  const own = win.tabs.filter((t) => !/^chrome:\/\/newtab|^chrome-extension:\/\//.test(t.url || t.pendingUrl || ''));
  if (own.length > 1) {
    notify('demo', 'Screenshot setup skipped', 'This profile already has tabs. Use a new, empty Chrome profile for the screenshot build.');
    return;
  }
  await chrome.storage.local.set({ demoDone: true });

  // Spaces, Favorites and Pinned, written straight into storage.
  const spaces = DEMO_SPACES.map((s) => ({ id: uid(), name: s.name, icon: s.icon, emoji: '', color: s.color, pinned: [] }));
  spaces[0].pinned = DEMO_PINNED.map((p) => (p.folder
    ? { id: uid(), type: 'folder', name: p.folder, icon: p.icon, collapsed: false, children: p.items.map(([url, title]) => ({ id: uid(), type: 'item', url, title })) }
    : { id: uid(), type: 'item', url: p.item[0], title: p.item[1] }));
  const favorites = DEMO_FAVORITES.map(([url, title]) => ({ id: uid(), url, title }));
  await chrome.storage.local.set({ spaces, favorites, plainTabIcons: true, lastActiveSpace: spaces[0].id });
  const S = await getSess();
  S.wins = {};
  await saveSess(S);

  const before = win.tabs.map((t) => t.id);
  const data = await getData();
  const c = await ctx(win.id);
  c.win.active = spaces[0].id;

  // Two Favorites open (pinned tabs), the rest stay as tiles.
  for (const [url] of DEMO_FAVORITES.slice(0, 2)) await chrome.tabs.create({ windowId: win.id, url, pinned: true, active: false });

  // Today: oldest first, so the list reads newest on top; the Wikipedia article gets a child tab.
  const ids = [];
  for (const url of DEMO_TODAY) ids.push((await chrome.tabs.create({ windowId: win.id, url, active: false })).id);
  const parent = ids[ids.length - 1];
  const child = (await chrome.tabs.create({ windowId: win.id, url: DEMO_CHILD, active: false })).id;
  await groupInto(win.id, spaces[0].id, [...ids, child], data, c.S);
  await updateParents((p) => { p[child] = parent; });
  await saveSess(c.S);
  await relinkAll(data, c.S).catch(() => {});

  // The two Chrome docs side by side (Chrome 155+).
  if (typeof chrome.tabs.createSplit === 'function') {
    await handlers.splitTabs({ tabId: ids[3], withTabId: ids[2] }).catch((e) => console.warn('[atrium demo] split', e));
  }
  await chrome.tabs.update(parent, { active: true });
  for (const id of before) await chrome.tabs.remove(id).catch(() => {});
  await collapseOthers(win.id, c.win).catch(() => {});
  await saveSess(c.S);
}
