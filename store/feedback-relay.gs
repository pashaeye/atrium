// Atrium feedback relay: a Google Apps Script web app that emails feedback from the sidebar to you.
// Not part of the extension package (store/ is left out by build.sh).
//
// Setup (once, ~3 minutes):
//  1. https://script.google.com → New project → paste this file over Code.gs → Save.
//  2. Deploy → New deployment → type "Web app".
//     Execute as: Me.  Who has access: Anyone.  → Deploy, allow access to your account.
//  3. Copy the Web app URL (…/exec) into FEEDBACK_URL in feedback.js.
// Mail goes to the Google account that owns the script; the address is never in the extension.
// After editing this script: Deploy → Manage deployments → ✎ → Version: New version (the URL stays the same).

const MAX_PER_HOUR = 30; // a cap against floods; Gmail itself allows ~100 script emails a day on a free account

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.app !== 'atrium') return reply(false);

    const cache = CacheService.getScriptCache();
    const n = Number(cache.get('sent') || 0);
    if (n >= MAX_PER_HOUR) return reply(false);
    cache.put('sent', String(n + 1), 3600);

    const clean = (s, max) => String(s || '').slice(0, max);
    const message = clean(d.message, 5000).trim();
    const rating = { bad: '😕 Not great', ok: '🙂 Fine', love: '😍 Love it' }[d.rating] || '—';
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '') ? clean(d.email, 200) : '';
    if (!message && rating === '—') return reply(false);

    const firstLine = message.split('\n')[0].slice(0, 60);
    const body = [
      message || '(no text)',
      '',
      '— — —',
      'Rating: ' + rating,
      'Reply to: ' + (email || 'not given'),
      'Atrium ' + clean(d.version, 20) + ' · Chrome ' + clean(d.chrome, 30) + ' · ' + clean(d.os, 20) + ' · ' + clean(d.lang, 20),
    ].join('\n');

    const mail = {
      to: Session.getEffectiveUser().getEmail(),
      subject: 'Atrium feedback · ' + rating + (firstLine ? ' · ' + firstLine : ''),
      body: body,
      name: 'Atrium feedback',
    };
    if (email) mail.replyTo = email; // "Reply" in your mail app answers the person directly
    MailApp.sendEmail(mail);
    return reply(true);
  } catch (err) {
    return reply(false);
  }
}

function reply(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
