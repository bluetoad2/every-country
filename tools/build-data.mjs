// Rebuilds data/places.js and data/shapes.js from public sources.
// Usage: node tools/build-data.mjs <folder with the 3 source files>   (see README)
import fs from 'node:fs';
const dir = process.argv[2];
const read = f => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
const all = read('countries.json');
const world = read('ne_50m_admin_0_countries.geojson');
const admin1 = read('ne_50m_admin_1_states_provinces.geojson');
const EXTRA = ['VA', 'PS', 'TW', 'XK'];
const CAPITAL = { SZ: 'Mbabane', LK: 'Sri Jayawardenepura Kotte', ZA: 'Pretoria', MN: 'Ulaanbaatar', US: 'Washington, D.C.', KN: 'Basseterre', SM: 'San Marino' };
const NAME = { CG: 'Republic of the Congo', CV: 'Cabo Verde', BS: 'The Bahamas', GM: 'The Gambia' };
const NOTE = {
  TW: 'Self-governing. China claims it, and most countries do not formally recognise it.',
  XK: 'Declared independence from Serbia in 2008. Recognised by many countries, but not all.',
  PS: 'A UN observer state, recognised by most but not all countries. It claims East Jerusalem as its capital; Ramallah is the administrative centre.',
  VA: 'A UN observer state, and the smallest country in the world.',
  IL: 'Jerusalem is the seat of government, but its status is disputed and most embassies are in Tel Aviv.',
  ZA: 'Has three capitals: Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial).',
  BO: 'Sucre is the constitutional capital; the government sits in La Paz.',
  SZ: 'Mbabane is the administrative capital; Lobamba is the royal and legislative one.',
  LK: 'Colombo is the commercial capital and largest city.',
  NL: 'Amsterdam is the capital, but the government sits in The Hague.',
  CI: 'Yamoussoukro is the official capital; most government work happens in Abidjan.',
  BJ: 'Porto-Novo is the official capital; the government mostly works from Cotonou.',
  ID: 'A new capital, Nusantara, is being built on Borneo.',
  NR: 'Has no official capital; Yaren is where the government sits.',
};
const STATES = { AL:'Montgomery',AK:'Juneau',AZ:'Phoenix',AR:'Little Rock',CA:'Sacramento',CO:'Denver',CT:'Hartford',DE:'Dover',FL:'Tallahassee',GA:'Atlanta',HI:'Honolulu',ID:'Boise',IL:'Springfield',IN:'Indianapolis',IA:'Des Moines',KS:'Topeka',KY:'Frankfort',LA:'Baton Rouge',ME:'Augusta',MD:'Annapolis',MA:'Boston',MI:'Lansing',MN:'Saint Paul',MS:'Jackson',MO:'Jefferson City',MT:'Helena',NE:'Lincoln',NV:'Carson City',NH:'Concord',NJ:'Trenton',NM:'Santa Fe',NY:'Albany',NC:'Raleigh',ND:'Bismarck',OH:'Columbus',OK:'Oklahoma City',OR:'Salem',PA:'Harrisburg',RI:'Providence',SC:'Columbia',SD:'Pierre',TN:'Nashville',TX:'Austin',UT:'Salt Lake City',VT:'Montpelier',VA:'Richmond',WA:'Olympia',WV:'Charleston',WI:'Madison',WY:'Cheyenne',DC:'' };
const NICK = { AL:'Yellowhammer State',AK:'The Last Frontier',AZ:'Grand Canyon State',AR:'The Natural State',CA:'Golden State',CO:'Centennial State',CT:'Constitution State',DE:'The First State',FL:'Sunshine State',GA:'Peach State',HI:'Aloha State',ID:'Gem State',IL:'Prairie State',IN:'Hoosier State',IA:'Hawkeye State',KS:'Sunflower State',KY:'Bluegrass State',LA:'Pelican State',ME:'Pine Tree State',MD:'Old Line State',MA:'Bay State',MI:'Great Lakes State',MN:'North Star State',MS:'Magnolia State',MO:'Show-Me State',MT:'Treasure State',NE:'Cornhusker State',NV:'Silver State',NH:'Granite State',NJ:'Garden State',NM:'Land of Enchantment',NY:'Empire State',NC:'Tar Heel State',ND:'Peace Garden State',OH:'Buckeye State',OK:'Sooner State',OR:'Beaver State',PA:'Keystone State',RI:'Ocean State',SC:'Palmetto State',SD:'Mount Rushmore State',TN:'Volunteer State',TX:'Lone Star State',UT:'Beehive State',VT:'Green Mountain State',VA:'Old Dominion',WA:'Evergreen State',WV:'Mountain State',WI:'Badger State',WY:'Equality State' };

const ne = new Map(world.features.map(f => [f.properties.ISO_A2_EH, f]));
const continent = c => c.region !== 'Americas' ? c.region : c.subregion === 'South America' ? 'South America' : 'North America';
const places = [];
for (const c of all.filter(c => c.unMember || EXTRA.includes(c.cca2))) {
  const p = ne.get(c.cca2).properties;
  const small = c.area < 7000 || ['VU', 'BS'].includes(c.cca2);
  places.push({
    id: c.cca2, name: NAME[c.cca2] || c.name.common, official: c.name.official,
    region: continent(c), sub: c.subregion, capital: CAPITAL[c.cca2] || c.capital[0],
    pop: p.POP_EST, year: p.POP_YEAR, area: c.area, langs: Object.values(c.languages),
    money: Object.values(c.currencies).map(x => x.name),
    at: small ? [c.latlng[1], c.latlng[0]] : [p.LABEL_X, p.LABEL_Y],
    ...(small && { dot: 1 }), ...(NOTE[c.cca2] && { note: NOTE[c.cca2] }),
  });
}
const isPlace = new Set(places.map(p => p.id));
const round = a => typeof a[0] === 'number' ? a.map(n => +n.toFixed(3)) : a.map(round);
const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
// Follow the UN position: Crimea belongs to Ukraine. Count breakaway areas with their recognised country.
const ru = ne.get('RU'), ua = ne.get('UA');
const crimea = r => r[0].every(([x, y]) => x > 32 && x < 37 && y > 44 && y < 46.6);
const moved = polys(ru.geometry).filter(crimea);
console.log('Crimea polygons moved:', moved.length);
ru.geometry = { type: 'MultiPolygon', coordinates: polys(ru.geometry).filter(r => !crimea(r)) };
ua.geometry = { type: 'MultiPolygon', coordinates: [...polys(ua.geometry), ...moved] };
const FOLD = { Somaliland: 'SO', 'N. Cyprus': 'CY' };
const region = Object.fromEntries(places.map(p => [p.id, p.region]));
const shapes = world.features.map(f => {
  const p = f.properties, id = FOLD[p.NAME] || p.ISO_A2_EH;
  const props = isPlace.has(id) ? { id, region: region[id] } : { id: '', name: p.NAME_LONG, of: p.SOVEREIGNT };
  return { type: 'Feature', properties: props, geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } };
});
const stateShapes = admin1.features.filter(f => f.properties.iso_a2 === 'US').map(f => {
  const p = f.properties, id = 'US-' + p.postal;
  places.push({ id, name: p.name, region: 'US states', capital: STATES[p.postal], nick: NICK[p.postal],
    at: [p.longitude, p.latitude], ...(['RI', 'DE', 'DC'].includes(p.postal) && { dot: 1 }),
    ...(p.postal === 'DC' && { extra: 1, note: 'The national capital. It is a federal district, not a state, so it is left out of the quiz.' }) });
  return { type: 'Feature', properties: { id }, geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) } };
});
places.sort((a, b) => a.name.localeCompare(b.name, 'en'));
const fc = features => ({ type: 'FeatureCollection', features });
fs.writeFileSync('data/places.js', 'window.PLACES = [\n' + places.map(p => JSON.stringify(p)).join(',\n') + '\n];\n');
fs.writeFileSync('data/shapes.js', `window.WORLD = ${JSON.stringify(fc(shapes))};\nwindow.STATES = ${JSON.stringify(fc(stateShapes))};\n`);
console.log(places.length, 'places;', places.filter(p => p.region !== 'US states').length, 'countries');
console.log('dots:', places.filter(p => p.dot).map(p => p.name + ' ' + p.at).join('; '));
