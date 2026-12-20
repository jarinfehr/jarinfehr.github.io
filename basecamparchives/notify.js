/* Basecamp Archives — "Get notified of new archives".
   Uses the browser's own notifications (no outside service). On iPhone and iPad they only work
   once the site has been added to the Home Screen, so the button explains that first. */
{
const API = window.BASECAMP_API;
const btns = [...document.querySelectorAll('[data-bell]')];
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let reg = null;

const b64 = s => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };

function note(html) {
  document.querySelectorAll('.bnote').forEach(n => n.remove());
  const n = document.createElement('div');
  n.className = 'bnote'; n.setAttribute('role', 'status');
  n.innerHTML = `<button type="button" aria-label="Close">×</button>${html}`;
  n.querySelector('button').onclick = () => n.remove();
  document.body.append(n);
  setTimeout(() => n.remove(), 12000);
}

function show(on) {
  btns.forEach(b => {
    b.hidden = false;
    b.classList.toggle('on', on);
    const pill = b.classList.contains('pill');
    b.textContent = on ? (pill ? 'Notifications on' : 'Notifications are on (turn off)') : (pill ? 'Get notified' : 'Get notified of new archives');
    b.setAttribute('aria-pressed', on);
  });
}

async function current() {
  if (!can) return null;
  // only look for an existing sign-up here; nothing is installed until someone taps "Get notified"
  reg = reg || await navigator.serviceWorker.getRegistration('./');
  return reg ? reg.pushManager.getSubscription() : null;
}

async function turnOn() {
  if (ios && !installed) {
    note('<b>On iPhone or iPad:</b> tap the Share button <span aria-hidden="true">⬆︎</span>, choose <b>Add to Home Screen</b>, then open Basecamp from that new icon and tap <b>Get notified</b> there.');
    return;
  }
  if (!can) { note('This browser can’t show notifications. Try Chrome, Edge, Firefox or Safari.'); return; }
  const ok = await Notification.requestPermission();
  if (ok !== 'granted') { note(ok === 'denied' ? 'Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.' : 'No problem. You can turn them on any time.'); return; }
  try {
    reg = reg || await navigator.serviceWorker.register('sw.js', {scope: './'});
    await navigator.serviceWorker.ready;
    const {key} = await (await fetch(API + '/push/key')).json();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(key)});
    const r = await fetch(API + '/push/subscribe', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({subscription: sub.toJSON()})});
    if (!r.ok) throw new Error('save');
    show(true);
    note('<b>You’re all set.</b> You’ll get a notification whenever a new archive is posted.');
  } catch (e) {
    note('Something went wrong turning notifications on. Please try again in a moment.');
  }
}

async function turnOff() {
  try {
    const sub = await current();
    if (sub) {
      fetch(API + '/push/unsubscribe', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({endpoint: sub.endpoint})}).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) {}
  show(false);
  note('Notifications turned off.');
}

btns.forEach(b => b.addEventListener('click', async () => {
  if (b.classList.contains('on')) { if (confirm('Turn off notifications for new archives?')) turnOff(); }
  else turnOn();
}));

(async () => {
  if (!btns.length) return;
  let on = false;
  try { on = !!(await current()) && Notification.permission === 'granted'; } catch (e) {}
  // show the button where notifications can work (or can work once added to the Home Screen)
  if (can || ios) show(on);
})();
}
