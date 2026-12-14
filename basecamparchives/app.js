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

/* ---------- Alberta map ---------- */
const px = lon => (lon + 120) * 23.6, py = lat => (60 - lat) * 40;
function map(list) {
  const pts = list.filter(t => typeof t.lat === 'number').map((t, i) => ({t, i, x: px(t.lon), y: py(t.lat)}));
  const trail = pts.map(p => `${p.x},${p.y}`).join(' ');
  return `<svg class="map" viewBox="-20 -20 296 500" role="img" aria-label="Map of Alberta with trip locations">
  <path d="M0 240L36 284L64 314L88 342L109 380L125 415L140 440H164L146 410L128 372L106 336L80 304L52 270L14 236Z" fill="#41596b" opacity=".25"/>
  <path class="edge" pathLength="1" d="M0 0H236V440H140L125 415L109 380L88 342L64 314L36 284L0 240Z" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>
  <text class="lbl" x="118" y="120" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="28" font-weight="700" fill="var(--soft)">Alberta</text>
  ${pts.length > 1 ? `<polyline class="path" pathLength="1" points="${trail}" fill="none" stroke="#daab75" stroke-width="3" stroke-linecap="round"/>` : ''}
  ${pts.map(p => `<a href="${link(p.t)}"><g class="pin" style="--i:${p.i}"><circle cx="${p.x}" cy="${p.y}" r="11" fill="#daab75" stroke="#20303c" stroke-width="3"/>
    <text x="${p.x + 18}" y="${p.y + 6}" font-size="17" font-weight="700" fill="var(--ink)">${esc(p.t.title)}</text></g></a>`).join('')}
  </svg>`;
}

/* ---------- archive home ---------- */
function home(site) {
  $('hero').insertAdjacentHTML('afterbegin', scene('peaks'));
  const hero = site.hero || {};
  if (hero.title) $('hero').querySelector('h1').textContent = hero.title;
  if (hero.text) $('hero').querySelector('.card p').textContent = hero.text;
  const first = T[0];
  if (first) {
    $('start').innerHTML = `<div class="wrap">
      <div class="pic rv">${pic(first)}</div>
      <div class="rv" style="--i:1"><div class="k">How it started</div>
        <h2>Basecamp ${esc(first.number)}: ${esc(first.title)}</h2>
        <p>${esc(first.summary)} ${esc(first.when)}.</p>
        <a class="btn" href="${link(first)}">Read the archive</a></div></div>`;
  }
  $('grid').innerHTML = T.map((t, i) => `<a class="trip rv" style="--i:${i % 3}" href="${link(t)}">
    <div class="pic">${pic(t)}</div>
    <div class="tx"><div class="n">Basecamp ${esc(t.number)} · ${esc(t.when)}</div>
      <h3>${esc(t.title)}</h3><p>${esc(t.summary)}</p>${badges(t)}<div class="go">Read the archive <span>→</span></div></div></a>`).join('');
  $('count').textContent = `${T.length} ${T.length === 1 ? 'trip' : 'trips'} so far, and counting.`;
  $('map').innerHTML = map(T);
  $('pins').innerHTML = T.map((t, i) => `<li class="rv" style="--i:${i}"><a href="${link(t)}">
    <b>${i + 1}</b><div><strong>${esc(t.title)}</strong><span>${esc(t.place)}</span></div></a></li>`).join('');
}

/* ---------- single trip ---------- */
function trip() {
  const slug = new URLSearchParams(location.search).get('t');
  const i = Math.max(0, T.findIndex(t => t.slug === slug));
  const t = T[i];
  if (!t) return;
  document.title = `${t.title} · Basecamp Archives`;
  $('hero').innerHTML = `${pic(t)}<div class="card">
    <p class="meta">${[`Basecamp ${esc(t.number)}`, esc(t.kind)].filter(Boolean).join(' · ')}</p><h1>${esc(t.title)}</h1><p>${esc(t.summary)}</p></div>`;
  const facts = [['When', esc(t.when)], ['Where', esc(t.place)], ['Who', badges(t)], ['Type', esc(t.kind)]];
  $('facts').innerHTML = facts.map(([k, v], n) => `<div class="rv" style="--i:${n}"><small>${k}</small><strong>${v || '—'}</strong></div>`).join('');
  $('story').innerHTML = (t.story || []).length
    ? t.story.map(p => `<p class="rv">${esc(p)}</p>`).join('')
    : `<div class="empty rv">The story of this trip hasn't been written yet.</div>`;
  $('notes').innerHTML = (t.notes || []).length
    ? `<ul>${t.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`
    : `<div class="empty">Favourite moments, food, and funny quotes go here.</div>`;
  const ph = t.photos || [];
  $('gal').innerHTML = ph.length
    ? ph.map((p, n) => `<button type="button" class="rv" style="--i:${n % 3}" data-n="${n}"><figure style="margin:0"><img src="${esc(p.src)}" alt="${esc(p.caption || '')}" loading="lazy">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ''}</figure></button>`).join('')
    : `<div class="empty rv">Photos coming soon.</div>`;
  const prev = T[i - 1], next = T[i + 1];
  $('pager').innerHTML =
    (prev ? `<a href="${link(prev)}">← Basecamp ${esc(prev.number)}: ${esc(prev.title)}</a>` : `<a href="./">← All archives</a>`) +
    (next ? `<a href="${link(next)}">Basecamp ${esc(next.number)}: ${esc(next.title)} →</a>` : '');

  // photo viewer
  const box = $('box'), img = box.querySelector('img'), cap = box.querySelector('p');
  let cur = 0;
  const show = n => { cur = (n + ph.length) % ph.length; img.src = ph[cur].src; img.alt = ph[cur].caption || ''; cap.textContent = ph[cur].caption || ''; box.classList.add('on'); };
  const close = () => box.classList.remove('on');
  $('gal').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) show(+b.dataset.n); });
  box.querySelector('button').addEventListener('click', close);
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
