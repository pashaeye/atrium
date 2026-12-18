// Content script (top frame). With "Plain icons in Chrome's tab strip" on (Settings; on unless turned off), every page shows the
// same neutral circle as its icon, so Chrome's own tab strip next to the sidebar stays calm. The page's real
// icon is reported to background.js first, so the sidebar and the Command Bar keep showing real icons.
// The page's own icon links are only switched off (rel renamed), so turning the setting off restores them.
(() => {
  if (window.__spacesPlainIcons || window !== window.top) return;
  window.__spacesPlainIcons = true;
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  if (!/^(https?|file):$/.test(location.protocol)) return;

  const PLAIN = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" data-spaces="plain"><circle cx="8" cy="8" r="5" fill="#8e8e93"/></svg>');
  const ICON_REL = /(^|\s)(shortcut\s+)?icon(\s|$)|apple-touch-icon|mask-icon/i;
  let on = false, mine = null, real = null, observer = null, reported = '';

  // Circles from another copy of Atrium (a switched-off developer copy, say): never the page's real icon.
  // They're skipped when looking for it, and removed only when the setting is turned off (removing them all
  // the time would start a tug of war with a second copy that is still on).
  // The same goes for the real icon a copy puts aside for the mini video window (see showReal).
  const isCircle = (l) => {
    if (l === mine || l === real) return false;
    if ('spacesReal' in l.dataset) return true;
    try { return decodeURIComponent(l.getAttribute('href') || '').includes('data-spaces="plain"'); } catch { return false; }
  };
  const dropCircles = () => { for (const l of document.querySelectorAll('link[rel]')) if (isCircle(l)) l.remove(); };
  const pageIcons = () => [...document.querySelectorAll('link[rel]')].filter((l) => l !== mine && l !== real && !isCircle(l) && ICON_REL.test(l.rel));

  /** The page's own declared icon, or '' when it declares none. Links already switched off count with
   * their original rel: after the switch-off the first guess used to be any of them (often the monochrome
   * mask-icon or the touch icon), so the reported icon changed right after the page loaded. */
  function declaredIcon() {
    const links = [...document.querySelectorAll('link[rel]')].filter((l) => l !== mine && l !== real && !isCircle(l))
      .map((l) => ({ l, rel: l.dataset.spacesRel || l.rel })).filter((x) => ICON_REL.test(x.rel));
    const pick = links.find((x) => /icon/i.test(x.rel) && !/mask|apple/i.test(x.rel)) || links.find((x) => /apple/i.test(x.rel));
    const href = pick?.l.getAttribute('href');
    if (!href) return '';
    try { return new URL(href, location.href).href; } catch { return ''; }
  }
  // A page that declares no icon: /favicon.ico counts only if it's really there (local servers and pages
  // without an icon would otherwise leave a broken image in the sidebar).
  let fallbackChecked = false;
  async function report() {
    let url = declaredIcon();
    if (!url) {
      if (fallbackChecked || location.protocol === 'file:') return;
      fallbackChecked = true;
      const guess = new URL('/favicon.ico', location.href).href;
      try {
        const r = await fetch(guess, { method: 'HEAD', credentials: 'omit', cache: 'force-cache' });
        if (!r.ok || !/image/i.test(r.headers.get('content-type') || 'image')) return;
      } catch { return; }
      url = guess;
    }
    if (url === reported || !alive()) return;
    reported = url;
    showReal();
    try { chrome.runtime.sendMessage({ type: 'realIcon', host: location.hostname, url }).catch(() => {}); } catch { /* reloaded */ }
  }

  // Chrome's mini video window (picture-in-picture) and media controls show the page's icon too, and there it
  // should be the real one. They also look at touch icons, which the tab strip on a computer never uses, and
  // take the one whose size fits; the circle says "any size", so it's only their last choice.
  function showReal() {
    if (!on || !reported || !document.head) return;
    if (!real) {
      real = document.createElement('link');
      real.rel = 'apple-touch-icon';
      real.setAttribute('sizes', '16x16');
      real.dataset.spacesReal = '';
    }
    if (real.href !== reported) real.href = reported;
    if (real.parentNode !== document.head) document.head.append(real);
  }

  function apply() {
    if (!document.head) return;
    report();
    showReal();
    for (const l of pageIcons()) { l.dataset.spacesRel = l.rel; l.rel = 'x-spaces-icon'; }
    if (!mine) {
      mine = document.createElement('link');
      mine.rel = 'icon';
      mine.setAttribute('sizes', 'any');
      mine.href = PLAIN;
    }
    // Only put back when it's gone: moving it to the end on every change of <head> (pages and local dev
    // servers keep adding styles there) made Chrome reload the tab's icon over and over.
    if (mine.parentNode !== document.head) document.head.append(mine);
  }
  function restore() {
    observer?.disconnect();
    observer = null;
    mine?.remove();
    real?.remove();
    dropCircles();
    for (const l of document.querySelectorAll('link[data-spaces-rel]')) { l.rel = l.dataset.spacesRel; delete l.dataset.spacesRel; }
  }
  function start() {
    apply();
    // Sites change their icon (unread counts…): put the circle back, after noting the new real one.
    // React only to icon links coming or changing, not to every change in the page's <head>.
    const touchesIcons = (records) => records.some((r) => (r.type === 'attributes' ? r.target.tagName === 'LINK'
      : [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeName === 'LINK' || n === mine)));
    observer ??= new MutationObserver((records) => { if (on && touchesIcons(records)) apply(); });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['rel', 'href'] });
  }
  function set(value) {
    on = !!value;
    if (on) {
      if (document.head) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      restore();
    }
  }

  try {
    // On by default: only an explicit "off" in Settings turns it off.
    chrome.storage.local.get('plainTabIcons').then((r) => set(r.plainTabIcons !== false), () => {});
    chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.plainTabIcons) set(ch.plainTabIcons.newValue !== false); });
  } catch { /* extension reloaded */ }
})();
