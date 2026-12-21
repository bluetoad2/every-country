// Rebuilds data/china.js. Usage: node tools/build-china.mjs <folder>   (see README)
// The folder holds ne_50m_admin_1_states_provinces.geojson and facts-cn.json (names, area, population and short names of the 22 provinces)
import fs from 'node:fs';
const dir = process.argv[2], read = f => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
const w = { PLACES: [] }; new Function('window', fs.readFileSync('data/shapes.js', 'utf8'))(w);
const facts = read('facts-cn.json');
// code: [English name, Chinese name, part of China]
const P = {
  HE: ['Hebei', '河北省', 'North China'], SX: ['Shanxi', '山西省', 'North China'], LN: ['Liaoning', '辽宁省', 'Northeast China'], JL: ['Jilin', '吉林省', 'Northeast China'], HL: ['Heilongjiang', '黑龙江省', 'Northeast China'],
  JS: ['Jiangsu', '江苏省', 'East China'], ZJ: ['Zhejiang', '浙江省', 'East China'], AH: ['Anhui', '安徽省', 'East China'], FJ: ['Fujian', '福建省', 'East China'], JX: ['Jiangxi', '江西省', 'East China'], SD: ['Shandong', '山东省', 'East China'],
  HA: ['Henan', '河南省', 'Central China'], HB: ['Hubei', '湖北省', 'Central China'], HN: ['Hunan', '湖南省', 'Central China'], GD: ['Guangdong', '广东省', 'South China'], HI: ['Hainan', '海南省', 'South China'],
  SC: ['Sichuan', '四川省', 'Southwest China'], GZ: ['Guizhou', '贵州省', 'Southwest China'], YN: ['Yunnan', '云南省', 'Southwest China'], SN: ['Shaanxi', '陕西省', 'Northwest China'], GS: ['Gansu', '甘肃省', 'Northwest China'], QH: ['Qinghai', '青海省', 'Northwest China'],
};
const CITY = 'City with province status', AUTO = 'Autonomous region', SAR = 'Special administrative region';
// The rest: name, Chinese, part of China, kind, capital, pinyin, short name, its pinyin, area, population in the 2020 census
const MORE = {
  BJ: ['Beijing', '北京市', 'North China', CITY, 'Beijing', 'Běijīng Shì', '京', 'Jīng', 16411, 21893095],
  TJ: ['Tianjin', '天津市', 'North China', CITY, 'Tianjin', 'Tiānjīn Shì', '津', 'Jīn', 11946, 13866009],
  SH: ['Shanghai', '上海市', 'East China', CITY, 'Shanghai', 'Shànghǎi Shì', '沪', 'Hù', 6341, 24870895],
  CQ: ['Chongqing', '重庆市', 'Southwest China', CITY, 'Chongqing', 'Chóngqìng Shì', '渝', 'Yú', 82403, 32054159],
  NM: ['Inner Mongolia', '内蒙古自治区', 'North China', AUTO, 'Hohhot', 'Nèi Měnggǔ Zìzhìqū', '蒙', 'Měng', 1183000, 24049155],
  GX: ['Guangxi', '广西壮族自治区', 'South China', AUTO, 'Nanning', 'Guǎngxī Zhuàngzú Zìzhìqū', '桂', 'Guì', 237600, 50126804],
  XZ: ['Tibet', '西藏自治区', 'Southwest China', AUTO, 'Lhasa', 'Xīzàng Zìzhìqū', '藏', 'Zàng', 1228400, 3648100],
  NX: ['Ningxia', '宁夏回族自治区', 'Northwest China', AUTO, 'Yinchuan', 'Níngxià Huízú Zìzhìqū', '宁', 'Níng', 66400, 7202654],
  XJ: ['Xinjiang', '新疆维吾尔自治区', 'Northwest China', AUTO, 'Ürümqi', "Xīnjiāng Wéiwú'ěr Zìzhìqū", '新', 'Xīn', 1664900, 25852345],
  HK: ['Hong Kong', '香港特别行政区', 'South China', SAR, 'Hong Kong', 'Xiānggǎng Tèbié Xíngzhèngqū', '', '', 1114, 7413070, 2021],
  MO: ['Macau', '澳门特别行政区', 'South China', SAR, 'Macau', 'Àomén Tèbié Xíngzhèngqū', '', '', 33, 682070, 2021],
};
const NOTE = {
  XZ: 'China uses the name Xizang, from its Chinese name.', HK: 'Ruled by Britain until 1997. It has its own money and its own laws.', MO: 'Ruled by Portugal until 1999. It has its own money and its own laws.',
  SX: 'Easy to mix up with its neighbour Shaanxi, which has a double a.', SN: 'Easy to mix up with its neighbour Shanxi. The double a shows a different tone in Chinese.',
  CQ: 'Called a city, but it is about the size of Austria and mostly countryside.',
};
const round = a => typeof a[0] === 'number' ? a.map(n => +n.toFixed(3)) : a.map(round);
const adm = read('ne_50m_admin_1_states_provinces.geojson').features.filter(f => f.properties.iso_a2 === 'CN');
const places = [], features = [];
for (const code of [...Object.keys(P), ...Object.keys(MORE)]) {
  const id = 'CN-' + code, m = MORE[code], f = facts[code];
  const [name, zh, sub] = m || P[code], ne = adm.find(x => x.properties.iso_3166_2 === id);
  const own = { HK: 'Hong Kong', MO: 'Macao' }[code];
  const g = own ? w.WORLD.features.find(x => x.properties.name === own).geometry : ne.geometry;
  const ring = (g.type === 'Polygon' ? g.coordinates : g.coordinates[0])[0], mid = k => +((Math.min(...ring.map(c => c[k])) + Math.max(...ring.map(c => c[k]))) / 2).toFixed(3);
  const short = m ? m[6] : f.short.replace(/\(.*/, ''), py = m ? m[7] : f.shortPy.replace(/ ?\(.*/, '');
  places.push({ id, name, official: `${zh} (${(m ? m[5] : f.py).trim()})`, region: 'China', sub, kind: m ? m[3] : 'Province', capital: m ? m[4] : f.cap, pop: m ? m[9] : f.pop, year: m && m[10] || 2020, area: m ? m[8] : f.area,
    at: own ? [mid(0), mid(1)] : [ne.properties.longitude, ne.properties.latitude], ...(short ? { short, py } : { flag: code.toLowerCase() }),
    ...(['BJ', 'TJ', 'SH', 'HK', 'MO'].includes(code) && { dot: 1 }), ...(NOTE[code] && { note: NOTE[code] }) });
  features.push({ type: 'Feature', properties: { id }, geometry: { type: g.type, coordinates: round(g.coordinates) } });
}
fs.writeFileSync('data/china.js', `window.PLACES.push(\n${places.map(p => JSON.stringify(p)).join(',\n')}\n);\nwindow.PLACES.sort((a, b) => a.name.localeCompare(b.name, 'en'));\nwindow.STATES.features.push(\n${features.map(f => JSON.stringify(f)).join(',\n')}\n);\n`);
console.log(places.length, 'places', places.map(p => p.name + ' ' + p.at).join('; '));
