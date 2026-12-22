<script lang="ts">
  /**
   * The Tijdlijn, the reference of the Geschiedenis course: every event and person by tijdvak, in
   * order of time, with search; and a page per item with its picture, the timeline, explanation,
   * people, words and what you know of it.
   */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import Tijdbalk from '../components/Tijdbalk.svelte'
  import { links } from '../lib/router.svelte'
  import { lemmaOf, linkWords } from '../lib/cultuur'
  import { geschiedenisApi, loadItems, tijdvak, tijdvakken, yearText, type HistItem } from '../lib/geschiedenis'
  import type { PlaceProgress } from '../lib/topo'

  let { id }: { id: string } = $props()

  let items = $state<HistItem[] | null>(null)
  let progress = $state<Map<string, PlaceProgress>>(new Map())
  let query = $state('')

  $effect(() => {
    Promise.all([loadItems(), geschiedenisApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const DONE = '#9EDFD3'
  const LEARNING = '#FFD98A'
  const NOT = '#E1E6EB'
  const dot = (i: HistItem) => (progress.get(i.id)?.mastered ? DONE : progress.has(i.id) ? LEARNING : NOT)
  const status = (i: HistItem) => {
    const p = progress.get(i.id)
    if (!p) return 'Nog niet geoefend'
    return p.mastered ? 'Geleerd' : 'Aan het leren'
  }
  const when = (i: HistItem) => `${i.circa ? 'ca. ' : ''}${yearText(i.year)}`

  const item = $derived(items?.find((i) => i.id === id) ?? null)
  const t = $derived(tijdvak(item?.tv ?? 1))
  // A person who has a page of their own links to it.
  const personPage = (name: string) => items?.find((i) => i.person && i.name === name)
  const byTv = $derived(tijdvakken.map((tv) => ({ tv, items: (items ?? []).filter((i) => i.tv === tv.n).sort((a, b) => a.year - b.year) })))
  const found = $derived.by(() => {
    const s = query.trim().toLowerCase()
    if (!items || !s) return null
    return items.filter((i) => i.name.toLowerCase().includes(s) || i.sub.toLowerCase().includes(s) || i.text.toLowerCase().includes(s) || i.people.some((p) => p.toLowerCase().includes(s)))
  })
</script>

{#if id && item}
  <AppHeader back={links.tijdlijn()} title="Tijdlijn" />
  <main class="page narrow">
    {#if item.img}
      <figure>
        <img src={item.img} alt={item.name} />
        {#if item.credit}<figcaption>Afbeelding: <a href={item.credit.source} target="_blank" rel="noopener">{item.credit.by}</a> · {item.credit.licence}</figcaption>{/if}
      </figure>
    {/if}
    <h1>{item.name}</h1>
    <p class="sub">{item.sub} · tijdvak {item.tv}, {t.name.toLowerCase()}</p>
    <Tijdbalk on={item.tv} middle="tijdvak {item.tv}" dots={[item]} />
    <p class="text">
      {#each linkWords(item.text, item.words) as part, i (i)}{#if part.lemma}<a href={links.woord(part.lemma)}>{part.s}</a>{:else}{part.s}{/if}{/each}
    </p>
    {#if item.people.length}
      <h2 class="label-caps">Personen</h2>
      <div class="chips-row">
        {#each item.people as p (p)}
          {#if personPage(p)}<a href={links.tijdlijn(personPage(p)!.id)}>{p}</a>{:else}<span>{p}</span>{/if}
        {/each}
      </div>
    {/if}
    <h2 class="label-caps">Woorden</h2>
    <div class="chips-row">
      {#each item.words as w (w)}<a href={links.woord(lemmaOf(w))}>{w}</a>{/each}
    </div>
    <p class="status"><i style:background={dot(item)}></i>{status(item)}{#if progress.get(item.id)?.reps}&nbsp;· {progress.get(item.id)!.reps} keer goed{/if}</p>
    <a class="btn-primary" href={links.geschiedenisOefenen(item.tv)}>Oefen tijdvak {item.tv}</a>
  </main>
{:else}
  <AppHeader title="Tijdlijn" />
  <main class="page">
    {#if items}
      <label class="search">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input type="search" placeholder="Zoek een gebeurtenis of persoon" aria-label="Zoeken in de Tijdlijn" bind:value={query} />
      </label>
      {#if found}
        <ul class="list">
          {#each found as i (i.id)}
            <li><a href={links.tijdlijn(i.id)}><i style:background={dot(i)}></i><span class="y">{when(i)}</span><span class="n">{i.name}</span></a></li>
          {:else}
            <li class="none">Niets gevonden.</li>
          {/each}
        </ul>
      {:else}
        <div class="legend" aria-hidden="true">
          <span><i style:background={DONE}></i>Geleerd</span>
          <span><i style:background={LEARNING}></i>Aan het leren</span>
          <span><i style:background={NOT}></i>Nog niet</span>
        </div>
        {#each byTv as g (g.tv.n)}
          {#if g.items.length}
            <h2 class="tv"><span class="num" style:background={g.tv.color}>{g.tv.n}</span>{g.tv.name}<span class="when">{g.tv.label}</span></h2>
            <ul class="list">
              {#each g.items as i (i.id)}
                <li><a href={links.tijdlijn(i.id)}><i style:background={dot(i)}></i><span class="y">{when(i)}</span><span class="n">{i.name}</span></a></li>
              {/each}
            </ul>
          {/if}
        {/each}
      {/if}
      <p class="credit">Afbeeldingen: Wikimedia Commons, bij elke afbeelding staat wie hem maakte.</p>
    {:else}
      <Skeleton height={48} radius={24} /><Skeleton height={300} radius={14} />
    {/if}
  </main>
{/if}

<BottomNav />

<style>
  figure {
    margin: 0 0 14px;
  }
  figure img {
    width: 100%;
    max-height: 260px;
    object-fit: cover;
    /* Portraits: keep the face, which is usually in the upper part. */
    object-position: 50% 22%;
    border-radius: 16px;
    background: #f2f2f2;
  }
  figcaption,
  .credit {
    margin-top: 4px;
    font-size: 11px;
    color: var(--ink-3);
  }
  figcaption a {
    color: inherit;
  }
  h1 {
    margin: 0;
    font-size: 26px;
  }
  .sub {
    margin: 4px 0 12px;
    color: var(--ink-3);
    font-size: 14px;
  }
  .text {
    margin: 14px 0 4px;
    line-height: 1.6;
  }
  .text a {
    color: inherit;
    text-decoration: underline dotted;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .page h2.label-caps {
    margin: 18px 0 8px;
  }
  .chips-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .chips-row > * {
    padding: 7px 12px;
    border-radius: 16px;
    background: #f1f1f1;
    color: var(--ink);
    font-size: 14px;
    text-decoration: none;
  }
  .chips-row a {
    background: #fff;
    border: 1px solid var(--line-strong);
  }
  .status {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 18px 0;
    font-size: 14px;
    color: var(--ink-2);
  }
  i {
    width: 10px;
    height: 10px;
    border-radius: 5px;
    flex-shrink: 0;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 46px;
    padding: 0 16px;
    border-radius: 23px;
    background: #f2f2f2;
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    border: 0;
    background: none;
    font: inherit;
    font-size: 15px;
    outline: none;
    color: var(--ink);
  }
  .legend {
    display: flex;
    gap: 14px;
    margin: 14px 0 4px;
    font-size: 12px;
    color: var(--ink-3);
  }
  .legend span {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  h2.tv {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 20px 0 4px;
    font-size: 15px;
  }
  .num {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    color: #fff;
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .when {
    margin-left: auto;
    font-size: 12px;
    font-weight: 400;
    color: var(--ink-3);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list a {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 0;
    border-bottom: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }
  .y {
    width: 112px;
    white-space: nowrap;
    flex-shrink: 0;
    font-size: 13px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .n {
    font-size: 15px;
  }
  .none {
    padding: 14px 0;
    color: var(--ink-3);
  }
</style>
