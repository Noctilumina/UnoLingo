/** Client for the F# API. URLs stay relative so the app works under HA Ingress. */
import type { WordType } from './wordTypes'
import { lang } from './course.svelte'

export interface User {
  id: string
  name: string
  displayName: string
  /** Sees the developer tools: running locally, or named in the add-on's developers option. */
  developer?: boolean
}

export type Status = 'new' | 'busy' | 'learned'

export interface Overview {
  started: boolean
  learnedWords: number
  /** Words started but not learned yet. */
  learningWords: number
  totalWords: number
  types: { type: WordType; learned: number; learning: number; total: number }[]
}

export interface EntryRow {
  id: string
  lemma: string
  display: string
  type: WordType
  english: string
  forms: string
  status: Status
  learnedItems: number
  totalItems: number
  remaining: string
}

export interface WordPage {
  total: number
  counts: { learned: number; busy: number; new: number }
  rows: EntryRow[]
}

export interface ItemInfo {
  id: string
  kind: 'meaning' | 'article' | 'plural' | 'form' | 'tense'
  group: string | null
  person: string | null
  value: string
  prompt: string | null
  repsDone: number
  repsTotal: number
  learned: boolean
}

export interface EntryDetail {
  row: EntryRow
  known: boolean
  article: string | null
  /** A second correct article (regional): de raam next to het raam. */
  altArticle: string | null
  /** For a functiewoord: voornaamwoord, voorzetsel, voegwoord, telwoord, tussenwerpsel. */
  wordClass: string | null
  /** Put first in line for the next new word ("Als volgende leren"). */
  queued: boolean
  plural: string | null
  pronunciation: string | null
  etymology: string | null
  synonyms: string[]
  antonyms: string[]
  related: string[]
  meanings: { english: string; exampleNl: string; exampleEn: string; region: string }[]
  /** Every form of the word, for the conjugation table. */
  forms: { key: string; group: string; person: string; value: string }[]
  items: ItemInfo[]
}

export interface LemmaPage {
  lemma: string
  pronunciation: string | null
  etymology: string | null
  officialUrl: string
  /** Commons recordings of the word and its forms, by lowercase word. */
  audio: Record<string, string>
  entries: EntryDetail[]
}

export interface LemmaRow {
  lemma: string
  type: WordType
  english: string
  meanings: number
}

export interface Settings {
  repsWw: number
  repsZn: number
  repsBn: number
  repsBw: number
  repsFw: number
  bothDirections: boolean
  skipArticles: boolean
  speaking: boolean
  /** Also practise meanings used only outside the Netherlands. */
  regional: boolean
  /** Background colour: blauw, mint, room or wit. */
  background: string
  hideShapes: boolean
}

export type ExerciseKind = 'choice' | 'sentence' | 'letters' | 'typing' | 'speaking' | 'gap' | 'table'

export interface Exercise {
  kind: ExerciseKind
  direction: string
  itemId: string
  entryId: string
  lemma: string
  type: WordType
  chip: string
  instruction: string
  question: string
  sentence: string | null
  translation: string | null
  options: string[]
  letterCount: number | null
  /** Table: who each row is for ("wij · jullie · zij"); the answer has a line per row. */
  rows: string[]
  answer: string
  repsDone: number
  repsTotal: number
  /** The Dutch question word to hear, with its Commons recording; null when the question is English. */
  spoken: string | null
  audio: string | null
  /** Recordings of the Dutch options (English to Dutch), heard once answered. */
  optionAudio: (string | null)[]
}

export interface Feedback {
  correct: boolean
  userAnswer: string
  correctAnswer: string
  /** Table: each row with its right form and whether it was typed right. */
  rows: { persons: string; expected: string; given: string; correct: boolean }[]
  note: string
  entryId: string
  lemma: string
  /** With its article: "de fiets". */
  display: string
  /** The Dutch word to hear, and its Commons recording if there is one. */
  spoken: string
  audio: string | null
  /** A second example sentence, different from the exercise's own. */
  example: { nl: string; en: string } | null
  repsDone: number
  repsTotal: number
  wordLearned: boolean
  /** Set when this word brings the learner to a round number of learned words. */
  milestone: { count: number; days: number; hardest: string | null } | null
}

/** A Feedback flag, with the exercise as it was shown. */
export interface FlagRow {
  id: string
  userId: string
  itemId: string
  /** What was on screen. Words: the exercise; Topografie: course "topo" with the place and area. */
  exercise: Exercise & { userAnswer?: string; outcome: string; course?: string; place?: string; areaName?: string }
  reason: string
  who: string
  createdAt: string
}

export interface SessionSummary {
  exercises: number
  correct: number
  learnedWords: number
  newWords: number
  skipped: number
  minutes: number
  words: { id: string; display: string; type: WordType; english: string; status: Status; text: string; learnedNow: boolean }[]
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(new URL(path, document.baseURI), {
    method,
    // Which dictionary: Nederlands or Duits.
    headers: { Accept: 'application/json', 'X-Course': lang(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  // On the own address an expired sign-in goes back to Home Assistant's login (like Life).
  if (response.status === 401 && !location.pathname.includes('/api/hassio_ingress/')) {
    location.href = new URL('auth/login', document.baseURI).href
  }
  if (!response.ok) throw new ApiError(response.status, `${method} ${path}: ${response.status}`)
  return (await response.json()) as T
}

export const get = <T>(path: string) => call<T>('GET', path)
export const post = <T>(path: string, body: unknown) => call<T>('POST', path, body)
const enc = encodeURIComponent

export const api = {
  me: () => get<User>('api/me'),
  overview: () => get<Overview>('api/overview'),
  words: (type: string, status: Status, sort: 'leer' | 'az', offset: number, limit: number) =>
    get<WordPage>(`api/types/${type}/words?status=${status}&sort=${sort}&offset=${offset}&limit=${limit}`),
  entry: (id: string) => get<EntryDetail>(`api/entries/${enc(id)}`),
  setKnown: (id: string, known: boolean, sessionId = '') =>
    post<EntryDetail>(`api/entries/${enc(id)}/known`, { known, sessionId }),
  /** "Als volgende leren": first in line for the next new word, or off again. */
  setNextUp: (id: string, on: boolean) => post<EntryDetail>(`api/entries/${enc(id)}/next`, { on }),
  lemma: (lemma: string) => get<LemmaPage>(`api/lemmas/${enc(lemma)}`),
  /** The dictionary word behind a word in a sentence (gekocht -> kopen). */
  lookup: (w: string) =>
    get<{ lemma: string; type: WordType; english: string; form: string | null }>(`api/lookup?w=${enc(w)}`),
  search: (q: string) => get<LemmaRow[]>(`api/search?q=${enc(q)}`),
  recent: () => get<LemmaRow[]>('api/recent'),
  settings: () => get<Settings>('api/settings'),
  saveSettings: (s: Settings) => call<Settings>('PUT', 'api/settings', s),
  next: (focus: string, lastItem: string, quiet = false) =>
    post<{ done: boolean; exercise?: Exercise; flag?: { id: string; reason: string } | null }>('api/practice/next', { focus, lastItem, quiet }),
  answer: (sessionId: string, ex: Exercise, answer: string) =>
    post<Feedback>('api/practice/answer', {
      sessionId,
      itemId: ex.itemId,
      direction: ex.direction,
      answer,
    }),
  flags: () => get<FlagRow[]>('api/flags'),
  /** Flag an exercise as wrong; call again with the same id to change the reason. */
  flag: (id: string, body: { sessionId: string; itemId: string; entryId: string; exercise: string; reason: string }) =>
    call<{ ok: boolean }>('PUT', `api/flags/${enc(id)}`, body),
  /** Take a flag back. */
  unflag: (id: string) => call<{ ok: boolean }>('DELETE', `api/flags/${enc(id)}`),
  skip: (sessionId: string, itemId: string, action: 'later' | 'show') =>
    post<{ ok: boolean; note?: string; example?: { nl: string; en: string } | null }>('api/practice/skip', { sessionId, itemId, action }),
  session: (id: string) => get<SessionSummary>(`api/sessions/${enc(id)}`),
}
