/* Basecamp Archives — admin: sign in with the passcode, then add, edit, reorder and delete trips and photos.
   Every change is saved to the storage relay right away. */
{
const API = window.BASECAMP_API;
const KEY = 'basecampAdmin';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const WORDS = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen','Twenty'];
const SCENES = [['lake', 'Lake and tent'], ['peaks', 'Mountains at night'], ['city', 'City skyline']];
const BM = window.BasecampMap;
const round = n => Math.round(n * 1000) / 1000;

let token = null;
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.expires > Date.now()) token = s.token; } catch (e) {}

let site = null;          // everything saved: { trips, hero }
let draft = null;         // the trip being edited
let isNew = false;
let uploaded = [];        // photos uploaded while editing but not saved yet
let pick = null;          // the map used to place this trip's pin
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
// keep only the outlines of places that still have trips
function tidyRegions() {
  const used = new Set(site.trips.map(BM.regionKey).filter(Boolean));
  site.regions = Object.fromEntries(Object.entries(site.regions || {}).filter(([k]) => used.has(k)));
}
// look up the outline of any province or state that doesn't have one saved yet (one at a time, as the free lookup asks)
async function fillRegions() {
  site.regions = site.regions || {};
  const todo = [...new Map(site.trips.filter(t => BM.regionKey(t) && !site.regions[BM.regionKey(t)]).map(t => [BM.regionKey(t), t])).values()];
  for (const [n, t] of todo.entries()) {
    if (n) await new Promise(r => setTimeout(r, 1100));
    try { const o = await BM.outline(t.region, t.country); if (o) site.regions[BM.regionKey(t)] = o; } catch (e) {}
  }
}
const save = async () => { await fillRegions(); tidyRegions(); return call('/site', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({trips: site.trips, hero: site.hero || {}, regions: site.regions})}); };
const ours = src => typeof src === 'string' && src.startsWith(API + '/photo/');
const dropPhoto = src => ours(src) ? call('/photo/' + src.split('/photo/')[1], {method: 'DELETE'}).catch(() => {}) : null;

async function shrink(file) {
  // Phone photos are huge; make them at most 2000px across and a few hundred KB.
  const bmp = await createImageBitmap(file, {imageOrientation: 'from-image'});
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not read that photo.')), 'image/jpeg', .85));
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
  setTimeout(() => t.remove(), 3200);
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
      err.textContent = x.message === 'Failed to fetch' ? "Couldn't reach the archive. Check your connection." : x.message;
      err.hidden = false; btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
}

function signOut() {
  token = null;
  localStorage.removeItem(KEY);
  bar();
}

function list() {
  const T = site.trips, hero = site.hero || {};
  open(`<header><h2>Edit the archives</h2><button class="adm-x" data-a="close" aria-label="Close">×</button></header>
    <div class="adm-body">
      ${site.starter ? `<p class="adm-note">These are the starter trips. Your first save copies them into the archive, and from then on everything is edited here.</p>` : ''}
      <div class="adm-row-head"><h3>Trips</h3><button class="adm-main" data-a="add">+ Add a trip</button></div>
      <ol class="adm-trips">${T.length ? T.map((t, i) => `<li>
        <div><strong>Basecamp ${esc(t.number)}: ${esc(t.title)}</strong><span>${esc(t.when)}${t.place ? ' · ' + esc(t.place) : ''} · ${(t.photos || []).length} photo${(t.photos || []).length === 1 ? '' : 's'}</span></div>
        <div class="adm-btns">
          <button data-a="up" data-i="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button>
          <button data-a="down" data-i="${i}" aria-label="Move down" ${i < T.length - 1 ? '' : 'disabled'}>↓</button>
          <button data-a="edit" data-i="${i}">Edit</button>
          <button class="adm-del" data-a="del" data-i="${i}">Delete</button>
        </div></li>`).join('') : '<li class="adm-none">No trips yet. Add your first one.</li>'}</ol>
      <details class="adm-more"><summary>Archive heading</summary>
        <label>Big headline<input name="ht" value="${esc(hero.title || '')}" placeholder="Adventures worth archiving"></label>
        <label>Line under it<input name="hx" value="${esc(hero.text || '')}" placeholder="Camping trips, road trips and everything in between, kept here to look back on."></label>
        <button data-a="hero">Save heading</button>
      </details>
      <p class="adm-busy" hidden></p>
    </div>
    <footer><button data-a="out">Sign out</button><button data-a="close">Done</button></footer>`);
}

function blank() {
  const n = site.trips.length;
  return {slug: '', number: WORDS[n] || String(n + 1), title: '', place: '', when: '', kind: '', crew: ['Me', 'Wilson'], scene: 'lake', cover: '', summary: '', story: [], notes: [], photos: []};
}

function crewChips() {
  return draft.crew.map((n, i) => `<span class="adm-chip">${esc(n)}<button type="button" data-a="crew-x" data-i="${i}" aria-label="Remove ${esc(n)}">×</button></span>`).join('');
}

function photoGrid() {
  return draft.photos.length ? draft.photos.map((p, i) => `<div class="adm-ph${draft.cover === p.src ? ' cover' : ''}">
    <img src="${esc(p.src)}" alt="">
    <input data-cap="${i}" value="${esc(p.caption || '')}" placeholder="Caption (optional)">
    <div class="adm-btns">
      <button type="button" data-a="ph-cover" data-i="${i}">${draft.cover === p.src ? '★ Cover' : '☆ Make cover'}</button>
      <button type="button" data-a="ph-left" data-i="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>←</button>
      <button type="button" data-a="ph-right" data-i="${i}" aria-label="Move later" ${i < draft.photos.length - 1 ? '' : 'disabled'}>→</button>
      <button type="button" class="adm-del" data-a="ph-del" data-i="${i}" aria-label="Remove photo">✕</button>
    </div></div>`).join('') : '<p class="adm-none">No photos yet.</p>';
}

function pinNote() {
  const has = BM.has(draft);
  return has ? `Pin at ${draft.lat}, ${draft.lon}` : 'No pin yet. Search for the place, or tap the map.';
}

function edit(i) {
  isNew = i == null;
  const src = isNew ? blank() : site.trips[i];
  draft = JSON.parse(JSON.stringify(src));
  draft.ref = isNew ? null : src;
  draft.index = i;
  draft.crew = [].concat(draft.crew || []);
  draft.photos = draft.photos || [];
  uploaded = [];
  const scenes = SCENES.map(([v, l]) => `<option value="${v}" ${draft.scene === v ? 'selected' : ''}>${l}</option>`).join('');
  open(`<header><h2>${isNew ? 'Add a trip' : 'Edit trip'}</h2><button class="adm-x" data-a="cancel" aria-label="Close">×</button></header>
    <form class="adm-body adm-form" novalidate>
      <div class="adm-two">
        <label>Trip name<input name="title" value="${esc(draft.title)}" required placeholder="Beauvais Lake" autofocus></label>
        <label>Basecamp number<input name="number" value="${esc(draft.number)}" placeholder="Three"><small>Shows as "Basecamp ${esc(draft.number || 'Three')}"</small></label>
      </div>
      <div class="adm-two">
        <label>Where<input name="place" value="${esc(draft.place)}" placeholder="Beauvais Lake Provincial Park, Alberta"></label>
        <label>When<input name="when" value="${esc(draft.when)}" placeholder="July 12–14, 2026"></label>
      </div>
      <div class="adm-two">
        <label>Type of trip<input name="kind" value="${esc(draft.kind)}" placeholder="Camping, Road trip, City trip…"></label>
        <label>Drawing (shown until there's a cover photo)<select name="scene">${scenes}</select></label>
      </div>
      <fieldset><legend>Who went</legend>
        <div class="adm-chips">${crewChips()}</div>
        <div class="adm-add"><input name="who" placeholder="Add a name"><button type="button" data-a="crew-add">Add</button></div>
      </fieldset>
      <label>Short summary (for the trip card)<textarea name="summary" rows="2">${esc(draft.summary)}</textarea></label>
      <label>The story<textarea name="story" rows="8" placeholder="Leave an empty line between paragraphs.">${esc((draft.story || []).join('\n\n'))}</textarea></label>
      <label>Field notes (one per line: favourite moments, food, funny quotes)<textarea name="notes" rows="5">${esc((draft.notes || []).join('\n'))}</textarea></label>
      <fieldset><legend>Photos</legend>
        <div class="adm-phs">${photoGrid()}</div>
        <label class="adm-upload">+ Add photos<input type="file" accept="image/*" multiple hidden></label>
        <p class="adm-up" hidden></p>
      </fieldset>
      <fieldset><legend>Pin on the map</legend>
        <div class="adm-add adm-find"><input name="find" type="search" placeholder="Search a place: Jasper, Kelowna, Banff…" autocomplete="off"><button type="button" data-a="find">Search</button></div>
        <ul class="adm-results" hidden></ul>
        <div class="adm-gmap"><div class="adm-gmsg">Loading the map…</div></div>
        <p class="adm-pin">${pinNote()}</p>
        <div class="adm-two">
          <label>Province or state<input name="region" value="${esc(draft.region)}" placeholder="Alberta"><small>Fills in by itself. Used for the map's place buttons.</small></label>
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
  Object.assign(draft, {title: v('title'), number: v('number'), place: v('place'), when: v('when'), kind: v('kind'), scene: v('scene'), summary: v('summary')});
  draft.story = f.elements.story.value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  draft.notes = f.elements.notes.value.split('\n').map(s => s.trim()).filter(Boolean);
  ui.querySelectorAll('[data-cap]').forEach(el => { draft.photos[+el.dataset.cap].caption = el.value.trim(); });
  if (!coords) return;
  draft.region = v('region'); draft.country = v('country');
  const lat = parseFloat(v('lat')), lon = parseFloat(v('lon'));
  if (isFinite(lat) && isFinite(lon)) { draft.lat = lat; draft.lon = lon; } else { delete draft.lat; delete draft.lon; }
}

function redraw(part) {
  readForm(part !== 'map');
  if (part === 'crew') ui.querySelector('.adm-chips').innerHTML = crewChips();
  if (part === 'photos') ui.querySelector('.adm-phs').innerHTML = photoGrid();
  if (part === 'map') {
    const f = ui.querySelector('.adm-form');
    f.elements.lat.value = draft.lat ?? ''; f.elements.lon.value = draft.lon ?? '';
    f.elements.region.value = draft.region || ''; f.elements.country.value = draft.country || '';
    ui.querySelector('.adm-pin').textContent = pinNote();
    if (pick) pick.pin();
  }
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
  const map = new maplibregl.Map({container: box, style: BM.styleUrl(), center: BM.has(draft) ? [draft.lon, draft.lat] : [-114, 51], zoom: BM.has(draft) ? 6 : 3.5, attributionControl: {compact: true}, maxPitch: 0});
  map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  map.on('style.load', () => BM.tint(map));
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
  const f = ui.querySelector('.adm-form'), out = ui.querySelector('.adm-results');
  const q = f.elements.find.value.trim();
  if (!q) return;
  out.hidden = false; out.innerHTML = '<li class="adm-gmsg">Searching…</li>';
  try {
    const res = await BM.search(q);
    out.innerHTML = res.length ? res.map((r, i) => `<li><button type="button" data-a="found" data-i="${i}"><strong>${esc(r.name)}</strong><span>${esc(r.label)}</span></button></li>`).join('') : '<li class="adm-gmsg">Nothing found. Try a nearby town, or tap the map.</li>';
    out._res = res;
  } catch (x) { out.innerHTML = `<li class="adm-gmsg">${esc(x.message)}</li>`; }
}

function wireForm() {
  wireMap();
  const f = ui.querySelector('.adm-form');
  f.addEventListener('submit', e => e.preventDefault());
  f.elements.who.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addCrew(); } });
  ['lat', 'lon'].forEach(n => f.elements[n].addEventListener('change', () => { readForm(); redraw('map'); if (pick) pick.pin(true); }));
  f.elements.find.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
  ui.querySelector('.adm-upload input').addEventListener('change', async e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    readForm();
    const note = ui.querySelector('.adm-up');
    note.hidden = false;
    let done = 0, failed = 0;
    for (const file of files) {
      note.textContent = `Uploading photo ${done + failed + 1} of ${files.length}…`;
      try {
        const blob = await shrink(file);
        const d = await call('/photo', {method: 'POST', headers: {'Content-Type': 'image/jpeg'}, body: blob});
        draft.photos.push({src: d.src, caption: ''});
        uploaded.push(d.src);
        if (!draft.cover) draft.cover = d.src;
        done++;
        redraw('photos');
      } catch (x) { failed++; }
    }
    note.textContent = failed ? `${done} added, ${failed} couldn't be uploaded.` : `${done} photo${done === 1 ? '' : 's'} added. Remember to save.`;
  });
}

function addCrew() {
  const input = ui.querySelector('[name=who]');
  const name = input.value.trim();
  if (name && !draft.crew.includes(name)) draft.crew.push(name);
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
  err.hidden = true;
  const {ref, index} = draft;
  const out = {...draft};
  delete out.ref; delete out.index;
  if (!out.slug) out.slug = slugFor(out.title);
  if (out.cover && !out.photos.some(p => p.src === out.cover) && ours(out.cover)) out.cover = '';
  const before = site.trips.slice();
  if (isNew) site.trips.push(out); else site.trips[index] = out;
  busy(true);
  try {
    await save();
    site.starter = false;
    // photos removed while editing are deleted from storage once the save worked
    const kept = new Set(out.photos.map(p => p.src));
    (ref && ref.photos || []).forEach(p => { if (!kept.has(p.src)) dropPhoto(p.src); });
    uploaded = [];
    toast(isNew ? 'Trip added.' : 'Changes saved.');
    refresh(out.slug);
  } catch (x) {
    site.trips = before;
    busy(false);
    err.textContent = x.message === 'Failed to fetch' ? "Couldn't reach the archive. Check your connection and try again." : x.message;
    err.hidden = false;
  }
}

function cancelEdit() {
  uploaded.forEach(dropPhoto);
  uploaded = [];
  draft = null;
  list();
}

async function listAction(fn, msg) {
  const before = JSON.stringify(site.trips);
  busy(true);
  try { const after = fn(); await save(); site.starter = false; if (after) after(); toast(msg); refresh(); }
  catch (x) { site.trips = JSON.parse(before); toast(x.message, true); list(); }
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
ui.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) { if (e.target.classList.contains('adm-back') && !draft) close(); return; }
  const a = b.dataset.a, i = +b.dataset.i;
  if (a === 'close') { draft = null; close(); }
  if (a === 'out') { signOut(); close(); toast('Signed out.'); }
  if (a === 'add') edit(null);
  if (a === 'edit') edit(i);
  if (a === 'cancel') cancelEdit();
  if (a === 'save') saveTrip();
  if (a === 'up' || a === 'down') {
    const j = a === 'up' ? i - 1 : i + 1;
    listAction(() => { const t = site.trips; [t[i], t[j]] = [t[j], t[i]]; }, 'Order saved.');
  }
  if (a === 'del') {
    const t = site.trips[i];
    if (!confirm(`Delete "${t.title}" and all its photos? This can't be undone.`)) return;
    listAction(() => { site.trips.splice(i, 1); return () => (t.photos || []).forEach(p => dropPhoto(p.src)); }, 'Trip deleted.');
  }
  if (a === 'hero') {
    const title = ui.querySelector('[name=ht]').value.trim(), text = ui.querySelector('[name=hx]').value.trim();
    listAction(() => { site.hero = {title, text}; }, 'Heading saved.');
  }
  if (a === 'crew-add') addCrew();
  if (a === 'crew-x') { readForm(); draft.crew.splice(i, 1); redraw('crew'); }
  if (a === 'ph-cover') { readForm(); const s = draft.photos[i].src; draft.cover = draft.cover === s ? '' : s; redraw('photos'); }
  if (a === 'ph-left' || a === 'ph-right') { readForm(); const p = draft.photos, j = a === 'ph-left' ? i - 1 : i + 1; [p[i], p[j]] = [p[j], p[i]]; redraw('photos'); }
  if (a === 'ph-del') { readForm(); const [p] = draft.photos.splice(i, 1); if (draft.cover === p.src) draft.cover = draft.photos[0] ? draft.photos[0].src : ''; redraw('photos'); }
  if (a === 'pin-x') { readForm(); delete draft.lat; delete draft.lon; redraw('map'); }
  if (a === 'find') find();
  if (a === 'found') {
    const out = ui.querySelector('.adm-results'), r = out._res[i];
    out.hidden = true;
    placeAt(r.lat, r.lon, r).then(() => pick && pick.pin(true));
    if (!ui.querySelector('.adm-form').elements.place.value.trim()) ui.querySelector('.adm-form').elements.place.value = r.name + (r.region ? ', ' + r.region : '');
  }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && ui.classList.contains('on')) draft ? cancelEdit() : close(); });

/* ---------- the Admin button, and the floating bar once signed in ---------- */
function bar() {
  document.querySelectorAll('.adm-bar').forEach(el => el.remove());
  if (!token) return;
  const onTrip = document.body.dataset.page === 'trip';
  const slug = new URLSearchParams(location.search).get('t');
  const el = document.createElement('div');
  el.className = 'adm-bar';
  el.innerHTML = `<span>Admin</span>${onTrip && site.trips.length ? '<button data-b="this">Edit this trip</button>' : ''}<button data-b="all">${onTrip ? 'All trips' : 'Edit archives'}</button>`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    if (b.dataset.b === 'all') list();
    else edit(Math.max(0, site.trips.findIndex(t => t.slug === slug)));
  });
  document.body.append(el);
}

addEventListener('basecamp-ready', () => {
  site = JSON.parse(JSON.stringify(window.BASECAMP));
  site.trips = site.trips || [];
  site.regions = site.regions || {};
  const foot = document.querySelector('footer .wrap');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'adm-open'; btn.textContent = 'Admin';
  btn.addEventListener('click', () => token ? list() : signIn());
  foot.append(btn);
  bar();
});
}
