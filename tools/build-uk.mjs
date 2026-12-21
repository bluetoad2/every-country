// Rebuilds data/uk.js and the small flags in data/emblems. Usage: node tools/build-uk.mjs <folder>   (see README)
import fs from 'node:fs';
const dir = process.argv[2], read = f => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
const shapes = read('uk.geojson').features, points = read('pts.geojson').features, clubs = read('clubs.json'), pops = read('pops.json'), flags = read('flags.json');
const facts = Object.fromEntries(read('county.json').map(([name, file, area]) => [name.replace(' (county)', ''), { file, area }]));
const SEASON = '2026–27';
// code: [name, biggest town or city, part of England]
const P = {
  BDF: ['Bedfordshire', 'Luton', 'E'], BRK: ['Berkshire', 'Reading', 'SE'], BST: ['Bristol', 'Bristol', 'SW'], BKM: ['Buckinghamshire', 'Milton Keynes', 'SE'], CAM: ['Cambridgeshire', 'Peterborough', 'E'], CHS: ['Cheshire', 'Warrington', 'NW'],
  CON: ['Cornwall', 'Camborne', 'SW'], CMA: ['Cumbria', 'Carlisle', 'NW'], DBY: ['Derbyshire', 'Derby', 'EM'], DEV: ['Devon', 'Plymouth', 'SW'], DOR: ['Dorset', 'Bournemouth', 'SW'], DUR: ['County Durham', 'Darlington', 'NE'],
  ERY: ['East Riding of Yorkshire', 'Hull', 'Y'], ESX: ['East Sussex', 'Brighton and Hove', 'SE'], ESS: ['Essex', 'Southend-on-Sea', 'E'], GLS: ['Gloucestershire', 'Gloucester', 'SW'], LND: ['Greater London', 'London', ''], MAN: ['Greater Manchester', 'Manchester', 'NW'],
  HAM: ['Hampshire', 'Southampton', 'SE'], HEF: ['Herefordshire', 'Hereford', 'WM'], HRT: ['Hertfordshire', 'Watford', 'E'], IOW: ['Isle of Wight', 'Ryde', 'SE'], KEN: ['Kent', 'Maidstone', 'SE'], LAN: ['Lancashire', 'Preston', 'NW'],
  LEI: ['Leicestershire', 'Leicester', 'EM'], LIN: ['Lincolnshire', 'Lincoln', 'EM'], MSY: ['Merseyside', 'Liverpool', 'NW'], NFK: ['Norfolk', 'Norwich', 'E'], NTH: ['Northamptonshire', 'Northampton', 'EM'], NBL: ['Northumberland', 'Blyth', 'NE'],
  NYK: ['North Yorkshire', 'Middlesbrough', 'Y'], NTT: ['Nottinghamshire', 'Nottingham', 'EM'], OXF: ['Oxfordshire', 'Oxford', 'SE'], RUT: ['Rutland', 'Oakham', 'EM'], SHR: ['Shropshire', 'Telford', 'WM'], SOM: ['Somerset', 'Bath', 'SW'],
  SYK: ['South Yorkshire', 'Sheffield', 'Y'], STS: ['Staffordshire', 'Stoke-on-Trent', 'WM'], SFK: ['Suffolk', 'Ipswich', 'E'], SRY: ['Surrey', 'Woking', 'SE'], TWR: ['Tyne and Wear', 'Newcastle upon Tyne', 'NE'], WAR: ['Warwickshire', 'Nuneaton', 'WM'],
  WMD: ['West Midlands', 'Birmingham', 'WM'], WSX: ['West Sussex', 'Crawley', 'SE'], WYK: ['West Yorkshire', 'Leeds', 'Y'], WIL: ['Wiltshire', 'Swindon', 'SW'], WOR: ['Worcestershire', 'Worcester', 'WM'],
};
const PART = { E: 'the East of England', SE: 'South East England', SW: 'South West England', NW: 'North West England', NE: 'North East England', EM: 'the East Midlands', WM: 'the West Midlands', Y: 'Yorkshire' };
// Population in mid-2025, in line with the Office for National Statistics
const LANDS = { SCT: ['Scotland', 'Edinburgh', 5545500, 80231, 'gb-sct'], WLS: ['Wales', 'Cardiff', 3175181, 21218, 'gb-wls'], NIR: ['Northern Ireland', 'Belfast', 1928446, 14330, 'gb-nir'] };
// Counties without a flag of their own borrow one, and their card says so
const LOAN = { NYK: 'Yorkshire', SYK: 'Yorkshire', WYK: 'Yorkshire', ESX: 'Sussex', WSX: 'Sussex', BST: '', MSY: '', TWR: '', WMD: '' };
const NOTE = {
  LND: 'The City of London, the tiny old centre, is officially a county of its own. Here it is part of Greater London.', 
  BST: 'Bristol is a city and a county at the same time.', TWR: 'Newcastle and Sunderland are both here. Their match is the Tyne–Wear derby.', MSY: 'Liverpool and Everton are both from the city of Liverpool. Their match is the Merseyside derby.',
  MAN: 'Manchester United play at Old Trafford, just outside the city of Manchester. City play inside it.', NTT: 'Notts County and Nottingham Forest have grounds only a few hundred metres apart, on opposite sides of the River Trent.', SCT: 'Scotland has its own football league and national team.', WLS: 'Wales has its own league too, but its biggest clubs play in the English one.', NIR: 'Northern Ireland has its own football league and national team.',
};
const HOME = { Scotland: c => c.league === 'Scottish Premiership', 'Northern Ireland': c => c.league === 'NIFL Premiership', Wales: c => /Gwynedd|Clwyd|Powys|Dyfed|Glamorgan|Gwent/.test(c.county), Lancashire: c => c.county === 'Lancashire' || ['Blackpool', 'Fleetwood Town'].includes(c.club), 'County Durham': c => c.county === 'Durham' };
const clubsOf = name => clubs.filter(HOME[name] || (c => c.county === name)).map(c => {
  const stadium = c.league === 'NIFL Premiership' ? '' : (c.league === 'Scottish Premiership' ? c.cells.filter(x => !/^File:/.test(x)).at(-1) : c.stadium).replace(/ \(.*\)$/, '');
  return [c.club, c.league, stadium];
});
const places = [], features = [], small = [];
for (const [code, x] of [...Object.entries(P), ...Object.entries(LANDS)]) {
  const id = 'GB-' + code, land = LANDS[code], name = x[0], loan = LOAN[code], f = facts[name];
  const file = loan ? `Flag of ${loan}.svg` : f?.file, pic = file && flags[file]?.[0];
  if (!land && !pic && loan !== '') throw new Error('No flag for ' + name);
  const pop = land ? x[2] : pops[name] + (code === 'LND' ? pops['City of London'] : 0);
  if (!pop) throw new Error('No population for ' + name);
  const lent = loan === undefined ? '' : loan ? `There is no flag for ${name} alone, so this is the flag of ${loan}.` : `${name} has no flag of its own, so this is the flag of England.`;
  places.push({ id, name, region: 'United Kingdom', ...(land ? { kind: 'Country in the UK' } : { sub: code === 'LND' ? 'the south-east of England' : PART[x[2]] }), capital: x[1], pop, year: land ? 2025 : 2024, area: land ? x[3] : f.area,
    at: points.find(p => p.properties.name === name).geometry.coordinates, ...(pic ? { pic } : { flag: land ? x[4] : 'gb-eng' }), ...(lent && { loan: 1 }), ...(code === 'BST' && { dot: 1 }),
    ...((NOTE[code] || lent) && { note: [NOTE[code], lent].filter(Boolean).join(' ') }), clubs: clubsOf(name) });
  features.push({ type: 'Feature', properties: { id }, geometry: shapes.find(s => s.properties.name === name).geometry });
  if (pic) small.push([id.toLowerCase(), pic.replace('/330px-', '/120px-')]);
}
fs.writeFileSync('data/uk.js', `window.SEASON = '${SEASON}';\nwindow.PLACES.push(\n${places.map(p => JSON.stringify(p)).join(',\n')}\n);\nwindow.PLACES.sort((a, b) => a.name.localeCompare(b.name, 'en'));\nwindow.STATES.features.push(\n${features.map(f => JSON.stringify(f)).join(',\n')}\n);\n`);
const placed = places.reduce((n, p) => n + p.clubs.length, 0);
console.log(places.length, 'places;', placed, 'of', clubs.length, 'clubs placed;', places.filter(p => !p.clubs.length).map(p => p.name).join(', '), 'have none');
for (const [id, url] of small) {
  const to = `data/emblems/${id}.png`;
  if (fs.existsSync(to)) continue;
  let r; for (let i = 0; i < 4; i++) { r = await fetch(url, { headers: { 'User-Agent': 'geo-quiz-build/1.0' } }); if (r.ok) break; await new Promise(x => setTimeout(x, 3000)); }
  if (!r.ok) { console.log('FAILED', r.status, url); continue; }
  fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())); await new Promise(x => setTimeout(x, 150));
}
