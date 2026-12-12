// Anonymous usage statistics (Google Analytics 4, Measurement Protocol), imported by background.js.
//
// What is sent: which features get used (an event name such as "space_switch" or "focus_start", with a count),
// once a day how many Spaces / Favorites / Pinned items there are, the Atrium and Chrome versions, the OS,
// and a random id made at install that isn't tied to you. Never page addresses, titles, search text,
// names of Spaces or folders, or anything typed.
// Settings → "Share anonymous usage statistics" turns it off; nothing is sent when it's off, or while the
// ids below are empty (as in a development copy).

const GA_MEASUREMENT_ID = 'G-3JFWXC7XEE'; // G-XXXXXXXXXX: GA4 → Admin → Data streams → the Atrium stream
const GA_API_SECRET = 'bm5pekyATrap5f4t0u3pkQ'; // the same stream → Measurement Protocol API secrets
const ENDPOINT = 'https://www.google-analytics.com/mp/collect';
const SESSION_IDLE = 30 * 60e3; // like GA's own sessions: 30 minutes without events starts a new one
const FLUSH_AFTER = 5000;       // events in the same few seconds go out in one request

const configured = () => !!(GA_MEASUREMENT_ID && GA_API_SECRET);
/** On unless turned off in Settings. */
export async function statsOn() {
  return (await chrome.storage.local.get('usageStats')).usageStats !== false;
}

async function clientId() {
  const { analyticsCid } = await chrome.storage.local.get('analyticsCid');
  if (analyticsCid) return analyticsCid;
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ analyticsCid: id });
  return id;
}

async function sessionId() {
  const { gaSession } = await chrome.storage.session.get('gaSession');
  const now = Date.now();
  const s = gaSession && now - gaSession.last < SESSION_IDLE ? gaSession : { id: String(Math.floor(now / 1000)), last: now };
  s.last = now;
  await chrome.storage.session.set({ gaSession: s });
  return s.id;
}

let platform = null;
async function userProps() {
  platform ??= await chrome.runtime.getPlatformInfo().catch(() => ({ os: 'unknown' }));
  const chromeMajor = /Chrome\/(\d+)/.exec(navigator.userAgent)?.[1] || 'unknown';
  return {
    ext_version: { value: chrome.runtime.getManifest().version },
    chrome_version: { value: chromeMajor },
    os: { value: platform.os },
  };
}

// name → { count, params }: the same event several times within FLUSH_AFTER becomes one, with a count.
let queue = new Map();
let timer = null;

/** Note that a feature was used. params: small numbers or short fixed words only (never user content). */
export function track(name, params = {}) {
  if (!configured()) return;
  const key = name + JSON.stringify(params);
  const e = queue.get(key);
  if (e) e.count++; else queue.set(key, { name, params, count: 1 });
  clearTimeout(timer);
  timer = setTimeout(() => { flush().catch(() => {}); }, FLUSH_AFTER);
}

async function flush() {
  const batch = [...queue.values()];
  queue = new Map();
  if (!batch.length || !(await statsOn())) return;
  const [client_id, session_id, user_properties] = await Promise.all([clientId(), sessionId(), userProps()]);
  const events = batch.map(({ name, params, count }) => ({
    name,
    params: { ...params, count, session_id, engagement_time_msec: 1000 },
  }));
  // The protocol takes at most 25 events per request.
  for (let i = 0; i < events.length; i += 25) {
    await fetch(`${ENDPOINT}?measurement_id=${GA_MEASUREMENT_ID}&api_secret=${GA_API_SECRET}`, {
      method: 'POST',
      body: JSON.stringify({ client_id, user_properties, events: events.slice(i, i + 25) }),
    }).catch(() => {});
  }
}

// Messages from the sidebar, Command Bar and pages → event names. Only what a feature is, never its content.
const EVENTS = {
  switchSpace: 'space_switch', cycleSpace: 'space_switch', createSpace: 'space_create', deleteSpace: 'space_delete',
  openCommandBar: 'cmdbar_open', openCommandOverlay: 'cmdbar_open',
  newTab: 'tab_new', closeTab: 'tab_close', closeTabs: 'tab_close', duplicateTab: 'tab_duplicate',
  undoClose: 'tab_undo_close', clearToday: 'today_clear', setTabOrder: 'tab_reorder', reorderToday: 'tab_reorder',
  moveTabToSpace: 'tab_move_space', tabToNewWindow: 'tab_to_window', toIncognito: 'tab_to_incognito',
  splitTabs: 'split_create', unsplitTabs: 'split_remove', unsplitTabOf: 'split_remove',
  pinTab: 'pinned_add', openItem: 'pinned_open', resetItem: 'pinned_reset', addFolder: 'folder_add',
  addFavorite: 'favorite_add', itemToFavorite: 'favorite_add', openFavorite: 'favorite_open', removeFavorite: 'favorite_remove',
  screenshotTab: 'screenshot', sleepSpace: 'space_sleep', mediaControl: 'player_control', toggleMute: 'tab_mute',
  startFocus: 'focus_start', endFocus: 'focus_end', extendFocus: 'focus_extend', skipFocusPhase: 'focus_skip',
  peekPrepare: 'peek_open', peekKeep: 'peek_keep',
  sendFeedback: 'feedback_send',
};
/** Called by background.js for each message it handled. */
export function trackMessage(msg) {
  const name = EVENTS[msg?.type];
  if (!name) return;
  if (msg.type === 'startFocus') track(name, { mode: ['pomodoro', 'timer', 'open'].includes(msg.mode) ? msg.mode : 'other' });
  else track(name);
}

/** Once a day: that Atrium is in use, and roughly how it's set up (counts only). */
export async function dailyPing(summary) {
  const { gaDaily = 0 } = await chrome.storage.local.get('gaDaily');
  if (Date.now() - gaDaily < 20 * 3600e3) return;
  await chrome.storage.local.set({ gaDaily: Date.now() });
  track('daily_active', summary);
}
