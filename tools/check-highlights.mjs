// Checks that every Wikipedia title in data/highlights.js exists and has a photo.
import fs from 'node:fs';
const w = { STATES: { features: [] } }; for (const f of ['highlights', 'places', 'provinces', 'china', 'uk']) new Function('window', fs.readFileSync(`data/${f}.js`, 'utf8'))(w);
for (const p of w.PLACES) if (!w.HIGHLIGHTS[p.id]) console.log('NO HIGHLIGHTS', p.id, p.name);
const use = {}; for (const [id, s] of Object.entries(w.HIGHLIGHTS)) for (const t of s.split('|')) (use[t] ??= []).push(id);
const titles = Object.keys(use); let bad = 0;
for (let i = 0; i < titles.length; i += 40) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'pageimages|pageprops|description', ppprop: 'disambiguation', pilimit: 'max', piprop: 'name', titles: titles.slice(i, i + 40).join('|') });
  let r; do { if (r) await new Promise(x => setTimeout(x, 20000)); r = await fetch('https://en.wikipedia.org/w/api.php?' + q, { headers: { 'User-Agent': 'geo-quiz-build/1.0' } }); } while (r.status === 429);
  if (!r.ok) { console.log('HTTP', r.status); process.exit(1); }
  const { query } = await r.json();
  const from = {}; for (const x of [...(query.normalized || []), ...(query.redirects || [])]) { (from[x.to] ??= []).push(x.from); if (x.tofragment) console.log('SECTION', x.from, '->', x.to + '#' + x.tofragment); }
  for (const p of query.pages) {
    const why = p.missing ? 'MISSING' : p.pageprops ? 'DISAMBIGUATION' : !p.pageimage ? 'NO PHOTO' : '';
    if (why) { bad++; console.log(why, p.title, from[p.title] || '', use[p.title] || ''); }
    else if (process.argv[2]) console.log(p.title, '|', p.pageimage, '|', p.description);
  }
  await new Promise(r => setTimeout(r, 4000));
}
console.log(titles.length, 'titles checked,', bad, 'problems');
