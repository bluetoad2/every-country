'use strict';
const PLACES = window.PLACES, byId = Object.fromEntries(PLACES.map(p => [p.id, p]));
const COLORS = { World: '#3d9bff', Africa: '#ffc928', Asia: '#ff8468', Europe: '#ab97ff', 'North America': '#a6dd3f', 'South America': '#ff86c0', Oceania: '#2fdccb', 'US states': '#ffa930', Indonesia: '#ff6b76', China: '#ffd84d', 'United Kingdom': '#efb4ff' };
const REGIONS = Object.keys(COLORS);
// Countries that are split into parts. Their regions are named apart from the continents
const INNER = {
  'US states': { one: 'state', many: 'states', of: 'United States', button: 'See the 50 states', country: 'US', count: '50 states, plus Washington, D.C.', outside: 'outside the US' },
  Indonesia: { one: 'province', many: 'provinces', of: 'Indonesia', button: 'See the 38 provinces', country: 'ID', count: '38 provinces', outside: 'a spot outside the provinces', picture: 'Emblem', fine: true, part: 'Island group', heat: [120, 600, 2000] },
  China: { one: 'province', many: 'provinces and regions', of: 'China', button: 'See its provinces and regions', country: 'CN', count: '22 provinces, 5 autonomous regions, 4 big cities, plus Hong Kong and Macau', outside: 'a spot outside China', picture: 'Short name', part: 'Where', heat: [120, 600, 2500] },
  'United Kingdom': { one: 'part of the UK', many: 'counties and countries', of: 'United Kingdom', button: 'See its counties and football clubs', country: 'GB', count: "England's counties, plus Scotland, Wales and Northern Ireland", outside: 'a spot outside the UK', fine: true, part: 'Where', main: 'Biggest town or city', clubs: true, heat: [40, 150, 400] },
};
const picture = p => p.flag ? 'Flag' : INNER[p.region]?.picture || 'Flag';
// What the quiz calls a place's main town. English counties have no capital, so there it is the biggest town or city
const mainTown = p => !p.kind && INNER[p.region]?.main || 'Capital';
const MASTER = 3; // right answers in a row
// Wikipedia titles that differ from the place name
const WIKI = { GE: 'Georgia (country)', IE: 'Republic of Ireland', FM: 'Federated States of Micronesia', 'US-GA': 'Georgia (U.S. state)', 'US-WA': 'Washington (state)', 'US-NY': 'New York (state)', 'US-DC': 'Washington, D.C.', 'ID-YO': 'Special Region of Yogyakarta', 'ID-MA': 'Maluku (province)', 'ID-PA': 'Papua (province)', 'ID-PB': 'West Papua (province)', 'CN-XZ': 'Tibet Autonomous Region', 'GB-WMD': 'West Midlands (county)' };
const $ = s => document.querySelector(s);
const view = $('#view');
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k.includes('-') || k === 'style' ? n.setAttribute(k, v) : n[k] = v;
  n.append(...kids.filter(k => k != null && k !== false));
  return n;
};
// Chinese provinces have no flags. Everyone there knows them by one character, seen on car plates, so that is drawn as a small blue plate
const plates = {};
function plate(p) {
  if (plates[p.id]) return plates[p.id];
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 240; c.height = 160;
  g.fillStyle = '#1550c0'; g.fillRect(0, 0, 240, 160); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(11, 11, 218, 138);
  g.fillStyle = '#ffffff'; g.font = '700 116px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", sans-serif'; g.textAlign = 'center';
  const m = g.measureText(p.short); g.fillText(p.short, 120, 80 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  return plates[p.id] = c.toDataURL();
}
const flag = (p, size = 'w320') => p.short ? plate(p) : p.flag ? `https://flagcdn.com/${size}/${p.flag}.png` : p.pic ? (size === 'w80' ? `data/emblems/${p.id.toLowerCase()}.png` : p.pic) : p.id === 'US-DC' ? 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Flag_of_Washington%2C_D.C.svg/330px-Flag_of_Washington%2C_D.C.svg.png' : `https://flagcdn.com/${size}/${p.id.toLowerCase()}.png`;
const inRegion = r => PLACES.filter(p => r === 'World' ? !INNER[p.region] : p.region === r);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- progress (small notes in this browser only) ----------
const KEY = 'every-country-progress', BEST = 'every-country-best';
const load = k => { try { return JSON.parse(FX.store.get(k)) || {}; } catch { return {}; } };
let progress = load(KEY), best = load(BEST); // best: { scores: { region: points }, streak }
const mastered = p => (progress[p.id] || 0) >= MASTER;
// Only a first-try answer counts towards mastering a place. Finding it late resets the count, missing it makes it come back more often
function record(p, result) {
  progress[p.id] = result === 'first' ? Math.min(MASTER, Math.max(0, progress[p.id] || 0) + 1) : result === 'late' ? 0 : -1;
  FX.store.set(KEY, JSON.stringify(progress)); paintMastered();
}
const saveBest = () => FX.store.set(BEST, JSON.stringify(best));

// ---------- state ----------
let region = 'World', current = null, quiz = null, query = '', globe = true, streak = 0;
let labels = FX.store.get('every-country-names') !== 'off', flags = FX.store.get('every-country-flags') !== 'off';
const kinds = { find: true, flag: true, capital: true, club: true };
let game = 'ten', filled = false; // filled: the finished Whole map stays coloured behind the score

// ---------- overseas territories and other special places ----------
// They are in data/lands.js. Some are drawn as part of their country in the border data, so they are cut out here
const LANDS = window.LANDS, landById = Object.fromEntries(LANDS.map(l => [l.id, l]));
const ringsOf = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
for (const l of LANDS) {
  const pieces = [];
  if (l.map) { const f = window.WORLD.features.find(f => !f.properties.id && f.properties.name === l.map); f.properties = { id: '', land: l.id }; pieces.push(...ringsOf(f.geometry)); }
  else {
    const [w, s, e, n] = l.box, inside = c => c[0].every(([x, y]) => x >= w && x <= e && y >= s && y <= n);
    for (const f of window.WORLD.features.filter(f => f.properties.id === l.of)) {
      pieces.push(...ringsOf(f.geometry).filter(inside));
      f.geometry = { type: 'MultiPolygon', coordinates: ringsOf(f.geometry).filter(c => !inside(c)) };
    }
    window.WORLD.features.push({ type: 'Feature', properties: { id: '', land: l.id, ...(l.own && { region: byId[l.of].region }) }, geometry: { type: 'MultiPolygon', coordinates: pieces } });
  }
  const boxes = pieces.map(c => { const xs = c[0].map(q => q[0]), ys = c[0].map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  const big = boxes.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0];
  l.at = l.at || [(big[0] + big[2]) / 2, (big[1] + big[3]) / 2]; l.size = Math.max(big[2] - big[0], big[3] - big[1]);
  // Show a whole island group when it is compact, otherwise just the biggest island
  const span = Math.max(...boxes.map(b => b[2])) - Math.min(...boxes.map(b => b[0]));
  if (span < 12) l.size = Math.max(l.size, span);
}
window.WORLD.features = window.WORLD.features.filter(f => f.geometry.coordinates.length);
const isLand = p => landById[p.id] === p;
const belongs = l => l.of ? `${l.is} of ${{ US: 'the United States', GB: 'the United Kingdom', NL: 'the Netherlands' }[l.of] || byId[l.of].name}` : l.is;
const hasFlag = p => !isLand(p) || (p.id.length === 2 && !['AQ', 'EH'].includes(p.id));

// ---------- map ----------
let map = null, ready = false;
const fc = features => ({ type: 'FeatureCollection', features });
const point = p => ({ type: 'Feature', properties: { id: p.id, name: p.name, region: p.region, inner: !!INNER[p.region], rank: -(p.area || 0), dot: !!p.dot }, geometry: { type: 'Point', coordinates: p.at } });
const when = (k, yes, no) => ['case', ['boolean', ['feature-state', k], false], yes, no];
for (const f of window.STATES.features) f.properties.region = byId[f.properties.id].region;
const tint = ['match', ['get', 'region'], ...REGIONS.slice(1).flatMap(r => [r, COLORS[r]]), COLORS.World];
const paint = base => when('right', '#0c9a56', when('wrong', '#c4163f', when('picked', '#ffffff', when('mastered', '#14b870', base))));

const LABEL = { 'text-field': ['get', 'name'], 'text-font': ['Bricolage Grotesque', 'sans-serif'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 5, 15], 'text-max-width': 7, 'symbol-sort-key': ['get', 'rank'], 'text-variable-anchor': ['center', 'top', 'bottom'], 'text-radial-offset': 0.6, 'icon-anchor': 'bottom', 'text-optional': true, 'icon-offset': ['case', ['get', 'dot'], ['literal', [0, -9]], ['literal', [0, 0]]], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.62, 3, 0.85, 6, 1.2] };
const LABELPAINT = { 'text-color': '#0b1445', 'text-halo-color': '#ffffffdd', 'text-halo-width': 1.4 };

// The blank map of the Whole map game: places take a colour once they are found
const FOUND = { first: '#14b870', late: '#ffb300', shown: '#ff7aa8' };
const blank = when('wrong', '#c4163f', when('first', FOUND.first, when('late', FOUND.late, when('shown', FOUND.shown, '#f4f7ff'))));

function startMap() {
  try {
    map = new maplibregl.Map({
      container: 'map', center: [15, 15], zoom: mobile() ? 0.8 : 1.7, minZoom: 0.5, maxZoom: 9, attributionControl: false, dragRotate: false, pitchWithRotate: false,
      style: {
        version: 8, projection: { type: 'globe' },
        sources: {
          world: { type: 'geojson', data: window.WORLD, promoteId: 'id' },
          states: { type: 'geojson', data: window.STATES, promoteId: 'id' },
          dots: { type: 'geojson', data: fc(PLACES.filter(p => p.dot).map(point)), promoteId: 'id' },
          names: { type: 'geojson', data: fc(PLACES.map(point)) },
          lands: { type: 'geojson', data: fc(LANDS.map(point)) },
          lift: { type: 'geojson', data: fc([]) },
          path: { type: 'geojson', data: fc([]) },
        },
        layers: [
          { id: 'sea', type: 'background', paint: { 'background-color': '#1f80f2' } },
          { id: 'world', type: 'fill', source: 'world', paint: { 'fill-color': tint } },
          { id: 'world-line', type: 'line', source: 'world', paint: { 'line-color': '#16266e', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.4] } },
          { id: 'states', type: 'fill', source: 'states', layout: { visibility: 'none' }, paint: { 'fill-color': paint(tint) } },
          { id: 'states-line', type: 'line', source: 'states', layout: { visibility: 'none' }, paint: { 'line-color': '#16266e', 'line-width': 0.9 } },
          // The chosen place is drawn again, raised above its own shadow
          { id: 'lift-shadow', type: 'fill', source: 'lift', paint: { 'fill-color': '#0b1445', 'fill-opacity': 0.45, 'fill-translate': [5, 7], 'fill-antialias': false } },
          { id: 'lift-glow', type: 'line', source: 'lift', paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-blur': 7, 'line-opacity': 0.45, 'line-translate': [-2, -3] } },
          { id: 'lift', type: 'fill', source: 'lift', paint: { 'fill-color': ['get', 'color'], 'fill-translate': [-2, -3] } },
          { id: 'lift-line', type: 'line', source: 'lift', layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 1.5, 'line-translate': [-2, -3] } },
          { id: 'path-glow', type: 'line', source: 'path', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#0b1445', 'line-width': 6, 'line-opacity': 0.4 } },
          { id: 'path', type: 'line', source: 'path', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 2.5, 'line-dasharray': [0.1, 2.2] } },
          { id: 'dots', type: 'circle', source: 'dots', filter: ['!', ['get', 'inner']], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, when('picked', 8, when('right', 8, 4)), 5, when('picked', 12, when('right', 12, 8))], 'circle-color': paint(tint), 'circle-stroke-color': '#16266e', 'circle-stroke-width': 1.5 } },
          { id: 'lands', type: 'symbol', source: 'lands', minzoom: 2.6, layout: { ...LABEL, 'symbol-sort-key': 1e9 }, paint: LABELPAINT },
          { id: 'names', type: 'symbol', source: 'names', filter: ['!', ['get', 'inner']], layout: LABEL, paint: LABELPAINT },
        ],
      },
    });
  } catch (e) {
    console.error(e); map = null;
    $('#map').append(el('p', { className: 'fail', textContent: 'The map could not start. Check your internet connection, or try another browser.' }));
    return;
  }
  map.setPadding(pad());
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: 'Borders: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a>, <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">BPS via geoBoundaries</a>, ONS, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }));
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  map.on('load', () => { ready = true; paintMastered(); syncMap();
    FX.sky(map, () => globe);
    FX.spin(map, () => globe && !quiz && !current && region === 'World' && map.getZoom() < 3);
  });
  map.on('click', onClick);
  map.on('mousemove', e => {
    const f = hit(e.point), tip = $('#tip');
    map.getCanvas().style.cursor = quiz && !quiz.answered && quiz.q.kind === 'find' ? 'crosshair' : f && (f.id || f.land) ? 'pointer' : '';
    tip.hidden = !f || (quiz && !quiz.answered) || matchMedia('(hover: none)').matches;
    if (!tip.hidden) {
      if (tip.dataset.for !== nameOf(f)) {
        tip.dataset.for = nameOf(f);
        tip.replaceChildren(...(f.id ? [el('img', { src: flag(byId[f.id], 'w80'), alt: '' })] : f.land && hasFlag(landById[f.land]) ? [el('img', { src: flag(landById[f.land], 'w80'), alt: '' })] : []), nameOf(f));
      }
      tip.style.left = Math.min(e.originalEvent.clientX + 14, innerWidth - 200) + 'px';
      tip.style.top = e.originalEvent.clientY + 14 + 'px';
    }
  });
  map.on('mouseout', () => { $('#tip').hidden = true; });
}
const theme = r => document.body.style.setProperty('--c', COLORS[r]);

// Small white outlines of continents and countries, drawn from the border data we already have
const svg = (box, d) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  n.setAttribute('viewBox', box.join(' ')); n.setAttribute('aria-hidden', 'true'); n.setAttribute('class', 'shape'); path.setAttribute('d', d); n.append(path);
  return n;
};
function outline(features, [west, south, east, north], size = 100) {
  const squash = Math.cos((south + north) / 2 * Math.PI / 180), k = size / Math.max((east - west) * squash, north - south);
  let d = '';
  for (const { geometry: g } of features) for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    let last = null, part = '', n = 0;
    for (const [x, y] of poly[0]) {
      const X = (x - west) * squash * k, Y = (north - y) * k;
      if (last && Math.hypot(X - last[0], Y - last[1]) < 1) continue;
      part += `${n++ ? 'L' : 'M'}${X.toFixed(1)} ${Y.toFixed(1)}`; last = [X, Y];
    }
    if (n > 3) d += part + 'Z';
  }
  return svg([0, 0, (east - west) * squash * k, (north - south) * k], d);
}
const FRAME = { World: [-170, -56, 180, 80], Africa: [-19, -36, 52, 38], Asia: [34, -11, 146, 56], Europe: [-12, 35, 45, 71], 'North America': [-168, 8, -52, 74], 'South America': [-82, -56, -34, 13], Oceania: [112, -48, 180, 2], 'US states': [-125, 24, -66, 50], Indonesia: [95, -11, 141, 6], China: [73, 18, 135, 54], 'United Kingdom': [-8.3, 49.9, 1.9, 59.5] };
const tileShapes = {};
const tileShape = r => (tileShapes[r] = tileShapes[r] || outline(INNER[r] ? window.STATES.features.filter(f => f.properties.region === r) : window.WORLD.features.filter(f => r === 'World' ? f.properties.name !== 'Antarctica' : f.properties.region === r), FRAME[r])).cloneNode(true);
function placeShape(p) {
  const all = shapesOf(p).flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(c => {
    const xs = c[0].map(q => q[0]), ys = c[0].map(q => q[1]), b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return { c, b, size: (b[2] - b[0]) * (b[3] - b[1]) };
  }).sort((a, b) => b.size - a.size);
  if (!all.length) return null;
  // Start from the main land and keep adding islands close to it, so far-off territories do not shrink the picture
  const box = [...all[0].b], gap = Math.max(box[2] - box[0], box[3] - box[1]) * 0.3, near = [all[0]];
  let rest = all.slice(1), grew = true;
  while (grew) {
    grew = false;
    rest = rest.filter(n => {
      if (n.b[0] > box[2] + gap || n.b[2] < box[0] - gap || n.b[1] > box[3] + gap || n.b[3] < box[1] - gap) return true;
      near.push(n); grew = true;
      for (const k of [0, 1, 2, 3]) box[k] = Math[k < 2 ? 'min' : 'max'](box[k], n.b[k]);
      return false;
    });
  }
  return outline(near.map(n => ({ geometry: { type: 'Polygon', coordinates: n.c } })), box, 180);
}
const nameOf = f => f.id ? byId[f.id].name : landById[f.land].name + (landById[f.land].of ? ` (${byId[landById[f.land].of].name})` : '');
function hit({ x, y }) {
  if (!ready) return;
  const near = matchMedia('(hover: none)').matches ? 14 : 8; // fingers need a bigger target
  const dots = map.queryRenderedFeatures([[x - near, y - near], [x + near, y + near]], { layers: ['dots'] });
  const best = dots.map(f => { const q = map.project(f.geometry.coordinates); return [Math.hypot(q.x - x, q.y - y), f]; }).sort((a, b) => a[0] - b[0])[0];
  const f = best ? best[1] : map.queryRenderedFeatures([x, y], { layers: [INNER[region] ? 'states' : 'world'] })[0];
  if (f || quiz || INNER[region]) return f && f.properties;
  // Tiny islands are hard to hit exactly, so a near miss counts too
  const close = map.queryRenderedFeatures([[x - near, y - near], [x + near, y + near]], { layers: ['world'] }).find(g => g.properties.land);
  return close && close.properties;
}
const mobile = () => innerWidth <= 760;
const pad = () => mobile() ? { left: 0, top: 50, right: 0, bottom: $('#panel').offsetHeight } : { left: 406, top: 0, right: 0, bottom: 0 };
const mark = (id, s) => { if (ready) for (const source of ['world', 'states', 'dots']) map.setFeatureState({ source, id }, s); };
const paintMastered = () => PLACES.forEach(p => mark(p.id, { mastered: mastered(p) }));
const marked = new Set();
const highlight = (id, kind) => { mark(id, { [kind]: true }); marked.add(id); };
const clearMarks = () => { 
  marked.forEach(id => mark(id, { picked: false, right: false, wrong: false })); marked.clear();
  pins.forEach(m => m.remove()); pins = []; drawing++;
  if (ready) for (const source of ['lift', 'path']) map.getSource(source).setData(fc([]));
};
const shapesOf = p => (INNER[p.region] ? window.STATES : window.WORLD).features.filter(f => isLand(p) ? f.properties.land === p.id : f.properties.id === p.id);
const lift = (p, color) => { if (ready) map.getSource('lift').setData(fc(shapesOf(p).map(f => ({ type: 'Feature', properties: { color }, geometry: f.geometry })))); };
let pins = [], drawing = 0;
// Draw a line that grows from the guess to the answer
function drawPath(from, to) {
  const mine = ++drawing, start = performance.now(), time = FX.calm.matches ? 1 : 900;
  const step = now => {
    if (mine !== drawing || !ready) return;
    const t = Math.min(1, Math.max(0.02, (now - start) / time));
    map.getSource('path').setData(fc([{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: GEO.arc(from, to, 1 - (1 - t) ** 3) } }]));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const fly = (center, zoom) => map && map.flyTo({ center, zoom, padding: pad(), duration: FX.calm.matches ? 0 : 1400 });
function flyPlace(p) {
  const a = p.area || 0;
  if (isLand(p)) return fly(p.at, (mobile() ? -0.9 : 0) + Math.max(2, Math.min(7.5, Math.log2(200 / p.size))));
  fly(p.at, (mobile() ? -0.9 : 0) + (p.region === 'Indonesia' ? (a > 1e5 ? 5 : a > 3e4 ? 5.6 : a > 4000 ? 6.6 : 7.4) : p.region === 'United Kingdom' ? (a > 5e4 ? 5.2 : a > 1e4 ? 6.4 : a > 3000 ? 7 : a > 1000 ? 7.6 : 8.4) : p.region === 'China' ? (a > 1e6 ? 3.7 : a > 3e5 ? 4.4 : a > 5e4 ? 5.2 : a > 5000 ? 6.3 : a > 1000 ? 7.4 : 8.6) : p.region === 'US states' ? (p.dot ? 6 : p.id === 'US-AK' ? 3 : 4.6) : a > 5e6 ? 2.2 : a > 1e6 ? 3 : a > 2e5 ? 4 : a > 2e4 ? 4.8 : 5.6));
}
const HOME = { World: [15, 15, 1.7], Africa: [18, 3, 2.6], Asia: [88, 32, 2.4], Europe: [16, 54, 3.2], 'North America': [-92, 38, 2.2], 'South America': [-60, -22, 2.6], Oceania: [165, -18, 2.6], 'US states': [-98, 39, 3.3], Indonesia: [118, -2.5, 3.9], China: [104, 36, 3.2], 'United Kingdom': [-2.6, 53.7, 5.3] };
const flyRegion = () => { const [x, y, z] = HOME[region]; fly([x, y], mobile() ? z - (region === 'Indonesia' ? 1.5 : 0.9) : z); };
function syncMap() {
  $('#btn-labels').hidden = $('#btn-flags').hidden = !!quiz;
  theme(region);
  if (!ready) return;
  const inner = !!INNER[region], show = v => v ? 'visible' : 'none', off = '#63aaf7';
  map.setLayoutProperty('states', 'visibility', show(inner));
  map.setLayoutProperty('states-line', 'visibility', show(inner));
  if (inner) for (const l of ['states', 'states-line']) map.setFilter(l, ['==', ['get', 'region'], region]);
  // These parts have their own, finer coastline, so the country's plain shape steps aside
  for (const l of ['world', 'world-line']) map.setFilter(l, INNER[region]?.fine ? ['!=', ['get', 'id'], INNER[region].country] : null);
  const base = region === 'World' ? tint : ['case', ['==', ['get', 'region'], region], tint, off];
  const empty = filled || !!(quiz && quiz.all);
  map.setPaintProperty('states', 'fill-color', empty ? blank : paint(tint));
  map.setPaintProperty('dots', 'circle-color', empty ? blank : paint(tint));
  map.setPaintProperty('world', 'fill-color', empty && !inner ? ['case', ['==', ['get', 'id'], ''], '#8dbdf5', region === 'World' ? true : ['==', ['get', 'region'], region], blank, off] : inner ? off : ['case', ['==', ['get', 'id'], ''], ['case', ['has', 'region'], base, '#b5d4fa'], paint(base)]);
  map.setFilter('dots', region === 'World' ? ['!', ['get', 'inner']] : ['==', ['get', 'region'], region]);
  map.setFilter('names', region === 'World' ? ['!', ['get', 'inner']] : ['==', ['get', 'region'], region]);
  // In the Whole map game, found places always show their name and flag, whatever the two buttons say
  const all = !!(quiz && quiz.all), withName = all || labels, withFlag = all || flags;
  map.setLayoutProperty('names', 'visibility', show(all || ((labels || flags) && !quiz)));
  map.setLayoutProperty('names', 'symbol-sort-key', ['get', 'rank']);
  if (all) labelFound();
  map.setLayoutProperty('lands', 'visibility', show((labels || flags) && !quiz && !inner));
  if (withFlag) loadFlags(inner ? region : 'World');
  // With flags on, the flag sits above the spot and the name right below it
  for (const layer of ['names', 'lands']) {
    map.setLayoutProperty(layer, 'icon-image', withFlag ? ['concat', 'flag-', ['get', 'id']] : undefined);
    map.setLayoutProperty(layer, 'text-field', withName ? ['get', 'name'] : '');
    map.setLayoutProperty(layer, 'text-variable-anchor', withFlag ? undefined : ['center', 'top', 'bottom']);
    map.setLayoutProperty(layer, 'text-anchor', withFlag ? 'top' : 'center');
    map.setLayoutProperty(layer, 'text-offset', withFlag ? ['case', ['get', 'dot'], ['literal', [0, 0.6]], ['literal', [0, 0.05]]] : undefined);
  }
}

// Flags for the map: small pictures, fetched once for the countries and once more for each country opened up into parts
const emblem = p => p.pic && INNER[p.region]?.picture === 'Emblem';
const flagsAsked = {};
function loadFlags(r) {
  if (flagsAsked[r]) return;
  flagsAsked[r] = true;
  const ratio = 2, edge = 2;
  for (const p of r === 'World' ? [...inRegion(r), ...LANDS.filter(hasFlag)] : inRegion(r)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const k = Math.min(64 / img.width, (emblem(p) ? 62 : 44) / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = w + edge * 2; c.height = h + edge * 2;
      // A thin edge keeps white flags visible. Nepal, Ohio and emblems are not rectangles, so they go without
      if (!emblem(p) && !['NP', 'US-OH'].includes(p.id)) { g.fillStyle = '#0b1445'; g.fillRect(0, 0, c.width, c.height); g.clearRect(edge, edge, w, h); }
      g.drawImage(img, edge, edge, w, h);
      map.addImage('flag-' + p.id, g.getImageData(0, 0, c.width, c.height), { pixelRatio: ratio });
    };
    img.onerror = () => console.warn('No flag picture for', p.name);
    img.src = flag(p, 'w80');
  }
}
function onClick(e) {
  if (!ready) return;
  // Clicks on the empty space around the globe have no real position
  const back = map.project(e.lngLat);
  if (Math.hypot(back.x - e.point.x, back.y - e.point.y) > 3) return;
  const f = hit(e.point);
  if (quiz && quiz.all) tryPlace(f, e.lngLat.wrap().toArray());
  else if (quiz) { if (!quiz.answered && quiz.q.kind === 'find') guess(f, e.lngLat.wrap().toArray()); }
  else if (f && (f.id || f.land)) { setTab('explore'); openPlace(byId[f.id] || landById[f.land], false); }
}

// ---------- explore ----------
const countOf = r => { const n = inRegion(r).filter(p => !p.extra).length; return `${n} ${INNER[r] ? INNER[r].many : r === 'World' ? 'places' : 'countries'}`; };
function regionGrid(onSelect, showBest) {
  return el('div', { className: 'regions' }, ...REGIONS.map(r => {
    const all = inRegion(r).filter(p => !p.extra), done = all.filter(mastered).length;
    return el('button', { className: 'region', 'aria-pressed': r === region, style: `--c:${COLORS[r]}`, onclick: () => { region = r; onSelect(); syncMap(); flyRegion(); } },
      tileShape(r), el('b', { textContent: r }),
      el('small', { textContent: done ? `${done} of ${all.length} mastered` : `${all.length} ${INNER[r] ? INNER[r].many : r === 'World' ? 'places' : 'countries'}` }),
      showBest && game === 'ten' && best.scores?.[r] > 0 && el('small', { className: 'best', textContent: `Best ${best.scores[r]}` }),
      showBest && game === 'all' && best.all?.[r] && el('small', { className: 'best', textContent: `Best ${best.all[r].first} first try` }),
      el('div', { className: 'bar' }, el('span', { style: `width:${done / all.length * 100}%` })));
  }));
}
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function showExplore() {
  current = null; clearMarks(); theme(region);
  const list = el('ul', { className: 'list' }), count = el('p', { className: 'count' });
  const clubFound = (p, q) => q && !plain(`${p.name} ${p.capital}`).includes(q) && p.clubs?.filter(c => plain(c[0]).includes(q)).map(c => c[0]).join(', ');
  const fill = () => {
    const q = plain(query.trim());
    // A search looks everywhere, not only in the chosen continent
    const found = q ? [...PLACES, ...LANDS.filter(l => !l.open && !byId[`${l.of}-${l.id}`])].filter(p => plain(`${p.name} ${p.capital} ${INNER[p.region] && p.official || ''} ${(p.clubs || []).map(c => c[0]).join(' ')}`).includes(q)) : inRegion(region);
    count.textContent = !found.length ? 'Nothing matches. Try a country, state, province, capital or football club.' : q ? `${found.length} found`
      : region === 'World' ? '195 countries, plus Kosovo and Taiwan' : INNER[region] ? INNER[region].count : `${found.length} countries`;
    list.replaceChildren(...found.map(p => el('li', {}, el('button', { onclick: () => openPlace(p) },
      hasFlag(p) ? el('img', { src: flag(p, 'w80'), alt: '', loading: 'lazy' }) : el('i'),
      el('span', {}, p.name, el('small', { textContent: isLand(p) ? belongs(p) : clubFound(p, q) || p.capital || 'National capital' })),
      mastered(p) && el('span', { className: 'tag', textContent: 'Mastered' })))));
  };
  const search = el('input', { type: 'search', value: query, placeholder: 'Search a place, capital or club', 'aria-label': 'Search', oninput: e => { query = e.target.value; fill(); } });
  view.replaceChildren(search, el('button', { className: 'lucky', textContent: "I'm feeling lucky", onclick: feelLucky }), regionGrid(() => { query = ''; showExplore(); }), count, list);
  fill(); view.scrollTop = 0;
}
// Opens a random place from the chosen region. Every place comes up once before any repeats
const bags = {};
let lucky = false;
function feelLucky() {
  const r = region;
  if (!bags[r]?.length) bags[r] = shuffle(inRegion(r).filter(p => !p.extra));
  if (bags[r].length > 1 && bags[r].at(-1) === current) bags[r].unshift(bags[r].pop());
  lucky = true; openPlace(bags[r].pop()); lucky = false;
}
const fmt = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' million' : n.toLocaleString('en');
const where = p => INNER[p.region] ? (!p.sub ? INNER[p.region].of : p.sub.includes(p.region) ? p.sub : `${p.sub}, ${p.region}`) : !p.sub || p.sub.includes(p.region) ? p.sub || p.region : `${p.sub}, ${p.region}`;
// A territory's card: whose it is, a few words and a photo. Territories are not in the quiz or the count of countries
function openLand(l, move) {
  if (l.open) return openPlace(byId[l.id]); // Hawaii has its own card as a state
  if (INNER[region]) { region = 'World'; syncMap(); }
  current = l; clearMarks(); lift(l, '#ffffff'); FX.play('pick');
  document.body.style.setProperty('--c', l.own ? COLORS[byId[l.of].region] : '#a9cdf8');
  const intro = el('p', { className: 'intro', textContent: 'Loading…' }), gallery = el('div');
  view.replaceChildren(...[
    el('div', { className: 'hero' }, placeShape(l),
      el('button', { className: 'back', textContent: `← ${region === 'World' ? 'All countries' : region}`, onclick: showExplore }),
      hasFlag(l) && el('img', { className: 'bigone', src: flag(l), alt: `Flag of ${l.name}` }),
      el('h2', { textContent: l.name, style: hasFlag(l) ? '' : 'margin-top:18px' }), el('p', { className: 'official', textContent: belongs(l) })),
    l.note && el('p', { className: 'note', textContent: l.note }),
    l.capital && el('dl', {}, el('div', { className: 'wide' }, el('dt', { textContent: 'Capital' }), el('dd', { textContent: l.capital }))),
    intro,
    l.of && el('button', { className: 'secondary', textContent: `Go to ${byId[l.of].name}`, style: 'margin:0 0 20px', onclick: () => openPlace(byId[l.of]) }),
    gallery].filter(Boolean));
  view.scrollTop = 0;
  if (move) flyPlace(l);
  loadStory(l, intro, gallery);
}
// The professional football clubs of a county, highest league first
function clubList(p) {
  if (!p.clubs) return [];
  return [el('h3', { textContent: `Football clubs, ${window.SEASON}` }), p.clubs.length
    ? el('ul', { className: 'clubs' }, ...p.clubs.map(([name, league, stadium]) => el('li', {}, el('b', { textContent: name }), el('span', { className: league === 'Premier League' ? 'top' : '', textContent: league }), stadium && el('small', { textContent: stadium }))))
    : el('p', { className: 'intro', textContent: `No club from ${p.name} plays in England's top four leagues this season.` })];
}
function openPlace(p, move = true) {
  if (isLand(p)) return openLand(p, move);
  const us = p.region === 'US states', inner = INNER[p.region];
  if (region !== 'World' && region !== p.region) { region = inner ? p.region : 'World'; syncMap(); }
  else if (inner && region === 'World') { region = p.region; syncMap(); }
  current = p; clearMarks(); highlight(p.id, 'picked'); theme(p.region); lift(p, '#ffffff'); FX.play('pick');
  const facts = us
    ? [['Capital', p.capital], ['Nickname', p.nick]]
    : [[mainTown(p), p.capital === p.name && inner ? '' : p.capital], [inner ? inner.part : 'Where', inner ? p.sub?.replace(/^the /, 'The ') : where(p)], ['Kind', p.kind], ['Short name', p.short && `${p.short} (${p.py})`], ['People', `${fmt(p.pop)} (${p.year})`], ['Area', (p.area < 10 ? p.area : Math.round(p.area).toLocaleString('en')) + ' km²'],
      ...inner ? [] : [['Languages', p.langs.slice(0, 5).join(', ') + (p.langs.length > 5 ? ` and ${p.langs.length - 5} more` : '')], ['Money', p.money.join(', ')]]];
  const parts = REGIONS.find(r => INNER[r]?.country === p.id);
  const intro = el('p', { className: 'intro', textContent: 'Loading…' }), gallery = el('div');
  view.replaceChildren(...[
    el('div', { className: 'hero' }, placeShape(p),
      el('button', { className: 'back', textContent: `← ${region === 'World' ? 'All countries' : region}`, onclick: showExplore }),
      lucky && el('button', { className: 'back again', textContent: 'Another one', onclick: feelLucky }),
      el('img', { className: 'bigone', src: flag(p), alt: `${picture(p)} of ${p.name}` }),
      el('h2', { textContent: p.name }), p.official && p.official !== p.name && el('p', { className: 'official', textContent: p.official })),
    p.note && el('p', { className: 'note', textContent: p.note }),
    facts.some(f => f[1]) && el('dl', {}, ...facts.filter(f => f[1]).map(([k, v]) => el('div', { className: v.length > 20 ? 'wide' : '' }, el('dt', { textContent: k }), el('dd', { textContent: v })))),
    intro,
    ...clubList(p),
    parts && el('button', { className: 'primary', textContent: INNER[parts].button, style: 'margin-bottom:20px', onclick: () => { region = parts; syncMap(); flyRegion(); showExplore(); } }),
    el('h3', { textContent: `What ${p.name} is known for` }), gallery].filter(Boolean));
  view.scrollTop = 0;
  if (move) flyPlace(p);
  loadStory(p, intro, gallery);
}

// Photos and text come live from Wikipedia, one request per place
const cache = new Map();
async function story(p) {
  if (cache.has(p.id)) return cache.get(p.id);
  const titles = [p.wiki || WIKI[p.id] || p.name, ...(p.see || window.HIGHLIGHTS[p.id] || '').split('|').filter(Boolean)];
  const res = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1', prop: 'extracts|pageimages', exintro: '1', explaintext: '1', exlimit: 'max', piprop: 'thumbnail|name', pithumbsize: '800', titles: titles.join('|') }));
  if (!res.ok) throw new Error('Wikipedia answered ' + res.status);
  const { query: q } = await res.json();
  const follow = t => { for (const list of [q.normalized, q.redirects]) for (const x of list || []) if (x.from === t) t = x.to; return t; };
  const out = titles.map(t => {
    const page = q.pages.find(x => x.title === follow(t)) || {}, own = window.PHOTOS[t];
    return {
      title: t.replace(/ \([^)]*\)$/, ''), text: shorten(page.extract || ''), file: own || page.pageimage,
      url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent((page.title || t).replace(/ /g, '_')),
      img: own ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(own)}?width=800` : page.thumbnail && page.thumbnail.source,
    };
  });
  cache.set(p.id, out);
  return out;
}
function shorten(t) {
  // Drop brackets holding pronunciations or other alphabets, then tidy what is left
  t = t.replace(/\s+/g, ' ').replace(/ ?\((?:[^()]|\([^()]*\))*\)/g, m => /[\u0250-\u02af\u0370-\u1dff\u2e80-\uffff]|romanized|pronounced|^ ?\(\s/.test(m) ? '' : m).replace(/\(\s*[;,]\s*/g, '(').replace(/\(\s*\)/g, '').replace(/ +([,.])/g, '$1').trim();
  if (t.length <= 300) return t;
  const ends = [...t.slice(0, 330).matchAll(/(?<![A-Z]|\b(?:St|Mt|Dr|lit|c|ca|approx))\.(?= [A-Z])/g)].map(m => m.index + 1).filter(i => i > 90);
  return ends.length ? t.slice(0, ends.at(-1)) : t.slice(0, 280).replace(/\s\S*$/, '') + '…';
}
const out = (href, textContent) => el('a', { href, textContent, target: '_blank', rel: 'noopener' });
async function loadStory(p, intro, gallery) {
  try {
    const [home, ...things] = await story(p);
    if (current !== p) return;
    intro.replaceChildren(home.text + ' ', out(home.url, 'Read more on Wikipedia'));
    gallery.replaceChildren(...things.map(t => el('figure', {},
      t.img && el('img', { className: 'ph' + (/\.svg$/i.test(t.file) ? ' fit' : ''), src: t.img, alt: t.title, loading: 'lazy', onerror: e => e.target.remove() }),
      el('figcaption', {}, el('b', { textContent: t.title }), t.text,
        el('small', {}, out(t.url, 'Wikipedia'), t.file && ' · ', t.file && out('https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(t.file), 'Photo credit'))))));
  } catch (e) {
    console.error(e);
    if (current === p) intro.replaceChildren('Photos and stories did not load from Wikipedia. ', el('button', { className: 'back', textContent: 'Try again', onclick: () => openPlace(p) }));
  }
}

// ---------- quiz ----------
const DISPUTED = ['IL', 'PS']; // contested capitals are not asked
// Most emblems of Indonesian provinces have the name written on them, and Chinese provinces have no flags
const kindsFor = r => Object.keys(kinds).filter(k => k === 'flag' ? !INNER[r]?.picture : k === 'club' ? INNER[r]?.clubs : true);
// Can this place be asked this way? Not when the answer is contested or gives itself away
const canAsk = (p, k) => k === 'capital' ? !DISPUTED.includes(p.id) && p.capital !== p.name : k === 'flag' ? !p.loan : k === 'club' ? !!p.clubs?.length : true;
const KINDS = { find: 'Find it on the map', flag: 'Name the flag', capital: 'Name the capital', club: 'Football clubs' };
const FULL = 100, TRIES = 3, LATE = [100, 70, 40], CLOSE = [30, 15, 5, 0]; // points by try, then for a near miss
const finding = on => document.body.classList.toggle('finding', on);
function showQuizHome() {
  quiz = null; current = null; filled = false; clearMarks(); finding(false); syncMap();
  const all = game === 'all';
  const start = el('button', { className: 'primary', textContent: all ? `Start: ${countOf(region)}${region === 'World' || INNER[region] ? '' : ' in ' + region}` : `Start 10 questions: ${region}`, onclick: all ? startAll : startQuiz });
  const check = () => { start.disabled = !all && !kindsFor(region).some(k => kinds[k]); };
  view.replaceChildren(...[
    el('h3', { textContent: 'Choose a game' }),
    el('div', { className: 'games' }, ...[['ten', '10 questions', 'A quick mix for points'], ['all', 'Whole map', 'Find every place, one by one']].map(([k, name, about]) =>
      el('button', { 'aria-pressed': game === k, onclick: () => { game = k; showQuizHome(); } }, el('b', { textContent: name }), el('small', { textContent: about })))),
    el('h3', { textContent: 'What do you want to practise?' }), regionGrid(showQuizHome, true),
    !all && el('fieldset', { className: 'kinds' }, el('legend', { textContent: 'Kinds of question' }), ...kindsFor(region).map(k =>
      el('label', {}, el('input', { type: 'checkbox', checked: kinds[k], onchange: e => { kinds[k] = e.target.checked; check(); } }), k === 'capital' && INNER[region]?.main ? 'Name the biggest town' : KINDS[k]))),
    start,
    el('p', { className: 'count', style: 'margin-top:12px', textContent: all ? `The map starts blank. Click each place as it is asked, with as many tries as you need. After a wrong click, an arrow shows which way to go and how far. Found first time turns green, found later turns yellow. First-try finds count towards mastering a place.` : `Every question is worth up to ${FULL} points. On the map you get ${TRIES} tries, with a hint after each miss. Get a place right first time, ${MASTER} times in a row, to master it and turn it green.` }),
    !all && best.streak > 1 && el('p', { className: 'count', textContent: `Longest streak: ${best.streak} in a row` }),
    Object.keys(progress).length > 0 && el('button', { className: 'reset', textContent: 'Erase my progress', onclick: () => {
      if (confirm('Erase all your quiz progress, best scores and streak? This cannot be undone.')) { progress = {}; best = {}; streak = 0; FX.store.set(KEY, '{}'); saveBest(); paintMastered(); showQuizHome(); }
    } })].filter(Boolean));
  view.scrollTop = 0; check();
}
function startQuiz() {
  filled = false;
  const weight = p => ({ '-1': 6, 1: 3, 2: 2, 3: 0.5 })[progress[p.id]] || 3;
  const pool = inRegion(region).filter(p => !p.extra), on = kindsFor(region).filter(k => kinds[k]);
  const askable = pool.filter(p => on.some(k => canAsk(p, k)));
  const chosen = askable.map(p => [Math.random() ** (1 / weight(p)), p]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(x => x[1]);
  const order = shuffle(chosen.map((_, i) => on[i % on.length]));
  const questions = chosen.map((p, i) => {
    let kind = order[i];
    if (!canAsk(p, kind)) kind = shuffle(on).find(k => canAsk(p, k));
    const others = shuffle(pool.filter(x => x !== p && x.region === p.region && x.capital !== p.capital)).slice(0, 3);
    return { p, kind, options: shuffle([p, ...others]) };
  });
  quiz = { questions, i: 0, points: 0, right: 0, missed: [], answered: false };
  $('#tip').hidden = true; syncMap(); ask();
}
function ask() {
  const q = quiz.q = quiz.questions[quiz.i], total = quiz.questions.length;
  if (q.kind === 'club') q.club = q.club || shuffle(q.p.clubs)[0];
  quiz.answered = false; q.tries = []; clearMarks(); finding(q.kind === 'find');
  const title = { find: `Where is ${q.p.name}?`, flag: `Which ${INNER[region]?.one || 'country'} has this flag?`, capital: mainTown(q.p) === 'Capital' ? `What is the capital of ${q.p.name}?` : `What is the biggest town or city in ${q.p.name}?`, club: q.club && `Where do ${q.club[0]} play?` }[q.kind];
  view.replaceChildren(...[
    el('div', { className: 'hero' },
      el('div', { className: 'quiztop' }, el('span', { textContent: `Question ${quiz.i + 1} of ${total}` }), el('span', { id: 'tally' })),
      el('div', { className: 'pips' }, ...quiz.questions.map((x, i) => el('i', { className: x.result || (i === quiz.i ? 'now' : '') }))),
      el('h2', { className: 'ask', textContent: title }),
      q.kind === 'flag' && el('img', { className: 'bigflag', src: flag(q.p, 'w640'), alt: 'The flag to identify' })),
    q.kind === 'find' ? el('p', { textContent: `Click it on the map. You have ${TRIES} tries. Drag to turn the map, scroll or pinch to zoom.` })
      : el('div', { className: 'choices' }, ...q.options.map((o, i) => el('button', { value: o.id, onclick: () => answer(o.id) }, el('i', { 'aria-hidden': 'true', textContent: i + 1 }), q.kind === 'capital' ? o.capital : o.name))),
    el('div', { id: 'after', 'aria-live': 'polite' }),
    el('button', { className: 'reset', textContent: 'Stop this quiz', onclick: showQuizHome })].filter(Boolean));
  view.scrollTop = 0; tally(); flyRegion();
}
const tally = () => $('#tally').replaceChildren(...(streak > 1 ? [el('b', { className: 'streak', textContent: `${streak} in a row` }), ' '] : []), `${quiz.points} points`);
// How hot was the guess? States and provinces are smaller, so they are judged more strictly
function heatOf(km) {
  const i = (INNER[region] ? INNER[region].heat || [120, 600, 4000] : [400, 2000, 9000]).findIndex(limit => km < limit);
  return i < 0 ? 3 : i;
}
const HEAT = ['Very close', 'Warm', 'Cold', 'Wrong side of the world'];
const kmText = km => (km < 10 ? 'under 10' : km < 100 ? Math.round(km) : (Math.round(km / 10) * 10).toLocaleString('en')) + ' km';
// A label on the clicked spot: an arrow towards the answer and how far it is
function dropPin(at, heat, deg, km) {
  const pin = el('div', { className: `pin heat${heat}` }, el('i', { style: `transform:rotate(${deg}deg)` }), kmText(km));
  pins.push(new maplibregl.Marker({ element: pin, anchor: 'bottom', offset: [0, -6] }).setLngLat(at).addTo(map));
}
function guess(f, at) {
  const q = quiz.q, p = q.p;
  if (f && f.id === p.id) return settle(true, p.id);
  // Part of the right country, but not the country itself: say so, and do not use up a try
  if (f && landById[f.land]?.of === p.id) { $('#after').replaceChildren(el('p', { className: 'result', textContent: `${landById[f.land].name} belongs to ${p.name}. Now find the main part of ${p.name}. This did not use a try.` })); return; }
  if (f && f.id && q.tries.some(t => t.id === f.id)) { $('#after').replaceChildren(el('p', { className: 'result', textContent: `You already tried ${nameOf(f)}. Pick somewhere else.` })); return; }
  const near = GEO.nearest(at, shapesOf(p), p.dot && p.at), deg = GEO.bearing(at, near.at), heat = heatOf(near.km);
  const t = { id: f && f.id, at, to: near.at, km: near.km, way: GEO.compass(deg), heat, name: f ? nameOf(f) : INNER[region]?.outside || 'open sea' };
  q.tries.push(t);
  if (t.id) highlight(t.id, 'wrong');
  dropPin(at, heat, deg, t.km);
  if (q.tries.length === TRIES) return settle(false, t.id);
  FX.play('miss', heat);
  const left = TRIES - q.tries.length;
  $('#after').replaceChildren(el('div', { className: `result heat${heat}` }, el('b', { textContent: heat === 3 && INNER[region] ? 'Very far off' : HEAT[heat] }),
    `You picked ${t.name}. ${p.name} is ${kmText(t.km)} away, to the ${t.way}.`),
    ...(q.tries.length < 2 ? [] : region === 'World' || (INNER[region]?.part && p.sub) ? [el('p', { className: 'hint', textContent: `Hint: it is in ${region === 'World' ? where(p) : p.sub.replace(/^.* Islands$/, 'the $&')}.` })]
      : [el('div', { className: 'hint' }, 'Hint: this is its flag.', el('img', { src: flag(p), alt: `Flag of ${p.name}` }))]),
    el('p', { className: 'count', textContent: left === 1 ? 'Last try.' : `${left} tries left.` }));
  $('#after').scrollIntoView({ block: 'nearest' });
}
function answer(id) { settle(id === quiz.q.p.id, id); }
function settle(ok, id) {
  const q = quiz.q, p = q.p, last = quiz.i + 1 === quiz.questions.length, first = ok && !q.tries.length;
  const closest = q.tries.length ? q.tries.reduce((a, b) => a.km < b.km ? a : b) : null, miss = ok ? q.tries[q.tries.length - 1] : closest;
  const points = ok ? LATE[q.tries.length] : closest ? CLOSE[closest.heat] : 0;
  quiz.answered = true; quiz.points += points;
  q.result = first ? 'first' : ok ? 'late' : 'missed';
  record(p, q.result);
  view.querySelectorAll('.pips i')[quiz.i].className = q.result;
  streak = first ? streak + 1 : 0;
  if (streak > (best.streak || 0)) { best.streak = streak; saveBest(); }
  if (first) quiz.right++;
  if (!ok) quiz.missed.push(p);
  highlight(p.id, 'right'); lift(p, '#0c9a56'); tally();
  FX.play(ok ? 'right' : 'wrong', streak);
  if (ok && ready) FX.ripple(map, p.at);
  if (miss) drawPath(miss.at, ok ? p.at : miss.to);
  view.querySelectorAll('.choices button').forEach(b => { b.disabled = true; b.className = b.value === p.id ? 'right' : b.value === id ? 'wrong' : ''; });
  const said = first ? 'Correct' : ok ? `Found it on try ${q.tries.length + 1}` : miss ? 'Not found this time' : `Not quite. It is ${q.kind === 'capital' ? p.capital : p.name}`;
  const next = el('button', { className: 'primary', textContent: last ? 'See my score' : 'Next question', onclick: () => { quiz.i++; last ? finish() : ask(); } });
  $('#after').replaceChildren(el('div', { className: 'result ' + (ok ? 'ok' : 'no') }, el('b', {}, said, points > 0 && el('span', { className: 'plus' }, el('span', { textContent: `+${points}` }))),
    (!ok && miss ? `Your closest guess, ${miss.name}, was ${kmText(miss.km)} away. ` : '') + `${q.club ? `${q.club[0]}: ${q.club[1]}${q.club[2] ? `, ${q.club[2]}` : ''}. ` : ''}${p.name}: ${mainTown(p).toLowerCase()} ${p.capital}. ${where(p).replace(/^the /, 'The ')}.`), next);
  next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' });
  // After a miss, show the guess and the answer together when both fit on one side of the globe
  if (!ok && miss && miss.km > 150 && miss.km < 9000) {
    const path = GEO.arc(miss.at, miss.to);
    fly(path[32], Math.max(1.2, Math.min(5, 14.6 - Math.log2(miss.km)) - (mobile() ? 1.1 : 0)));
  } else flyPlace(p);
}
function finish() {
  const { points, right, missed, questions } = quiz, full = questions.length * FULL, before = best.scores?.[region] || 0, record = points > before;
  if (record) { best.scores = { ...best.scores, [region]: points }; saveBest(); }
  quiz = null; clearMarks(); finding(false); syncMap(); flyRegion(); FX.play('finish'); if (record) FX.confetti(Object.values(COLORS));
  view.replaceChildren(...[
    el('div', { className: 'hero' }, tileShape(region), el('p', { className: 'score' }, String(points), el('small', { textContent: ` / ${full.toLocaleString('en')}` })),
    el('p', { className: record ? 'newbest' : '', textContent: record ? `New best for ${region}${before ? `. It was ${before}` : ''}.` : `Your best for ${region} is ${before}.` })),
    el('p', { style: 'margin:6px 0 16px', textContent: `${right} of ${questions.length} right first time. ` + (missed.length ? 'Look at the ones you missed, then go again.' : 'You missed none.') }),
    el('ul', { className: 'list', style: 'margin-bottom:18px' }, ...missed.map(p => el('li', {}, el('button', { onclick: () => { setTab('explore'); openPlace(p); } },
      el('img', { src: flag(p, 'w80'), alt: '' }), el('span', {}, p.name, el('small', { textContent: p.capital })))))),
    el('button', { className: 'primary', textContent: '10 more questions', onclick: startQuiz }),
    el('button', { className: 'secondary', textContent: 'Change the quiz', onclick: showQuizHome })]);
  view.scrollTop = 0;
}

// ---------- whole map ----------
// Every place in the region, one after another, on a blank map. Wrong clicks are counted but never end the question
function startAll() {
  const list = shuffle(inRegion(region).filter(p => !p.extra));
  for (const p of PLACES) mark(p.id, { first: false, late: false, shown: false });
  filled = false;
  quiz = { all: true, list, i: 0, done: {}, wrongs: {}, start: Date.now(), q: { kind: 'find', p: list[0] } };
  $('#tip').hidden = true; clearMarks(); finding(true); syncMap(); flyRegion(); askPlace();
}
// Name and flag appear on each place once it is found. The newest one goes first, so crowded neighbours never hide it
function labelFound(newest = '') {
  if (!ready) return;
  map.setFilter('names', ['in', ['get', 'id'], ['literal', Object.keys(quiz.done)]]);
  map.setLayoutProperty('names', 'symbol-sort-key', ['case', ['==', ['get', 'id'], newest], -1e12, ['get', 'rank']]);
}
const misses = () => Object.values(quiz.wrongs).reduce((a, b) => a + b, 0);
function askPlace(said) {
  const p = quiz.q.p = quiz.list[quiz.i], total = quiz.list.length;
  quiz.q.shown = false;
  view.replaceChildren(
    el('div', { className: 'hero' },
      el('div', { className: 'quiztop' }, el('span', { textContent: `${quiz.i} of ${total} done` }), el('span', { id: 'misses', textContent: `${misses()} wrong` })),
      el('div', { className: 'bar' }, el('span', { style: `width:${quiz.i / total * 100}%` })),
      el('div', { className: 'target' }, el('h2', { className: 'ask', textContent: `Where is ${p.name}?` }), el('img', { src: flag(p, 'w80'), alt: '' }))),
    el('div', { id: 'after', 'aria-live': 'polite' }, said || el('p', { className: 'result', textContent: 'Click it on the map. Zoom in for the small ones.' })),
    el('button', { className: 'secondary', id: 'show', textContent: 'Show me', onclick: showPlace }),
    el('button', { className: 'reset', textContent: 'Stop this game', onclick: () => { if (!quiz.i || confirm('Stop this game? The places you found will not be kept.')) showQuizHome(); } }));
  view.scrollTop = 0;
}
const say = (kind, title, text) => el('div', { className: `result ${kind}` }, el('b', { textContent: title }), text);
function tryPlace(f, at) {
  const q = quiz.q, p = q.p;
  if (f && f.id === p.id) return foundPlace();
  const tell = (...a) => $('#after').replaceChildren(say(...a));
  if (q.shown) return tell('', 'Not that one', `Click ${p.name}, the raised white one, to go on.`);
  clearMarks();
  // The sea, territories and places already found are not mistakes
  if (f && f.land && landById[f.land].of === p.id) return tell('', 'Almost', `${landById[f.land].name} belongs to ${p.name}. Find the main part.`);
  if (!f || !f.id || byId[f.id].extra) return tell('', 'Not a place to find', f ? `That is ${nameOf(f)}.` : 'You clicked outside the places in this game.');
  if (quiz.done[f.id]) return tell('', 'Already found', `That is ${nameOf(f)}. Look for ${p.name}.`);
  quiz.wrongs[p.id] = (quiz.wrongs[p.id] || 0) + 1;
  const near = GEO.nearest(at, shapesOf(p), p.dot && p.at), deg = GEO.bearing(at, near.at), heat = heatOf(near.km);
  highlight(f.id, 'wrong'); dropPin(at, heat, deg, near.km); FX.play('miss', heat);
  $('#misses').textContent = `${misses()} wrong`;
  tell('no', 'Wrong', `That is ${nameOf(f)}. ${p.name} is ${kmText(near.km)} away, to the ${GEO.compass(deg)}.`);
  // Still lost after three wrong clicks: also name the part of the world, or the island group
  if (quiz.wrongs[p.id] >= 3 && p.sub && p.sub !== region) $('#after').append(el('p', { className: 'hint', textContent: `Hint: it is in ${p.sub.replace(/^.* Islands$|^Caribbean$/, 'the $&')}.` }));
}
function showPlace() {
  const p = quiz.q.p;
  quiz.q.shown = true; clearMarks(); lift(p, '#ffffff'); highlight(p.id, 'picked'); flyPlace(p);
  $('#show').hidden = true;
  $('#after').replaceChildren(say('', 'Here it is', `Click ${p.name} to go on.`));
}
function foundPlace() {
  const q = quiz.q, p = q.p, tries = (quiz.wrongs[p.id] || 0) + 1, how = q.shown ? 'shown' : tries === 1 ? 'first' : 'late';
  clearMarks(); quiz.done[p.id] = how; mark(p.id, { [how]: true }); labelFound(p.id);
  record(p, how === 'shown' ? 'missed' : how);
  FX.play(how === 'shown' ? 'pick' : 'right', 0); FX.ripple(map, p.at);
  quiz.i++;
  if (q.shown) flyRegion();
  if (quiz.i === quiz.list.length) return finishAll();
  askPlace(how === 'shown' ? null : say('ok', 'Correct', `That was ${p.name}.${tries > 1 ? ` Found on try ${tries}.` : ''}`));
}
function finishAll() {
  const { list, done, wrongs, start } = quiz, wrong = misses(), count = how => list.filter(p => done[p.id] === how).length;
  const secs = Math.round((Date.now() - start) / 1000), first = count('first'), before = best.all?.[region];
  const clock = s => `${Math.floor(s / 60)} min ${s % 60} s`;
  const isBest = !before || first > before.first || (first === before.first && secs < before.secs);
  if (isBest) { best.all = { ...best.all, [region]: { first, secs } }; saveBest(); }
  const hard = list.filter(p => done[p.id] !== 'first').sort((a, b) => (done[b.id] === 'shown') - (done[a.id] === 'shown') || (wrongs[b.id] || 0) - (wrongs[a.id] || 0));
  quiz = null; filled = true; finding(false); clearMarks(); syncMap(); flyRegion(); FX.play('finish'); if (isBest) FX.confetti(Object.values(COLORS));
  view.replaceChildren(...[
    el('div', { className: 'hero' }, tileShape(region), el('p', { className: 'score' }, String(first), el('small', { textContent: ` / ${list.length} first try` })),
      el('p', { className: isBest ? 'newbest' : '', textContent: isBest ? `New best for ${region}, in ${clock(secs)}.` : `In ${clock(secs)}. Your best is ${before.first}, in ${clock(before.secs)}.` })),
    el('ul', { className: 'key' }, ...[['first', 'First try'], ['late', 'More tries'], ['shown', 'Shown to you']].map(([k, t]) => el('li', {}, el('i', { style: `background:${FOUND[k]}` }), `${t}: ${count(k)}`))),
    el('p', { style: 'margin:0 0 14px', textContent: `You finished the whole map with ${wrong} wrong ${wrong === 1 ? 'click' : 'clicks'}. ` + (hard.length ? 'These are the ones to practise:' : 'Perfect!') }),
    el('ul', { className: 'list', style: 'margin-bottom:18px' }, ...hard.map(p => el('li', {}, el('button', { onclick: () => { setTab('explore'); openPlace(p); } },
      el('img', { src: flag(p, 'w80'), alt: '', loading: 'lazy' }), el('span', {}, p.name, el('small', { textContent: done[p.id] === 'shown' ? 'Shown to you' : `${wrongs[p.id]} wrong` })))))),
    el('button', { className: 'primary', textContent: 'Play again', onclick: startAll }),
    el('button', { className: 'secondary', textContent: 'Change the game', onclick: showQuizHome })]);
  view.scrollTop = 0;
}

// ---------- shell ----------
function setTab(name) {
  quiz = null; filled = false; finding(false);
  for (const t of ['explore', 'quiz']) $('#tab-' + t).setAttribute('aria-pressed', t === name);
  syncMap();
}
// A long game should not vanish because of one stray click on a tab
const mayLeave = () => !(quiz && quiz.all && quiz.i) || confirm('Leave this game? The places you found will not be kept.');
$('#tab-explore').onclick = () => { if (!mayLeave()) return; setTab('explore'); showExplore(); };
$('#tab-quiz').onclick = () => { if (!mayLeave()) return; setTab('quiz'); showQuizHome(); };
$('#btn-globe').onclick = e => { if (!ready) return; globe = !globe; map.setProjection({ type: globe ? 'globe' : 'mercator' }); e.target.textContent = globe ? 'Flat map' : 'Globe'; };
const pressed = (id, on) => $(id).setAttribute('aria-pressed', on);
$('#btn-labels').onclick = () => { labels = !labels; pressed('#btn-labels', labels); FX.store.set('every-country-names', labels ? 'on' : 'off'); syncMap(); };
$('#btn-flags').onclick = () => { flags = !flags; pressed('#btn-flags', flags); FX.store.set('every-country-flags', flags ? 'on' : 'off'); syncMap(); };
pressed('#btn-labels', labels); pressed('#btn-flags', flags);
const soundLabel = () => pressed('#btn-sound', FX.isSoundOn());
$('#btn-sound').onclick = () => { FX.toggleSound(); soundLabel(); };
soundLabel();
addEventListener('keydown', e => { if (quiz && !quiz.answered && /^[1-4]$/.test(e.key)) view.querySelectorAll('.choices button')[e.key - 1]?.click(); });
startMap(); setTab('explore'); showExplore();
