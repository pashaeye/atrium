// The card next to the toolbar icon, shown once after install (background.js → showWelcome), and a shorter one
// (?back) after Chrome restarts with the sidebar open (showBackCard).
// The icon goes back to opening the sidebar right away: this card is set as the popup only for that one time.
chrome.action.setPopup({ popup: '' }).catch(() => {});

if (new URLSearchParams(location.search).has('back')) {
  document.body.classList.add('back');
  document.getElementById('title').textContent = 'Open your sidebar';
  document.getElementById('lead').textContent = 'Chrome closed it when it restarted. Your tabs and Spaces are in place.';
  document.getElementById('how').textContent = 'Or:';
  document.getElementById('open-panel').focus(); // Enter opens it
}

const mac = /Mac/i.test(navigator.platform);
if (!mac) document.getElementById('k-newtab').textContent = 'Ctrl';

/** A shortcut as key caps: "⌥⇧Space" (macOS) or "Alt+Shift+K" (others) → one <kbd> per key. */
function keyCaps(shortcut) {
  const keys = shortcut.includes('+') ? shortcut.split('+') : [...shortcut.matchAll(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g)].map((m) => m[0]);
  const span = document.createElement('span');
  span.className = 'keys';
  for (const k of keys) {
    const kbd = document.createElement('kbd');
    kbd.textContent = k;
    span.append(kbd);
  }
  return span;
}

chrome.commands.getAll().then((cmds) => {
  const show = (id, name) => {
    const c = cmds.find((x) => x.name === name);
    document.getElementById(id).replaceChildren(c?.shortcut ? keyCaps(c.shortcut) : 'a shortcut (not set)');
  };
  show('k-panel', '_execute_action');
  show('k-bar', 'command-bar');
});

document.getElementById('open-panel').addEventListener('click', async () => {
  const win = await chrome.windows.getCurrent();
  await chrome.sidePanel.open({ windowId: win.id }).catch(() => {});
  window.close();
});
document.getElementById('guide').addEventListener('click', async () => {
  const url = chrome.runtime.getURL('onboarding.html');
  const [open] = await chrome.tabs.query({ url });
  if (open) await chrome.tabs.update(open.id, { active: true });
  else await chrome.tabs.create({ url });
  window.close();
});
