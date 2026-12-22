/**
 * Minimal hash router. Hash URLs (#/woordenboek) keep working behind
 * Home Assistant Ingress, where the real path is a long proxy prefix.
 */

export type Route =
  | { name: 'home' }
  | { name: 'woordenboek' }
  | { name: 'woord'; lemma: string }
  | { name: 'voortgang' }
  | { name: 'soort'; type: string; tab: string }
  | { name: 'entry'; id: string }
  | { name: 'oefenen'; focus: string }
  | { name: 'sessie'; id: string }
  | { name: 'profiel' }
  | { name: 'nieuw' }
  | { name: 'feedback' }
  | { name: 'regel'; id: string }
  | { name: 'topo-oefenen'; area: string; kind: string }
  | { name: 'atlas'; id: string }
  | { name: 'cultuur-oefenen'; topic: string }
  | { name: 'gids'; id: string }
  | { name: 'geschiedenis-oefenen'; tv: number | null }
  | { name: 'tijdlijn'; id: string }

function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const params = new URLSearchParams(query)
  const [head, arg] = path.split('/').map((s) => decodeURIComponent(s))
  switch (head) {
    case 'woordenboek':
      return { name: 'woordenboek' }
    case 'woord':
      return arg ? { name: 'woord', lemma: arg } : { name: 'woordenboek' }
    case 'voortgang':
      return { name: 'voortgang' }
    case 'soort':
      return arg ? { name: 'soort', type: arg, tab: params.get('tab') ?? 'learned' } : { name: 'voortgang' }
    case 'entry':
      return arg ? { name: 'entry', id: arg } : { name: 'voortgang' }
    case 'oefenen':
      return { name: 'oefenen', focus: params.get('focus') ?? '' }
    case 'sessie':
      return arg ? { name: 'sessie', id: arg } : { name: 'home' }
    case 'profiel':
      return { name: 'profiel' }
    case 'nieuw':
      return { name: 'nieuw' }
    case 'feedback':
      return { name: 'feedback' }
    case 'topografie':
      return { name: 'topo-oefenen', area: params.get('area') ?? 'nl', kind: params.get('kind') ?? '' }
    case 'atlas':
      return { name: 'atlas', id: arg ?? '' }
    case 'cultuur':
      return { name: 'cultuur-oefenen', topic: params.get('topic') ?? '' }
    case 'geschiedenis':
      return { name: 'geschiedenis-oefenen', tv: Number(params.get('tijdvak')) || null }
    case 'tijdlijn':
      return { name: 'tijdlijn', id: arg ?? '' }
    case 'gids':
      return { name: 'gids', id: arg ?? '' }
    case 'grammatica':
      return { name: 'regel', id: arg ?? '' }
    default:
      return { name: 'home' }
  }
}

export const router = $state({ route: parse(location.hash) })

window.addEventListener('hashchange', () => {
  router.route = parse(location.hash)
  window.scrollTo(0, 0)
})

const enc = encodeURIComponent

export const links = {
  home: () => '#/',
  woordenboek: () => '#/woordenboek',
  woord: (lemma: string) => `#/woord/${enc(lemma)}`,
  voortgang: () => '#/voortgang',
  soort: (type: string, tab?: string) => `#/soort/${type}${tab ? `?tab=${tab}` : ''}`,
  entry: (id: string) => `#/entry/${enc(id)}`,
  oefenen: (focus?: string) => (focus ? `#/oefenen?focus=${enc(focus)}` : '#/oefenen'),
  sessie: (id: string) => `#/sessie/${enc(id)}`,
  profiel: () => '#/profiel',
  nieuw: () => '#/nieuw',
  feedback: () => '#/feedback',
  regels: () => '#/grammatica',
  topoOefenen: (area: string, kind?: string) => `#/topografie/oefenen?area=${enc(area)}${kind ? `&kind=${enc(kind)}` : ''}`,
  atlas: (id?: string) => (id ? `#/atlas/${enc(id)}` : '#/atlas'),
  regel: (id: string) => `#/grammatica/${enc(id)}`,
  cultuurOefenen: (topic?: string) => (topic ? `#/cultuur/oefenen?topic=${enc(topic)}` : '#/cultuur/oefenen'),
  gids: (id?: string) => (id ? `#/gids/${enc(id)}` : '#/gids'),
  geschiedenisOefenen: (tv?: number) => (tv ? `#/geschiedenis/oefenen?tijdvak=${tv}` : '#/geschiedenis/oefenen'),
  tijdlijn: (id?: string) => (id ? `#/tijdlijn/${enc(id)}` : '#/tijdlijn'),
}

export const go = (hash: string) => {
  location.hash = hash
}

/** Back if there is history inside the app, otherwise to `fallback`. */
export const back = (fallback: string) => {
  if (history.length > 1) history.back()
  else go(fallback)
}
