/* Basecamp Archives — admin: sign in with the passcode, then add, edit, reorder and delete trips,
   photos and videos, change the archive's heading and settings, and send "new archive" notifications.
   Every change is saved to the storage relay right away. */
{
const API = window.BASECAMP_API;
const KEY = 'basecampAdmin';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const WORDS = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty'];
const SCENES = [['lake', 'Lake and tent'], ['peaks', 'Mountains at night'], ['city', 'City skyline']];
const MAX_VIDEO = 24 * 1024 * 1024;
const BM = window.BasecampMap;
const name = t => window.BasecampName(t);
const days = t => window.BasecampDays(t);
const round = n => Math.round(n * 1000) / 1000;
const kind = p => p.type || 'image';
const thumb = p => kind(p) === 'image' ? p.src : p.poster || '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let token = null;
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.expires > Date.now()) token = s.token; } catch (e) {}

let site = null;          // everything saved: { trips, hero, settings }
let draft = null;         // the trip being edited
let isNew = false;
let uploaded = [];        // files uploaded while editing but not saved yet
let pick = null;          // the map used to place this trip's pin
let heroPending = null;   // a new header photo, uploaded but not saved yet
let homeFound = null;     // place search results for "home"
const ui = document.createElement('div');
ui.id = 'adm';
document.body.append(ui);

/* ---------- talking to the relay ---------- */
async function call(path, opts = {}) {
  const r = await fetch(API + path, {...opts, headers: {...(opts.headers || {}), Authorization: 'Bearer ' + token}});
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { signOut(); throw new Error('Your sign-in ran out. Please sign in again.'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again.');
  return d;
}
// Saving sends the whole archive, so first make sure nobody saved a newer copy since this page loaded
// (another tab, phone or computer). Otherwise their changes would be quietly undone.
async function save() {
  const now = await fetch(API + '/site', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
  if (now && Array.isArray(now.trips) && (now.saved || '') !== (site.saved || '')) {
    const e = new Error('The archive was changed somewhere else since you opened this page, maybe on another device. I\'ve loaded the latest copy: please make your change again.');
    e.stale = now;
    throw e;
  }
  const d = await call('/site', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({trips: site.trips, hero: site.hero || {}, settings: site.settings || {}})});
  if (d.saved) site.saved = d.saved;
  return d;
}
const ours = src => typeof src === 'string' && src.startsWith(API + '/photo/');
const dropPhoto = src => ours(src) ? call('/photo/' + src.split('/photo/')[1], {method: 'DELETE'}).catch(() => {}) : null;
const dropItem = p => { dropPhoto(p.src); if (p.poster) dropPhoto(p.poster); };
const friendly = x => x.message === 'Failed to fetch' ? "Couldn't reach the archive. Check your connection and try again." : x.message;

async function shrink(file, max = 2000) {
  // Phone photos are huge; make them at most 2000px across and a few hundred KB.
  const bmp = await createImageBitmap(file, {imageOrientation: 'from-image'});
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not read that photo.')), 'image/jpeg', .85));
}
const upload = (blob, type) => call('/photo', {method: 'POST', headers: {'Content-Type': type}, body: blob});

// a still from the video, used as its thumbnail and as a cover if you pick it
async function posterOf(file) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  const url = URL.createObjectURL(file);
  v.src = url;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 10000); });
    v.currentTime = Math.min(1, (v.duration || 0) / 3);
    await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 4000); });
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
  } catch (e) { return null; } finally { URL.revokeObjectURL(url); }
}
const videoType = f => f.type || ({mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm'}[(f.name.split('.').pop() || '').toLowerCase()] || '');

// a YouTube or Vimeo link, ready to play on the page
function linkVideo(url) {
  let m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (m) return {type: 'embed', src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`, poster: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, link: url, caption: ''};
  m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return {type: 'embed', src: `https://player.vimeo.com/video/${m[1]}`, poster: '', link: url, caption: ''};
  return null;
}

// "July 12–14, 2026" from two dates
function range(a, b) {
  const d1 = new Date(a + 'T12:00'), d2 = new Date((b || a) + 'T12:00');
  if (isNaN(d1)) return '';
  const M = d => d.toLocaleDateString('en-CA', {month: 'long'});
  if (isNaN(d2) || +d1 === +d2) return `${M(d1)} ${d1.getDate()}, ${d1.getFullYear()}`;
  if (d1.getFullYear() !== d2.getFullYear()) return `${M(d1)} ${d1.getDate()}, ${d1.getFullYear()} – ${M(d2)} ${d2.getDate()}, ${d2.getFullYear()}`;
  if (d1.getMonth() !== d2.getMonth()) return `${M(d1)} ${d1.getDate()} – ${M(d2)} ${d2.getDate()}, ${d1.getFullYear()}`;
  return `${M(d1)} ${d1.getDate()}–${d2.getDate()}, ${d1.getFullYear()}`;
}

/* ---------- screens ---------- */
function open(html) {
  ui.innerHTML = `<div class="adm-back"><div class="adm-panel" role="dialog" aria-modal="true">${html}</div></div>`;
  ui.classList.add('on');
  document.documentElement.classList.add('adm-lock');
  const f = ui.querySelector('[autofocus]'); if (f) f.focus();
}
function close() {
  ui.classList.remove('on'); ui.innerHTML = '';
  document.documentElement.classList.remove('adm-lock');
}
function toast(msg, bad) {
  const t = document.createElement('div');
  t.className = 'adm-toast' + (bad ? ' bad' : '');
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), bad ? 9000 : 3200);
}
function busy(on, msg) {
  const b = ui.querySelector('.adm-busy');
  if (b) { b.hidden = !on; b.textContent = msg || 'Saving…'; }
  ui.querySelectorAll('button, input, textarea, select').forEach(el => { el.disabled = on; });
}

function signIn() {
  open(`<header><h2>Admin sign in</h2><button class="adm-x" data-a="close" aria-label="Close">×</button></header>
    <form class="adm-body adm-login">
      <label>Passcode<input type="password" name="pw" autocomplete="current-password" required autofocus></label>
      <p class="adm-err" hidden></p>
      <button class="adm-main" type="submit">Sign in</button>
    </form>`);
  ui.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const err = ui.querySelector('.adm-err'), btn = ui.querySelector('.adm-main');
    err.hidden = true; btn.disabled = true; btn.textContent = 'Checking…';
    try {
      const r = await fetch(API + '/login', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({password: e.target.pw.value})});
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not sign in.');
      token = d.token;
      localStorage.setItem(KEY, JSON.stringify(d));
      bar();
      list();
    } catch (x) {
      err.textContent = friendly(x);
      err.hidden = false; btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
}

function signOut() {
  token = null;
  localStorage.removeItem(KEY);
  bar();
}

/* ---------- the list of trips, the heading and the settings ---------- */
function list() {
  const T = site.trips, hero = site.hero || {}, st = site.settings || {};
  homeFound = null;
  const sorts = (window.BASECAMP_SORTS || []).map(([v, l]) => `<option value="${v}" ${(st.sort || 'custom') === v ? 'selected' : ''}>${l}</option>`).join('');
  const media = t => { const ph = t.photos || [], v = ph.filter(p => kind(p) !== 'image').length, n = ph.length - v; return [n && plural(n, 'photo'), v && plural(v, 'video')].filter(Boolean).join(', ') || 'no photos yet'; };
  open(`<header><h2>Edit the archives</h2><button class="adm-out" data-a="out">Sign out</button><button class="adm-x" data-a="close" aria-label="Close">×</button></header>
    <div class="adm-body">
      ${site.starter ? `<p class="adm-note">These are the starter trips. Your first save copies them into the archive, and from then on everything is edited here.</p>` : ''}
      <div class="adm-row-head"><h3>Trips</h3><button class="adm-main" data-a="add">+ Add a trip</button></div>
      <ol class="adm-trips">${T.length ? T.map((t, i) => `<li>
        <div><strong>${esc(name(t) && name(t) !== t.title ? `${name(t)}: ${t.title}` : t.title)}</strong><span>${[t.when, days(t) ? plural(days(t), 'day') : '', t.place, media(t)].filter(Boolean).map(esc).join(' · ')}</span></div>
        <div class="adm-btns">
          <button data-a="up" data-i="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button>
          <button data-a="down" data-i="${i}" aria-label="Move down" ${i < T.length - 1 ? '' : 'disabled'}>↓</button>
          <button data-a="edit" data-i="${i}">Edit</button>
          <button data-a="notify" data-i="${i}" title="Send a notification about this trip">Notify</button>
          <button class="adm-del" data-a="del" data-i="${i}">Delete</button>
        </div></li>`).join('') : '<li class="adm-none">No trips yet. Add your first one.</li>'}</ol>
      <details class="adm-more"><summary>Archive heading and header photo</summary>
        <label>Big headline<input name="ht" value="${esc(hero.title || '')}" placeholder="Adventures worth archiving"></label>
        <label>Line under it<input name="hx" value="${esc(hero.text || '')}" placeholder="Camping trips, road trips and everything in between, kept here to look back on."></label>
        <div class="adm-hero">
          <div class="adm-hero-pic">${heroPending || hero.image ? `<img src="${esc(heroPending || hero.image)}" alt="">` : '<span>Using the drawn mountain scene</span>'}</div>
          <div class="adm-btns">
            <label class="adm-upload">${hero.image ? 'Change photo' : '+ Add a header photo'}<input type="file" accept="image/*" data-hero hidden></label>
            ${hero.image ? '<button type="button" data-a="hero-x">Use the drawing instead</button>' : ''}
          </div>
          <label>Which part of the photo to keep in view<select name="hf">${[['50% 50%', 'Middle'], ['50% 25%', 'Top'], ['50% 75%', 'Bottom'], ['25% 50%', 'Left'], ['75% 50%', 'Right']].map(([v, l]) => `<option value="${v}" ${(hero.focus || '50% 50%') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <p class="adm-tip">Best: a wide, sideways photo with the sky or horizon in the top half, since the title card covers the lower left.</p>
        </div>
        <button data-a="hero">Save heading</button>
      </details>
      <details class="adm-more"><summary>Archive settings</summary>
        <label>How the archives are sorted when someone opens the page<select name="ss">${sorts}</select><small>Visitors can still pick another order.</small></label>
        <label class="adm-check"><input type="checkbox" name="sd" ${st.showDays !== false ? 'checked' : ''}> Show how many days each trip was on its card (uses the trip's dates)</label>
        <fieldset><legend>Home (for "furthest" and "closest")</legend>
          <p class="adm-pin" data-homenote>${st.home ? `Home is set to ${esc(st.home.name)}.` : 'Not set yet. Search for your town.'}</p>
          <div class="adm-add adm-find"><input name="hq" type="search" placeholder="Your town" autocomplete="off"><button type="button" data-a="home-find">Search</button></div>
          <ul class="adm-results" data-home hidden></ul>
        </fieldset>
        <button data-a="settings">Save settings</button>
      </details>
      <p class="adm-busy" hidden></p>
    </div>
    <footer><button data-a="out">Sign out</button><button data-a="close">Done</button></footer>`);
  ui.querySelector('[data-hero]').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    const box = ui.querySelector('.adm-hero-pic');
    box.innerHTML = '<span>Uploading…</span>';
    try {
      const d = await upload(await shrink(file, 2400), 'image/jpeg');
      if (heroPending) dropPhoto(heroPending);
      heroPending = d.src;
      box.innerHTML = `<img src="${esc(d.src)}" alt="">`;
      saveHero('Header photo saved.');
    } catch (x) { box.innerHTML = `<span>${esc(friendly(x))}</span>`; }
  });
  ui.querySelector('[name=hq]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); findHome(); } });
}

function saveHero(msg) {
  const title = ui.querySelector('[name=ht]').value.trim(), text = ui.querySelector('[name=hx]').value.trim(), focus = ui.querySelector('[name=hf]').value;
  const image = heroPending || (site.hero || {}).image || '';
  listAction(() => {
    const old = (site.hero || {}).image;
    site.hero = {title, text, image, focus};
    return () => { heroPending = null; if (old && old !== image) dropPhoto(old); };
  }, msg, true);
}

async function findHome() {
  const q = ui.querySelector('[name=hq]').value.trim(), out = ui.querySelector('[data-home]');
  if (!q) return;
  out.hidden = false; out.innerHTML = '<li class="adm-gmsg">Searching…</li>';
  try {
    const res = await BM.search(q);
    homeFound = res;
    out.innerHTML = res.length ? res.map((r, i) => `<li><button type="button" data-a="home-pick" data-i="${i}"><strong>${esc(r.name)}</strong><span>${esc(r.label)}</span></button></li>`).join('') : '<li class="adm-gmsg">Nothing found. Try a nearby town.</li>';
  } catch (x) { out.innerHTML = `<li class="adm-gmsg">${esc(x.message)}</li>`; }
}

/* ---------- one trip ---------- */
function blank() {
  const used = site.trips.filter(t => /^basecamp /i.test(name(t))).length;
  return {slug: '', label: `Basecamp ${WORDS[used] || used + 1}`, title: '', place: '', start: '', end: '', when: '', kind: '', crew: ['Me', 'Wilson'], scene: 'lake', cover: '', summary: '', story: [], notes: [], photos: []};
}

function crewChips() {
  return draft.crew.map((n, i) => `<span class="adm-chip">${esc(n)}<button type="button" data-a="crew-x" data-i="${i}" aria-label="Remove ${esc(n)}">×</button></span>`).join('');
}

const isCover = p => !!thumb(p) && draft.cover === thumb(p);
const badge = p => kind(p) === 'image' ? '' : `<span class="adm-play" aria-hidden="true">${kind(p) === 'embed' ? 'Link' : 'Video'}</span>`;
const pic = p => thumb(p) ? `<img src="${esc(thumb(p))}" alt="" draggable="false">` : `<div class="adm-nopic">${kind(p) === 'video' ? 'Video' : 'Video link'}</div>`;

// the small thumbnails used to drag things into order
function arrange() {
  return draft.photos.map((p, i) => `<div class="adm-th${isCover(p) ? ' cover' : ''}" data-i="${i}" data-drag title="${esc(p.caption || `Item ${i + 1}`)}">${pic(p)}${badge(p)}<b>${i + 1}</b></div>`).join('');
}

// the bigger cards with captions, cover, move and remove
function photoGrid() {
  return draft.photos.length ? draft.photos.map((p, i) => `<div class="adm-ph${isCover(p) ? ' cover' : ''}" data-i="${i}">
    <div class="adm-ph-top"><span class="adm-handle" data-drag title="Drag to move" aria-hidden="true">⠿</span><span class="adm-num">${i + 1}</span>${kind(p) !== 'image' ? `<span class="adm-kind">${kind(p) === 'embed' ? 'Video link' : 'Video'}</span>` : ''}</div>
    <div class="adm-ph-pic">${pic(p)}${badge(p)}</div>
    <input data-cap="${i}" value="${esc(p.caption || '')}" placeholder="Caption (optional)">
    <div class="adm-btns">
      ${thumb(p) ? `<button type="button" data-a="ph-cover" data-i="${i}">${isCover(p) ? '★ Cover' : '☆ Make cover'}</button>` : ''}
      <button type="button" data-a="ph-left" data-i="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>←</button>
      <button type="button" data-a="ph-right" data-i="${i}" aria-label="Move later" ${i < draft.photos.length - 1 ? '' : 'disabled'}>→</button>
      <button type="button" class="adm-del" data-a="ph-del" data-i="${i}" aria-label="Remove">✕</button>
    </div></div>`).join('') : '<p class="adm-none">No photos or videos yet.</p>';
}
const mediaCount = () => { const v = draft.photos.filter(p => kind(p) !== 'image').length, n = draft.photos.length - v; return [n && plural(n, 'photo'), v && plural(v, 'video')].filter(Boolean).join(', ') || 'none yet'; };

function pinNote() {
  return BM.has(draft) ? `Pin at ${draft.lat}, ${draft.lon}` : 'No pin yet. Search for the place, or tap the map.';
}

function edit(i) {
  isNew = i == null;
  const src = isNew ? blank() : site.trips[i];
  draft = JSON.parse(JSON.stringify(src));
  draft.ref = isNew ? null : src;
  draft.index = i;
  draft.label = name(draft);
  draft.crew = [].concat(draft.crew || []);
  draft.photos = draft.photos || [];
  uploaded = [];
  const scenes = SCENES.map(([v, l]) => `<option value="${v}" ${draft.scene === v ? 'selected' : ''}>${l}</option>`).join('');
  let gridOpen = draft.photos.length <= 6;
  try { const s = localStorage.getItem('basecampGrid'); if (s) gridOpen = s === 'open'; } catch (e) {}
  open(`<header><h2>${isNew ? 'Add a trip' : 'Edit trip'}</h2><button class="adm-x" data-a="cancel" aria-label="Close">×</button></header>
    <form class="adm-body adm-form" novalidate>
      <div class="adm-two">
        <label>Archive name<input name="label" value="${esc(draft.label)}" placeholder="Basecamp Three, City Limits…"><small>The series name above the trip, like "Basecamp One" or "City Limits".</small></label>
        <label>Trip name<input name="title" value="${esc(draft.title)}" required placeholder="Beauvais Lake" autofocus></label>
      </div>
      <div class="adm-two">
        <label>First day<input type="date" name="start" value="${esc(draft.start || '')}"></label>
        <label>Last day<input type="date" name="end" value="${esc(draft.end || '')}"><small class="adm-days">${days(draft) ? plural(days(draft), 'day') : 'Used for the day count and sorting.'}</small></label>
      </div>
      <div class="adm-two">
        <label>When (as shown on the page)<input name="when" value="${esc(draft.when)}" placeholder="July 12–14, 2026"><small>Fills in from the dates if left empty.</small></label>
        <label>Where<input name="place" value="${esc(draft.place)}" placeholder="Beauvais Lake Provincial Park, Alberta"></label>
      </div>
      <div class="adm-two">
        <label>Type of trip<input name="kind" value="${esc(draft.kind)}" placeholder="Camping, Road trip, City trip…"></label>
        <label>Drawing (shown until there's a cover photo)<select name="scene">${scenes}</select></label>
      </div>
      <fieldset><legend>Who went</legend>
        <div class="adm-chips">${crewChips()}</div>
        <div class="adm-add"><input name="who" placeholder="Add a name"><button type="button" data-a="crew-add">Add</button></div>
      </fieldset>
      <label>Short summary (for the trip card and notifications)<textarea name="summary" rows="2">${esc(draft.summary)}</textarea></label>
      <label>The story<textarea name="story" rows="8" placeholder="Leave an empty line between paragraphs.">${esc((draft.story || []).join('\n\n'))}</textarea></label>
      <label>Field notes (one per line: favourite moments, food, funny quotes)<textarea name="notes" rows="5">${esc((draft.notes || []).join('\n'))}</textarea></label>
      <fieldset class="adm-media"><legend>Photos and videos <span class="adm-count">(${mediaCount()})</span></legend>
        <div class="adm-btns adm-media-add">
          <label class="adm-upload">+ Add photos or videos<input type="file" accept="image/*,video/*" multiple hidden data-files></label>
          <button type="button" data-a="link-open">+ YouTube or Vimeo link</button>
        </div>
        <div class="adm-add adm-link" hidden><input name="vlink" type="url" placeholder="Paste a YouTube or Vimeo link"><button type="button" data-a="link-add">Add</button></div>
        <p class="adm-tip">Videos can be up to 24 MB (about 30–60 seconds from a phone). For longer ones, upload to YouTube as "Unlisted" and paste the link.</p>
        <p class="adm-up" hidden></p>
        <div class="adm-arrange-wrap"${draft.photos.length ? '' : ' hidden'}>
          <h4>Arrange <small>Drag a thumbnail to move it (on a phone, press and hold it first). This is the order on the page.</small></h4>
          <div class="adm-arrange">${arrange()}</div>
        </div>
        <details class="adm-grid"${gridOpen ? ' open' : ''}><summary>Captions, cover and remove</summary>
          <div class="adm-phs">${photoGrid()}</div>
        </details>
      </fieldset>
      <fieldset><legend>Pin on the map</legend>
        <div class="adm-add adm-find"><input name="find" type="search" placeholder="Search a place: Jasper, Kelowna, Banff…" autocomplete="off"><button type="button" data-a="find">Search</button></div>
        <ul class="adm-results" hidden></ul>
        <div class="adm-gmap"><div class="adm-gmsg">Loading the map…</div></div>
        <p class="adm-pin">${pinNote()}</p>
        <div class="adm-two">
          <label>Province or state<input name="region" value="${esc(draft.region)}" placeholder="Alberta"><small>Fills in by itself.</small></label>
          <label>Country<input name="country" value="${esc(draft.country)}" placeholder="Canada"></label>
        </div>
        <details class="adm-more"><summary>Exact coordinates</summary>
          <div class="adm-two"><label>Latitude<input name="lat" inputmode="decimal" value="${draft.lat ?? ''}"></label><label>Longitude<input name="lon" inputmode="decimal" value="${draft.lon ?? ''}"></label></div>
        </details>
        <button type="button" data-a="pin-x">No pin for this trip</button>
      </fieldset>
      <p class="adm-err" hidden></p>
      <p class="adm-busy" hidden></p>
    </form>
    <footer><button data-a="cancel">Cancel</button><button class="adm-main" data-a="save">${isNew ? 'Add trip' : 'Save changes'}</button></footer>`);
  wireForm();
}

function readForm(coords = true) {
  const f = ui.querySelector('.adm-form');
  if (!f) return;
  const v = n => f.elements[n].value.trim();
  Object.assign(draft, {label: v('label'), title: v('title'), start: v('start'), end: v('end'), place: v('place'), when: v('when'), kind: v('kind'), scene: v('scene'), summary: v('summary')});
  draft.story = f.elements.story.value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  draft.notes = f.elements.notes.value.split('\n').map(s => s.trim()).filter(Boolean);
  // captions are kept on each photo as you type (see the 'input' listener), so they move with it
  if (!coords) return;
  draft.region = v('region'); draft.country = v('country');
  const lat = parseFloat(v('lat')), lon = parseFloat(v('lon'));
  if (isFinite(lat) && isFinite(lon)) { draft.lat = lat; draft.lon = lon; } else { delete draft.lat; delete draft.lon; }
}

function redraw(part) {
  if (part === 'crew') ui.querySelector('.adm-chips').innerHTML = crewChips();
  if (part === 'photos') {
    ui.querySelector('.adm-phs').innerHTML = photoGrid();
    ui.querySelector('.adm-arrange').innerHTML = arrange();
    ui.querySelector('.adm-arrange-wrap').hidden = !draft.photos.length;
    ui.querySelector('.adm-count').textContent = `(${mediaCount()})`;
  }
  if (part === 'map') {
    const f = ui.querySelector('.adm-form');
    f.elements.lat.value = draft.lat ?? ''; f.elements.lon.value = draft.lon ?? '';
    f.elements.region.value = draft.region || ''; f.elements.country.value = draft.country || '';
    ui.querySelector('.adm-pin').textContent = pinNote();
    if (pick) pick.pin();
  }
}

// move item i to position j (photos keep their own captions, so nothing gets mixed up)
function move(i, j) {
  if (i === j || j < 0 || j >= draft.photos.length) return;
  const [p] = draft.photos.splice(i, 1);
  draft.photos.splice(j, 0, p);
  redraw('photos');
}

/* drag to reorder, with a mouse or a finger. Slides the other items out of the way as you go. */
function sortable(box) {
  let d = null;
  const items = () => [...box.querySelectorAll(':scope > [data-i]')];
  const flip = change => {
    const els = items(), before = new Map(els.map(el => [el, el.getBoundingClientRect()]));
    change();
    for (const el of els) {
      if (el === d.item) continue;
      const a = before.get(el), b = el.getBoundingClientRect();
      if (a.left !== b.left || a.top !== b.top) el.animate([{transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`}, {transform: 'none'}], {duration: 220, easing: 'ease-out'});
    }
  };
  box.addEventListener('pointerdown', e => {
    if (e.button || !draft) return;
    const item = e.target.closest('[data-i]');
    if (!item || item.parentElement !== box) return;
    const handle = e.target.closest('[data-drag]');
    const anywhere = e.pointerType === 'mouse' && !e.target.closest('input, button, textarea, select, a');
    if (!handle && !anywhere) return;
    d = {item, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, tx: 0, ty: 0};
    // on a phone, the thumbnails need a press-and-hold first, so a normal swipe still scrolls
    if (e.pointerType === 'touch' && handle === item) {
      d.hold = true;
      const mine = d;
      d.timer = setTimeout(() => { if (d === mine) { d.armed = true; item.classList.add('adm-armed'); if (navigator.vibrate) navigator.vibrate(12); } }, 300);
      return;
    }
    if (handle) e.preventDefault();
  });
  // once a thumbnail is held, stop the page from scrolling while it's dragged
  box.addEventListener('touchmove', e => { if (d && (d.armed || d.on)) e.preventDefault(); }, {passive: false});
  box.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    if (d.hold && !d.armed) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) { clearTimeout(d.timer); d = null; } return; }
    if (!d.on) {
      if (!d.armed && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      d.on = true;
      try { box.setPointerCapture(e.pointerId); } catch (x) {}
      box.classList.add('adm-sorting'); d.item.classList.add('adm-dragging');
      const sel = document.getSelection(); if (sel) sel.removeAllRanges();
      d.lx = d.x; d.ly = d.y;
    }
    e.preventDefault();
    // the item follows the pointer
    d.tx += e.clientX - d.lx; d.ty += e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY;
    d.item.style.translate = `${d.tx}px ${d.ty}px`;
    const over = document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest('[data-i]')).find(el => el && el !== d.item && el.parentElement === box);
    if (over) {
      const list = items(), after = list.indexOf(over) > list.indexOf(d.item);
      const a = d.item.getBoundingClientRect();
      flip(() => over[after ? 'after' : 'before'](d.item));
      // keep the dragged item under the pointer after it changes place
      const b = d.item.getBoundingClientRect();
      d.tx += a.left - b.left; d.ty += a.top - b.top;
      d.item.style.translate = `${d.tx}px ${d.ty}px`;
    }
    // scroll the panel when dragging near its top or bottom edge
    const body = ui.querySelector('.adm-body');
    if (body) { const r = body.getBoundingClientRect(); if (e.clientY < r.top + 50) body.scrollTop -= 12; else if (e.clientY > r.bottom - 50) body.scrollTop += 12; }
  });
  const end = e => {
    if (!d || e.pointerId !== d.id) return;
    const was = d; d = null;
    clearTimeout(was.timer);
    was.item.classList.remove('adm-armed');
    if (!was.on) return;
    box.classList.remove('adm-sorting'); was.item.classList.remove('adm-dragging'); was.item.style.translate = '';
    const order = items().map(el => +el.dataset.i);
    if (order.some((v, k) => v !== k)) { draft.photos = order.map(k => draft.photos[k]); redraw('photos'); }
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
}

// put the pin somewhere, then fill in the province/state and country for it
async function placeAt(lat, lon, info) {
  readForm();
  draft.lat = round(lat); draft.lon = round(lon);
  if (info) Object.assign(draft, {region: info.region, country: info.country});
  redraw('map');
  if (!info) {
    try {
      const r = await BM.reverse(draft.lat, draft.lon);
      if (draft && draft.lat === round(lat) && draft.lon === round(lon)) { readForm(); Object.assign(draft, {region: r.region, country: r.country}); redraw('map'); }
    } catch (e) {}
  }
}

async function wireMap() {
  pick = null;
  const box = ui.querySelector('.adm-gmap');
  try { await BM.load(); } catch (x) { box.innerHTML = '<div class="adm-gmsg">The map could not load. You can still type the coordinates under "Exact coordinates".</div>'; return; }
  if (!box.isConnected) return;
  box.innerHTML = '';
  const map = new maplibregl.Map({container: box, style: BM.style(), center: BM.has(draft) ? [draft.lon, draft.lat] : [-114, 51], zoom: BM.has(draft) ? 6 : 3.5, attributionControl: {compact: true}, maxPitch: 0});
  map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  map.addControl(BM.viewControl(), 'bottom-left');
  map.on('style.load', () => { BM.addViews(map); BM.setView(map, BM.savedView()); });
  const others = site.trips.filter(t => t !== draft.ref && BM.has(t));
  others.forEach(t => { const d = document.createElement('div'); d.className = 'adm-other'; d.title = t.title; new maplibregl.Marker({element: d}).setLngLat([t.lon, t.lat]).addTo(map); });
  const dot = document.createElement('div'); dot.className = 'adm-dot';
  const marker = new maplibregl.Marker({element: dot, draggable: true, anchor: 'center'});
  marker.on('dragend', () => { const p = marker.getLngLat(); placeAt(p.lat, p.lng); });
  map.on('click', e => placeAt(e.lngLat.lat, e.lngLat.lng));
  pick = {
    map,
    pin(fly) {
      if (BM.has(draft)) { marker.setLngLat([draft.lon, draft.lat]).addTo(map); if (fly) map.flyTo({center: [draft.lon, draft.lat], zoom: Math.max(map.getZoom(), 7)}); }
      else marker.remove();
    },
  };
  pick.pin();
}

async function find() {
  const f = ui.querySelector('.adm-form'), out = ui.querySelector('.adm-form .adm-results');
  const q = f.elements.find.value.trim();
  if (!q) return;
  out.hidden = false; out.innerHTML = '<li class="adm-gmsg">Searching…</li>';
  try {
    const res = await BM.search(q);
    out.innerHTML = res.length ? res.map((r, i) => `<li><button type="button" data-a="found" data-i="${i}"><strong>${esc(r.name)}</strong><span>${esc(r.label)}</span></button></li>`).join('') : '<li class="adm-gmsg">Nothing found. Try a nearby town, or tap the map.</li>';
    out._res = res;
  } catch (x) { out.innerHTML = `<li class="adm-gmsg">${esc(x.message)}</li>`; }
}

async function addFiles(files) {
  const note = ui.querySelector('.adm-up');
  note.hidden = false;
  let done = 0, failed = 0, big = 0;
  for (const [k, file] of files.entries()) {
    const video = /^video\//.test(file.type) || /\.(mp4|m4v|mov|webm)$/i.test(file.name);
    if (note.isConnected) note.textContent = `Uploading ${video ? 'video' : 'photo'} ${k + 1} of ${files.length}…`;
    try {
      if (video) {
        if (file.size > MAX_VIDEO) { big++; continue; }
        const d = await upload(file, videoType(file));
        uploaded.push(d.src);
        const item = {type: 'video', src: d.src, poster: '', caption: ''};
        const still = await posterOf(file);
        if (still) { const pd = await upload(still, 'image/jpeg').catch(() => null); if (pd) { item.poster = pd.src; uploaded.push(pd.src); } }
        if (!draft) return;
        draft.photos.push(item);
        if (!draft.cover && item.poster) draft.cover = item.poster;
      } else {
        const d = await upload(await shrink(file), 'image/jpeg');
        uploaded.push(d.src);
        if (!draft) return;
        draft.photos.push({src: d.src, caption: ''});
        if (!draft.cover) draft.cover = d.src;
      }
      done++;
      redraw('photos');
    } catch (x) { failed++; }
  }
  note.textContent = [done && `${done} added. Remember to save.`, failed && `${failed} couldn't be uploaded.`, big && `${big} video${big === 1 ? ' is' : 's are'} over 24 MB. Trim ${big === 1 ? 'it' : 'them'}, or upload to YouTube and paste the link.`].filter(Boolean).join(' ');
}

function wireForm() {
  wireMap();
  const f = ui.querySelector('.adm-form');
  f.addEventListener('submit', e => e.preventDefault());
  f.elements.who.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addCrew(); } });
  ['lat', 'lon'].forEach(n => f.elements[n].addEventListener('change', () => { readForm(); redraw('map'); if (pick) pick.pin(true); }));
  f.elements.find.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
  f.elements.vlink.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } });
  // dates: show the day count, and fill in "When" if it's empty or was filled in from the dates
  let auto = draft.when && draft.when === range(draft.start, draft.end) ? draft.when : '';
  const dates = () => {
    if (f.elements.end.value && f.elements.start.value && f.elements.end.value < f.elements.start.value) f.elements.end.value = f.elements.start.value;
    f.elements.end.min = f.elements.start.value || '';
    const t = {start: f.elements.start.value, end: f.elements.end.value};
    ui.querySelector('.adm-days').textContent = days(t) ? plural(days(t), 'day') : 'Used for the day count and sorting.';
    const r = range(t.start, t.end);
    if (r && (!f.elements.when.value.trim() || f.elements.when.value === auto)) { f.elements.when.value = r; auto = r; }
  };
  f.elements.start.addEventListener('change', dates);
  f.elements.end.addEventListener('change', dates);
  ui.querySelector('[data-files]').addEventListener('change', e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) addFiles(files);
  });
  ui.querySelector('.adm-grid').addEventListener('toggle', e => { try { localStorage.setItem('basecampGrid', e.target.open ? 'open' : 'closed'); } catch (x) {} });
  sortable(ui.querySelector('.adm-arrange'));
  sortable(ui.querySelector('.adm-phs'));
}

function addLink() {
  const input = ui.querySelector('[name=vlink]');
  const item = linkVideo(input.value.trim());
  const note = ui.querySelector('.adm-up');
  note.hidden = false;
  if (!item) { note.textContent = "That doesn't look like a YouTube or Vimeo link."; return; }
  draft.photos.push(item);
  if (!draft.cover && item.poster) draft.cover = item.poster;
  input.value = '';
  note.textContent = 'Video link added. Remember to save.';
  redraw('photos');
}

function addCrew() {
  const input = ui.querySelector('[name=who]');
  const n = input.value.trim();
  if (n && !draft.crew.includes(n)) draft.crew.push(n);
  input.value = '';
  redraw('crew');
  input.focus();
}

function slugFor(title) {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 40) || 'trip';
  let s = base, n = 2;
  while (site.trips.some(t => t.slug === s)) s = `${base}-${n++}`;
  return s;
}

async function saveTrip() {
  readForm();
  const err = ui.querySelector('.adm-err');
  if (!draft.title) { err.textContent = 'Give the trip a name first.'; err.hidden = false; return; }
  if (draft.start && draft.end && draft.end < draft.start) { err.textContent = 'The last day is before the first day.'; err.hidden = false; return; }
  err.hidden = true;
  const {ref, index} = draft;
  const out = {...draft};
  delete out.ref; delete out.index; delete out.number;
  if (!out.when && out.start) out.when = range(out.start, out.end);
  if (!out.start) { delete out.start; delete out.end; }
  if (!out.slug) out.slug = slugFor(out.title);
  if (out.cover && !out.photos.some(p => thumb(p) === out.cover) && ours(out.cover)) out.cover = '';
  const before = site.trips.slice();
  if (isNew) site.trips.push(out); else site.trips[index] = out;
  const wasNew = isNew;
  busy(true);
  try {
    await save();
    site.starter = false;
    // photos and videos removed while editing are deleted from storage once the save worked
    const kept = new Set(out.photos.flatMap(p => [p.src, p.poster]).filter(Boolean));
    (ref && ref.photos || []).forEach(p => [p.src, p.poster].forEach(s => { if (s && !kept.has(s)) dropPhoto(s); }));
    uploaded = [];
    draft = null;
    if (wasNew) { toast('Trip added.'); notify(site.trips.length - 1, out.slug); }
    else { toast('Changes saved.'); refresh(out.slug); }
  } catch (x) {
    site.trips = before;
    busy(false);
    err.textContent = x.stale ? 'The archive was changed somewhere else since you opened this page, maybe on another device. Copy any writing you want to keep, refresh the page, then make your change again.' : friendly(x);
    err.hidden = false;
  }
}

function cancelEdit() {
  uploaded.forEach(dropPhoto);
  uploaded = [];
  draft = null;
  list();
}

function adopt(now) {
  site = JSON.parse(JSON.stringify(now));
  site.trips = site.trips || [];
  window.BASECAMP = JSON.parse(JSON.stringify(now));
}
// redo: the change only touches the heading or settings, so it can be safely redone on a newer copy
async function listAction(fn, msg, redo) {
  const before = JSON.stringify(site);
  busy(true);
  try {
    let after = fn();
    try { await save(); }
    catch (x) { if (!(redo && x.stale)) throw x; adopt(x.stale); after = fn(); await save(); }
    site.starter = false; if (after) after(); toast(msg); refresh();
  } catch (x) {
    if (x.stale) adopt(x.stale); else site = JSON.parse(before);
    busy(false); toast(friendly(x), true); list();
  }
}

/* ---------- "new archive" notification ---------- */
async function notify(i, slugAfter) {
  const t = site.trips[i];
  const n = name(t);
  const abs = s => s ? new URL(s, location.href).href : '';
  const url = new URL(`trip.html?t=${encodeURIComponent(t.slug)}`, new URL('./', location.href)).href;
  const first = (t.summary || (t.story || [])[0] || '').trim();
  const body = first.length > 150 ? first.slice(0, 147).replace(/\s+\S*$/, '') + '…' : first;
  const title = `New archive: ${n && n !== t.title ? `${n} · ${t.title}` : t.title}`;
  const image = abs(t.cover);
  open(`<header><h2>Tell everyone?</h2><button class="adm-x" data-a="n-skip" aria-label="Close">×</button></header>
    <div class="adm-body">
      <p class="adm-reach">Checking who has notifications on…</p>
      <div class="adm-npre">${image ? `<img src="${esc(image)}" alt="">` : ''}<div><small>Basecamp Archives</small><strong data-nt>${esc(title)}</strong><span data-nb>${esc(body)}</span></div></div>
      <label>Title<input name="nt" value="${esc(title)}" maxlength="120"></label>
      <label>Message<textarea name="nb" rows="3" maxlength="240">${esc(body)}</textarea></label>
      <p class="adm-tip">Tapping the notification opens this trip. The photo shows on Android and computers; iPhones show the text.</p>
      <p class="adm-err" hidden></p><p class="adm-busy" hidden></p>
    </div>
    <footer><button data-a="n-skip">${slugAfter ? 'Not now' : 'Cancel'}</button><button class="adm-main" data-a="n-send">Send notification</button></footer>`);
  const p = ui.querySelector('.adm-panel');
  p._n = {url, image, slugAfter, tag: 'trip-' + t.slug};
  p.querySelector('[name=nt]').addEventListener('input', e => p.querySelector('[data-nt]').textContent = e.target.value);
  p.querySelector('[name=nb]').addEventListener('input', e => p.querySelector('[data-nb]').textContent = e.target.value);
  try {
    const {count} = await call('/push/count');
    const reach = ui.querySelector('.adm-reach');
    if (reach) reach.textContent = count ? `${plural(count, 'phone or computer')} ${count === 1 ? 'has' : 'have'} notifications turned on.`.replace('phone or computers', 'phones or computers') : 'Nobody has turned notifications on yet. They can tap "Get notified" on the archive page.';
  } catch (x) { const reach = ui.querySelector('.adm-reach'); if (reach) reach.textContent = ''; }
}

async function sendNotify() {
  const p = ui.querySelector('.adm-panel'), n = p._n;
  const title = p.querySelector('[name=nt]').value.trim(), body = p.querySelector('[name=nb]').value.trim();
  const err = p.querySelector('.adm-err');
  if (!title) { err.textContent = 'Add a title.'; err.hidden = false; return; }
  busy(true, 'Sending…');
  try {
    const r = await call('/notify', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({title, body, url: n.url, image: n.image, tag: n.tag})});
    toast(r.sent ? `Sent to ${plural(r.sent, 'device')}.` : 'Sent. (Nobody has notifications on yet.)');
    if (n.slugAfter) refresh(n.slugAfter); else list();
  } catch (x) { busy(false); err.textContent = friendly(x); err.hidden = false; }
}

// after a change, show it: reload the page (keeping the panel closed) so the animations replay with the new content
function refresh(slug) {
  close();
  const page = document.body.dataset.page;
  const here = new URLSearchParams(location.search).get('t');
  if (page === 'trip' && slug) location.href = `trip.html?t=${encodeURIComponent(slug)}`;
  else if (page === 'trip' && !site.trips.some(t => t.slug === here)) location.href = './';
  else location.reload();
}

/* ---------- clicks ---------- */
ui.addEventListener('input', e => {
  const c = e.target.closest('[data-cap]');
  if (c && draft && draft.photos[+c.dataset.cap]) draft.photos[+c.dataset.cap].caption = c.value;
});
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) { if (e.target.classList.contains('adm-back') && !draft && !ui.querySelector('[data-a=n-send]')) close(); return; }
  const a = b.dataset.a, i = +b.dataset.i;
  if (a === 'close') { draft = null; if (heroPending) { dropPhoto(heroPending); heroPending = null; } close(); }
  if (a === 'out') { signOut(); draft = null; close(); toast('Signed out.'); }
  if (a === 'add') edit(null);
  if (a === 'edit') edit(i);
  if (a === 'cancel') cancelEdit();
  if (a === 'save') saveTrip();
  if (a === 'notify') notify(i);
  if (a === 'n-send') sendNotify();
  if (a === 'n-skip') { const n = ui.querySelector('.adm-panel')._n; if (n && n.slugAfter) refresh(n.slugAfter); else list(); }
  if (a === 'up' || a === 'down') {
    const j = a === 'up' ? i - 1 : i + 1;
    listAction(() => { const t = site.trips; [t[i], t[j]] = [t[j], t[i]]; }, 'Order saved.');
  }
  if (a === 'del') {
    const t = site.trips[i];
    if (!confirm(`Delete "${t.title}" and all its photos and videos? This can't be undone.`)) return;
    listAction(() => { site.trips.splice(i, 1); return () => (t.photos || []).forEach(dropItem); }, 'Trip deleted.');
  }
  if (a === 'hero') {
    saveHero('Heading saved.');
  }
  if (a === 'hero-x') {
    if (heroPending) { dropPhoto(heroPending); heroPending = null; }
    listAction(() => { const old = (site.hero || {}).image; site.hero = {...(site.hero || {}), image: ''}; return () => { if (old) dropPhoto(old); }; }, 'Back to the drawing.', true);
  }
  if (a === 'settings') {
    const sort = ui.querySelector('[name=ss]').value, showDays = ui.querySelector('[name=sd]').checked;
    const home = ui.querySelector('.adm-panel')._home || (site.settings || {}).home || null;
    if (heroPending) { dropPhoto(heroPending); heroPending = null; }
    listAction(() => { site.settings = {...(site.settings || {}), sort, showDays, home}; }, 'Settings saved.', true);
  }
  if (a === 'home-find') findHome();
  if (a === 'home-pick') {
    const r = homeFound[i], p = ui.querySelector('.adm-panel');
    p._home = {name: r.name + (r.region ? ', ' + r.region : ''), lat: round(r.lat), lon: round(r.lon)};
    ui.querySelector('[data-home]').hidden = true;
    ui.querySelector('[data-homenote]').textContent = `Home will be ${p._home.name}. Press "Save settings".`;
  }
  if (a === 'crew-add') addCrew();
  if (a === 'crew-x') { draft.crew.splice(i, 1); redraw('crew'); }
  if (a === 'ph-cover') { const s = thumb(draft.photos[i]); draft.cover = draft.cover === s ? '' : s; redraw('photos'); }
  if (a === 'ph-left') move(i, i - 1);
  if (a === 'ph-right') move(i, i + 1);
  if (a === 'ph-del') { const [p] = draft.photos.splice(i, 1); if (draft.cover && draft.cover === thumb(p)) { const n = draft.photos.find(thumb); draft.cover = n ? thumb(n) : ''; } redraw('photos'); }
  if (a === 'link-open') { const l = ui.querySelector('.adm-link'); l.hidden = !l.hidden; if (!l.hidden) l.querySelector('input').focus(); }
  if (a === 'link-add') addLink();
  if (a === 'pin-x') { readForm(); delete draft.lat; delete draft.lon; redraw('map'); }
  if (a === 'find') find();
  if (a === 'found') {
    const out = ui.querySelector('.adm-form .adm-results'), r = out._res[i];
    out.hidden = true;
    placeAt(r.lat, r.lon, r).then(() => pick && pick.pin(true));
    if (!ui.querySelector('.adm-form').elements.place.value.trim()) ui.querySelector('.adm-form').elements.place.value = r.name + (r.region ? ', ' + r.region : '');
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && ui.classList.contains('on') && !ui.querySelector('.adm-busy:not([hidden])')) draft ? cancelEdit() : close(); });

/* ---------- the Admin button, and the floating bar once signed in ---------- */
function bar() {
  document.querySelectorAll('.adm-bar').forEach(el => el.remove());
  const foot = document.querySelector('.adm-open');
  if (foot) foot.textContent = token ? 'Admin (signed in)' : 'Admin';
  if (!token) return;
  const onTrip = document.body.dataset.page === 'trip';
  const slug = new URLSearchParams(location.search).get('t');
  const el = document.createElement('div');
  el.className = 'adm-bar';
  el.innerHTML = `<span>Admin</span>${onTrip && site.trips.length ? '<button data-b="this">Edit this trip</button>' : ''}<button data-b="all">${onTrip ? 'All trips' : 'Edit archives'}</button><button data-b="out" class="adm-bar-out" title="Sign out of admin">Sign out</button>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    if (b.dataset.b === 'all') list();
    else if (b.dataset.b === 'out') { signOut(); toast('Signed out.'); }
    else edit(Math.max(0, site.trips.findIndex(t => t.slug === slug)));
  });
  document.body.append(el);
}

addEventListener('basecamp-ready', () => {
  site = JSON.parse(JSON.stringify(window.BASECAMP));
  site.trips = site.trips || [];
  const foot = document.querySelector('footer .wrap');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'adm-open'; btn.textContent = 'Admin';
  btn.addEventListener('click', () => token ? list() : signIn());
  foot.append(btn);
  bar();
});
}
