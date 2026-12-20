/* Basecamp Archives — the spinning globe of trips, and the map tools the admin uses.
   Map: MapLibre (free, open source) with OpenFreeMap tiles built from OpenStreetMap, painted in the Basecamp colours.
   Province, state and country shapes: Natural Earth (public domain), in places.json. No account or key needed. */
{
const V = '5.24.1';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SHAPES_URL = new URL('places.json', document.currentScript.src).href;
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

/* ---------- the Basecamp map style: cream land, slate water, tan lines ---------- */
const C = {
  land: '#efe9dd', water: '#3d5a6c', park: '#e2e2cc', wood: '#e4e1cd', ice: '#f8f6f1',
  night: '#141e26', slate: '#20303c', tan: '#daab75', tanDark: '#b5844f',
  province: '#c49a68', country: '#6b7882', road: '#dcc7a4', label: '#20303c', soft: '#5d6b75',
};
const font = w => [`Noto Sans ${w}`];
const poly = ['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false];
const line = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false];
const halo = {'text-halo-color': 'rgba(239,233,221,.9)', 'text-halo-width': 1.4};

function style() {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {omt: {type: 'vector', url: 'https://tiles.openfreemap.org/planet'}},
    layers: [
      {id: 'land', type: 'background', paint: {'background-color': C.land}},
      {id: 'ice', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['all', poly, ['match', ['get', 'subclass'], ['glacier', 'ice_shelf'], true, false]], paint: {'fill-color': C.ice}},
      {id: 'wood', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['all', poly, ['==', ['get', 'class'], 'wood']], paint: {'fill-color': C.wood, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 7, .8]}},
      {id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', filter: poly, paint: {'fill-color': C.park, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 8, .9]}},
      {id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', filter: ['all', poly, ['!=', ['get', 'brunnel'], 'tunnel']], paint: {'fill-color': C.water}},
      {id: 'river', type: 'line', source: 'omt', 'source-layer': 'waterway', filter: line, minzoom: 6, paint: {'line-color': C.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, .5, 12, 2]}},
      {id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 9, filter: ['all', line, ['match', ['get', 'class'], ['minor', 'service', 'tertiary'], true, false]], paint: {'line-color': C.road, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .4, 14, 3]}},
      {id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 5, filter: ['all', line, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false]], paint: {'line-color': C.road, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, .5, 10, 2, 14, 5]}},
      {id: 'border-province', type: 'line', source: 'omt', 'source-layer': 'boundary', minzoom: 4.5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: {'line-color': C.province, 'line-width': 1.2, 'line-dasharray': [3, 2]}},
      {id: 'border-country', type: 'line', source: 'omt', 'source-layer': 'boundary', minzoom: 4.5, filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: {'line-color': C.country, 'line-width': 1.4}},
      {id: 'label-town', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 7, filter: ['match', ['get', 'class'], ['town', 'village'], true, false], layout: {'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': font('Regular'), 'text-size': 12}, paint: {'text-color': C.soft, ...halo}},
      {id: 'label-city', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 4, filter: ['==', ['get', 'class'], 'city'], layout: {'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': font('Regular'), 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 16]}, paint: {'text-color': C.label, ...halo}},
      {id: 'label-state', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 3.5, maxzoom: 8, filter: ['==', ['get', 'class'], 'state'], layout: {'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': font('Italic'), 'text-size': 12, 'text-transform': 'uppercase', 'text-letter-spacing': .12}, paint: {'text-color': C.tanDark, ...halo}},
      {id: 'label-country', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: {'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], 'text-font': font('Bold'), 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 5, 15], 'text-transform': 'uppercase', 'text-letter-spacing': .08}, paint: {'text-color': C.label, ...halo}},
    ],
  };
}

/* ---------- map views: Basecamp (painted), Outdoors (topo) and Satellite ---------- */
const VIEWS = [['basecamp', 'Basecamp'], ['outdoors', 'Outdoors'], ['satellite', 'Satellite']];
const VIEW_KEY = 'basecampMapView';
const LABELS = ['label-town', 'label-city', 'label-state', 'label-country'];
function addViews(map, overlay) {
  map.addSource('topo', {type: 'raster', tileSize: 256, maxzoom: 17, tiles: ['a', 'b', 'c'].map(x => `https://${x}.tile.opentopomap.org/{z}/{x}/{y}.png`), attribution: 'Outdoors: © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'});
  map.addSource('sat', {type: 'raster', tileSize: 256, maxzoom: 15, tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/{z}/{y}/{x}.jpg'], attribution: 'Satellite: <a href="https://s2maps.eu">Sentinel-2 cloudless</a> by EOX (contains modified Copernicus Sentinel data 2021)'});
  // the topo map has its own labels, so it goes over everything except our pins and shapes
  map.addLayer({id: 'view-topo', type: 'raster', source: 'topo', layout: {visibility: 'none'}}, overlay && map.getLayer(overlay) ? overlay : undefined);
  // satellite photos go under the borders and place names
  map.addLayer({id: 'view-sat', type: 'raster', source: 'sat', layout: {visibility: 'none'}}, 'border-province');
}
function setView(map, v) {
  map.setLayoutProperty('view-topo', 'visibility', v === 'outdoors' ? 'visible' : 'none');
  map.setLayoutProperty('view-sat', 'visibility', v === 'satellite' ? 'visible' : 'none');
  const sat = v === 'satellite';
  for (const l of LABELS) {
    map.setPaintProperty(l, 'text-halo-color', sat ? 'rgba(15,23,29,.85)' : 'rgba(239,233,221,.9)');
    map.setPaintProperty(l, 'text-color', sat ? (l === 'label-state' ? C.tan : C.land) : (l === 'label-state' ? C.tanDark : l === 'label-town' ? C.soft : C.label));
  }
  map.setPaintProperty('border-province', 'line-color', sat ? C.tan : C.province);
  map.setPaintProperty('border-country', 'line-color', sat ? C.land : C.country);
  try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
  foldCredits(map);
}
// keep the map credits folded behind their ⓘ button so they don't cover the view buttons
const foldCredits = map => setTimeout(() => { const a = map.getContainer().querySelector('.maplibregl-ctrl-attrib'); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); } }, 60);
const savedView = () => { try { const v = localStorage.getItem(VIEW_KEY); return VIEWS.some(([k]) => k === v) ? v : 'basecamp'; } catch (e) { return 'basecamp'; } };
// the row of view buttons, in the bottom-left corner of a map
function viewControl(onPick) {
  return {
    onAdd(map) {
      const d = document.createElement('div');
      d.className = 'maplibregl-ctrl bc-views';
      d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Map view');
      const draw = cur => { d.innerHTML = VIEWS.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === cur}">${l}</button>`).join(''); };
      draw(savedView());
      d.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; setView(map, b.dataset.v); draw(b.dataset.v); if (onPick) onPick(b.dataset.v); });
      for (const ev of ['mousedown', 'touchstart', 'dblclick', 'wheel']) d.addEventListener(ev, e => e.stopPropagation());
      return d;
    },
    onRemove() {},
  };
}
const ICON_OPEN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
// full screen: the map fills the whole screen and moves with one finger (or a plain mouse wheel)
function fullControl(el) {
  let map, btn;
  const esc = e => { if (e.key === 'Escape') set(false); };
  function set(on) {
    el.classList.toggle('full', on);
    document.documentElement.classList.toggle('globe-full', on);
    btn.innerHTML = on ? ICON_CLOSE : ICON_OPEN;
    btn.title = on ? 'Exit full screen' : 'Full screen';
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-pressed', String(on));
    if (on) { map.cooperativeGestures.disable(); addEventListener('keydown', esc); } else { map.cooperativeGestures.enable(); removeEventListener('keydown', esc); }
    requestAnimationFrame(() => map.resize());
  }
  return {
    onAdd(m) {
      map = m;
      const d = document.createElement('div');
      d.className = 'maplibregl-ctrl maplibregl-ctrl-group bc-full';
      btn = document.createElement('button');
      btn.type = 'button';
      btn.addEventListener('click', () => set(!el.classList.contains('full')));
      d.append(btn);
      set(false);
      return d;
    },
    onRemove() {},
  };
}

const has = t => typeof t.lat === 'number' && typeof t.lon === 'number' && isFinite(t.lat) && isFinite(t.lon);

/* ---------- shapes ---------- */
const rings = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
function inRing(x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const contains = (f, lon, lat) => rings(f.geometry).some(p => inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h)));
function bboxOf(f) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of rings(f.geometry)) for (const [x, y] of p[0]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  // places that cross the date line (Alaska, Russia): keep the main part on screen
  if (b[2] - b[0] > 300) { b[0] = Math.max(b[0], -180); b[2] = Math.min(b[2], -100); }
  return [[b[0], b[1]], [b[2], b[3]]];
}
// a night-coloured sheet over the world with the chosen place cut out of it
const maskFor = f => ({type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...rings(f.geometry).map(p => p[0])]}});

/* ---------- the globe on the archive page ---------- */
function globe({el, chips, list, trips, link, esc, cover}) {
  const pts = trips.map((t, i) => ({t, i})).filter(p => has(p.t));
  let byId = {}, tripsIn = {}, current = null, map, spinning = !still, markers = [], hovered = null;

  const row = p => `<li><a href="${link(p.t)}"><b>${p.i + 1}</b><div><strong>${esc(p.t.title)}</strong><span>${esc(p.t.place || p.t.region || '')}</span></div></a></li>`;
  const drawList = () => { list.innerHTML = pts.filter(p => !current || (tripsIn[current] || []).includes(p)).map(row).join('') || '<li class="none">No trips with a map pin yet.</li>'; };
  function drawChips() {
    const ids = Object.keys(tripsIn).sort((a, b) => tripsIn[b].length - tripsIn[a].length || byId[a].properties.name.localeCompare(byId[b].properties.name));
    chips.innerHTML = pts.length ? `<button type="button" data-k="" aria-pressed="${!current}">Everywhere <span>${pts.length}</span></button>` +
      ids.map(id => `<button type="button" data-k="${id}" aria-pressed="${current === id}">${esc(byId[id].properties.name)} <span>${tripsIn[id].length}</span></button>`).join('') : '';
  }
  drawList();
  if (!pts.length) { el.innerHTML = '<div class="globe-msg">Pins show up here once trips have a place on the map.</div>'; return; }

  // the whole earth, turned so the trips face you
  const world = () => {
    const lons = pts.map(p => p.t.lon), lats = pts.map(p => p.t.lat);
    const fit = Math.log2(Math.min(el.clientWidth, el.clientHeight) * .82 * Math.PI / 512);
    return {center: [(Math.min(...lons) + Math.max(...lons)) / 2, Math.max(-50, Math.min(50, (Math.min(...lats) + Math.max(...lats)) / 2))], zoom: Math.max(.4, fit)};
  };

  function spin() {
    if (!spinning || current || !map) return;
    const c = map.getCenter(); c.lng -= 4;
    map.easeTo({center: c, duration: 1000, easing: n => n});
  }
  const stop = () => { spinning = false; };

  const back = document.createElement('div');
  back.className = 'globe-back'; back.hidden = true;
  back.innerHTML = '<button type="button">← Back to the globe</button><strong></strong>';
  back.querySelector('button').addEventListener('click', () => open(null));

  function hover(id) {
    if (hovered === id || !map) return;
    if (hovered != null) map.setFeatureState({source: 'places', id: hovered}, {hover: false});
    hovered = id;
    if (id != null) map.setFeatureState({source: 'places', id}, {hover: true});
    map.getCanvas().style.cursor = id != null ? 'pointer' : '';
  }

  // open one province, state or country as a cut-out, or go back to the globe (id = null)
  function open(id) {
    current = id == null || id === '' ? null : String(id);
    drawChips(); drawList();
    if (!map) return;
    stop(); hover(null);
    markers.forEach(({m, p}) => { m.getElement().hidden = !!current && !(tripsIn[current] || []).includes(p); m.getPopup().remove(); });
    const f = current && byId[current];
    back.hidden = !f;
    for (const l of ['places-fill', 'places-hover', 'places-lines', 'places-country']) map.setLayoutProperty(l, 'visibility', f ? 'none' : 'visible');
    for (const l of ['cut-mask', 'cut-glow', 'cut-line']) map.setLayoutProperty(l, 'visibility', f ? 'visible' : 'none');
    map.setMaxBounds(null);
    if (!f) {
      map.setProjection({type: 'globe'});
      map.flyTo({...world(), duration: still ? 0 : 1600});
      return;
    }
    const n = (tripsIn[current] || []).length;
    back.querySelector('strong').textContent = `${f.properties.name}${n ? ` · ${n} trip${n === 1 ? '' : 's'}` : ''}`;
    map.getSource('cut').setData(maskFor(f));
    map.getSource('cut-shape').setData(f);
    map.setProjection({type: 'mercator'});
    const b = bboxOf(f), mine = current;
    // measure after the map has flattened, so the whole shape fits under the title strip
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (current !== mine) return;
      map.fitBounds(b, {padding: {top: back.offsetHeight + 24, bottom: 56, left: 30, right: 30}, maxZoom: 9, duration: still ? 0 : 1400});
      // keep the cut-out from being dragged off screen
      map.once('moveend', () => {
        if (current !== mine) return;
        const v = map.getBounds(), dx = (v.getEast() - v.getWest()) * .5, dy = (v.getNorth() - v.getSouth()) * .5;
        map.setMaxBounds([[v.getWest() - dx, Math.max(-84, v.getSouth() - dy)], [v.getEast() + dx, Math.min(84, v.getNorth() + dy)]]);
      });
    }));
  }

  chips.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) open(b.dataset.k || null); });

  // Build the map once the section is close to the screen.
  const io = new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    let data;
    try { [data] = await Promise.all([fetch(SHAPES_URL).then(r => r.json()), load()]); }
    catch (x) { el.innerHTML = '<div class="globe-msg">The map could not load. The list of places below still works.</div>'; return; }
    data.features.forEach(f => { byId[f.id] = f; });
    for (const p of pts) { const f = data.features.find(f => contains(f, p.t.lon, p.t.lat)); if (f) (tripsIn[f.id] = tripsIn[f.id] || []).push(p); }
    drawChips();

    el.innerHTML = '';
    el.append(back);
    const start = world();
    map = new maplibregl.Map({
      container: el, style: style(), center: [start.center[0] + (still ? 0 : 70), start.center[1]], zoom: still ? start.zoom : start.zoom - .5,
      attributionControl: {compact: true, customAttribution: 'Shapes: Natural Earth'}, cooperativeGestures: true, maxPitch: 0, renderWorldCopies: false,
    });
    map.addControl(fullControl(el), 'top-right');
    map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
    map.addControl(viewControl(stop), 'bottom-left');
    map.on('style.load', () => {
      map.setProjection({type: 'globe'});
      map.addSource('places', {type: 'geojson', data});
      map.addSource('cut', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      map.addSource('cut-shape', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      const hov = (on, off) => ['case', ['boolean', ['feature-state', 'hover'], false], on, off];
      map.addLayer({id: 'places-fill', type: 'fill', source: 'places', paint: {'fill-color': C.tan, 'fill-opacity': hov(.45, 0)}});
      map.addLayer({id: 'places-lines', type: 'line', source: 'places', maxzoom: 4.5, filter: ['!=', ['get', 'kind'], 'Country'], paint: {'line-color': C.province, 'line-width': .8, 'line-dasharray': [3, 2]}});
      map.addLayer({id: 'places-country', type: 'line', source: 'places', maxzoom: 4.5, filter: ['==', ['get', 'kind'], 'Country'], paint: {'line-color': C.country, 'line-width': .9}});
      map.addLayer({id: 'places-hover', type: 'line', source: 'places', paint: {'line-color': C.tanDark, 'line-width': hov(2.5, 0)}});
      map.addLayer({id: 'cut-mask', type: 'fill', source: 'cut', layout: {visibility: 'none'}, paint: {'fill-color': C.night}});
      map.addLayer({id: 'cut-glow', type: 'line', source: 'cut-shape', layout: {visibility: 'none'}, paint: {'line-color': C.tan, 'line-width': 14, 'line-blur': 12, 'line-opacity': .35}});
      map.addLayer({id: 'cut-line', type: 'line', source: 'cut-shape', layout: {visibility: 'none'}, paint: {'line-color': C.tan, 'line-width': 2.5}});
      addViews(map, 'places-fill');
      setView(map, savedView());
    });
    map.on('load', () => {
      foldCredits(map);
      if (!still) map.flyTo({...start, duration: 2200, essential: true});
      setTimeout(spin, still ? 0 : 2300);
    });
    map.on('moveend', spin);
    ['mousedown', 'touchstart', 'wheel', 'dragstart'].forEach(ev => map.on(ev, stop));
    const onPin = e => e.originalEvent && e.originalEvent.target.closest && e.originalEvent.target.closest('.gpin, .maplibregl-popup');
    map.on('mousemove', 'places-fill', e => { if (onPin(e)) return hover(null); if (!current && e.features.length) { stop(); hover(e.features[0].id); } });
    map.on('mouseleave', 'places-fill', () => hover(null));
    map.on('click', 'places-fill', e => { if (!current && e.features.length && !onPin(e)) open(e.features[0].id); });

    markers = pts.map(p => {
      const {t, i} = p;
      const dot = document.createElement('button');
      dot.type = 'button'; dot.className = 'gpin';
      dot.innerHTML = `<span>${i + 1}</span>`;
      dot.setAttribute('aria-label', `${t.title}, open details`);
      dot.style.setProperty('--d', `${2.2 + i * .12}s`);
      const pop = new maplibregl.Popup({offset: 20, maxWidth: '290px', focusAfterOpen: false}).setHTML(
        `<a class="gpop" href="${link(t)}"><div class="gpic">${cover(t)}</div><div class="gtx"><small>${[window.BasecampName ? BasecampName(t) : '', t.when].filter(Boolean).map(esc).join(' · ')}</small><strong>${esc(t.title)}</strong><span>Open the archive →</span></div></a>`);
      const m = new maplibregl.Marker({element: dot, anchor: 'center'}).setLngLat([t.lon, t.lat]).addTo(map);
      m.setPopup(pop);
      // a tap on a pin opens its card, not the province underneath it
      for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend']) dot.addEventListener(ev, e => e.stopPropagation());
      dot.addEventListener('click', e => { e.stopPropagation(); stop(); m.togglePopup(); });
      dot.addEventListener('mouseenter', () => hover(null));
      return {p, m};
    });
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

window.BasecampMap = {load, style, globe, search, reverse, has, addViews, setView, savedView, viewControl};
}
