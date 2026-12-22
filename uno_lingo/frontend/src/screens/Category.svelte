<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import { untrack } from 'svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Segments from '../components/Segments.svelte'
  import VirtualList from '../components/VirtualList.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type EntryRow, type Status, type WordPage } from '../lib/api'
  import { go, links } from '../lib/router.svelte'
  import { setSwipeTarget } from '../lib/swipe'
  import { wordTypes, type WordType } from '../lib/wordTypes'

  let { type, tab: initialTab }: { type: WordType; tab: string } = $props()

  const info = $derived(wordTypes[type])
  const tabs: { key: Status; label: string }[] = [
    { key: 'learned', label: 'Geleerd' },
    { key: 'busy', label: 'Aan het leren' },
    { key: 'new', label: 'Nog niet' },
  ]

  const startTab = untrack(() => initialTab)
  let tab = $state<Status>((['learned', 'busy', 'new'].includes(startTab) ? startTab : 'learned') as Status)
  // Swiping moves between the tabs; past the last one on to the dictionary, before the first
  // one back to the overview.
  $effect(() =>
    setSwipeTarget({
      can: () => true,
      go: (side) => {
        const at = tabs.findIndex((t) => t.key === tab) + side
        if (at < 0) go(links.voortgang())
        else if (at >= tabs.length) go(links.woordenboek())
        else tab = tabs[at].key
      },
    }),
  )
  // The sort order is deliberately not remembered: every visit starts in leervolgorde.
  let sort = $state<'leer' | 'az'>('leer')
  let page = $state<WordPage | null>(null)
  let version = $state(0)

  $effect(() => {
    const t = tab
    const s = sort
    void version
    page = null
    api.words(type, t, s, 0, 50).then((p) => {
      if (t === tab && s === sort) page = p
    })
  })

  const totalOfType = $derived(page ? page.counts.learned + page.counts.busy + page.counts.new : 0)
  const rowHeight = $derived(tab === 'busy' ? 74 : 66)

  async function markKnown(row: EntryRow) {
    await api.setKnown(row.id, true)
    version++
  }
</script>

<AppHeader back={links.voortgang()} />

<main class="page">
  <section class="head">
    <WordTypeTile {type} size={84} radius={20} />
    <div>
      <h1>{info.name}</h1>
      {#if page}<span class="muted">{page.counts.learned.toLocaleString('nl-NL')} van {totalOfType.toLocaleString('nl-NL')} geleerd</span>{/if}
    </div>
  </section>

  {#if page}
    <Segments done={page.counts.learned} total={totalOfType} color={info.color} label="{page.counts.learned} van {totalOfType} geleerd" />
  {/if}

  <a class="btn-primary" href={links.oefenen(`type:${type}`)}>Oefen deze woordsoort</a>

  <div role="tablist" aria-label="Woordenlijst" class="tabs">
    {#each tabs as t (t.key)}
      <button role="tab" aria-selected={tab === t.key} class={{ on: tab === t.key }} onclick={() => (tab = t.key)}>
        {t.label}{#if page}<span class="sr-only"> ({page.counts[t.key]})</span>{/if}
      </button>
    {/each}
  </div>

  {#if tab === 'new'}
    <div class="sort">
      <span class="muted">Sorteren</span>
      <div role="radiogroup" aria-label="Sorteren">
        <button role="radio" aria-checked={sort === 'leer'} class={{ on: sort === 'leer' }} onclick={() => (sort = 'leer')}>Leervolgorde</button>
        <button role="radio" aria-checked={sort === 'az'} class={{ on: sort === 'az' }} onclick={() => (sort = 'az')}>A–Z</button>
      </div>
    </div>
  {/if}

  {#if page}
    {#if page.total === 0}
      <p class="empty muted">
        {tab === 'learned' ? 'Nog geen woorden geleerd.' : tab === 'busy' ? 'Je bent nu geen woorden aan het leren.' : 'Je hebt alle woorden al gezien.'}
      </p>
    {:else}
      {#key `${tab}-${sort}-${version}`}
        <VirtualList
          total={page.total}
          {rowHeight}
          first={page.rows}
          load={(offset, limit) => api.words(type, tab, sort, offset, limit).then((p) => p.rows)}
        >
          {#snippet row(r: EntryRow)}
            {#if tab === 'new'}
              <div class="row fill">
                <a class="row-main plain" href={links.woord(r.lemma)}>
                  <span class="row-title">{r.display}</span>
                  <span class="row-sub">{r.english}</span>
                </a>
                <button class="pill-link small" onclick={() => markKnown(r)}>Al bekend</button>
              </div>
            {:else}
              <a class="row fill" href={links.entry(r.id)}>
                <span class="row-main">
                  <span class="title-line">
                    <span class="row-title">{r.display} <span class="en">{r.english}</span></span>
                    {#if tab === 'busy'}<span class="left status-busy">{r.remaining}</span>{/if}
                  </span>
                  {#if tab === 'busy'}
                    <Segments done={r.learnedItems} total={r.totalItems} color={info.color} label="{r.learnedItems} van {r.totalItems} onderdelen geleerd" height={4} gap={3} />
                  {:else if r.forms}
                    <span class="row-sub">{r.forms}</span>
                  {/if}
                </span>
                <svg class="chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6" /></svg>
              </a>
            {/if}
          {/snippet}
        </VirtualList>
      {/key}
    {/if}
  {:else}
    <SkeletonRows count={8} tile={false} trailing={tab === 'new'} />
  {/if}
</main>

<BottomNav />

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  h1 {
    margin: 0 0 4px;
    font-size: 24px;
    font-weight: 700;
    line-height: 1.2;
  }
  .head .muted {
    font-size: 14px;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border: 1px solid var(--line);
    border-radius: 24px;
    padding: 4px;
  }
  .tabs button,
  .sort button {
    height: 38px;
    border: 0;
    border-radius: 19px;
    background: transparent;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-2);
    cursor: pointer;
  }
  .tabs button.on,
  .sort button.on {
    background: var(--ink);
    color: #fff;
    font-weight: 600;
  }
  .sort {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: -8px 0 -10px;
    font-size: 13px;
  }
  .sort div {
    display: flex;
    gap: 6px;
  }
  .sort button {
    height: 34px;
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    font-size: 12px;
  }
  .sort button.on {
    border-color: var(--ink);
  }
  .fill {
    height: 100%;
    box-sizing: border-box;
    padding: 8px 0;
  }
  .plain {
    text-decoration: none;
  }
  .en {
    font-weight: 400;
    font-size: 13px;
    color: var(--ink-3);
  }
  .title-line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: baseline;
  }
  .row-main :global(.bar) {
    margin-top: 6px;
  }
  .left {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .small {
    height: 38px;
    padding: 0 14px;
    font-size: 13px;
  }
  .empty {
    margin: 8px 0;
    font-size: 14px;
  }
</style>
