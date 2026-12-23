/**
 * Builds the topography maps for Uno Lingo from open data in data/raw/geo:
 * - provincie.geojson: CBS province boundaries (generalised), via github.com/cartomap/nl
 * - Natural Earth (public domain): countries (50m, 110m), populated places (capitals),
 *   river centerlines (10m, plus the Europe supplement) and geography regions (10m),
 *   lakes (10m, plus the Europe supplement), seas (marine polygons, 10m) and places (10m).
 * - pdok/*.geojson: TOP250NL by Kadaster via PDOK (CC BY 4.0), made by scripts/pdok-extract.py:
 *   Dutch water areas, smaller rivers, towns with their inhabitants, and woods.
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
const marine = load('ne_geography_marine_polys.geojson')
const lakes = [...load('ne_lakes.geojson'), ...load('ne_lakes_europe.geojson')]
const places10 = load('places10.geojson')
// From PDOK's TOP250NL, see scripts/pdok-extract.py.
const pdokWater = load('pdok/water.geojson')
const pdokWays = load('pdok/waterways.geojson')
const pdokTowns = load('pdok/places.geojson')
const pdokTownAreas = load('pdok/towns.geojson')
const pdokWoods = load('pdok/forests.geojson')
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')

const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [])
// Natural Earth draws Crimea as part of Russia; here it is coloured as Ukraine, as internationally recognised.
for (const src of [countries50, countries110]) {
  const rus = src.find((c) => c.properties.ADM0_A3 === 'RUS'), ukr = src.find((c) => c.properties.ADM0_A3 === 'UKR')
  const inCrimea = (poly) => poly[0].every(([x, y]) => x > 32.4 && x < 36.7 && y > 44.3 && y < 46.3)
  const crimea = rus.geometry.coordinates.filter(inCrimea)
  if (crimea.length !== 1) throw new Error('Krim niet gevonden')
  rus.geometry.coordinates = rus.geometry.coordinates.filter((p) => !inCrimea(p))
  ukr.geometry = { type: 'MultiPolygon', coordinates: [...polys(ukr.geometry), ...crimea] }
}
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
// The outline of a Dutch town from TOP250NL (a town can be several pieces: all within 12 km),
// so a big city is drawn as its own shape rather than a dot. Almere is "Almere-Stad", "Almere-Buiten"…
const townShapes = (name, [lon, lat]) => {
  const nm = name === 'Den Haag' ? "'s-Gravenhage" : name
  return pdokTownAreas
    .filter((f) => f.properties.name === nm || f.properties.name.startsWith(nm + '-'))
    .filter((f) => polys(f.geometry).some((poly) => poly[0].some(([x, y]) => Math.hypot((x - lon) * 68, (y - lat) * 111) < 12)))
    .map((f) => f.geometry)
}
const townD = (pv, name, pt) => {
  const d = townShapes(name, pt).map((g) => pv.area(g, 0.4)).join('')
  return d ? { d } : {}
}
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

/** Lakes and regions too small to see get a point, where the map draws a ring around them. */
function ringSmall(it) {
  if (it.kind !== 'water' && it.kind !== 'region') return it
  if (it.under || !it.d || size(it.d) >= 60) return it
  const nums = it.d.match(/-?\d+(\.\d+)?/g).map(Number)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i + 1 < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i])
    y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1])
  }
  it.small = true
  it.p = [Math.round((x0 + x1) * 5) / 10, Math.round((y0 + y1) * 5) / 10]
  return it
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
  const riverNames = { Nederrijn: 'Rijn', Lek: 'Lek', IJssel: 'IJssel', Maas: 'Maas', Schelde: 'Schelde', Ems: 'Eems' }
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
    } else if (riverNames[n]) dutchRivers.push({ name: riverNames[n], geometry: f.geometry })
  }
  // From Rotterdam to the sea the Natural Earth line runs beside the real Nieuwe Maas and Nieuwe
  // Waterweg and is drawn far wider than they are; there the water layer from TOP250NL shows them.
  const seaward = ([x, y]) => x < 4.47 && y > 51.85 && y < 52.05
  for (const r of dutchRivers) {
    const cut = []
    for (const l of lines(r.geometry)) {
      let run = []
      for (const pt of l) {
        if (seaward(pt)) {
          if (run.length > 1) cut.push(run)
          run = []
        } else run.push(pt)
      }
      if (run.length > 1) cut.push(run)
    }
    r.geometry = { type: 'MultiLineString', coordinates: cut }
  }
  // ---------------------------------------------------------------- water, smaller rivers, landscapes
  // Each is kept in longitude and latitude here and drawn into every map it belongs to.
  const gemeenten = load('gemeente.geojson')
  const gem = (names) =>
    names.map((n) => {
      const g = gemeenten.find((x) => x.properties.statnaam === n)
      if (!g) throw new Error('gemeente ' + n)
      return g.geometry
    })
  const pdokNamed = (src, names) => src.filter((f) => names.includes(f.properties.name)).map((f) => f.geometry)
  const marineNamed = (n) => marine.filter((f) => f.properties.name === n).map((f) => f.geometry)
  const poly = (coords) => ({ type: 'Polygon', coordinates: [[...coords, coords[0]]] })
  const extras = []
  // Smaller rivers: [name, names in TOP250NL, near where when the name is used twice]. Narrow
  // stretches are lines, wide ones areas.
  const streams = [
    ['Utrechtse Vecht', ['Vecht']], ['Overijsselse Vecht', ['Overijsselsche Vecht']], ['Zwarte Water', ['Zwarte Water']],
    ['Merwede', ['Boven Merwede', 'Beneden-Merwede', 'Nieuwe Merwede']], ['Nieuwe Maas', ['Nieuwe Maas']], ['Oude Maas', ['Oude Maas']],
    ['Noord', ['Noord']], ['Spui', ['Spui']], ['Amer', ['Amer']], ['Bergse Maas', ['Bergsche Maas']], ['Dordtse Kil', ['Dordtsche Kil']],
    ['Hollandse IJssel', ['Hollandsche IJssel']], ['Oude Rijn', ['Oude Rijn']], ['Kromme Rijn', ['Kromme Rijn']], ['Linge', ['Linge']],
    ['Amstel', ['Amstel']], ['Zaan', ['Zaan']], ['Spaarne', ['Spaarne']], ['Het IJ', ['Het IJ']], ['Gouwe', ['Gouwe'], [4.68, 52.05]], ['Rotte', ['Rotte']],
    ['Eem', ['Eem']], ['Oude IJssel', ['Oude IJssel']], ['Berkel', ['Berkel']], ['Schipbeek', ['Schipbeek']], ['Regge', ['Regge']],
    ['Dinkel', ['Dinkel']], ['Reitdiep', ['Reitdiep']], ['Drentsche Aa', ['Drentsche Aa']], ['Hunze', ['Oostermoersche Vaart Of Hunze']],
    ['Linde', ['Linde']], ['Tjonger', ['Kuinder of Tjonger']], ['Dommel', ['Dommel']], ['Mark', ['Mark']], ['Dintel', ['Dintel']],
    ['Niers', ['Niers']], ['Roer', ['Roer']], ['Geul', ['Geul']],
  ]
  // Some names are used for more than one water (there is a Gouwe in Groningen too): keep the
  // pieces that hang together with the largest piece, each within 15 km of the ones kept.
  const together = (geoms, hint) => {
    const pts = (g) => (g.type.includes('Line') ? lines(g).flat() : polys(g).flatMap((p) => p[0]))
    const near = (g, h) => {
      const a = pts(g), b = pts(h)
      const sa = Math.max(1, Math.floor(a.length / 40)), sb = Math.max(1, Math.floor(b.length / 40))
      for (let i = 0; i < a.length; i += sa) for (let j = 0; j < b.length; j += sb) if (Math.hypot((a[i][0] - b[j][0]) * 68, (a[i][1] - b[j][1]) * 111) < 15) return true
      return false
    }
    if (geoms.length < 2) return geoms
    const dist = (g) => Math.min(...pts(g).map((p) => Math.hypot(p[0] - hint[0], p[1] - hint[1])))
    const seed = [...geoms].sort((a, b) => (hint ? dist(a) - dist(b) : pts(b).length - pts(a).length))[0]
    const kept = [seed]
    let grew = true
    while (grew) {
      grew = false
      for (const g of geoms) if (!kept.includes(g) && kept.some((k) => near(g, k))) {
        kept.push(g)
        grew = true
      }
    }
    return kept
  }
  for (const [name, src, hint] of streams) {
    const all = together([...pdokNamed(pdokWays, src), ...pdokNamed(pdokWater, src)], hint)
    extras.push({ kind: 'river2', name, lines: all.filter((g) => g.type.includes('Line')), areas: all.filter((g) => !g.type.includes('Line')) })
  }
  // Seas, sea arms and lakes. Seas are drawn under the land, so the coast of the land shows.
  const westerschelde = poly([[3.38, 51.36], [3.5, 51.46], [3.62, 51.47], [3.75, 51.43], [3.95, 51.43], [4.08, 51.41], [4.22, 51.4], [4.33, 51.37], [4.3, 51.32], [4.1, 51.33], [3.9, 51.35], [3.7, 51.36], [3.5, 51.35]])
  const dollard = poly([[7.0, 53.24], [7.07, 53.34], [7.2, 53.35], [7.27, 53.28], [7.2, 53.21], [7.08, 53.2]])
  // Natural Earth's North Sea runs on into the Westerschelde and the mouths of the Delta. When it
  // is asked about, it is drawn only on the sea side of this line along the coast and the dams.
  const northSeaSide = poly([
    [-3, 49], [3.3, 49], [3.37, 51.38], [3.44, 51.54], [3.6, 51.58], [3.69, 51.6], [3.71, 51.66],
    [3.84, 51.75], [3.89, 51.81], [4.03, 51.83], [4.12, 51.99], [4.5, 52.4], [4.73, 52.97], [4.9, 53.3], [6, 53.6], [7.2, 53.8],
    [9, 54.5], [10, 58], [-3, 58],
  ])
  const waters = [
    ['Noordzee', 'Zee', marineNamed('North Sea'), true, northSeaSide], ['Waddenzee', 'Zee', marineNamed('Waddenzee'), true],
    ['Westerschelde', 'Zeearm', [westerschelde], true], ['Dollard', 'Zeearm', [dollard], true],
    ['Oosterschelde', 'Zeearm', ['Oosterschelde']], ['Haringvliet', 'Zeearm', ['Haringvliet']], ['Hollands Diep', 'Zeearm', ['Hollandsch Diep']],
    ['IJsselmeer', 'Meer', ['IJsselmeer']], ['Markermeer', 'Meer', ['Markermeer', 'IJmeer']], ['Lauwersmeer', 'Meer', ['Lauwersmeer']],
    ['Ketelmeer', 'Meer', ['Ketelmeer']], ['Veluwemeer', 'Meer', ['Veluwemeer', 'Drontermeer']], ['Gooimeer', 'Meer', ['Gooimeer']],
    ['Eemmeer', 'Meer', ['Eemmeer']], ['Zwarte Meer', 'Meer', ['Zwarte Meer']], ['Grevelingenmeer', 'Meer', ['Grevelingenmeer', 'Grevelingen']],
    ['Veerse Meer', 'Meer', ['Veerse Meer']], ['Volkerak', 'Meer', ['Volkerak']], ['Sneekermeer', 'Meer', ['Sneekermeer']],
    ['Tjeukemeer', 'Meer', ['Tjeukemeer']], ['Zuidlaardermeer', 'Meer', ['Zuidlaardermeer']], ['Loosdrechtse Plassen', 'Meer', ['Loosdrechtse Plassen']],
    ['Kagerplassen', 'Meer', ['Kagerplassen']], ['Westeinderplassen', 'Meer', ['Westeinderplassen']], ['Alkmaardermeer', 'Meer', ['Alkmaardermeer']],
  ]
  for (const [name, sub, src, under, cut] of waters) {
    const areas = typeof src[0] === 'string' ? pdokNamed(pdokWater, src) : src
    extras.push({ kind: 'water', name, sub, areas, under: !!under, ...(cut ? { cut } : {}) })
  }
  // Landscapes: islands and regions made of their municipalities; woods drawn from TOP250NL's
  // woods and drifting sand within their municipalities.
  const isles = {
    Texel: ['Texel'], Vlieland: ['Vlieland'], Terschelling: ['Terschelling'], Ameland: ['Ameland'], Schiermonnikoog: ['Schiermonnikoog'],
    Walcheren: ['Middelburg', 'Vlissingen', 'Veere'], 'Noord-Beveland': ['Noord-Beveland'], 'Zuid-Beveland': ['Goes', 'Borsele', 'Kapelle', 'Reimerswaal'],
    'Schouwen-Duiveland': ['Schouwen-Duiveland'], Tholen: ['Tholen'], 'Goeree-Overflakkee': ['Goeree-Overflakkee'], 'Hoeksche Waard': ['Hoeksche Waard'],
    'Voorne-Putten': ['Voorne aan Zee', 'Nissewaard'],
  }
  const streken = {
    Achterhoek: ['Aalten', 'Berkelland', 'Bronckhorst', 'Doetinchem', 'Montferland', 'Oost Gelre', 'Oude IJsselstreek', 'Winterswijk'],
    Twente: ['Almelo', 'Borne', 'Dinkelland', 'Enschede', 'Haaksbergen', 'Hengelo', 'Hof van Twente', 'Losser', 'Oldenzaal', 'Tubbergen', 'Twenterand', 'Wierden', 'Hellendoorn', 'Rijssen-Holten'],
    Salland: ['Deventer', 'Olst-Wijhe', 'Raalte', 'Dalfsen', 'Ommen'],
    'Het Gooi': ['Gooise Meren', 'Hilversum', 'Huizen', 'Blaricum', 'Laren'],
    Betuwe: ['Overbetuwe', 'Neder-Betuwe', 'Buren', 'Tiel', 'Culemborg', 'West Betuwe', 'Lingewaard'],
    'West-Friesland': ['Hoorn', 'Enkhuizen', 'Medemblik', 'Stede Broec', 'Drechterland', 'Koggenland', 'Opmeer'],
    Bollenstreek: ['Hillegom', 'Lisse', 'Teylingen', 'Noordwijk'],
    Westland: ['Westland'],
    Kempen: ['Bergeijk', 'Bladel', 'Eersel', 'Reusel-De Mierden', 'Oirschot', 'Veldhoven', 'Waalre', 'Valkenswaard', 'Heeze-Leende', 'Cranendonck'],
    'De Peel': ['Asten', 'Deurne', 'Gemert-Bakel', 'Helmond', 'Laarbeek', 'Someren'],
    'Zeeuws-Vlaanderen': ['Sluis', 'Terneuzen', 'Hulst'],
    'Zuid-Limburgs Heuvelland': ['Vaals', 'Gulpen-Wittem', 'Eijsden-Margraten', 'Valkenburg aan de Geul', 'Simpelveld', 'Voerendaal', 'Meerssen'],
  }
  const woods = {
    Veluwe: ['Apeldoorn', 'Barneveld', 'Ede', 'Epe', 'Ermelo', 'Harderwijk', 'Heerde', 'Nunspeet', 'Oldebroek', 'Putten', 'Renkum', 'Rheden', 'Rozendaal', 'Arnhem'],
    'Utrechtse Heuvelrug': ['Utrechtse Heuvelrug', 'Zeist', 'De Bilt', 'Soest', 'Rhenen'],
    'Sallandse Heuvelrug': ['Hellendoorn', 'Rijssen-Holten'],
    'Drents-Friese Wold': ['Westerveld', 'Ooststellingwerf'],
    'Loonse en Drunense Duinen': ['Loon op Zand', 'Heusden'],
  }
  for (const [name, ms] of Object.entries(isles)) extras.push({ kind: 'region', name, sub: 'Eiland', areas: gem(ms), soft: true })
  for (const [name, ms] of Object.entries(streken)) extras.push({ kind: 'region', name, sub: name.includes('Heuvelland') ? 'Heuvelland' : 'Streek', areas: gem(ms), soft: true })
  for (const [name, ms] of Object.entries(woods)) {
    const within = gem(ms)
    const areas = pdokWoods
      .filter((w) => {
        const ring = polys(w.geometry)[0]?.[0] ?? []
        const c = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
        return within.some((g) => inPoly(c, g))
      })
      .map((w) => w.geometry)
    extras.push({ kind: 'region', name, sub: 'Bos en heide', areas, soft: true })
  }
  for (const e of extras) if (!e.areas.length && !(e.lines ?? []).length) throw new Error('niets gevonden voor ' + e.name)
  const extraId = (prefix, e) => `${prefix}-${e.kind === 'river2' ? 'river' : e.kind}-${slug(e.name)}`
  /** An extra drawn into a view: rivers as lines plus areas for their wide stretches. */
  const drawExtra = (pv, e, prefix) => {
    const it = { id: extraId(prefix, e), kind: e.kind, name: e.name }
    if (e.sub) it.sub = e.sub
    if (e.kind === 'river2') {
      it.d = e.lines.map((g) => pv.line(g, 0.6)).join('')
      const f = e.areas.map((g) => pv.area(g, 0.4)).join('')
      if (f) it.f = f
    } else it.d = e.areas.map((g) => pv.area(g, e.under ? 1 : 0.5)).join('')
    if (e.under) it.under = true
    if (e.cut) it.cut = pv.area(e.cut, 1)
    if (e.soft) it.soft = true
    ringSmall(it)
    return it.d || it.f ? it : null
  }
  // Points along an extra, for finding the provinces it belongs to.
  const extraPts = (e) => [...(e.lines ?? []).flatMap((g) => lines(g).flat()), ...e.areas.flatMap((g) => polys(g).flatMap((p) => p[0]))]
  // All wide water that lies in the land (rivers, canals, harbours): the province shapes cover it,
  // so the map draws it on top. Lakes asked about are drawn by themselves; the seas lie outside.
  const asked = new Set(waters.flatMap(([, , src]) => (typeof src[0] === 'string' ? src : [])))
  const wetAreas = pdokWater
    .filter((w) => !asked.has(w.properties.name))
    .filter((w) => {
      const ring = polys(w.geometry)[0][0]
      const step = Math.max(1, Math.floor(ring.length / 30))
      let n = 0, hits = 0
      for (let i = 0; i < ring.length; i += step, n++) if (provinces.some((pf) => inPoly(ring[i], pf.geometry))) hits++
      return hits / n >= 0.3
    })
    .map((w) => w.geometry)
  const wetIn = (pv, box) => wetAreas
    .filter((g) => !box || polys(g)[0][0].some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]))
    .map((g) => pv.area(g, 0.5)).join('')

  const items = []
  const base = countries50.filter((c) => ['BEL', 'DEU', 'FRA', 'LUX'].includes(c.properties.ADM0_A3)).map((c) => v.area(c.geometry, 1.5))
  const land = provinces.map((f) => v.area(f.geometry, 0.6)).join('')
  for (const f of provinces) {
    const c = code[f.properties.statnaam]
    items.push({ id: 'nl-prov-' + c, kind: 'prov', name: display[f.properties.statnaam] ?? f.properties.statnaam, d: v.area(f.geometry, 0.6) })
  }
  for (const [c, [name, lon, lat]] of Object.entries(capitals)) items.push({ id: 'nl-cap-' + c, kind: 'cap', name, p: v.point([lon, lat]), ...townD(v, name, [lon, lat]), of: 'nl-prov-' + c })
  for (const [name, lon, lat, prov] of cities) items.push({ id: 'nl-city-' + name.toLowerCase().replace(/[^a-z]/g, ''), kind: 'city', name, p: v.point([lon, lat]), ...townD(v, name, [lon, lat]), in: 'nl-prov-' + prov })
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
  for (const e of extras) {
    const it = drawExtra(v, e, 'nl')
    if (it) items.push(it)
  }
  const extraKinds = [['river2', 'Kleinere rivieren'], ['water', 'Meren en zeeën'], ['region', 'Streken, bossen en eilanden']]
  write('nl', {
    id: 'nl', name: 'Nederland', w: v.w, h: v.h, base, land, wet: wetIn(v),
    // The Netherlands as a whole: rivers are drawn inside it only.
    clip: land,
    kinds: [['prov', 'Provincies'], ['cap', 'Hoofdsteden'], ['city', 'Steden'], ['river', 'Grote rivieren'], ...extraKinds],
    items,
  })

  // ---------------------------------------------------------------- each province on its own

  const middle = (g) => {
    // The middle of the largest ring, nudged onto the land when it falls in a bay.
    const ring = polys(g).map((p) => p[0]).sort((a, b) => b.length - a.length)[0]
    const c = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
    return inside(c, ring) ? c : ring[Math.floor(ring.length / 2)]
  }
  const provOf = (pt) => provinces.find((f) => inPoly(pt, f.geometry))
  // Towns from TOP250NL, largest first, for the towns of each province: the larger ones are areas
  // (a town can have several), the smaller ones points.
  const townPts = new Map()
  for (const t of [...pdokTownAreas, ...pdokTowns]) {
    const { name, inhabitants } = t.properties
    if (!(inhabitants > 0) || townPts.has(name)) continue
    townPts.set(name, { name: name === "'s-Gravenhage" ? 'Den Haag' : name, inhabitants, pt: t.geometry.type === 'Point' ? t.geometry.coordinates : middle(t.geometry) })
  }
  const towns = [...townPts.values()].sort((a, b) => b.inhabitants - a.inhabitants)
  const km = ([a, b], [c, d]) => Math.hypot((a - c) * 68, (b - d) * 111)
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
    items.push({ id: `${id}-city-${capName.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'city', name: capName, p: pv.point([capLon, capLat]), ...townD(pv, capName, [capLon, capLat]), capital: true })
    const placed = [[capLon, capLat]]
    for (const [name, lon, lat, prov] of cities) {
      if (prov !== c) continue
      items.push({ id: `${id}-city-${name.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'city', name, p: pv.point([lon, lat]), ...townD(pv, name, [lon, lat]) })
      placed.push([lon, lat])
    }
    // Then the largest other towns, up to ten besides the capital; none on top of another.
    for (const t of towns) {
      if (placed.length > 10) break
      if (!inPoly(t.pt, f.geometry) || placed.some((q) => km(q, t.pt) < 4)) continue
      if (items.some((i) => i.kind === 'city' && (i.name === t.name || t.name.startsWith(i.name + '-')))) continue
      // In TOP250NL this village carries the inhabitants of all of Zaanstad.
      if (t.name === 'Krommeniedijk') continue
      items.push({ id: `${id}-city-${slug(t.name)}`, kind: 'city', name: t.name, p: pv.point(t.pt), ...townD(pv, t.name, t.pt) })
      placed.push(t.pt)
    }
    const byR = {}
    for (const r of dutchRivers) {
      const nm = r.name
      // Only rivers that actually cross this province.
      if (nm && lines(r.geometry).some((l) => l.some((p) => inPoly(p, f.geometry)))) byR[nm] = (byR[nm] ?? '') + pv.line(r.geometry, 0.6)
    }
    for (const [nm, d] of Object.entries(byR)) if (d) items.push({ id: `${id}-river-${nm.toLowerCase().replace(/[^a-z]/g, '')}`, kind: 'river', name: nm, d })
    // Water, smaller rivers and landscapes in the province or along its edge (lakes and seas lie
    // outside the province's land, so its edge counts: within a few km).
    const cell = ([lon, lat]) => `${Math.floor(lon / 0.02)},${Math.floor(lat / 0.02)}`
    const edge = new Set()
    for (const p of polys(f.geometry).flatMap((x) => x[0])) {
      const [i, j] = cell(p).split(',').map(Number)
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) edge.add(`${i + a},${j + b}`)
    }
    const kindsHere = new Set()
    for (const e of extras) {
      const pts = extraPts(e)
      const step = Math.max(1, Math.floor(pts.length / 400))
      let hits = 0
      const n = Math.ceil(pts.length / step)
      if (e.kind === 'region') {
        // Regions lie mostly in the province itself.
        for (let i = 0; i < pts.length; i += step) if (inPoly(pts[i], f.geometry)) hits++
      } else for (let i = 0; i < pts.length; i += step) if (edge.has(cell(pts[i])) || inPoly(pts[i], f.geometry)) hits++
      // Rivers and water only need to touch it; seas, drawn coarsely, a bit more.
      const need = e.kind === 'region' ? n / 2 : e.under ? 8 : 3
      if (hits < need) continue
      const it = drawExtra(pv, e, id)
      if (it) {
        items.push(it)
        kindsHere.add(e.kind)
      }
    }
    // Around it: the other provinces and the neighbouring countries, pale.
    const base = [
      ...countries50.filter((x) => ['BEL', 'DEU', 'FRA', 'LUX'].includes(x.properties.ADM0_A3)).map((x) => pv.area(x.geometry, 1.5)),
      ...provinces.filter((x) => x !== f).map((x) => pv.area(x.geometry, 0.8)),
    ].filter(Boolean)
    const kinds = [['gem', 'Gemeenten'], ['city', 'Steden']]
    if (Object.keys(byR).length) kinds.push(['river', 'Grote rivieren'])
    for (const k of extraKinds) if (kindsHere.has(k[0])) kinds.push(k)
    const pbox = [Math.min(...lons) - padX, Math.min(...lats) - padY, Math.max(...lons) + padX, Math.max(...lats) + padY]
    write(id, { id, name: pname, w: pv.w, h: pv.h, base, clip: pv.area(f.geometry, 0.8), wet: wetIn(pv, pbox), kinds, items })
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
// [Natural Earth name, Dutch name, kind]
const seasEu = [
  ['North Atlantic Ocean', 'Atlantische Oceaan', 'Oceaan'], ['North Sea', 'Noordzee', 'Zee'], ['Baltic Sea', 'Oostzee', 'Zee'],
  ['Mediterranean Sea', 'Middellandse Zee', 'Zee'], ['Black Sea', 'Zwarte Zee', 'Zee'], ['Caspian Sea', 'Kaspische Zee', 'Zee'],
  ['Norwegian Sea', 'Noorse Zee', 'Zee'], ['Irish Sea', 'Ierse Zee', 'Zee'], ['English Channel', 'Het Kanaal', 'Zee'],
  ['Adriatic Sea', 'Adriatische Zee', 'Zee'], ['Tyrrhenian Sea', 'Tyrreense Zee', 'Zee'], ['Aegean Sea', 'Egeïsche Zee', 'Zee'],
  ['Ionian Sea', 'Ionische Zee', 'Zee'], ['White Sea', 'Witte Zee', 'Zee'], ['Sea of Azov', 'Zee van Azov', 'Zee'],
  ['Bay of Biscay', 'Golf van Biskaje', 'Golf'], ['Gulf of Bothnia', 'Botnische Golf', 'Golf'], ['Gulf of Finland', 'Finse Golf', 'Golf'],
  ['Skagerrak', 'Skagerrak', 'Zeestraat'], ['Kattegat', 'Kattegat', 'Zeestraat'], ['Strait of Gibraltar', 'Straat van Gibraltar', 'Zeestraat'],
  ['Bosporus', 'Bosporus', 'Zeestraat'], ['Dardanelles', 'Dardanellen', 'Zeestraat'],
]
const lakesEu = [
  ['Lake Ladoga', 'Ladogameer'], ['Lake Onega', 'Onegameer'], ['Vänern', 'Vänermeer'], ['Vättern', 'Vättermeer'], ['Lake Saimaa', 'Saimaameer'],
  ['Lake Peipus', 'Peipusmeer'], ['Lake Geneva', 'Meer van Genève'], ['Bodensee', 'Bodenmeer'], ['Lake Balaton', 'Balatonmeer'],
  ['Lago di Garda', 'Gardameer'], ['Lago di Como', 'Comomeer'], ['Vierwaldstättersee', 'Vierwoudstedenmeer'], ['Lough Neagh', 'Lough Neagh'],
  ['Loch Ness', 'Loch Ness'], ['IJsselmeer', 'IJsselmeer'], ['Lake Skadar', 'Meer van Shkodër'],
]
// Well-known cities per country, besides the capital: Natural Earth name, or [that, Dutch name].
const citiesEu = {
  DEU: ['Hamburg', ['Munich', 'München'], ['Cologne', 'Keulen'], 'Frankfurt', 'Stuttgart', 'Düsseldorf', 'Dresden', 'Leipzig'],
  FRA: ['Marseille', 'Lyon', 'Toulouse', 'Nice', 'Bordeaux', ['Lille', 'Rijsel'], ['Strasbourg', 'Straatsburg'], 'Nantes'],
  GBR: ['Birmingham', 'Manchester', 'Liverpool', 'Glasgow', 'Edinburgh', 'Cardiff', 'Belfast'],
  ITA: [['Milan', 'Milaan'], ['Naples', 'Napels'], ['Turin', 'Turijn'], 'Florence', ['Venice', 'Venetië'], 'Palermo', ['Genoa', 'Genua'], 'Bologna'],
  ESP: ['Barcelona', 'Valencia', ['Seville', 'Sevilla'], 'Bilbao', 'Málaga', 'Zaragoza'],
  PRT: ['Porto'], NLD: ['Rotterdam', 'Utrecht', 'Eindhoven'], BEL: ['Antwerpen', 'Gent', ['Liège', 'Luik']],
  CHE: ['Zürich', ['Geneva', 'Genève'], 'Basel'], AUT: ['Salzburg', 'Innsbruck', 'Graz'],
  POL: [['Kraków', 'Krakau'], 'Gdańsk', 'Wrocław', 'Łódź', 'Poznań'], CZE: ['Brno'], SWE: ['Göteborg', 'Malmö'], NOR: ['Bergen'],
  DNK: ['Aarhus'], GRC: ['Thessaloniki'], TUR: [['Istanbul', 'Istanbul'], 'İzmir'], RUS: [['St. Petersburg', 'Sint-Petersburg']],
  UKR: ['Odessa', ['Kharkiv', 'Charkiv'], 'Lviv'], IRL: ['Cork'], HRV: ['Split'],
}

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
    // Seas, drawn under the land; lakes, drawn on it.
    for (const [en, nm, sub] of seasEu) {
      const d = marine.filter((f) => f.properties.name === en).map((f) => v.area(f.geometry, 1.5)).join('')
      if (!d) throw new Error('zee ' + en)
      items.push({ id: `${id}-water-${slug(nm)}`, kind: 'water', name: nm, sub, d, under: true })
    }
    for (const [en, nm] of lakesEu) {
      const d = lakes.filter((f) => f.properties.name === en).map((f) => v.area(f.geometry, 0.6)).join('')
      if (!d) throw new Error('meer ' + en)
      items.push(ringSmall({ id: `${id}-water-${slug(nm)}`, kind: 'water', name: nm, sub: 'Meer', d }))
    }
    // Well-known cities besides the capitals, in the country they lie in.
    for (const [a3, names] of Object.entries(citiesEu)) {
      const country = items.find((i) => i.id === `${id}-country-${a3}`)
      if (!country) throw new Error('land ' + a3)
      for (const n of names) {
        const [en, nl] = Array.isArray(n) ? n : [n, n]
        const p = places10.filter((x) => x.properties.ADM0_A3 === a3 && (x.properties.NAME === en || x.properties.NAMEASCII === en)).sort((a, b) => b.properties.POP_MAX - a.properties.POP_MAX)[0]
        if (!p) throw new Error('stad ' + en)
        items.push({ id: `${id}-city-${slug(nl)}`, kind: 'city', name: nl, p: v.point(p.geometry.coordinates), in: country.id })
      }
    }
    kinds.push(['city', 'Steden'], ['river', 'Rivieren'], ['water', 'Zeeën en meren'], ['region', 'Gebergten en wouden'])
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
