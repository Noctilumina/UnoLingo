<script lang="ts">
  import { lang, langAdjective } from '../lib/course.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import LookupText from '../components/LookupText.svelte'
  import { regions } from '../lib/regions'
  import Listen from '../components/Listen.svelte'
  import { recordingPage, speak } from '../lib/speak'
  const sound = (w: string) => page?.audio?.[w.toLowerCase()] ?? null
  import { api, ApiError, type LemmaPage, type Status } from '../lib/api'
  import { back, links } from '../lib/router.svelte'
  import { wordTypes } from '../lib/wordTypes'
  import { guideRuleForTerm, guideRuleForWord } from '../lib/guide'

  let { lemma }: { lemma: string } = $props()

  let page = $state<LemmaPage | null>(null)
  let missing = $state(false)

  $effect(() => {
    api
      .lemma(lemma)
      .then((p) => (page = p))
      .catch((e) => (missing = e instanceof ApiError && e.status === 404))
  })

  /** The guide page about a grammar term, in the language being learned. */
  const termHref = (term: string) => {
    const id = guideRuleForTerm(term)
    return id ? links.regel(id) : undefined
  }
  const meaningCount = $derived(page ? page.entries.reduce((n, e) => n + e.meanings.length, 0) : 0)
  const statusText: Record<Status, string> = { learned: 'Geleerd', busy: 'Aan het leren', new: 'Nog niet geoefend' }
  // Practise the first entry that is not learned yet.
  // Conjugation table of the first verb on this page: present and past per person.
  const verb = $derived(page?.entries.find((e) => e.row.type === 'ww' && e.items.some((i) => i.kind === 'form')) ?? null)
  const conj = $derived.by(() => {
    if (!verb) return null
    const form = (group: string, person: string) => verb.items.find((i) => i.kind === 'form' && i.group === group && i.person === person)?.value ?? ''
    const now = (p: string) => form('Tegenwoordige tijd', p)
    if (lang() === 'de') {
      const sg = form('Verleden tijd', 'ich')
      const pl = form('Verleden tijd', 'wir')
      // The participle with its auxiliary: "ist gegangen", "hat gemacht".
      const part = verb.items.find((i) => i.kind === 'form' && i.group === 'Overig' && i.person?.startsWith('er '))
      return {
        rows: [
          ['ich', now('ich'), sg],
          ['du', now('du'), form('Verleden tijd', 'du')],
          ['er/sie/es', now('er/sie/es'), sg],
          ['wir', now('wir'), pl],
          ['ihr', now('ihr'), form('Verleden tijd', 'ihr')],
          ['sie/Sie', now('wir'), pl],
        ],
        participle: part ? `${part.person!.slice(3)} ${part.value}` : '',
        imperative: form('Overig', 'gebiedend'),
      }
    }
    const pastSg = form('Verleden tijd', 'ik')
    const pastPl = form('Verleden tijd', 'wij')
    return {
      rows: [
        ['ik', now('ik'), pastSg],
        ['jij', now('jij'), pastSg],
        ['hij/zij', now('hij/zij'), pastSg],
        ['wij', now('wij'), pastPl],
        ['jullie', now('jullie'), pastPl],
        ['zij', now('zij'), pastPl],
      ],
      participle: form('Overig', 'voltooid'),
      imperative: verb.items.find((i) => i.kind === 'form' && i.group === 'Overig' && i.person !== 'voltooid')?.value ?? '',
    }
  })
  // Synonyms, opposites and related words of all entries, each once.
  const linked = $derived.by(() => {
    if (!page) return { synonyms: [], antonyms: [], related: [] }
    const uniq = (xs: string[]) => [...new Set(xs)].filter((w) => w !== page!.lemma)
    const synonyms = uniq(page.entries.flatMap((e) => e.synonyms))
    const antonyms = uniq(page.entries.flatMap((e) => e.antonyms)).filter((w) => !synonyms.includes(w))
    const related = uniq(page.entries.flatMap((e) => e.related)).filter((w) => !synonyms.includes(w) && !antonyms.includes(w)).slice(0, 12)
    return { synonyms, antonyms, related }
  })
  let queuing = $state(false)
  /** "Als volgende leren": the entry goes first in line; the page shows the new state. */
  async function nextUp(on: boolean) {
    if (!page || !practise || queuing) return
    queuing = true
    try {
      const d = await api.setNextUp(practise.row.id, on)
      page = { ...page, entries: page.entries.map((e) => (e.row.id === d.row.id ? d : e)) }
    } finally {
      queuing = false
    }
  }
  const practise = $derived(page ? (page.entries.find((e) => e.row.status !== 'learned') ?? page.entries[0]) : null)
</script>

{#snippet say(w: string)}{#if w}<button class="say" aria-label="Uitspreken: {w}" onclick={() => speak(w, sound(w))}>{w}<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg></button>{/if}{/snippet}

<AppHeader back={() => back(links.woordenboek())} title="Woordenboek" />

<main class="page narrow">
  {#if missing}
    <p class="muted">Dit woord staat (nog) niet in het woordenboek.</p>
  {:else if page}
    <div class="head-row">
      <div class="head">
        <h1>{page.lemma}</h1>
        <span class="muted">{#if page.pronunciation}<span class="ipa">/{page.pronunciation}/</span> · {/if}{meaningCount === 1 ? '1 betekenis' : `${meaningCount} betekenissen`}</span>
      </div>
      <Listen word={page.lemma} audio={sound(page.lemma)} />
    </div>

    <ol class="meanings">
      {#each page.entries as entry (entry.row.id)}
        {#each entry.meanings as m, i (i)}
          <li>
            <WordTypeTile type={entry.row.type} size={40} radius={12} />
            <span class="m-main">
              <span class="label-caps small">{wordTypes[entry.row.type].singular}{entry.wordClass ? ` · ${entry.wordClass}` : ''}</span>
              <a class="m-title" href={links.entry(entry.row.id)}>{entry.article ? `${entry.article} ${page.lemma} · ` : ''}{m.english}</a>
              {#if regions[m.region]}<span class="region"><span aria-hidden="true">{regions[m.region].flag}</span> Gebruikt in {regions[m.region].name}</span>{/if}
              {#if entry.altArticle}<span class="muted forms">ook goed: {entry.altArticle} {page.lemma}</span>{/if}
              {#if m.exampleNl}<span class="ex"><span class="ex-label">Voorbeeld</span><em><LookupText text={m.exampleNl} /></em></span>{/if}
              {#if entry.row.forms}<span class="muted forms">{entry.row.forms}</span>{/if}
              {#if entry.row.type === 'fw' && i === 0}
                {@const rule = guideRuleForWord(page.lemma, entry.wordClass)}
                {#if rule}<a class="how" href={links.regel(rule.id)}>Zo gebruik je het: {rule.title} →</a>{/if}
              {/if}
              <span class="status status-{entry.known ? 'learned' : entry.row.status}">{entry.known ? 'Geleerd' : statusText[entry.row.status]}</span>
            </span>
          </li>
        {/each}
      {/each}
    </ol>

    {#if conj}
      <section class="conj" aria-labelledby="conj-title">
        <h2 id="conj-title" class="label-caps"><a class="rule-link" href={termHref('tegenwoordige tijd')}>Vervoeging</a></h2>
        <table>
          <thead><tr><th scope="col"><span class="sr-only">Persoon</span></th><th scope="col"><a class="rule-link" href={termHref('tegenwoordige tijd')}>Nu</a></th><th scope="col"><a class="rule-link" href={termHref('verleden tijd')}>Verleden tijd</a></th></tr></thead>
          <tbody>
            {#each conj.rows as [person, now, past] (person)}
              <tr><th scope="row">{person}</th><td>{@render say(now)}</td><td>{@render say(past)}</td></tr>
            {/each}
          </tbody>
        </table>
        <dl class="conj-extra">
          {#if conj.participle}<div><dt><a class="rule-link" href={termHref('voltooid deelwoord')}>Voltooid deelwoord</a></dt><dd>{@render say(conj.participle)}</dd></div>{/if}
          {#if conj.imperative}<div><dt><a class="rule-link" href={termHref('gebiedende wijs')}>Gebiedende wijs</a></dt><dd>{conj.imperative}!</dd></div>{/if}
        </dl>
      </section>
    {/if}

    {#each [['Synoniemen', linked.synonyms], ['Tegenovergestelde', linked.antonyms], ['Verwante woorden', linked.related]] as [label, words] (label)}
      {#if words.length}
        <section class="linked">
          <h2 class="label-caps">{label}</h2>
          <p class="words">
            {#each words as w, i (w)}<a class="word-link" href={links.woord(w)}>{w}</a>{#if i < words.length - 1}<span class="sep">{', '}</span>{/if}{/each}
          </p>
        </section>
      {/if}
    {/each}

    {#if page.etymology}
      <p class="etym muted">Herkomst: {page.etymology}.</p>
    {/if}
    {#if sound(page.lemma)}
      <p class="etym muted">Uitspraak: <a href={recordingPage(sound(page.lemma)!)} target="_blank" rel="noopener noreferrer">opname van een {langAdjective()} spreker</a>, Wikimedia Commons (CC BY-SA).</p>
    {/if}

    <div class="actions">
      {#if practise}
        <a class="btn-primary" href={links.oefenen(`entry:${practise.row.id}`)}>Oefen dit woord</a>
        {#if practise.row.status === 'new' && !practise.known}
          {#if practise.queued}
            <p class="queued" role="status">
              <span>Komt als volgende nieuwe woord</span>
              <button class="text-link" disabled={queuing} onclick={() => nextUp(false)}>Ongedaan maken</button>
            </p>
          {:else}
            <button class="btn-secondary" disabled={queuing} onclick={() => nextUp(true)}>Als volgende leren</button>
          {/if}
        {/if}
      {/if}
      <a class="btn-secondary" href={page.officialUrl} target="_blank" rel="noopener noreferrer">
        Bekijk in officieel woordenboek
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></svg>
      </a>
    </div>
  {:else}
    <div class="head" role="status" aria-label="Laden…">
      <Skeleton width="140px" height={34} />
      <Skeleton width="120px" height={13} />
    </div>
    <SkeletonRows count={3} />
  {/if}
</main>

<BottomNav />

<style>
  .queued {
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 16px;
    border-radius: var(--radius-card);
    background: var(--good-bg);
    color: var(--good);
    font-weight: 600;
  }
  .how {
    align-self: flex-start;
    margin-top: 4px;
    color: var(--ww);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }
  .rule-link {
    color: inherit;
    text-decoration: underline dotted var(--ww) 2px;
    text-underline-offset: 4px;
  }
  .head-row {
    display: flex;
    align-items: center;
    gap: 14px;
    justify-content: space-between;
  }
  .say {
    border: 0;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
  }
  .say svg {
    color: #9a9a9a;
  }
  .region {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px 2px 8px;
    border-radius: 12px;
    background: #f4f4f4;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .conj,
  .linked {
    margin-top: 24px;
  }
  .conj table {
    width: 100%;
    border-collapse: collapse;
    font-size: 16px;
  }
  .conj th,
  .conj td {
    text-align: left;
    padding: 9px 8px 9px 0;
    border-bottom: 1px solid var(--line);
  }
  .conj thead th {
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-3);
  }
  .conj tbody th {
    font-weight: 500;
    color: var(--ink-2);
    width: 30%;
  }
  .conj td {
    font-weight: 600;
  }
  .conj-extra {
    margin: 12px 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 28px;
  }
  .conj-extra dt {
    font-size: 12px;
    color: var(--ink-3);
  }
  .conj-extra dd {
    margin: 2px 0 0;
    font-weight: 600;
  }
  /* Running text: each word underlined and tappable. */
  .words {
    margin: 0;
    font-size: 17px;
    line-height: 1.9;
  }
  .word-link {
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: #cfc4ff;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
  .word-link:hover {
    text-decoration-color: var(--ww);
  }
  .sep {
    color: var(--ink-3);
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  h1 {
    margin: 0;
    font-size: 34px;
    font-weight: 700;
  }
  .head .muted {
    font-size: 14px;
  }
  .ipa {
    font-family: system-ui, 'Segoe UI', sans-serif;
  }
  .meanings {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    gap: 14px;
    padding: 14px 0;
    border-top: 1px solid var(--line);
  }
  .m-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .small {
    font-size: 12px;
  }
  .m-title {
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
  }
  .ex {
    font-size: 14px;
    color: var(--ink-2);
  }
  .forms {
    font-size: 13px;
  }
  .status {
    margin-top: 4px;
    font-size: 12px;
    font-weight: 600;
  }
  .etym {
    margin: 0;
    font-size: 13px;
  }
  .actions {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .btn-secondary {
    gap: 8px;
  }
</style>
