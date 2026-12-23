/**
 * Topography: the map files (public/topo/<area>.json, made by scripts/build-topo.mjs), progress
 * from the server, and the questions, which are made here from the map.
 */
import { get, post } from './api'

export type Kind = 'prov' | 'country' | 'gem' | 'cap' | 'city' | 'river' | 'river2' | 'water' | 'region'

export interface Place {
  id: string
  kind: Kind
  name: string
  /** SVG path for areas (provinces, countries, regions) and lines (rivers). */
  d?: string
  /** A point for cities and capitals, and for countries too small to tap. */
  p?: [number, number]
  /** Too small to find by tapping. */
  small?: boolean
  /** For a capital: the province or country it is the capital of. */
  of?: string
  /** For a city: the province it lies in. */
  in?: string
  /** What kind of region or water it is: "Gebergte", "Eiland", "Streek", "Meer", "Zee"… */
  sub?: string
  /** For a smaller river: its wide stretches, drawn filled. */
  f?: string
  /** Seas: drawn under the land, so the coast shows. */
  under?: boolean
  /** Regions made of several parts (municipalities, woods): drawn without outlines. */
  soft?: boolean
  /** For a sea drawn under the land: the part of the map it may light up in, when it reaches inland. */
  cut?: string
}

export interface Area {
  id: string
  name: string
  w: number
  h: number
  /** Land around the area that is not asked: neighbouring countries. */
  base: string[]
  /** The outline rivers are drawn inside (the Netherlands). */
  clip?: string
  /** Wide water inside the land (rivers, canals, harbours), drawn over it. */
  wet?: string
  kinds: [Kind, string][]
  items: Place[]
}

export interface PlaceProgress {
  itemId: string
  reps: number
  due: number
  mastered: boolean
  seen: number
}

/** The areas, in the order of the row on the home screen. */
export const areas: { id: string; name: string; sub: string }[] = [
  { id: 'nl', name: 'Nederland', sub: 'Provincies, steden, water en streken' },
  { id: 'eu', name: 'Europa', sub: 'Landen, steden, zeeën en gebergten' },
  { id: 'world', name: 'Wereld', sub: 'Alle landen en hoofdsteden' },
  { id: 'af', name: 'Afrika', sub: 'Landen en hoofdsteden' },
  { id: 'as', name: 'Azië', sub: 'Landen en hoofdsteden' },
  { id: 'na', name: 'Noord-Amerika', sub: 'Landen en hoofdsteden' },
  { id: 'sa', name: 'Zuid-Amerika', sub: 'Landen en hoofdsteden' },
  { id: 'oc', name: 'Oceanië', sub: 'Landen en hoofdsteden' },
]

/** Each province as an area of its own: its municipalities, towns and rivers. */
export const provinceAreas: { id: string; name: string }[] = [
  ['GR', 'Groningen'], ['FR', 'Friesland'], ['DR', 'Drenthe'], ['OV', 'Overijssel'], ['FL', 'Flevoland'], ['GE', 'Gelderland'],
  ['UT', 'Utrecht'], ['NH', 'Noord-Holland'], ['ZH', 'Zuid-Holland'], ['ZE', 'Zeeland'], ['NB', 'Noord-Brabant'], ['LI', 'Limburg'],
].map(([c, name]) => ({ id: 'p' + c, name }))

export const areaName = (id: string) => [...areas, ...provinceAreas].find((a) => a.id === id)?.name ?? id
export const isProvince = (id: string) => provinceAreas.some((a) => a.id === id)

/** Colour, tint and icon per kind of place; the topography counterpart of the word types. */
export const kindInfo: Record<Kind, { label: string; one: string; color: string; tint: string; icon: string }> = {
  prov: { label: 'Provincies', one: 'provincie', color: '#7C5CFF', tint: '#EFEAFF', icon: 'M14 8l14-4 14 8 6 14-6 16-18 8-12-10-2-16z' },
  country: { label: 'Landen', one: 'land', color: '#7C5CFF', tint: '#EFEAFF', icon: 'M14 8l14-4 14 8 6 14-6 16-18 8-12-10-2-16z' },
  gem: { label: 'Gemeenten', one: 'gemeente', color: '#7C5CFF', tint: '#EFEAFF', icon: 'M10 10h16v10h18v24H10z' },
  cap: { label: 'Hoofdsteden', one: 'hoofdstad', color: '#F4A73B', tint: '#FFF3D6', icon: 'M27 6l6 13 14 2-10 10 3 15-13-7-13 7 3-15L7 21l14-2z' },
  city: { label: 'Steden', one: 'stad', color: '#2EC4B6', tint: '#E3F7F4', icon: 'M27 9a18 18 0 1 0 0.01 0zM27 18a9 9 0 1 1-0.01 0z' },
  river: { label: 'Rivieren', one: 'rivier', color: '#3A86FF', tint: '#E4EEFF', icon: 'M4 18c8-8 15 8 23 0s15 8 23 0M4 30c8-8 15 8 23 0s15 8 23 0M4 42c8-8 15 8 23 0s15 8 23 0' },
  river2: { label: 'Kleinere rivieren', one: 'rivier', color: '#5FA8E8', tint: '#E8F2FC', icon: 'M4 22c8-6 15 6 23 0s15 6 23 0M4 36c8-6 15 6 23 0s15 6 23 0' },
  water: { label: 'Meren en zeeën', one: 'water', color: '#2F6FD0', tint: '#E1ECFA', icon: 'M6 27c0-10 10-17 21-17s21 7 21 17-10 17-21 17S6 37 6 27z' },
  region: { label: 'Gebieden', one: 'gebied', color: '#3FA372', tint: '#E3F5EA', icon: 'M2 46l16-28 10 14 8-10 16 24z' },
}

const cache = new Map<string, Promise<Area>>()

export function loadArea(id: string): Promise<Area> {
  if (!cache.has(id)) {
    cache.set(
      id,
      fetch(`./topo/${encodeURIComponent(id)}.json`).then((r) => {
        if (!r.ok) throw new Error('kaart niet gevonden')
        return r.json() as Promise<Area>
      }),
    )
  }
  return cache.get(id)!
}

/** How a question ended: right, wrong, answer shown, marked as known, or put off for later. */
export type Outcome = 'correct' | 'wrong' | 'shown' | 'known' | 'later'

export const topoApi = {
  progress: (area: string) => get<PlaceProgress[]>(`api/topo/progress/${encodeURIComponent(area)}`),
  answer: (itemId: string, outcome: Outcome) => post<PlaceProgress>('api/topo/answer', { itemId, outcome }),
}

/** The kind whose places colour the map: provinces in the Netherlands, countries elsewhere. */
export const mainKind = (a: Area): Kind => (a.items.some((i) => i.kind === 'prov') ? 'prov' : a.items.some((i) => i.kind === 'gem') ? 'gem' : 'country')

const boxes = new WeakMap<Place, [number, number, number, number]>()
/** The box [x0, y0, x1, y1] around a place's outline (or its point), on the map. */
export function bounds(p: Place): [number, number, number, number] {
  const known = boxes.get(p)
  if (known) return known
  const nums = (p.d ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [...(p.p ?? [0, 0])]
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i + 1 < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i])
    y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1])
  }
  const b: [number, number, number, number] = [x0, y0, x1, y1]
  boxes.set(p, b)
  return b
}

/** Rough middle of a place, for picking nearby places as wrong options. */
export function centre(p: Place): [number, number] {
  if (p.p) return p.p
  const [x0, y0, x1, y1] = bounds(p)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

export type QuestionType = 'name' | 'locate' | 'capital' | 'city' | 'river' | 'water' | 'region'

export interface Question {
  type: QuestionType
  place: Place
  /** The place drawn highlighted on the map (for a capital: its country). */
  show: Place
  prompt: string
  hint?: string
  options: string[]
  answer: string
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Three wrong options of the same kind, mostly from nearby so the map has to be read. */
function others(area: Area, place: Place) {
  const [x, y] = centre(place)
  const same = area.items.filter((i) => i.kind === place.kind && i.name !== place.name)
  const byDistance = (xs: Place[]) =>
    xs
      .map((i) => ({ i, d: Math.hypot(centre(i)[0] - x, centre(i)[1] - y) }))
      .sort((a, b) => a.d - b.d)
      .map((o) => o.i.name)
  // Seas with seas and islands with islands, so the question does not give the answer away;
  // others of the kind only when there are too few.
  const alike = byDistance(same.filter((i) => i.sub === place.sub))
  const near = alike.length >= 3 ? alike.slice(0, 7) : [...alike, ...byDistance(same.filter((i) => i.sub !== place.sub))].slice(0, Math.max(3, alike.length))
  return shuffle([...new Set(near)]).slice(0, 3)
}

export const byId = (area: Area, id?: string) => area.items.find((i) => i.id === id)

// Meer, water, eiland and gebergte are het-words (welk); zee, golf, zeestraat, oceaan and streek take welke.
const waterPrompt: Record<string, string> = {
  Meer: 'Welk meer is dit?', Zee: 'Welke zee is dit?', Zeearm: 'Welk water is dit?', Golf: 'Welke golf is dit?',
  Zeestraat: 'Welke zeestraat is dit?', Oceaan: 'Welke oceaan is dit?',
}
const regionPrompt: Record<string, string> = {
  Gebergte: 'Welk gebergte is dit?', Eiland: 'Welk eiland is dit?', Streek: 'Welke streek is dit?',
}

export function makeQuestion(area: Area, place: Place, reps: number): Question {
  const opts = (answer: string) => shuffle([answer, ...others(area, place)])
  switch (place.kind) {
    case 'cap': {
      const of = byId(area, place.of)!
      return { type: 'capital', place, show: of, prompt: `Wat is de hoofdstad van ${of.name}?`, options: opts(place.name), answer: place.name }
    }
    case 'city': {
      const prov = byId(area, place.in)
      return { type: 'city', place, show: place, prompt: 'Welke stad is dit?', hint: prov ? `Deze stad ligt in ${prov.name}.` : undefined, options: opts(place.name), answer: place.name }
    }
    case 'river':
    case 'river2':
      return { type: 'river', place, show: place, prompt: 'Welke rivier is dit?', options: opts(place.name), answer: place.name }
    case 'water':
      return { type: 'water', place, show: place, prompt: waterPrompt[place.sub ?? ''] ?? 'Welk water is dit?', options: opts(place.name), answer: place.name }
    case 'region':
      return { type: 'region', place, show: place, prompt: regionPrompt[place.sub ?? ''] ?? 'Welk gebied is dit?', options: opts(place.name), answer: place.name }
    default: {
      const one = kindInfo[place.kind].one
      // First recognise it, then find it yourself; tiny countries are only recognised.
      if (reps % 2 === 1 && !place.small) return { type: 'locate', place, show: place, prompt: `Waar ligt ${place.name}?`, hint: 'Tik op de kaart.', options: [], answer: place.name }
      // Land is a het-word: welk land; provincie and gemeente take welke.
      return { type: 'name', place, show: place, prompt: `${place.kind === 'country' ? 'Welk' : 'Welke'} ${one} is dit?`, options: opts(place.name), answer: place.name }
    }
  }
}

/**
 * The next place to practise: what is due first (oldest first), then new places in the order of
 * the map file, which lists the main ones first. Never the same place twice in a row.
 */
export function nextPlace(area: Area, progress: Map<string, PlaceProgress>, kind: Kind | null, last: string | null) {
  const now = Date.now()
  const pool = area.items.filter((i) => (kind ? i.kind === kind : true) && i.id !== last)
  const due = pool
    .filter((i) => progress.has(i.id) && progress.get(i.id)!.due <= now)
    .sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)
  if (due.length) return due[0]
  // New places: the area's main kind first (provinces before their capitals).
  const order: Kind[] = ['prov', 'country', 'gem', 'cap', 'river', 'city', 'water', 'river2', 'region']
  const fresh = pool.filter((i) => !progress.has(i.id)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  if (fresh.length) return fresh[0]
  // Everything seen and nothing due: the one due soonest.
  return pool.filter((i) => progress.has(i.id)).sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)[0] ?? null
}
