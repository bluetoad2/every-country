# Every Country

A website for learning every country, US state, Indonesian and Chinese province and English county: where it is, its flag, its capital, photos and what it is known for, plus two games: 10 quick questions that tell you how close each guess was, and a blank map where you find every place one by one.

## Put it online with GitHub Pages (free)

1. Make an account at https://github.com if you don't have one.
2. Click **+** (top right) > **New repository**. Name it `every-country`, choose **Public**, click **Create repository**.
3. On the next page click **uploading an existing file**.
4. Open this folder on your computer and drag these in: `index.html`, `style.css`, `app.js`, `fx.js`, `README.md`, and the `data` and `tools` folders. Click **Commit changes**.
5. Go to **Settings** > **Pages**. Under **Branch** pick `main` and `/ (root)`, then click **Save**.
6. Wait a minute or two and refresh. Your link appears at the top: `https://YOUR-NAME.github.io/every-country/`

To update the site later: open the repository, **Add file** > **Upload files**, drag in the changed files, **Commit changes**.

On a phone, open the link and choose **Add to Home screen** in the browser menu to get an icon like an app.

## Change the content yourself

- `data/highlights.js`: the three things shown for each place. Each one is the title of an English Wikipedia article.
- `data/lands.js`: overseas territories and far-off islands, such as French Guiana and Greenland.
- `data/photos.js`: replacement photos, for articles whose main picture is a logo or a map.

## For developers

No build step. After changing a `.js` or `.css` file, raise every `?v=` number in `index.html`, so browsers fetch the new files instead of their saved copies. `node tools/check-highlights.mjs` checks that every Wikipedia title exists.
`node tools/build-data.mjs <folder>` rebuilds `data/places.js` and `data/shapes.js` from three files in that folder:
`ne_50m_admin_0_countries.geojson` and `ne_50m_admin_1_states_provinces.geojson` (github.com/nvkelso/natural-earth-vector),
and `countries.json` (github.com/mledoze/countries).

`node tools/build-provinces.mjs <folder>` rebuilds `data/provinces.js` from two files in that folder:
- `provinces.geojson`: the 2020 regency borders (geoBoundaries IDN ADM2), merged into today's 38 provinces and simplified with mapshaper. Which regency belongs to which province came from denyherianto/indonesia-geojson-topojson-maps-with-38-provinces.
- `facts.json`: land area and mid-2025 population from the table in Wikipedia's "Provinces of Indonesia", with the address of each emblem. Small copies of the emblems (120 px wide) are in `data/emblems`.

`node tools/build-china.mjs <folder>` rebuilds `data/china.js` from `ne_50m_admin_1_states_provinces.geojson` (see above) and `facts-cn.json`: capital, area, 2020 census population and one-character short name of the 22 provinces, from the table in Wikipedia's "Provinces of China". The other 11 are typed in the script itself. Hong Kong and Macau use the shapes in `data/shapes.js`.

`node tools/build-uk.mjs <folder>` rebuilds `data/uk.js` from: `uk.geojson` and `pts.geojson` (github.com/evansd/uk-ceremonial-counties, with Scotland, Wales and Northern Ireland each merged into one, simplified with mapshaper), `county.json`, `pops.json` and `flags.json` (areas, mid-2024 populations and flags from Wikipedia's "Ceremonial counties of England"), and `clubs.json` (clubs, leagues and stadiums from Wikipedia's season articles, matched to counties by stadium position). The clubs change every summer, so rebuild that file for each new season.

## Sources

Borders: Natural Earth. Indonesian provinces: Badan Pusat Statistik (BPS) via geoBoundaries (CC BY 3.0 IGO), merged and simplified; grouping from denyherianto's 38-province map (CC BY 4.0). Chinese provinces: Natural Earth; facts from Wikipedia, with 2020 census figures. English counties: Office for National Statistics (Open Government Licence; contains OS data, Crown copyright) and OpenStreetMap contributors (ODbL), via evansd. Emblems and county flags: Wikimedia Commons. Country facts: mledoze/countries (ODbL). Flags: flagcdn.com. Text: Wikipedia (CC BY-SA). Photos: Wikimedia Commons, credited under each photo. Map: MapLibre GL JS.
