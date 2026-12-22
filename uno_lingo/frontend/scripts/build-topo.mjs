/**
 * Builds the topography maps for Uno Lingo from open data in data/raw/geo:
 * - provincie.geojson: CBS province boundaries (generalised), via github.com/cartomap/nl
 * - Natural Earth (public domain): countries (50m, 110m), populated places (capitals),
 *   river centerlines (10m, plus the Europe supplement) and geography regions (10m).
 *
 * Writes public/topo/<area>.json: every shape already projected into a viewBox of 1000 wide,
 * so the app only draws paths. Run: node scripts/build-topo.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const raw = path.resolve(here, '../../../data/raw/geo')
const out = path.resolve(here, '../public/topo')
fs.mkdirSync(out, { recursive: true })
const load = (f) => JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8')).features

const provinces = load('provincie.geojson')
const countries50 = load('countries50.geojson')
const countries110 = load('countries110.geojson')
const places = load('places50.geojson')
const rivers = [...load('rivers.geojson'), ...load('rivers_europe.geojson')]
const regions = load('regions10.geojson')

const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [])
// Point in polygon (even-odd), for municipalities in provinces and rivers over land.
const inside = ([x, y], ring) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}
const inPoly = (pt, g) => polys(g).some((poly) => inside(pt, poly[0]) && !poly.slice(1).some((h) => inside(pt, h)))
const lines = (g) => (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [])

/** An equirectangular view of [lon0, lat0, lon1, lat1], 1000 units wide. */
function view(box) {
  const [x0, y0, x1, y1] = box
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180)
  const s = 1000 / ((x1 - x0) * k)
  const h = Math.round((y1 - y0) * s)
  const pj = ([lon, lat]) => [(lon - x0) * k * s, (y1 - lat) * s]
  const near = ([lon, lat], m = 2) => lon > x0 - m && lon < x1 + m && lat > y0 - m && lat < y1 + m
  // Drops points closer than `min` units to the previous one; rounds to one decimal.
  const pts = (ring, min) => {
    const res = []
    for (const p of ring) {
      const q = pj(p)
      const last = res[res.length - 1]
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) >= min) res.push(q)
    }
    return res
  }
  const fmt = (ps) => ps.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')
  const area = (g, min = 0.8) =>
    polys(g)
      .filter((poly) => poly[0].some((p) => near(p)))
      .map((poly) => poly.map((r) => pts(r, min)).filter((r) => r.length > 2).map((r) => 'M' + fmt(r) + 'Z').join(''))
      .join('')
  const line = (g, min = 0.8) =>
    lines(g)
      .map((l) => pts(l.filter((p) => near(p, 0.5)), min))
      .filter((l) => l.length > 1)
      .map((l) => 'M' + fmt(l))
      .join('')
  const point = (p) => pj(p).map((v) => Math.round(v * 10) / 10)
  return { w: 1000, h, area, line, point, near }
}

/** Size of a projected shape in square units, to know which countries are too small to tap. */
function size(d) {
  let total = 0
  for (const ring of d.split('M').filter(Boolean)) {
    const ps = ring.replace('Z', '').split('L').map((s) => s.split(' ').map(Number))
    let a = 0
    for (let i = 0; i < ps.length; i++) {
      const [x1, y1] = ps[i], [x2, y2] = ps[(i + 1) % ps.length]
      a += x1 * y2 - x2 * y1
    }
    total += Math.abs(a / 2)
  }
  return Math.round(total)
}

const write = (id, data) => {
  fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(data))
  const kb = (fs.statSync(path.join(out, id + '.json')).size / 1024).toFixed(0)
  console.log(`${id}: ${data.items.length} items, ${kb} KB`)
}

const capitalOf = (a3) =>
  places.find((p) => p.properties.ADM0_A3 === a3 && p.properties.FEATURECLA === 'Admin-0 capital') ??
  places.find((p) => p.properties.ADM0_A3 === a3 && p.properties.FEATURECLA?.startsWith('Admin-0 capital'))

// ------------------------------------------------------------------ Nederland

{
  const v = view([3.3, 50.72, 7.3, 53.58])
  const code = { Groningen: 'GR', 'Fryslân': 'FR', Drenthe: 'DR', Overijssel: 'OV', Flevoland: 'FL', Gelderland: 'GE', Utrecht: 'UT', 'Noord-Holland': 'NH', 'Zuid-Holland': 'ZH', Zeeland: 'ZE', 'Noord-Brabant': 'NB', Limburg: 'LI' }
  const display = { 'Fryslân': 'Friesland' }
  const capitals = { GR: ['Groningen', 6.567, 53.219], FR: ['Leeuwarden', 5.799, 53.201], DR: ['Assen', 6.563, 52.993], OV: ['Zwolle', 6.094, 52.516], FL: ['Lelystad', 5.471, 52.518], GE: ['Arnhem', 5.898, 51.985], UT: ['Utrecht', 5.121, 52.091], NH: ['Haarlem', 4.646, 52.387], ZH: ['Den Haag', 4.3, 52.078], ZE: ['Middelburg', 3.611, 51.499], NB: ["'s-Hertogenbosch", 5.304, 51.688], LI: ['Maastricht', 5.69, 50.851] }
  // Large and well-known cities (capitals of provinces come from the list above).
  const cities = [
    ['Amsterdam', 4.9, 52.373, 'NH'], ['Rotterdam', 4.479, 51.922, 'ZH'], ['Eindhoven', 5.469, 51.441, 'NB'], ['Tilburg', 5.091, 51.556, 'NB'],
    ['Almere', 5.264, 52.371, 'FL'], ['Breda', 4.776, 51.589, 'NB'], ['Nijmegen', 5.853, 51.842, 'GE'], ['Apeldoorn', 5.969, 52.211, 'GE'],
    ['Enschede', 6.895, 52.221, 'OV'], ['Amersfoort', 5.387, 52.156, 'UT'], ['Zaanstad', 4.826, 52.457, 'NH'], ['Leiden', 4.497, 52.16, 'ZH'],
    ['Dordrecht', 4.69, 51.813, 'ZH'], ['Zoetermeer', 4.494, 52.057, 'ZH'], ['Ede', 5.666, 52.04, 'GE'], ['Delft', 4.357, 52.012, 'ZH'],
    ['Deventer', 6.163, 52.255, 'OV'], ['Venlo', 6.172, 51.37, 'LI'], ['Alkmaar', 4.748, 52.632, 'NH'], ['Heerlen', 5.981, 50.888, 'LI'],
    ['Hilversum', 5.176, 52.223, 'NH'], ['Den Helder', 4.759, 52.958, 'NH'], ['Vlissingen', 3.573, 51.443, 'ZE'], ['Emmen', 6.906, 52.786, 'DR'],
    ['Gouda', 4.709, 52.011, 'ZH'], ['Roermond', 5.987, 51.194, 'LI'], ['Harlingen', 5.421, 53.174, 'FR'], ['Kampen', 5.912, 52.556, 'OV'],
  ]
  const riverNames = { Nederrijn: 'Rijn', Lek: 'Lek', IJssel: 'IJssel', Maas: 'Maas', Schelde: 'Schelde', Ems: 'Eems', Vecht: 'Vecht' }
  // In Natural Earth the Rhine runs on along the Waal through the Netherlands, and its "Waal" is
  // really the Merwede. Here the Rhine line is split at the fork near Lobith (lon 6.05): east of it
  // the Rijn (going on as the Nederrijn), west of it the Waal.
  const dutchRivers = []
  for (const f of rivers) {
    const n = f.properties.name
    if (n === 'Rhine') {
      const parts = { Rijn: [], Waal: [] }
      for (const l of lines(f.geometry)) {
        let run = [], side = null
        for (const pt of l) {
          const s2 = pt[0] < 6.05 ? 'Waal' : 'Rijn'
          if (side && s2 !== side) {
            parts[side].push([...run, pt])
            run = [pt]
          } else run.push(pt)
          side = s2
        }
        if (side && run.length > 1) parts[side].push(run)
      }
      for (const [name, ls] of Object.entries(parts)) if (ls.length) dutchRivers.push({ name, geometry: { type: 'MultiLineString', coordinates: ls } })
    } else if (n === 'Vecht') {
      // Two different rivers share this name: the Utrechtse Vecht (Utrecht to the Vinkeveen
      // lakes) and the Overijsselse Vecht (Germany to Zwolle). Name them apart by longitude.
      const ls = lines(f.geometry)
      const lon = ls.flat().reduce((s, p) => s + p[0], 0) / ls.flat().length
      dutchRivers.push({ name: lon < 5.6 ? 'Utrechtse Vecht' : 'Overijsselse Vecht', geometry: f.geometry })
    } else if (riverNames[n]) dutchRivers.push({ name: riverNames[n], geometry: f.geometry })
  }
  const items = []
  const base = countries50.filter((c) => ['BEL', 'DEU', 'FRA', 'LUX'].includes(c.properties.ADM0_A3)).map((c) => v.area(c.geometry, 1.5))
  const land = provinces.map((f) => v.area(f.geometry, 0.6)).join('')
  for (const f of provinces) {
    const c = code[f.properties.statnaam]
    items.push({ id: 'nl-prov-' + c, kind: 'prov', name: display[f.properties.statnaam] ?? f.properties.statnaam, d: v.area(f.geometry, 0.6) })
  }
  for (const [c, [name, lon, lat]] of Object.entries(capitals)) items.push({ id: 'nl-cap-' + c, kind: 'cap', name, p: v.point([lon, lat]), of: 'nl-prov-' + c })
  for (const [name, lon, lat, prov] of cities) items.push({ id: 'nl-city-' + name.toLowerCase().replace(/[^a-z]/g, ''), kind: 'city', name, p: v.point([lon, lat]), in: 'nl-prov-' + prov })
  const byRiver = {}
  for (const f of dutchRivers) {
    const nm = f.name
    if (nm) byRiver[nm] = (byRiver[nm] ?? '') + v.line(f.geometry, 0.6)
  }
  // Only rivers that run over Dutch land: the Eems and the Schelde lie here almost wholly in
  // water (the Dollard, the Westerschelde) and would not show on the map.
  const overLand = {}
  for (const f of dutchRivers) {
    const nm = f.name
    if (nm) for (const l of lines(f.geometry)) for (const pt of l) if (provinces.some((pf) => inPoly(pt, pf.geometry))) overLand[nm] = (overLand[nm] ?? 0) + 1
  }
  for (const [name, d] of Object.entries(byRiver)) if (d && (overLand[name] ?? 0) >= 10) items.push({ id: 'nl-river-' + name.toLowerCase().replace(/[^a-z]/g, ''), kind: 'river', name, d })
  write('nl', {
    id: 'nl', name: 'Nederland', w: v.w, h: v.h, base, land,
    // The Netherlands as a whole: rivers are drawn inside it only.
    clip: land,
    kinds: [['prov', 'Provincies'], ['cap', 'Hoofdsteden'], ['city', 'Steden'], ['river', 'Rivieren']],
    items,
  })

  // ---------------------------------------------------------------- each province on its own

  const gemeenten = load('gemeente.geojson')
  const middle = (g) => {
    // The middle of the largest ring, nudged onto the land when it falls in a bay.
    const ring = polys(g).map((p) => p[0]).sort((a, b) => b.length - a.length)[0]
    const c = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
    return inside(c, ring) ? c : ring[Math.floor(ring.length / 2)]
  }
  const provOf = (pt) => provinces.find((f) => inPoly(pt, f.geometry))
  for (const f of provinces) {
    const c = code[f.properties.statnaam]
    const pname = display[f.properties.statnaam] ?? f.properties.statnaam
    const pts = polys(f.geometry).flat(2)
    const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1])
    const padX = (Math.max(...lons) - Math.min(...lons)) * 0.06, padY = (Math.max(...lats) - Math.min(...lats)) * 0.06
    const pv = view([Math.min(...lons) - padX, Math.min(...lats) - padY, Math.max(...lons) + padX, Math.max(...lats) + padY])
    const id = 'p' + c
    const items = []
    for (const g of gemeenten) {
      const pf = provOf(middle(g.geometry))
      if (pf !== f) continue
      const d = pv.area(g.geometry, 0.8)
      const small = size(d) < 300
      items.push({ id: `${id}-gem-${g.properties.statcode.slice(2)}`, kind: 'gem', name: g.properties.statnaam, d, small, ...(small ? { p: pv.point(middle(g.geometry)) } : {}) })
    }
    // The province capital and the big cities, as points.
    const [capName, capLon, capLat] = capitals[c]
    items.push({ id: `${id}-city-${capName.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'city', name: capName, p: pv.point([capLon, capLat]), capital: true })
    for (const [name, lon, lat, prov] of cities) if (prov === c) items.push({ id: `${id}-city-${name.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'city', name, p: pv.point([lon, lat]) })
    const byR = {}
    for (const r of dutchRivers) {
      const nm = r.name
      // Only rivers that actually cross this province.
      if (nm && lines(r.geometry).some((l) => l.some((p) => inPoly(p, f.geometry)))) byR[nm] = (byR[nm] ?? '') + pv.line(r.geometry, 0.6)
    }
    for (const [nm, d] of Object.entries(byR)) if (d) items.push({ id: `${id}-river-${nm.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'river', name: nm, d })
    // Around it: the other provinces and the neighbouring countries, pale.
    const base = [
      ...countries50.filter((x) => ['BEL', 'DEU', 'FRA', 'LUX'].includes(x.properties.ADM0_A3)).map((x) => pv.area(x.geometry, 1.5)),
      ...provinces.filter((x) => x !== f).map((x) => pv.area(x.geometry, 0.8)),
    ].filter(Boolean)
    const kinds = [['gem', 'Gemeenten'], ['city', 'Steden']]
    if (Object.keys(byR).length) kinds.push(['river', 'Rivieren'])
    write(id, { id, name: pname, w: pv.w, h: pv.h, base, clip: pv.area(f.geometry, 0.8), kinds, items })
  }
}

// ------------------------------------------------------------------ Europa and the continents

const riverNl = {
  Rhine: 'Rijn', Danube: 'Donau', Donau: 'Donau', Elbe: 'Elbe', Oder: 'Oder', Vistula: 'Weichsel', Seine: 'Seine', Loire: 'Loire',
  'Rhône': 'Rhône', Po: 'Po', Ebro: 'Ebro', Tajo: 'Taag', Duero: 'Douro', Dnipro: 'Dnjepr', Volga: 'Wolga', Don: 'Don', Dniester: 'Dnjestr',
  Maas: 'Maas', Weser: 'Weser', Main: 'Main', Mosel: 'Moezel', Thames: 'Theems', Tevere: 'Tiber', Vltava: 'Moldau', Guadalquivir: 'Guadalquivir',
  Daugava: 'Daugava', Garonne: 'Garonne', Inn: 'Inn', Sava: 'Sava',
}
const regionNl = {
  ALPS: 'Alpen', PYRENEES: 'Pyreneeën', 'CARPATHIAN MOUNTAINS': 'Karpaten', APPENNINI: 'Apennijnen', 'KJØLEN MOUNTAINS': 'Scandinavisch Hoogland',
  'CAUCASUS MTS.': 'Kaukasus', 'Dinaric Alps': 'Dinarische Alpen', 'Balkan Mts.': 'Balkangebergte', 'Cord. Cantábrica': 'Cantabrisch Gebergte',
  'S. Nevada': 'Sierra Nevada', Ardennes: 'Ardennen', Vosges: 'Vogezen', Jura: 'Jura', Harz: 'Harz', Erzgebirge: 'Ertsgebergte',
  'Sudetes Mts.': 'Sudeten', 'Tatra Mts.': 'Tatra', 'Böhmerwald': 'Boheemse Woud', 'Massif Central': 'Centraal Massief', 'Pindus Mts.': 'Pindos',
  'Grampian Mts.': 'Grampian Mountains', 'Transylvanian Alps': 'Transsylvanische Alpen', 'Sierra Morena': 'Sierra Morena',
}
const forests = new Set(['Ardennen', 'Boheemse Woud', 'Harz', 'Vogezen'])

function continent(id, name, box, filter, opts = {}) {
  const v = view(box)
  const src = opts.coarse ? countries110 : countries50
  const inView = src.filter((c) => v.area(c.geometry, opts.min ?? 1) !== '')
  // Large countries by population first: they are the ones to learn first.
  const mine = inView.filter(filter).sort((a, b) => (b.properties.POP_EST ?? 0) - (a.properties.POP_EST ?? 0))
  const base = inView.filter((c) => !filter(c)).map((c) => v.area(c.geometry, opts.min ?? 1))
  const items = []
  for (const c of mine) {
    const a3 = c.properties.ADM0_A3
    const d = v.area(c.geometry, opts.min ?? 1)
    const cap = capitalOf(a3)
    // Only independent countries: dependencies (Jersey, the Faroe Islands) have no capital of their own.
    if (!cap) {
      base.push(d)
      continue
    }
    const item = { id: `${id}-country-${a3}`, kind: 'country', name: c.properties.NAME_NL || c.properties.NAME, d, small: size(d) < 120 }
    if (item.small) item.p = v.point(c.properties.LABEL_X != null ? [c.properties.LABEL_X, c.properties.LABEL_Y] : cap.geometry.coordinates)
    items.push(item)
    items.push({ id: `${id}-cap-${a3}`, kind: 'cap', name: cap.properties.NAME_NL || cap.properties.NAME, p: v.point(cap.geometry.coordinates), of: item.id })
  }
  const kinds = [['country', 'Landen'], ['cap', 'Hoofdsteden']]
  if (opts.europe) {
    const byRiver = {}
    for (const f of rivers) {
      const nm = riverNl[f.properties.name]
      if (nm) byRiver[nm] = (byRiver[nm] ?? '') + v.line(f.geometry, 1.2)
    }
    for (const [nm, d] of Object.entries(byRiver)) if (d) items.push({ id: `${id}-river-${nm.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'river', name: nm, d })
    for (const f of regions) {
      const nm = regionNl[f.properties.NAME]
      if (!nm) continue
      const d = v.area(f.geometry, 1.2)
      if (d) items.push({ rank: f.properties.SCALERANK, id: `${id}-region-${nm.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'region', name: nm, sub: forests.has(nm) ? 'Woud en heuvelland' : 'Gebergte', d })
    }
    kinds.push(['river', 'Rivieren'], ['region', 'Gebergten en wouden'])
  }
  write(id, { id, name, w: v.w, h: v.h, base, kinds, items })
}

const cont = (n) => (c) => c.properties.CONTINENT === n && c.properties.ADM0_A3 !== 'ATA'
continent('eu', 'Europa', [-25, 34, 45, 71.5], (c) => c.properties.CONTINENT === 'Europe' || ['CYP', 'TUR'].includes(c.properties.ADM0_A3), { europe: true })
continent('af', 'Afrika', [-20, -36, 53, 38], cont('Africa'))
continent('as', 'Azië', [25, -11, 150, 77], (c) => cont('Asia')(c) && c.properties.ADM0_A3 !== 'TUR', { min: 1.4 })
continent('na', 'Noord-Amerika', [-170, 6, -50, 80], cont('North America'), { min: 1.2 })
continent('sa', 'Zuid-Amerika', [-82, -56, -34, 13], cont('South America'))
continent('oc', 'Oceanië', [110, -48, 180, 0], cont('Oceania'))
continent('world', 'De hele wereld', [-180, -58, 180, 84], (c) => c.properties.ADM0_A3 !== 'ATA', { coarse: true, min: 1 })
