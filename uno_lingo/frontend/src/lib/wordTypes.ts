/** The five word types the app teaches. Colour, tint and shape travel together. */
export type WordType = 'ww' | 'zn' | 'bn' | 'bw' | 'fw'

export interface WordTypeInfo {
  key: WordType
  /** Plural, for categories: "Werkwoorden". */
  name: string
  /** Singular, for labels: "Werkwoord". */
  singular: string
  english: string
  /** One-line explanation for the help sheet. */
  explanation: string
  examples: string[]
  /** Why its repetition count differs. */
  repsNote: string
  /** What the repetition count applies to. */
  repsUnit: string
  color: string
  tint: string
  ink: string
  /** SVG path in a 54×54 viewBox. */
  shape: string
}

export const wordTypes: Record<WordType, WordTypeInfo> = {
  ww: {
    key: 'ww',
    name: 'Werkwoorden',
    singular: 'Werkwoord',
    english: 'verb',
    explanation: 'Een woord dat zegt wat iemand doet of is',
    examples: ['lopen', 'denken', 'zijn'],
    repsNote:
      'Werkwoorden hebben veel vormen (ik loop, wij liepen, gelopen). Elke vorm wordt apart herhaald, daarom staan ze standaard hoger dan andere woordsoorten.',
    repsUnit: 'per vorm',
    color: 'var(--ww)',
    tint: 'var(--ww-bg)',
    ink: '#4b2fc9',
    shape: 'M27 4l23 40H4z',
  },
  zn: {
    key: 'zn',
    name: 'Zelfstandige naamwoorden',
    singular: 'Zelfstandig naamwoord',
    english: 'noun',
    explanation: 'Een woord voor een ding, persoon, dier of idee',
    examples: ['huis', 'vrouw', 'fiets'],
    repsNote: 'Je oefent de betekenis, de of het, en het meervoud. Elk onderdeel wordt apart herhaald.',
    repsUnit: 'betekenis, de/het, meervoud',
    color: 'var(--zn)',
    tint: 'var(--zn-bg)',
    ink: '#0f6b62',
    shape: 'M6 6h42v42H6z',
  },
  bn: {
    key: 'bn',
    name: 'Bijvoeglijke naamwoorden',
    singular: 'Bijvoeglijk naamwoord',
    english: 'adjective',
    explanation: 'Een woord dat iets zegt over een zelfstandig naamwoord',
    examples: ['groot', 'mooi', 'gezellig'],
    repsNote: 'Je oefent de betekenis en de vormen: grote, groter, grootst.',
    repsUnit: 'per vorm',
    color: 'var(--bn)',
    tint: 'var(--bn-bg)',
    ink: '#8a5300',
    shape: 'M27 4a23 23 0 1 0 0.01 0z',
  },
  bw: {
    key: 'bw',
    name: 'Bijwoorden',
    singular: 'Bijwoord',
    english: 'adverb',
    explanation: 'Een woord dat iets zegt over hoe, wanneer of waar',
    examples: ['vaak', 'hier', 'weer'],
    repsNote: 'Bijwoorden veranderen niet van vorm. Je oefent alleen de betekenis.',
    repsUnit: 'per betekenis',
    color: 'var(--bw)',
    tint: 'var(--bw-bg)',
    ink: '#a12c2c',
    shape: 'M27 4l7 15 16 2-12 11 3 16-14-8-14 8 3-16L4 21l16-2z',
  },
  fw: {
    key: 'fw',
    name: 'Functiewoorden',
    singular: 'Functiewoord',
    english: 'function word',
    explanation: 'Een woord dat de zin aan elkaar houdt: voornaamwoorden, voorzetsels, voegwoorden, telwoorden en tussenwerpsels',
    examples: ['omdat', 'tussen', 'niemand'],
    repsNote: 'Functiewoorden veranderen niet van vorm. Je oefent ze vooral in zinnen: welk woord past op de lege plek?',
    repsUnit: 'per betekenis',
    color: 'var(--fw)',
    tint: 'var(--fw-bg)',
    ink: '#1f5fcc',
    shape: 'M27 3l23 24-23 24L4 27z',
  },
}

export const wordTypeOrder: WordType[] = ['ww', 'zn', 'bn', 'bw', 'fw']

export const isWordType = (s: string): s is WordType => s in wordTypes
