/**
 * Geschiedenis: Dutch history in the ten tijdvakken of Dutch schools, with the Canon van Nederland
 * as its backbone. The events and people come from public/geschiedenis/items.json (made by
 * scripts/build-geschiedenis.mjs); progress is kept by the server like topography progress, under
 * item ids that start with "ge-".
 */
import { topoApi, type PlaceProgress } from './topo'

export interface HistItem {
  id: string
  /** The tijdvak, 1 to 10. */
  tv: number
  name: string
  /** The date as shown: "1568 – 1648", "ca. 3400 v.Chr.". */
  sub: string
  /** The year it began (a person: was born, or is known for); before Christ negative. */
  year: number
  end?: number
  /** The year is only roughly known. */
  circa?: boolean
  /** A short sentence for order questions, true in `year`: "De VOC wordt opgericht". */
  order: string
  /** "In welk jaar …?", whose answer is `year`; only for years worth learning. */
  yq?: string
  people: string[]
  /** A person rather than an event. */
  person: boolean
  text: string
  words: string[]
  qs: [string, string, string, string, string][]
  img?: string
  credit?: { by: string; licence: string; source: string }
}

export interface Tijdvak {
  n: number
  name: string
  from: number
  to: number
  label: string
  color: string
}

const now = new Date().getFullYear()
export const tijdvakken: Tijdvak[] = [
  { n: 1, name: 'Jagers en boeren', from: -12000, to: -3000, label: 'tot 3000 v.Chr.', color: '#8D6E4F' },
  { n: 2, name: 'Grieken en Romeinen', from: -3000, to: 500, label: '3000 v.Chr. – 500', color: '#B07A2A' },
  { n: 3, name: 'Monniken en ridders', from: 500, to: 1000, label: '500 – 1000', color: '#9C5B3B' },
  { n: 4, name: 'Steden en staten', from: 1000, to: 1500, label: '1000 – 1500', color: '#B5462F' },
  { n: 5, name: 'Ontdekkers en hervormers', from: 1500, to: 1600, label: '1500 – 1600', color: '#C2620A' },
  { n: 6, name: 'Regenten en vorsten', from: 1600, to: 1700, label: '1600 – 1700', color: '#2F7A5C' },
  { n: 7, name: 'Pruiken en revoluties', from: 1700, to: 1800, label: '1700 – 1800', color: '#4F55B8' },
  { n: 8, name: 'Burgers en stoommachines', from: 1800, to: 1900, label: '1800 – 1900', color: '#3F6496' },
  { n: 9, name: 'Wereldoorlogen', from: 1900, to: 1950, label: '1900 – 1950', color: '#5B6472' },
  { n: 10, name: 'Televisie en computer', from: 1950, to: now, label: '1950 – nu', color: '#0B7C93' },
]
export const tijdvak = (n: number) => tijdvakken[Math.min(Math.max(n, 1), 10) - 1]

/** Where a year sits on the timeline, 0 to 1: each tijdvak gets a tenth, whatever its length. */
export function position(year: number, tv?: number) {
  const t = tv ? tijdvak(tv) : (tijdvakken.find((x) => year < x.to) ?? tijdvakken[9])
  const frac = Math.min(Math.max((year - t.from) / (t.to - t.from), 0), 1)
  return (t.n - 1 + frac) / 10
}

/** A year as written in Dutch: 1568, 50 v.Chr., 250.000 v.Chr. */
export const yearText = (y: number) => {
  const n = Math.abs(y) >= 10000 ? Math.abs(y).toLocaleString('nl-NL') : `${Math.abs(y)}`
  return y < 0 ? `${n} v.Chr.` : n
}

let cache: Promise<HistItem[]> | null = null
export function loadItems(): Promise<HistItem[]> {
  cache ??= fetch('./geschiedenis/items.json').then((r) => {
    if (!r.ok) throw new Error('geschiedenis niet gevonden')
    return r.json() as Promise<HistItem[]>
  })
  return cache
}

export const geschiedenisApi = {
  progress: (): Promise<PlaceProgress[]> => topoApi.progress('ge'),
  answer: topoApi.answer,
}

/** A multiple-choice question, or "put these in order". */
export type HistQuestion =
  | {
      kind: 'choice'
      item: HistItem
      prompt: string
      options: string[]
      answer: string
      /** What the picture shows is the question ("Wie is dit?"). */
      picture: boolean
      /** The tijdvak is the question: don't light it up as a hint. */
      hideTijdvak: boolean
    }
  | {
      kind: 'order'
      item: HistItem
      prompt: string
      /** The four events as shown at first, shuffled. */
      cards: HistItem[]
    }

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Three wrong years near the right one: years of other events where they fit, else round steps. */
function wrongYears(items: HistItem[], item: HistItem): number[] {
  const y = item.year
  const span = Math.max(20, Math.min(150, Math.abs(y - tijdvak(item.tv).from) + 30))
  const near = shuffle([...new Set(items.filter((i) => !i.circa && Math.abs(i.year - y) >= 3 && Math.abs(i.year - y) <= span).map((i) => i.year))])
  const out: number[] = []
  for (const n of near) if (out.length < 3 && out.every((o) => Math.abs(o - n) >= 3)) out.push(n)
  const steps = shuffle([-30, -17, -12, -8, 6, 11, 19, 27, 40])
  for (const s of steps) {
    const n = y + s
    if (out.length < 3 && n !== y && out.every((o) => Math.abs(o - n) >= 3) && n <= now) out.push(n)
  }
  return out.slice(0, 3)
}

const tvText = (n: number) => `${n} · ${tijdvak(n).name}`

/** Four events, the item and three seen ones, far enough apart in time to tell. */
function orderCards(items: HistItem[], item: HistItem, seen: Set<string>, tv: number | null): HistItem[] | null {
  const gap = (a: HistItem, b: HistItem) => Math.abs(a.year - b.year)
  const pool = shuffle(items.filter((i) => i.id !== item.id && seen.has(i.id) && (!tv || i.tv === tv)))
  const minGap = tv ? 2 : 10
  const pick: HistItem[] = [item]
  for (const p of pool) {
    if (pick.length === 4) break
    if (pick.every((q) => gap(p, q) >= minGap)) pick.push(p)
  }
  return pick.length === 4 ? shuffle(pick) : null
}

/**
 * All questions an item has: "Wie is dit?" on a portrait, its year, its own questions, its tijdvak,
 * and putting it in order with events you have already seen.
 */
export function questionsOf(items: HistItem[], item: HistItem, seen: Set<string>, tv: number | null): HistQuestion[] {
  const out: HistQuestion[] = []
  const choice = (prompt: string, answer: string, wrong: string[], picture = false): HistQuestion => ({
    kind: 'choice',
    item,
    prompt,
    options: shuffle([answer, ...wrong]),
    answer,
    picture,
    hideTijdvak: false,
  })
  if (item.person && item.img) {
    const peers = items.filter((i) => i.person && i.img && i.id !== item.id)
    if (peers.length >= 3) {
      // People from about the same time first: harder to guess from the clothes.
      const wrong = [...peers].sort((a, b) => Math.abs(a.year - item.year) - Math.abs(b.year - item.year)).slice(0, 6)
      out.push(choice('Wie is dit?', item.name, shuffle(wrong).slice(0, 3).map((p) => p.name), true))
    }
  }
  if (item.yq && !item.circa) {
    const years = [item.year, ...wrongYears(items, item)].sort((a, b) => a - b)
    out.push({ kind: 'choice', item, prompt: item.yq, options: years.map(yearText), answer: yearText(item.year), picture: false, hideTijdvak: false })
  }
  for (const [prompt, answer, ...wrong] of item.qs) out.push(choice(prompt, answer, wrong))
  const others = shuffle([-2, -1, 1, 2].map((d) => item.tv + d).filter((n) => n >= 1 && n <= 10)).slice(0, 3)
  while (others.length < 3) {
    const n = 1 + Math.floor(Math.random() * 10)
    if (n !== item.tv && !others.includes(n)) others.push(n)
  }
  const tvPrompt = item.person ? `In welk tijdvak leefde ${item.name}?` : `In welk tijdvak hoort: ${item.order}?`
  out.push({ kind: 'choice', item, prompt: tvPrompt, options: [item.tv, ...others].sort((a, b) => a - b).map(tvText), answer: tvText(item.tv), picture: false, hideTijdvak: true })
  const cards = orderCards(items, item, seen, tv)
  if (cards) out.push({ kind: 'order', item, prompt: 'Zet in de goede volgorde', cards })
  return out
}

/** The question for this time: the questions of an item take turns. */
export function makeQuestion(items: HistItem[], item: HistItem, times: number, seen: Set<string>, tv: number | null): HistQuestion {
  const qs = questionsOf(items, item, seen, tv)
  return qs[times % qs.length]
}

/**
 * The next item to practise: what is due first (oldest first), then new items in the order of
 * time. Never the same item twice in a row. In the mixed mode new items come from the tijdvak
 * you have started least.
 */
export function nextItem(items: HistItem[], progress: Map<string, PlaceProgress>, tv: number | null, last: string | null) {
  const t = Date.now()
  const pool = items.filter((i) => (tv ? i.tv === tv : true) && i.id !== last)
  const due = pool.filter((i) => progress.has(i.id) && progress.get(i.id)!.due <= t).sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)
  if (due.length) return due[0]
  const fresh = pool.filter((i) => !progress.has(i.id))
  if (fresh.length) {
    if (tv) return fresh[0]
    const started = new Map<number, number>()
    for (const i of items) if (progress.has(i.id)) started.set(i.tv, (started.get(i.tv) ?? 0) + 1)
    return [...fresh].sort((a, b) => (started.get(a.tv) ?? 0) - (started.get(b.tv) ?? 0) || a.year - b.year)[0]
  }
  return pool.filter((i) => progress.has(i.id)).sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)[0] ?? null
}
