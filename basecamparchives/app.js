/* Basecamp Archives — page logic. You shouldn't need to edit this.
   Trips come from the storage relay (edited with the Admin button); trips.js is the starting copy
   used until the first save, or if the relay can't be reached. */
{
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://basecamp-api.jarin-trent.workers.dev';
window.BASECAMP_API = API;
let T = [];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
if (!still) document.documentElement.classList.add('js');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const link = t => `trip.html?t=${encodeURIComponent(t.slug)}`;
let uid = 0;

/* each archive's own name: "Basecamp One", "City Limits"... (older trips only had a number) */
const NUM = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\d+)$/i;
const name = t => { const l = String(t.label || '').trim(); if (l) return l; const n = String(t.number || '').trim(); return !n ? '' : NUM.test(n) ? 'Basecamp ' + n : n; };
const full = t => name(t) && name(t) !== t.title ? `${name(t)}: ${t.title}` : t.title;
/* how many days a trip was, from its start and end dates */
const days = t => { const a = Date.parse(t.start), b = Date.parse(t.end || t.start); return isFinite(a) && isFinite(b) && b >= a ? Math.round((b - a) / 864e5) + 1 : 0; };
const dayText = n => n ? `${n} ${n === 1 ? 'day' : 'days'}` : '';
/* photos and videos */
const kind = p => p.type || 'image';
const thumb = p => kind(p) === 'image' ? p.src : p.poster || '';
const settings = () => (window.BASECAMP && window.BASECAMP.settings) || {};
Object.assign(window, {BasecampName: name, BasecampDays: days});

/* who went: a list of names (a single "name" also works) shown as little badges */
const crew = t => [].concat(t.crew || []).map(n => String(n).trim()).filter(Boolean);
const HUES = ['#4e8f45', '#c4693c', '#3f6f96', '#9a6bb0', '#b58a2e', '#2f8f84'];
const hue = n => HUES[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const badges = t => crew(t).length ? `<span class="crew">${crew(t).map(n => `<span class="who"><b style="background:${hue(n)}">${esc([...n][0].toUpperCase())}</b>${esc(n)}</span>`).join('')}</span>` : '';

/* ---------- drawn scenes, built in layers so they can move at different speeds ----------
   d = how much the layer lags behind when you scroll (back layers lag most)
   c = how much it shifts with the cursor (front layers shift most)            */
const pine = (x, y, s) => `<path d="M${x} ${y-70*s}L${x+20*s} ${y-36*s}H${x+11*s}L${x+28*s} ${y-6*s}H${x+5*s}V${y}H${x-5*s}V${y-6*s}H${x-28*s}L${x-11*s} ${y-36*s}H${x-20*s}Z"/>`;
const pines = (list, fill) => `<g fill="${fill}">${list.map(p => pine(...p)).join('')}</g>`;
const layer = (d, c, inner) => `<g class="ly" data-d="${d}" data-c="${c}">${inner}</g>`;

function scene(kind) {
  const id = 's' + (++uid);
  const night = kind === 'peaks';
  const sky = night ? ['#1f3344', '#d99a62'] : kind === 'city' ? ['#9fc3d9', '#f3d3a8'] : ['#f7dcb0', '#e9a96c'];
  const stars = night ? [[90,60],[230,110],[400,40],[520,130],[700,70],[860,30],[1010,100],[1130,50],[320,190],[960,180],[620,20],[160,170]]
    .map(([x,y],i) => `<circle class="tw" style="animation-delay:${(i*.37)%2.5}s" cx="${x}" cy="${y}" r="${i%3?1.6:2.6}"/>`).join('') : '';
  let s = `<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="${id}k" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
  <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f8fa0"/><stop offset="1" stop-color="#2b4352"/></linearGradient></defs>`;
  s += layer(.6, .2, `<rect x="-100" y="-700" width="1400" height="1500" fill="url(#${id}k)"/><g fill="#f3f1ec">${stars}</g>
    <circle cx="${night?880:300}" cy="${night?330:250}" r="${night?54:70}" fill="#fff1d6" opacity=".9"/>`);
  s += layer(.42, .5, `<path d="M-100 380L0 360L150 250L250 320L400 190L540 300L660 230L800 330L940 200L1080 290L1200 240L1300 260V800H-100Z" fill="#c9a98f" opacity=".6"/>`);
  s += layer(.26, 1, `<path d="M-100 460L0 420L190 270L300 360L470 220L640 390L780 280L930 380L1060 300L1200 380L1300 400V800H-100Z" fill="#41596b"/>
    <path d="M470 220L640 390L560 390L500 300Z M190 270L300 360L240 370Z M1060 300L1200 380L1120 380Z" fill="#2e4352"/>
    <path d="M470 220L505 256L488 252L470 266L452 250L440 252Z M190 270L222 296L204 294L188 304L176 294Z M780 280L808 306L790 302L776 312L764 300Z" fill="#f3f1ec"/>`);
  if (kind === 'city') {
    const lights = [[390,420],[440,380],[440,410],[650,360],[650,400],[750,320],[750,360],[750,400],[800,430],[486,440],[706,400]]
      .map(([x,y]) => `<rect x="${x}" y="${y}" width="8" height="10"/><rect x="${x+16}" y="${y}" width="8" height="10"/>`).join('');
    s += layer(.12, 1.6, `<path d="M-100 480Q300 440 600 465T1300 455V800H-100Z" fill="#5d7c55"/>
      <g fill="#2a3a46"><rect x="380" y="400" width="46" height="120"/><rect x="432" y="360" width="38" height="160"/><rect x="476" y="420" width="40" height="100"/>
      <rect x="640" y="340" width="52" height="180"/><rect x="698" y="380" width="36" height="140"/><rect x="740" y="300" width="44" height="220"/><rect x="790" y="410" width="54" height="110"/>
      <rect x="560" y="250" width="16" height="270"/><path d="M546 250h44l-6-22h-32Z"/><rect x="566" y="190" width="4" height="40"/></g>
      <rect x="546" y="236" width="44" height="6" fill="#e0504a"/><g fill="#f6d39a" opacity=".85">${lights}</g>`);
    s += layer(0, 2.4, `<path d="M-100 510H1300V800H-100Z" fill="#3c5a3a"/>
      <path d="M-100 560Q300 520 600 548T1300 540V800H-100Z" fill="#6f8fa0"/>
      ${pines([[60,520,1],[130,526,.8],[1080,520,1.1],[1150,528,.8],[300,518,.7]], '#22361f')}`);
  } else {
    s += layer(.12, 1.6, `<path d="M-100 480L0 470L120 420L260 460L420 410L560 450L700 420L860 455L1000 415L1200 450L1300 460V800H-100Z" fill="#33532f"/>
      ${pines([[40,480,1.3],[110,470,1],[170,486,1.4],[980,470,1.2],[1050,480,1.5],[1130,468,1.1],[1180,482,.9]], '#22361f')}
      <rect x="-100" y="480" width="1400" height="320" fill="url(#${id}w)"/>
      <g stroke="#f3f1ec" stroke-width="3" opacity=".35" stroke-linecap="round"><path class="ripple" d="M${night?820:250} 505h120M${night?850:280} 525h70M${night?800:230} 545h150"/></g>`);
    s += layer(0, 2.4, `<path d="M-100 565Q260 530 520 556T1300 548V800H-100Z" fill="#7a6248"/>
      <ellipse cx="640" cy="572" rx="96" ry="8" fill="#000" opacity=".18"/>
      <path d="M560 568L640 470L720 568Z" fill="#daab75"/><path d="M640 470L720 568H660Z" fill="#b5844f"/><path d="M640 504L622 568H658Z" fill="#20303c"/>
      <circle cx="808" cy="548" r="34" fill="#f2a33a" opacity=".18" class="fire"/>
      <path class="fire" d="M790 566l14-26 6 14 8-20 10 32Z" fill="#f2a33a"/><path class="fire" style="animation-delay:-.5s" d="M798 566l8-14 4 8 5-10 5 16Z" fill="#ffe08a"/>
      <path d="M780 570h56" stroke="#4a3626" stroke-width="7" stroke-linecap="round"/>
      ${pines([[470,572,.9],[880,574,1],[930,570,.7]], '#1a2c18')}`);
  }
  return s + '</svg>';
}

const pic = t => t.cover ? `<img src="${esc(t.cover)}" alt="">` : scene(t.scene);

/* ---------- archive home ---------- */
function home(site) {
  const hero = site.hero || {};
  $('hero').insertAdjacentHTML('afterbegin', hero.image ? `<img src="${esc(hero.image)}" alt="" style="object-position:${esc(hero.focus || '50% 50%')}">` : scene('peaks'));
  if (hero.title) $('hero').querySelector('h1').textContent = hero.title;
  if (hero.text) $('hero').querySelector('.card p').textContent = hero.text;
  const first = T[0];
  if (first) {
    $('start').innerHTML = `<div class="wrap">
      <div class="pic rv">${pic(first)}</div>
      <div class="rv" style="--i:1"><div class="k">How it started</div>
        <h2>${esc(full(first))}</h2>
        <p>${esc(first.summary)} ${esc(first.when)}.</p>
        <a class="btn" href="${link(first)}">Read the archive</a></div></div>`;
  }
  const showDays = settings().showDays !== false;
  $('grid').innerHTML = T.map((t, i) => `<a class="trip rv" style="--i:${i % 3}" href="${link(t)}" data-k="${i}">
    <div class="pic">${pic(t)}${showDays && days(t) ? `<span class="len">${dayText(days(t))}</span>` : ''}</div>
    <div class="tx"><div class="n">${[name(t), t.when].filter(Boolean).map(esc).join(' · ')}</div>
      <h3>${esc(t.title)}</h3><p>${esc(t.summary)}</p>${badges(t)}<div class="go">Read the archive <span>→</span></div></div></a>`).join('');
  $('count').textContent = `${T.length} ${T.length === 1 ? 'trip' : 'trips'} so far, and counting.`;
  sorter();
  if (window.BasecampMap) BasecampMap.globe({el: $('globe'), chips: $('regions'), list: $('pins'), trips: T, link, esc,
    cover: t => t.cover ? `<img src="${esc(t.cover)}" alt="">` : scene(t.scene)});
}

/* ---------- sorting the archive cards ---------- */
const R = d => d * Math.PI / 180;
const far = (a, b) => { const x = Math.sin(R(b.lat - a.lat) / 2) ** 2 + Math.cos(R(a.lat)) * Math.cos(R(b.lat)) * Math.sin(R(b.lon - a.lon) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const pinned = t => typeof t.lat === 'number' && typeof t.lon === 'number';
const SORTS = [['custom', 'Our order'], ['newest', 'Newest first'], ['oldest', 'Oldest first'], ['longest', 'Longest trip'], ['shortest', 'Shortest trip'], ['furthest', 'Furthest from home'], ['closest', 'Closest to home'], ['az', 'A to Z']];
window.BASECAMP_SORTS = SORTS;
function order(how) {
  const home = settings().home;
  const idx = T.map((t, i) => i);
  // trips missing what a sort needs (no dates, no pin) keep their usual order at the end
  const by = (val, dir) => idx.sort((a, b) => { const x = val(T[a]), y = val(T[b]); if (x == null && y == null) return a - b; if (x == null) return 1; if (y == null) return -1; return (x - y) * dir || a - b; });
  const when = t => { const v = Date.parse(t.start); return isFinite(v) ? v : null; };
  if (how === 'newest') return by(when, -1);
  if (how === 'oldest') return by(when, 1);
  if (how === 'longest') return by(t => days(t) || null, -1);
  if (how === 'shortest') return by(t => days(t) || null, 1);
  if ((how === 'furthest' || how === 'closest') && home) return by(t => pinned(t) ? far(home, t) : null, how === 'furthest' ? -1 : 1);
  if (how === 'az') return idx.sort((a, b) => full(T[a]).localeCompare(full(T[b])));
  return idx;
}
function sorter() {
  const sel = $('sort'), grid = $('grid');
  if (!sel || T.length < 2) { if (sel) sel.closest('label').hidden = true; return; }
  const home = settings().home;
  sel.innerHTML = SORTS.filter(([v]) => home || !['furthest', 'closest'].includes(v)).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  let pickd = null;
  try { pickd = sessionStorage.getItem('basecampSort'); } catch (e) {}
  sel.value = [...sel.options].some(o => o.value === pickd) ? pickd : (settings().sort && [...sel.options].some(o => o.value === settings().sort) ? settings().sort : 'custom');
  const apply = animate => {
    const cards = [...grid.children];
    const before = new Map(cards.map(c => [c, c.getBoundingClientRect()]));
    order(sel.value).forEach(i => grid.append(grid.querySelector(`[data-k="${i}"]`)));
    if (!animate || still) return;
    // slide each card from where it was to where it is now
    for (const c of cards) {
      const a = before.get(c), b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) c.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)'});
    }
  };
  sel.addEventListener('change', () => { try { sessionStorage.setItem('basecampSort', sel.value); } catch (e) {} apply(true); });
  apply(false);
}

/* ---------- single trip ---------- */
function trip() {
  const slug = new URLSearchParams(location.search).get('t');
  const i = Math.max(0, T.findIndex(t => t.slug === slug));
  const t = T[i];
  if (!t) return;
  document.title = `${full(t)} · Basecamp Archives`;
  $('hero').innerHTML = `${pic(t)}<div class="card">
    <p class="meta">${[name(t), t.kind].filter(Boolean).map(esc).join(' · ')}</p><h1>${esc(t.title)}</h1><p>${esc(t.summary)}</p></div>`;
  const facts = [['When', esc(t.when) + (days(t) ? `<em>${dayText(days(t))}</em>` : '')], ['Where', esc(t.place)], ['Who', badges(t)], ['Type', esc(t.kind)]];
  $('facts').innerHTML = facts.map(([k, v], n) => `<div class="rv" style="--i:${n}"><small>${k}</small><strong>${v || '—'}</strong></div>`).join('');
  $('story').innerHTML = (t.story || []).length
    ? t.story.map(p => `<p class="rv">${esc(p)}</p>`).join('')
    : `<div class="empty rv">The story of this trip hasn't been written yet.</div>`;
  $('notes').innerHTML = (t.notes || []).length
    ? `<ul>${t.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`
    : `<div class="empty">Favourite moments, food, and funny quotes go here.</div>`;
  const ph = t.photos || [];
  const FIRST = 9;
  const tile = (p, n) => {
    const k = kind(p), th = thumb(p);
    const inner = th ? `<img src="${esc(th)}" alt="${esc(p.caption || '')}" loading="lazy">`
      : k === 'video' ? `<video src="${esc(p.src)}#t=0.5" preload="metadata" muted playsinline></video>` : `<div class="noth"></div>`;
    return `<button type="button" class="rv${n >= FIRST ? ' more' : ''}" style="--i:${n % 3}" data-n="${n}" aria-label="${k === 'image' ? 'Open photo' : 'Play video'}${p.caption ? ': ' + esc(p.caption) : ''}"><figure style="margin:0"><div class="fr">${inner}${k !== 'image' ? '<span class="play" aria-hidden="true"></span>' : ''}</div>${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure></button>`;
  };
  const nv = ph.filter(p => kind(p) !== 'image').length, np = ph.length - nv;
  $('galcount').textContent = ph.length ? [np && `${np} photo${np === 1 ? '' : 's'}`, nv && `${nv} video${nv === 1 ? '' : 's'}`].filter(Boolean).join(' · ') : '';
  $('gal').innerHTML = ph.length ? ph.map(tile).join('') : `<div class="empty rv">Photos coming soon.</div>`;
  if (ph.length > FIRST) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn galmore';
    const label = () => b.textContent = $('gal').classList.contains('all') ? 'Show fewer' : `Show all ${ph.length}`;
    label();
    b.addEventListener('click', () => {
      const open = $('gal').classList.toggle('all');
      label();
      $('gal').querySelectorAll('.more').forEach(el => el.classList.add('in', 'ready'));
      if (!open) $('gal').closest('section').scrollIntoView({behavior: still ? 'auto' : 'smooth'});
    });
    $('gal').after(b);
  }
  const prev = T[i - 1], next = T[i + 1];
  $('pager').innerHTML =
    (prev ? `<a href="${link(prev)}">← ${esc(full(prev))}</a>` : `<a href="./">← All archives</a>`) +
    (next ? `<a href="${link(next)}">${esc(full(next))} →</a>` : '');

  // photo viewer
  const box = $('box'), stage = box.querySelector('.stage'), cap = box.querySelector('p');
  let cur = 0;
  const show = n => {
    cur = (n + ph.length) % ph.length;
    const p = ph[cur], k = kind(p);
    stage.innerHTML = k === 'video' ? `<video src="${esc(p.src)}" ${p.poster ? `poster="${esc(p.poster)}"` : ''} controls autoplay playsinline></video>`
      : k === 'embed' ? `<iframe src="${esc(p.src)}${p.src.includes('?') ? '&' : '?'}autoplay=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(p.caption || 'Video')}"></iframe>`
      : `<img src="${esc(p.src)}" alt="${esc(p.caption || '')}">`;
    cap.textContent = [p.caption, ph.length > 1 ? `${cur + 1} / ${ph.length}` : ''].filter(Boolean).join('  ·  ');
    box.classList.add('on');
    box.querySelectorAll('.pv,.nx').forEach(b => b.hidden = ph.length < 2);
  };
  const close = () => { box.classList.remove('on'); stage.innerHTML = ''; };
  $('gal').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) show(+b.dataset.n); });
  box.querySelector('.x').addEventListener('click', close);
  box.querySelector('.pv').addEventListener('click', () => show(cur - 1));
  box.querySelector('.nx').addEventListener('click', () => show(cur + 1));
  let sx = null;
  box.addEventListener('touchstart', e => { sx = e.touches.length === 1 && e.target.tagName !== 'VIDEO' ? e.touches[0].clientX : null; }, {passive: true});
  box.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50 && ph.length > 1) show(cur + (dx < 0 ? 1 : -1)); });
  box.addEventListener('click', e => { if (e.target === box) close(); });
  addEventListener('keydown', e => {
    if (!box.classList.contains('on')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
}

/* ---------- motion ---------- */
function motion() {
  // 1. trail progress: the little hiker walks along the top as you scroll
  const bar = $('trail'), hiker = $('hiker');
  // 2. hero parallax: layers drift at different speeds on scroll and with the cursor
  const hero = $('hero');
  const lys = [...hero.querySelectorAll('.ly')];
  const himg = hero.querySelector(':scope > img');
  const card = hero.querySelector('.card');
  let mx = 0, my = 0, tick = 0;
  const draw = () => {
    tick = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, scrollY / max) : 0;
    if (bar) bar.style.transform = `scaleX(${p})`;
    if (hiker) hiker.style.left = `calc(${p * 100}% - ${p * 26}px)`;
    if (hiker) hiker.classList.toggle('walk', moving);
    if (still) return;
    const h = hero.offsetHeight, s = Math.min(scrollY, h);
    if (s >= h && !mx) return;
    const k = 600 / h;
    for (const g of lys) g.style.transform = `translate(${mx * +g.dataset.c * -14}px, ${s * +g.dataset.d * k + my * +g.dataset.c * -6}px)`;
    if (himg) himg.style.transform = `translateY(${s * .35}px) scale(1.08)`;
    if (card) { card.style.transform = `translateY(${s * -.18}px)`; card.style.opacity = Math.max(0, 1 - s / h * 1.1); }
  };
  const q = () => { if (!tick) tick = requestAnimationFrame(draw); };
  let moving = false, idle;
  addEventListener('scroll', () => { moving = true; clearTimeout(idle); idle = setTimeout(() => { moving = false; q(); }, 160); q(); }, {passive: true});
  addEventListener('resize', q);
  if (hover && !still) {
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; q(); });
    hero.addEventListener('pointerleave', () => { mx = my = 0; q(); });
  }
  draw();
  if (still) return;

  // 3. things rise into place as they scroll into view
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    io.unobserve(e.target);
    setTimeout(() => e.target.classList.add('ready'), 1100);
  }), {threshold: .12, rootMargin: '0px 0px -6% 0px'});
  document.querySelectorAll('.rv').forEach(el => io.observe(el));

  // 4. trip cards tilt toward the cursor, with a soft shine
  if (hover) for (const c of document.querySelectorAll('.trip')) {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.transform = `perspective(900px) rotateX(${(.5 - y) * 7}deg) rotateY(${(x - .5) * 9}deg) translateY(-4px)`;
      c.style.setProperty('--sx', x * 100 + '%'); c.style.setProperty('--sy', y * 100 + '%');
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  }
}

async function load() {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(API + '/site', {signal: ctl.signal, cache: 'no-store'});
    clearTimeout(timer);
    const d = r.ok ? await r.json() : null;
    if (d && Array.isArray(d.trips)) return d;
  } catch (e) {}
  return {trips: window.TRIPS || [], starter: true};
}

$('yr').textContent = new Date().getFullYear();
load().then(site => {
  T = site.trips;
  window.BASECAMP = site;
  document.body.dataset.page === 'trip' ? trip() : home(site);
  motion();
  dispatchEvent(new Event('basecamp-ready'));
});
}
