// Rebuilds data/provinces.js (Indonesia). Usage: node tools/build-provinces.mjs <folder>   (see README)
// The folder holds provinces.geojson (38 shapes, property PROVINSI) and facts.json (area and population)
import fs from 'node:fs';
const dir = process.argv[2], read = f => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
// code: [English name, Indonesian name, capital, island group, name in the border file if different]
const P = {
  AC: ['Aceh', '', 'Banda Aceh', 'Sumatra'], SU: ['North Sumatra', 'Sumatera Utara', 'Medan', 'Sumatra'], SB: ['West Sumatra', 'Sumatera Barat', 'Padang', 'Sumatra'],
  RI: ['Riau', '', 'Pekanbaru', 'Sumatra'], JA: ['Jambi', '', 'Jambi', 'Sumatra'], SS: ['South Sumatra', 'Sumatera Selatan', 'Palembang', 'Sumatra'],
  BE: ['Bengkulu', '', 'Bengkulu', 'Sumatra'], LA: ['Lampung', '', 'Bandar Lampung', 'Sumatra'], BB: ['Bangka Belitung Islands', 'Kepulauan Bangka Belitung', 'Pangkal Pinang', 'Sumatra'],
  KR: ['Riau Islands', 'Kepulauan Riau', 'Tanjung Pinang', 'Sumatra'], JK: ['Jakarta', 'Daerah Khusus Ibukota Jakarta', 'Jakarta', 'Java', 'DKI Jakarta'],
  JB: ['West Java', 'Jawa Barat', 'Bandung', 'Java'], JT: ['Central Java', 'Jawa Tengah', 'Semarang', 'Java'], YO: ['Yogyakarta', 'Daerah Istimewa Yogyakarta', 'Yogyakarta', 'Java'],
  JI: ['East Java', 'Jawa Timur', 'Surabaya', 'Java'], BT: ['Banten', '', 'Serang', 'Java'], BA: ['Bali', '', 'Denpasar', 'Lesser Sunda Islands'],
  NB: ['West Nusa Tenggara', 'Nusa Tenggara Barat', 'Mataram', 'Lesser Sunda Islands'], NT: ['East Nusa Tenggara', 'Nusa Tenggara Timur', 'Kupang', 'Lesser Sunda Islands'],
  KB: ['West Kalimantan', 'Kalimantan Barat', 'Pontianak', 'Kalimantan'], KT: ['Central Kalimantan', 'Kalimantan Tengah', 'Palangka Raya', 'Kalimantan'],
  KS: ['South Kalimantan', 'Kalimantan Selatan', 'Banjarbaru', 'Kalimantan'], KI: ['East Kalimantan', 'Kalimantan Timur', 'Samarinda', 'Kalimantan'], KU: ['North Kalimantan', 'Kalimantan Utara', 'Tanjung Selor', 'Kalimantan'],
  SA: ['North Sulawesi', 'Sulawesi Utara', 'Manado', 'Sulawesi'], ST: ['Central Sulawesi', 'Sulawesi Tengah', 'Palu', 'Sulawesi'], SN: ['South Sulawesi', 'Sulawesi Selatan', 'Makassar', 'Sulawesi'],
  SG: ['Southeast Sulawesi', 'Sulawesi Tenggara', 'Kendari', 'Sulawesi'], GO: ['Gorontalo', '', 'Gorontalo', 'Sulawesi'], SR: ['West Sulawesi', 'Sulawesi Barat', 'Mamuju', 'Sulawesi'],
  MA: ['Maluku', '', 'Ambon', 'Maluku Islands'], MU: ['North Maluku', 'Maluku Utara', 'Sofifi', 'Maluku Islands'],
  PA: ['Papua', '', 'Jayapura', 'Western New Guinea'], PB: ['West Papua', 'Papua Barat', 'Manokwari', 'Western New Guinea'], PD: ['Southwest Papua', 'Papua Barat Daya', 'Sorong', 'Western New Guinea'],
  PT: ['Central Papua', 'Papua Tengah', 'Nabire', 'Western New Guinea'], PE: ['Highland Papua', 'Papua Pegunungan', 'Wamena', 'Western New Guinea'], PS: ['South Papua', 'Papua Selatan', 'Merauke', 'Western New Guinea'],
};
const NOTE = {
  JK: 'A city and a province at the same time, so it has no separate capital.',
  YO: 'A special region, led by its sultan as governor.',
  KI: 'Nusantara, the planned new national capital, is being built here.',
  KS: 'The capital moved from Banjarmasin to Banjarbaru in 2022.',
  PS: 'Split from Papua in 2022.', PT: 'Split from Papua in 2022.', PE: 'Split from Papua in 2022. It is the only province with no coast.', PD: 'Split from West Papua in 2022. It is the newest province.',
};
const AT = { KR: [104.5, 1.0] }; // the middle of a scattered province can fall in the sea
const DOT = ['JK', 'YO', 'KR'];
const facts = Object.fromEntries(read('facts.json').map(f => [f.iso, f])), shapes = read('provinces.geojson').features;
const round = a => typeof a[0] === 'number' ? a.map(n => +n.toFixed(3)) : a.map(round);
const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const area = r => Math.abs(r.reduce((s, p, i) => s + (i ? r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0) / 2);
// The spot inside the biggest island that is furthest from its coast
function middle(rings) {
  const r = rings[0], xs = r.map(p => p[0]), ys = r.map(p => p[1]), [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let best = [0, null];
  for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
    const x = w + (e - w) * i / 40, y = s + (n - s) * j / 40; let inside = false, d = Infinity;
    for (let k = 1; k < r.length; k++) {
      const [a, b] = r[k - 1], [c, f] = r[k];
      if (b > y !== f > y && x < (c - a) * (y - b) / (f - b) + a) inside = !inside;
      const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (f - b)) / ((c - a) ** 2 + (f - b) ** 2 || 1)));
      d = Math.min(d, Math.hypot(x - a - t * (c - a), y - b - t * (f - b)));
    }
    if (inside && d > best[0]) best = [d, [+x.toFixed(3), +y.toFixed(3)]];
  }
  return best[1];
}
const places = [], features = [];
for (const [code, [name, local, capital, sub, inFile]] of Object.entries(P)) {
  const id = 'ID-' + code, f = facts[code], g = shapes.find(x => x.properties.PROVINSI === (inFile || local || name)).geometry;
  const big = polys(g).sort((a, b) => area(b[0]) - area(a[0]))[0];
  places.push({ id, name, ...(local && { official: local }), region: 'Indonesia', sub, capital, pop: f.pop, year: 2025, area: f.area, at: AT[code] || middle(big), pic: f.thumb,
    ...(DOT.includes(code) && { dot: 1 }), ...(NOTE[code] && { note: NOTE[code] }) });
  features.push({ type: 'Feature', properties: { id }, geometry: { type: g.type, coordinates: round(g.coordinates) } });
}
fs.writeFileSync('data/provinces.js', `window.PLACES.push(\n${places.map(p => JSON.stringify(p)).join(',\n')}\n);\nwindow.PLACES.sort((a, b) => a.name.localeCompare(b.name, 'en'));\nwindow.STATES.features.push(\n${features.map(f => JSON.stringify(f)).join(',\n')}\n);\n`);
console.log(places.length, 'provinces', places.map(p => `${p.name} ${p.at}`).join('; '));
