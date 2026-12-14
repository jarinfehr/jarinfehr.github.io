/* Basecamp Archives — the spinning globe of trips, and the map tools the admin uses.
   Map: MapLibre (free, open source) with OpenFreeMap tiles built from OpenStreetMap. No account or key needed. */
{
const V = '5.24.1';
const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let loading = null;

// Load the map library only when a map is about to be shown, so the page itself stays fast.
function load() {
  if (window.maplibregl) return Promise.resolve();
  return loading = loading || new Promise((ok, no) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = `https://unpkg.com/maplibre-gl@${V}/dist/maplibre-gl.css`;
    document.head.append(l);
    const s = document.createElement('script');
    s.src = `https://unpkg.com/maplibre-gl@${V}/dist/maplibre-gl.js`;
    s.onload = ok; s.onerror = () => no(new Error('The map could not load.'));
    document.head.append(s);
  });
}

const styleUrl = () => `https://tiles.openfreemap.org/styles/${dark() ? 'dark' : 'positron'}`;

// Warm the map up to match the archive's cream, slate and tan.
function tint(map) {
  if (dark()) return;
  for (const l of map.getStyle().layers) {
    try {
      if (l.id === 'background') map.setPaintProperty(l.id, 'background-color', '#efe9dd');
      else if (l.type === 'fill' && /^water/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#b7cad1');
      else if (l.type === 'fill' && /park|landcover|wood|grass/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#dfe3cf');
    } catch (e) {}
  }
}

const has = t => typeof t.lat === 'number' && typeof t.lon === 'number' && isFinite(t.lat) && isFinite(t.lon);
const regionKey = t => [t.region, t.country].filter(Boolean).join(', ');
const regionName = t => t.region || t.country || '';

function boundsOf(points) {
  const b = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (const [lon, lat] of points) { b[0][0] = Math.min(b[0][0], lon); b[0][1] = Math.min(b[0][1], lat); b[1][0] = Math.max(b[1][0], lon); b[1][1] = Math.max(b[1][1], lat); }
  return b;
}

// A dark sheet over the whole world with the chosen region cut out of it.
function maskFor(geo) {
  const polys = geo.type === 'Polygon' ? [geo.coordinates] : geo.type === 'MultiPolygon' ? geo.coordinates : [];
  return {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...polys.map(p => p[0])]}};
}

/* ---------- the globe on the archive page ---------- */
function globe({el, chips, list, trips, regions, link, esc, cover}) {
  regions = regions || {};
  const pts = trips.map((t, i) => ({t, i})).filter(p => has(p.t));
  const groups = {};
  for (const p of pts) { const k = regionKey(p.t); if (k) (groups[k] = groups[k] || {name: regionName(p.t), n: 0}).n++; }
  const keys = Object.keys(groups).sort((a, b) => groups[b].n - groups[a].n || a.localeCompare(b));
  let current = '';

  const row = p => `<li><a href="${link(p.t)}"><b>${p.i + 1}</b><div><strong>${esc(p.t.title)}</strong><span>${esc(p.t.place || regionName(p.t))}</span></div></a></li>`;
  const drawList = () => { list.innerHTML = pts.filter(p => !current || regionKey(p.t) === current).map(row).join('') || '<li class="none">No trips with a map pin yet.</li>'; };
  chips.innerHTML = pts.length ? `<button type="button" data-k="" aria-pressed="true">Everywhere <span>${pts.length}</span></button>` +
    keys.map(k => `<button type="button" data-k="${esc(k)}" aria-pressed="false">${esc(groups[k].name)} <span>${groups[k].n}</span></button>`).join('') : '';
  drawList();
  if (!pts.length) { el.innerHTML = '<div class="globe-msg">Pins show up here once trips have a place on the map.</div>'; return; }

  let map, spinning = !still, markers = [];
  // the whole earth, turned so the trips face you
  const world = () => {
    const b = boundsOf(pts.map(p => [p.t.lon, p.t.lat]));
    const fit = Math.log2(Math.min(el.clientWidth, el.clientHeight) * .82 * Math.PI / 512);
    return {center: [(b[0][0] + b[1][0]) / 2, Math.max(-50, Math.min(50, (b[0][1] + b[1][1]) / 2))], zoom: Math.max(.4, fit)};
  };

  function spin() {
    if (!spinning || current || !map) return;
    const c = map.getCenter(); c.lng -= 4;
    map.easeTo({center: c, duration: 1000, easing: n => n});
  }
  const stop = () => { spinning = false; };

  function clearRegion() {
    for (const id of ['region-line', 'region-fill', 'region-mask']) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of ['region', 'region-mask']) if (map.getSource(id)) map.removeSource(id);
  }

  async function show(key) {
    current = key;
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === key)));
    drawList();
    if (!map) return;
    stop();
    markers.forEach(({m, t}) => { m.getElement().hidden = !!key && regionKey(t) !== key; m.getPopup().remove(); });
    clearRegion();
    if (!key) {
      map.setProjection({type: 'globe'});
      map.flyTo({...world(), duration: still ? 0 : 1600});
      return;
    }
    map.setProjection({type: 'mercator'});
    // outlines are saved by the admin; if one is missing, look it up once
    if (!regions[key]) {
      const t = pts.find(p => regionKey(p.t) === key).t;
      try { regions[key] = await outline(t.region, t.country) || {}; } catch (e) { regions[key] = {}; }
      if (current !== key) return;
    }
    const r = regions[key];
    if (r && r.geo) {
      const line = dark() ? '#ece7dd' : '#20303c';
      map.addSource('region-mask', {type: 'geojson', data: maskFor(r.geo)});
      map.addSource('region', {type: 'geojson', data: {type: 'Feature', geometry: r.geo}});
      map.addLayer({id: 'region-mask', type: 'fill', source: 'region-mask', paint: {'fill-color': '#20303c', 'fill-opacity': dark() ? .55 : .38}});
      map.addLayer({id: 'region-fill', type: 'fill', source: 'region', paint: {'fill-color': '#daab75', 'fill-opacity': .12}});
      map.addLayer({id: 'region-line', type: 'line', source: 'region', paint: {'line-color': line, 'line-width': 2.5}});
    }
    const inside = pts.filter(p => regionKey(p.t) === key).map(p => [p.t.lon, p.t.lat]);
    const b = r && r.bbox ? [[r.bbox[0], r.bbox[1]], [r.bbox[2], r.bbox[3]]] : boundsOf(inside);
    map.fitBounds(b, {padding: 40, maxZoom: 8, duration: still ? 0 : 1400});
  }

  chips.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) show(b.dataset.k); });

  // Build the map once the section is close to the screen.
  const io = new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    try { await load(); } catch (x) { el.innerHTML = `<div class="globe-msg">${esc(x.message)} The list of places below still works.</div>`; return; }
    el.innerHTML = '';
    const start = world();
    map = new maplibregl.Map({
      container: el, style: styleUrl(), center: [start.center[0] + (still ? 0 : 70), start.center[1]], zoom: still ? start.zoom : start.zoom - .5,
      attributionControl: {compact: true}, cooperativeGestures: true, maxPitch: 0, renderWorldCopies: false,
    });
    map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
    map.on('style.load', () => {
      map.setProjection({type: current ? 'mercator' : 'globe'});
      tint(map);
    });
    map.on('load', () => {
      if (!still) map.flyTo({...start, duration: 2200, essential: true});
      setTimeout(spin, still ? 0 : 2300);
    });
    map.on('moveend', spin);
    ['mousedown', 'touchstart', 'wheel', 'dragstart'].forEach(ev => map.on(ev, stop));
    markers = pts.map(({t, i}) => {
      const dot = document.createElement('button');
      dot.type = 'button'; dot.className = 'gpin';
      dot.innerHTML = `<span>${i + 1}</span>`;
      dot.setAttribute('aria-label', `${t.title}, open details`);
      dot.style.setProperty('--d', `${2.2 + i * .12}s`);
      dot.addEventListener('click', stop);
      const pop = new maplibregl.Popup({offset: 20, maxWidth: '290px', focusAfterOpen: false}).setHTML(
        `<a class="gpop" href="${link(t)}"><div class="gpic">${cover(t)}</div><div class="gtx"><small>Basecamp ${esc(t.number)}${t.when ? ' · ' + esc(t.when) : ''}</small><strong>${esc(t.title)}</strong><span>Open the archive →</span></div></a>`);
      return {t, m: new maplibregl.Marker({element: dot, anchor: 'center'}).setLngLat([t.lon, t.lat]).setPopup(pop).addTo(map)};
    });
    if (current) map.once('load', () => show(current));
  }, {rootMargin: '300px'});
  io.observe(el);
}

/* ---------- looking places up (OpenStreetMap's free search) ---------- */
const OSM = 'https://nominatim.openstreetmap.org';
const regionOf = a => a ? (a.state || a.province || a.region || a.state_district || '') : '';
async function search(q) {
  const r = await fetch(`${OSM}/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`);
  if (!r.ok) throw new Error('Search is busy. Try again in a moment.');
  return (await r.json()).map(x => ({name: x.name || x.display_name.split(',')[0], label: x.display_name, lat: +(+x.lat).toFixed(4), lon: +(+x.lon).toFixed(4), region: regionOf(x.address), country: (x.address || {}).country || ''}));
}
async function reverse(lat, lon) {
  const r = await fetch(`${OSM}/reverse?lat=${lat}&lon=${lon}&format=jsonv2&zoom=10&accept-language=en`);
  const x = r.ok ? await r.json() : {};
  return {region: regionOf(x.address), country: (x.address || {}).country || '', label: x.display_name || ''};
}
const rnd = c => Array.isArray(c[0]) ? c.map(rnd) : [+c[0].toFixed(3), +c[1].toFixed(3)];
// The outline of a province, state or country, kept small.
async function outline(region, country) {
  const q = region ? `state=${encodeURIComponent(region)}&country=${encodeURIComponent(country)}` : `country=${encodeURIComponent(country)}`;
  const r = await fetch(`${OSM}/search?${q}&format=jsonv2&polygon_geojson=1&polygon_threshold=${region ? .01 : .05}&limit=1&accept-language=en`);
  const [x] = r.ok ? await r.json() : [];
  if (!x || !x.geojson || !/Polygon/.test(x.geojson.type)) return null;
  const [s, n, w, e] = x.boundingbox.map(Number);
  const geo = {type: x.geojson.type, coordinates: rnd(x.geojson.coordinates)};
  if (JSON.stringify(geo).length > 250000) return {bbox: [w, s, e, n]};
  return {bbox: [w, s, e, n], geo};
}

window.BasecampMap = {load, styleUrl, tint, globe, search, reverse, outline, regionKey, has};
}
