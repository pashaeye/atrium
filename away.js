// Mini window when you leave the screen: you swipe to another full-screen app (or another window covers Chrome)
// while a video plays. Chrome opens its mini window by itself only when the *tab* changes, so while nobody sees
// the Chrome window, Atrium steps to a neighbour tab: Chrome opens the mini window. When the window is seen
// again, Atrium steps back to the video and Chrome closes the mini window.
//
// session.away = { windowId, videoTab, stepTab, temp }  the step in progress (one at a time)
// session.awayNo = { host: time }                       sites where Chrome didn't open the window: left alone for a while
const NO_FOR = 30 * 60e3;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const getTab = (id) => chrome.tabs.get(id).catch(() => null);
const getAway = async () => (await chrome.storage.session.get('away')).away ?? null;
const ask = (tabId, msg) => chrome.tabs.sendMessage(tabId, msg, { frameId: 0 }).catch(() => null);

let queue = Promise.resolve();
const inTurn = (fn) => (queue = queue.then(fn, fn).catch((e) => console.warn('[spaces] mini window:', e?.message || e)));

/** A tab to step to: loaded, and of the same Space (or a Favorite), so that the Space doesn't switch. */
async function neighbour(video) {
  const tabs = await chrome.tabs.query({ windowId: video.windowId });
  const before = new Set((await chrome.storage.local.get('focus')).focus?.before ?? []); // opening those would unhide them
  const ok = tabs.filter((t) => t.id !== video.id && !t.discarded && !t.frozen && !before.has(t.id) && (t.splitViewId ?? -1) === -1
    && /^https?:/.test(t.url || '') && (t.pinned || (!video.pinned && t.groupId === video.groupId)));
  return ok.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0] ?? null;
}

async function stepAway(videoId) {
  if (await getAway()) return;
  const video = await getTab(videoId);
  if (!video?.active || video.incognito || (video.splitViewId ?? -1) !== -1) return;
  const win = await chrome.windows.get(video.windowId).catch(() => null);
  if (win?.type !== 'normal' || win.state === 'minimized') return;
  const { awayNo = {} } = await chrome.storage.session.get('awayNo');
  const host = hostOf(video.url);
  if (Date.now() - (awayNo[host] ?? 0) < NO_FOR) return;

  let step = await neighbour(video);
  const temp = !step;
  // Still covered? Asked as late as possible: you may be back already.
  if (!(await ask(videoId, { type: 'awayState' }))?.hidden) return;
  if (temp) step = await chrome.tabs.create({ windowId: video.windowId, url: chrome.runtime.getURL('newtab.html?focus=1'), active: false, index: video.index + 1 });
  const away = { windowId: video.windowId, videoTab: videoId, stepTab: step.id, temp };
  await chrome.storage.session.set({ away });
  await chrome.tabs.update(step.id, { active: true });

  // Chrome checks the site first, so the window may take a moment.
  for (let i = 0; i < 10; i++) {
    await pause(200);
    if ((await ask(videoId, { type: 'awayState' }))?.pip) {
      ask(step.id, { type: 'awayWatch' }); // tell us when this tab is seen
      return;
    }
  }
  await chrome.storage.session.set({ awayNo: { ...awayNo, [host]: Date.now() } });
  await stepBack(away);
}

async function stepBack(away) {
  await chrome.storage.session.remove('away');
  const step = await getTab(away.stepTab);
  // Only if that tab is still the one in front: otherwise you've picked another tab yourself.
  if (step?.active && step.windowId === away.windowId && (await getTab(away.videoTab))?.windowId === away.windowId) {
    await chrome.tabs.update(away.videoTab, { active: true });
  }
  if (!away.temp || !step) return;
  const now = await getTab(away.stepTab);
  const u = now?.pendingUrl || now?.url || '';
  if (now && !now.active && (!u || u === 'chrome://newtab/' || u.startsWith(chrome.runtime.getURL('newtab.html')))) await chrome.tabs.remove(now.id).catch(() => {});
}

export function watchAway() {
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg?.type === 'videoCovered' && sender.tab && sender.frameId === 0) inTurn(() => stepAway(sender.tab.id));
    if (msg?.type === 'awaySeen' && sender.tab) {
      inTurn(async () => { const a = await getAway(); if (a && a.stepTab === sender.tab.id) await stepBack(a); });
    }
    return false;
  });
  chrome.windows.onFocusChanged.addListener((windowId) => {
    if (windowId === chrome.windows.WINDOW_ID_NONE) return;
    inTurn(async () => { const a = await getAway(); if (a && a.windowId === windowId) await stepBack(a); });
  });
  // The video's or the neighbour tab was closed meanwhile: nothing to step back to.
  chrome.tabs.onRemoved.addListener((tabId) => {
    inTurn(async () => { const a = await getAway(); if (a && (a.videoTab === tabId || a.stepTab === tabId)) await chrome.storage.session.remove('away'); });
  });
}
