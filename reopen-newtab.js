// The same as reopen.js, for Atrium's own New Tab (scripts can't be added to extension pages): while this window
// waits for its sidebar (session.panelBack, see background.js), the first click or key brings it back.
(async () => {
  const { id: windowId } = await chrome.windows.getCurrent();
  let waiting = false;
  const read = (v) => { waiting = !!v?.wins?.includes(windowId); };
  chrome.storage.session.onChanged.addListener((ch) => { if (ch.panelBack) read(ch.panelBack.newValue); });
  read((await chrome.storage.session.get('panelBack')).panelBack);
  const go = (e) => {
    if (!waiting || !e.isTrusted || ['Escape', 'Meta', 'Control', 'Alt', 'Shift'].includes(e.key)) return;
    waiting = false;
    chrome.sidePanel.open({ windowId }).catch((err) => console.warn('[spaces] sidebar', err));
  };
  for (const ev of ['click', 'keydown']) addEventListener(ev, go, true);
})().catch(() => {});
