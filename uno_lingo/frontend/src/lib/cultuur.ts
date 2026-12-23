/**
 * Cultuur: Dutch holidays, food, art, buildings, the royal family, politics, customs, sayings,
 * sport, books and music.
 * The items come from public/cultuur/items.json (made by scripts/build-cultuur.mjs); progress is
 * kept by the server like topography progress, under item ids that start with "cu-".
 */
import { topoApi, type PlaceProgress } from './topo'

export type TopicId = 'feest' | 'eten' | 'kunst' | 'gebouw' | 'koning' | 'politiek' | 'gewoonte' | 'spreekwoord' | 'sport' | 'boek'

export interface CultureItem {
  id: string
  topic: TopicId
  name: string
  /** A short line under the name: a date, a maker, a place. */
  sub: string
  /** For holidays: the month, for the calendar in the Gids. */
  month?: number
  text: string
  /** Words that go with the item, with their article ("de koning"); they link to the dictionary. */
  words: string[]
  /** Questions: [question, right answer, three wrong answers]. */
  qs: [string, string, string, string, string][]
  /** Which picture question the item gets: "eten", "plek", "schilderij", "persoon" or "none". */
  pk: string
  img?: string
  credit?: { by: string; licence: string; source: string }
  /** For a saying (name is the saying, sub what it means). */
  saying?: Saying
}

export interface Saying {
  /** Sayings in the same group mean nearly the same; they are not wrong options for each other. */
  group?: string
  /** Three wrong meanings. */
  wrong: string[]
  /** The word left out in "Maak het af", and three wrong words for it. */
  blank: string
  blankWrong: string[]
  /** What it says word for word, and a sentence that uses it. */
  literal: string
  example: string
}

export const topics: { id: TopicId; name: string; color: string; tint: string; icon: string }[] = [
  { id: 'feest', name: 'Feestdagen', color: '#B26A00', tint: '#FFF3D6', icon: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4' },
  { id: 'eten', name: 'Eten en drinken', color: '#C23B3B', tint: '#FFE5E5', icon: 'M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2' },
  { id: 'kunst', name: 'Kunst', color: '#5B3FD9', tint: '#EFEAFF', icon: 'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6' },
  { id: 'gebouw', name: 'Gebouwen en plekken', color: '#14857A', tint: '#E3F7F4', icon: 'M12 10L6 4M12 10l6-6M12 10l-6 6M12 10l6 6M10 21l1.2-8h1.6L14 21z' },
  { id: 'koning', name: 'Koningshuis', color: '#B5530C', tint: '#FFEBD6', icon: 'M3 19h18M4 16L3 7l5 4 4-6 4 6 5-4-1 9z' },
  { id: 'politiek', name: 'Politiek', color: '#3E4C63', tint: '#E7EBF1', icon: 'M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2 10l10-6 10 6z' },
  { id: 'gewoonte', name: 'Gewoontes', color: '#2D5299', tint: '#E3EBF8', icon: 'M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM20 9a2 2 0 0 1 2 2v9l-3-2h-6' },
  { id: 'spreekwoord', name: 'Spreekwoorden', color: '#0E7490', tint: '#E0F2F7', icon: 'M5 7h5v5c0 3-2 5-5 6M14 7h5v5c0 3-2 5-5 6' },
  { id: 'sport', name: 'Sport', color: '#17804C', tint: '#E1F5EA', icon: 'M12 10a5 5 0 1 0 0.01 0M8 3l4 7 4-7' },
  { id: 'boek', name: 'Boeken en muziek', color: '#9B3566', tint: '#F8E3EE', icon: 'M4 19a2 2 0 0 1 2-2h13V3H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13v-4' },
]
export const topicOf = (id: string) => topics.find((t) => t.id === id) ?? topics[0]

export const months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

let cache: Promise<CultureItem[]> | null = null
export function loadItems(): Promise<CultureItem[]> {
  cache ??= fetch('./cultuur/items.json').then((r) => {
    if (!r.ok) throw new Error('cultuur niet gevonden')
    return r.json() as Promise<CultureItem[]>
  })
  return cache
}

export const cultuurApi = {
  progress: (): Promise<PlaceProgress[]> => topoApi.progress('cu'),
  answer: topoApi.answer,
}

/** The word without its article or "zich", as it is in the dictionary. */
export const lemmaOf = (word: string) => word.replace(/^(de|het|zich) /, '')

/** The text in pieces, with the item's words marked where they first occur, for links. */
export function linkWords(text: string, words: string[]): { s: string; lemma?: string }[] {
  const marks: { at: number; len: number; lemma: string }[] = []
  for (const w of words) {
    const lemma = lemmaOf(w)
    const m = new RegExp(`(^|[^\\p{L}])(${lemma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}])`, 'iu').exec(text)
    if (!m) continue
    const at = m.index + m[1].length
    if (marks.some((x) => at < x.at + x.len && x.at < at + lemma.length)) continue
    marks.push({ at, len: lemma.length, lemma })
  }
  marks.sort((a, b) => a.at - b.at)
  const out: { s: string; lemma?: string }[] = []
  let i = 0
  for (const m of marks) {
    if (m.at > i) out.push({ s: text.slice(i, m.at) })
    out.push({ s: text.slice(m.at, m.at + m.len), lemma: m.lemma })
    i = m.at + m.len
  }
  if (i < text.length) out.push({ s: text.slice(i) })
  return out
}

export interface CultureQuestion {
  item: CultureItem
  prompt: string
  options: string[]
  answer: string
  /** A picture question: the picture is what is asked about. */
  picture: boolean
  /**
   * For a saying, what stands in the card above the question: the saying ("Wat betekent dit?"),
   * the saying with a gap ("Maak het af", with the meaning as hint) or the meaning ("Welk
   * spreekwoord past hierbij?").
   */
  card?: { text: string; gap?: boolean; hint?: string; speak?: boolean }
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const picturePrompt: Record<string, string> = {
  eten: 'Wat is dit?',
  plek: 'Wat zie je hier?',
  schilderij: 'Welk schilderij is dit?',
  persoon: 'Wie is dit?',
}

/** All questions an item has: first "what is this?" on its picture, then its own questions. */
export function questionsOf(items: CultureItem[], item: CultureItem): CultureQuestion[] {
  if (item.saying) return sayingQuestions(items, item, item.saying)
  const out: CultureQuestion[] = []
  const peers = items.filter((i) => i.pk === item.pk && i.id !== item.id && i.img)
  if (item.img && picturePrompt[item.pk] && peers.length >= 3) {
    // Others from the same topic first: people with people from the royal family, say.
    const near = shuffle(peers.filter((p) => p.topic === item.topic))
    const far = shuffle(peers.filter((p) => p.topic !== item.topic))
    const wrong = [...near, ...far].slice(0, 3).map((p) => p.name)
    out.push({ item, prompt: picturePrompt[item.pk], options: shuffle([item.name, ...wrong]), answer: item.name, picture: true })
  }
  for (const [prompt, answer, ...wrong] of item.qs) out.push({ item, prompt, options: shuffle([answer, ...wrong]), answer, picture: false })
  return out
}

/** The gap in a saying: the left-out word as a line of underscores, as long as the word. */
export const GAP = '＿＿＿'
const gapped = (n: string, word: string) => n.replace(new RegExp(`(^|[^\\p{L}])${word}(?![\\p{L}])`, 'u'), `$1${GAP}`)

/** A saying's questions, in turn: what it means, filling in the gap, which saying fits a meaning. */
function sayingQuestions(items: CultureItem[], item: CultureItem, s: Saying): CultureQuestion[] {
  const others = shuffle(items.filter((i) => i.saying && i.id !== item.id && i.sub !== item.sub && (!s.group || i.saying.group !== s.group)))
    .slice(0, 3)
    .map((i) => i.name)
  return [
    { item, prompt: 'Wat betekent dit?', options: shuffle([item.sub, ...s.wrong]), answer: item.sub, picture: false, card: { text: item.name, speak: true } },
    { item, prompt: 'Maak het spreekwoord af', options: shuffle([s.blank, ...s.blankWrong]), answer: s.blank, picture: false, card: { text: gapped(item.name, s.blank), gap: true, hint: item.sub } },
    { item, prompt: 'Welk spreekwoord past hierbij?', options: shuffle([item.name, ...others]), answer: item.name, picture: false, card: { text: item.sub } },
  ]
}

/** The question for this time: the questions of an item take turns. */
export function makeQuestion(items: CultureItem[], item: CultureItem, seen: number): CultureQuestion {
  const qs = questionsOf(items, item)
  return qs[seen % qs.length]
}

/**
 * The next item to practise: what is due first (oldest first), then new items in the order of
 * the topic files. Never the same item twice in a row.
 */
export function nextItem(items: CultureItem[], progress: Map<string, PlaceProgress>, topic: string | null, last: string | null) {
  const now = Date.now()
  const pool = items.filter((i) => (topic ? i.topic === topic : true) && i.id !== last)
  const due = pool.filter((i) => progress.has(i.id) && progress.get(i.id)!.due <= now).sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)
  if (due.length) return due[0]
  // New items: from all topics in turn, so a mixed round is mixed.
  const fresh = pool.filter((i) => !progress.has(i.id))
  if (fresh.length) {
    if (topic) return fresh[0]
    const started = new Map<string, number>()
    for (const i of items) if (progress.has(i.id)) started.set(i.topic, (started.get(i.topic) ?? 0) + 1)
    return [...fresh].sort((a, b) => (started.get(a.topic) ?? 0) - (started.get(b.topic) ?? 0))[0]
  }
  return pool.filter((i) => progress.has(i.id)).sort((a, b) => progress.get(a.id)!.due - progress.get(b.id)!.due)[0] ?? null
}
