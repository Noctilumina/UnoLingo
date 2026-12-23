<script lang="ts">
  /**
   * The Gids, the reference of the Cultuur course: search and topics, the holidays as a calendar,
   * and a page per item with its picture, explanation, words and what you know of it.
   */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import { links } from '../lib/router.svelte'
  import { cultuurApi, lemmaOf, linkWords, loadItems, months, topicOf, topics, type CultureItem, type TopicId } from '../lib/cultuur'
  import type { PlaceProgress } from '../lib/topo'

  let { id }: { id: string } = $props()

  let items = $state<CultureItem[] | null>(null)
  let progress = $state<Map<string, PlaceProgress>>(new Map())
  let query = $state('')
  let topic = $state<TopicId>('feest')

  $effect(() => {
    Promise.all([loadItems(), cultuurApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const DONE = '#9EDFD3'
  const LEARNING = '#FFD98A'
  const NOT = '#E1E6EB'
  const dot = (i: CultureItem) => (progress.get(i.id)?.mastered ? DONE : progress.has(i.id) ? LEARNING : NOT)
  const status = (i: CultureItem) => {
    const p = progress.get(i.id)
    if (!p) return 'Nog niet geoefend'
    return p.mastered ? 'Geleerd' : 'Aan het leren'
  }

  const item = $derived(items?.find((i) => i.id === id) ?? null)
  const t = $derived(topicOf(item?.topic ?? 'feest'))
  const found = $derived.by(() => {
    const s = query.trim().toLowerCase()
    if (!items || !s) return null
    return items.filter((i) => i.name.toLowerCase().includes(s) || i.sub.toLowerCase().includes(s) || i.text.toLowerCase().includes(s))
  })
  const shown = $derived((items ?? []).filter((i) => i.topic === topic))
  // Holidays by month; those without a fixed month at the end.
  const calendar = $derived.by(() => {
    const groups: { label: string; items: CultureItem[] }[] = []
    for (let m = 1; m <= 12; m++) {
      const xs = shown.filter((i) => i.month === m)
      if (xs.length) groups.push({ label: months[m - 1], items: xs })
    }
    const rest = shown.filter((i) => !i.month)
    if (rest.length) groups.push({ label: 'Door het jaar', items: rest })
    return groups
  })
</script>

{#if id && item}
  <AppHeader back={links.gids()} title="Gids" />
  <main class="page narrow">
    {#if item.img}
      <figure>
        <img src={item.img} alt={item.name} />
        {#if item.credit}<figcaption>Foto: <a href={item.credit.source} target="_blank" rel="noopener">{item.credit.by}</a> · {item.credit.licence}</figcaption>{/if}
      </figure>
    {:else}
      <div class="banner" style:background={t.tint}>
        <svg aria-hidden="true" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke={t.color} stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d={t.icon} /></svg>
      </div>
    {/if}
    <h1>{item.name}</h1>
    <p class="sub">{t.name} · {item.sub}</p>
    <p class="text">
      {#each linkWords(item.text, item.words) as part, i (i)}{#if part.lemma}<a href={links.woord(part.lemma)}>{part.s}</a>{:else}{part.s}{/if}{/each}
    </p>
    {#if item.saying}
      <h2 class="label-caps">Letterlijk</h2>
      <p class="text">{item.saying.literal}</p>
      <h2 class="label-caps">Zo zeg je het</h2>
      <p class="text example">"{item.saying.example}"</p>
    {/if}
    <h2 class="label-caps">Woorden</h2>
    <div class="words">
      {#each item.words as w (w)}<a href={links.woord(lemmaOf(w))}>{w}</a>{/each}
    </div>
    <p class="status"><i style:background={dot(item)}></i>{status(item)}{#if progress.get(item.id)?.reps}&nbsp;· {progress.get(item.id)!.reps} keer goed{/if}</p>
    <a class="btn-primary" href={links.cultuurOefenen(item.topic)}>Oefen {t.name.toLowerCase()}</a>
  </main>
{:else}
  <AppHeader title="Gids" />
  <main class="page">
    {#if items}
      <label class="search">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input type="search" placeholder="Zoek in de Gids" aria-label="Zoeken in de Gids" bind:value={query} />
      </label>
      {#if found}
        <ul class="list">
          {#each found as i (i.id)}
            <li><a href={links.gids(i.id)}><i style:background={dot(i)}></i><span class="n">{i.name}</span><span class="s">{topicOf(i.topic).name}</span></a></li>
          {:else}
            <li class="none">Niets gevonden.</li>
          {/each}
        </ul>
      {:else}
        <div class="chips" data-no-swipe role="tablist" aria-label="Onderwerp">
          {#each topics as tp (tp.id)}
            <button role="tab" aria-selected={topic === tp.id} class={{ on: topic === tp.id }} onclick={() => (topic = tp.id)}>{tp.name}</button>
          {/each}
        </div>
        <div class="legend" aria-hidden="true">
          <span><i style:background={DONE}></i>Geleerd</span>
          <span><i style:background={LEARNING}></i>Aan het leren</span>
          <span><i style:background={NOT}></i>Nog niet</span>
        </div>
        {#if topic === 'feest'}
          {#each calendar as g (g.label)}
            <h2 class="label-caps month">{g.label}</h2>
            <ul class="list">
              {#each g.items as i (i.id)}
                <li><a href={links.gids(i.id)}><i style:background={dot(i)}></i><span class="n">{i.name}</span><span class="s">{i.sub}</span></a></li>
              {/each}
            </ul>
          {/each}
        {:else}
          <ul class={['list', { two: topic === 'spreekwoord' }]}>
            {#each shown as i (i.id)}
              <li><a href={links.gids(i.id)}><i style:background={dot(i)}></i><span class="n">{i.name}</span><span class="s">{i.sub}</span></a></li>
            {/each}
          </ul>
        {/if}
      {/if}
      <p class="credit">Foto's: Wikimedia Commons, bij elke foto staat wie hem maakte.</p>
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
    max-height: 320px;
    object-fit: contain;
    border-radius: 18px;
    background: #f2f2f2;
  }
  figcaption {
    margin-top: 6px;
    font-size: 11px;
    color: var(--ink-3);
  }
  figcaption a {
    color: inherit;
  }
  .banner {
    height: 140px;
    border-radius: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 14px;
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
    margin: 0;
    line-height: 1.55;
  }
  .text a {
    color: inherit;
    text-decoration: underline dotted;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  h2 {
    margin: 18px 0 8px;
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .words a {
    padding: 8px 14px;
    border-radius: 18px;
    background: var(--ww-bg);
    color: #3a22a8;
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 16px 0;
    font-size: 13px;
    color: var(--ink-2);
  }
  .status i,
  .list i,
  .legend i {
    width: 10px;
    height: 10px;
    border-radius: 5px;
    flex-shrink: 0;
  }
  .btn-primary {
    display: flex;
  }
  .search {
    height: 48px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    border-radius: 24px;
    background: #f3f3f3;
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 15px;
    color: var(--ink);
    outline: none;
  }
  .chips {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    margin: 14px -20px 10px;
    padding: 2px 20px;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chips button {
    flex-shrink: 0;
    padding: 9px 14px;
    border: 0;
    border-radius: 20px;
    background: #f2f2f2;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
  .chips button.on {
    background: var(--ink);
    color: #fff;
  }
  .legend {
    display: flex;
    gap: 14px;
    font-size: 12px;
    color: var(--ink-3);
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .month {
    margin: 16px 0 2px;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list a {
    min-height: 48px;
    display: flex;
    align-items: center;
    gap: 12px;
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    text-decoration: none;
  }
  .list .n {
    flex: 1;
    font-weight: 600;
  }
  .list .s {
    font-size: 13px;
    color: var(--ink-3);
    text-align: right;
  }
  /* Sayings: the saying with what it means under it. */
  .list.two a {
    display: grid;
    grid-template-columns: 10px 1fr;
    column-gap: 12px;
    padding: 12px 0;
  }
  .list.two i {
    grid-row: span 2;
    align-self: start;
    margin-top: 6px;
  }
  .list.two .s {
    text-align: left;
  }
  .example {
    padding: 10px 12px;
    border-radius: 12px;
    background: #f6f6f6;
    font-style: italic;
  }
  .none {
    padding: 16px 0;
    color: var(--ink-3);
  }
  .credit {
    margin-top: 24px;
    font-size: 12px;
    color: var(--ink-3);
  }
</style>
