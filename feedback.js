// Feedback from the sidebar → an email to the developer. Imported by background.js.
//
// The extension can't send mail itself, so it posts the form to a small Google Apps Script web app
// (store/feedback-relay.gs) that runs in the developer's Google account and emails it to that account.
// The address lives only in that script, never in this package.
// Sent only when you press Send: what you typed, the rating, the email you gave for a reply (optional),
// and the Atrium / Chrome versions and OS. Nothing else.

const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbwJhAXBfMQ2V4cz_l0mW4y0RZgS3XZ_R5UKkNlt-Eon4xCVyr9ihuHIZ1ir_IonL3oG/exec'; // Apps Script → Deploy → Web app URL

const MAX_TEXT = 5000;
const RATINGS = ['bad', 'ok', 'love'];

export const feedbackConfigured = () => !!FEEDBACK_URL;

async function sendFeedback({ rating, message, email }) {
  if (!FEEDBACK_URL) throw new Error('Feedback isn’t set up in this copy of Atrium.');
  const platform = await chrome.runtime.getPlatformInfo().catch(() => ({ os: 'unknown' }));
  const body = {
    app: 'atrium',
    rating: RATINGS.includes(rating) ? rating : '',
    message: String(message || '').trim().slice(0, MAX_TEXT),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim()) ? String(email).trim().slice(0, 200) : '',
    version: chrome.runtime.getManifest().version,
    chrome: /Chrome\/([\d.]+)/.exec(navigator.userAgent)?.[1] || 'unknown',
    os: platform.os,
    lang: navigator.language || '',
  };
  if (!body.message && !body.rating) throw new Error('Write a few words first.');
  // text/plain: Apps Script reads the body as is, and the request needs no CORS preflight.
  const res = await fetch(FEEDBACK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Your message is kept — try again later.'); });
  const reply = await res.json().catch(() => null);
  if (!res.ok || !reply?.ok) throw new Error('Couldn’t send it right now. Your message is kept — try again later.');
}

// Its own listener, outside background.js's serial queue: a slow network must not hold up tab work.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'sendFeedback') return false;
  sendFeedback(msg).then(
    () => sendResponse({ result: true }),
    (e) => sendResponse({ error: String(e?.message || e) }),
  );
  return true;
});

// When Atrium was installed (or first updated to a version that knows about feedback):
// the sidebar asks for feedback once, a week after that.
chrome.runtime.onInstalled.addListener(async () => {
  const { installedAt } = await chrome.storage.local.get('installedAt');
  if (!installedAt) await chrome.storage.local.set({ installedAt: Date.now() });
});
