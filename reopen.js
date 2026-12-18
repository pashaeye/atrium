// Added to the open page after Atrium was updated, or Chrome restarted, with the sidebar open (background.js →
// bringPanelsBack). Chrome lets an extension open the sidebar only in answer to a click or a key press: the next
// one on the page brings it back. The click itself does what it always does.
(() => {
  window.__atriumReopenStop?.(); // from before an update: that copy can no longer reach Atrium
  const EVENTS = ['click', 'keydown'];
  const off = (msg) => { if (msg?.type === 'reopenOff') stop(); };
  function stop() {
    for (const ev of EVENTS) removeEventListener(ev, go, true);
    try { chrome.runtime.onMessage.removeListener(off); } catch { /* reloaded */ }
    delete window.__atriumReopenStop;
  }
  function go(e) {
    if (!e.isTrusted || ['Escape', 'Meta', 'Control', 'Alt', 'Shift'].includes(e.key)) return; // these don't count for Chrome
    stop();
    try { chrome.runtime.sendMessage({ type: 'reopenPanel' }).catch(() => {}); } catch { /* reloaded again */ }
  }
  window.__atriumReopenStop = stop;
  chrome.runtime.onMessage.addListener(off);
  for (const ev of EVENTS) addEventListener(ev, go, true);
})();
