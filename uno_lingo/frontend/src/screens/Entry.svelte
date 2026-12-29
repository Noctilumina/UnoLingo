<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import LookupText from '../components/LookupText.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import Segments from '../components/Segments.svelte'
  import Sheet from '../components/Sheet.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type EntryDetail, type ItemInfo } from '../lib/api'
  import { back, go, links } from '../lib/router.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let { id }: { id: string } = $props()

  let detail = $state<EntryDetail | null>(null)
  let picked = $state<ItemInfo | null>(null)

  $effect(() => {
    api.entry(id).then((d) => (detail = d))
  })

  const info = $derived(detail ? wordTypes[detail.row.type] : null)

  const itemTitle = (i: ItemInfo) => {
    switch (i.kind) {
      case 'meaning':
        return 'Betekenis'
      case 'article':
        return 'Lidwoord'
      case 'plural':
        return 'Meervoud'
      default:
        return i.person ?? ''
    }
  }

  const groups = $derived.by(() => {
    if (!detail) return []
    const out: { title: string; items: ItemInfo[] }[] = []
    for (const item of detail.items) {
      const title = item.kind === 'form' || item.kind === 'tense' ? (item.group ?? 'Vormen') : 'Woord'
      const g = out.find((x) => x.title === title)
      if (g) g.items.push(item)
      else out.push({ title, items: [item] })
    }
    // Two columns read as singular | plural: ik wij / jij jullie / hij zij.
    const columnOrder = ['ik', 'wij', 'jij', 'jullie', 'hij', 'zij']
    for (const g of out) {
      if (g.title !== 'Tegenwoordige tijd') continue
      g.items.sort((a, b) => columnOrder.indexOf(a.id.split(':f-')[1]) - columnOrder.indexOf(b.id.split(':f-')[1]))
    }
    return out
  })

  async function toggleKnown() {
    if (detail) detail = await api.setKnown(detail.row.id, !detail.known)
  }
</script>

<AppHeader back={() => back(links.voortgang())} />

<main class="page narrow">
  {#if detail && info}
    <section class="head">
      <WordTypeTile type={detail.row.type} size={64} radius={18} />
      <div>
        <h1>{detail.row.display}</h1>
        <span class="sub">{detail.row.english} · {detail.wordClass ?? info.singular.toLowerCase()}</span>
        {#if detail.altArticle}<span class="sub">ook goed: {detail.altArticle} {detail.row.lemma}</span>{/if}
      </div>
    </section>

    <section class="progress">
      <span class="line">
        <strong>{detail.row.learnedItems} van {detail.row.totalItems} onderdelen geleerd</strong>
        {#if detail.known}<span class="muted">Al bekend</span>{/if}
      </span>
      <Segments done={detail.known ? detail.row.totalItems : detail.row.learnedItems} total={detail.row.totalItems} color={info.color} label="{detail.row.learnedItems} van {detail.row.totalItems} onderdelen geleerd" />
    </section>

    {#each groups as g (g.title)}
      <section>
        <h2 class="label-caps">{g.title}</h2>
        <div class={['grid', { two: g.title !== 'Woord' }]}>
          {#each g.items as item (item.id)}
            <button class="item" onclick={() => (picked = item)}>
              <span class="what">
                <span class="muted">{itemTitle(item)}</span>
                <strong>{item.value}</strong>
              </span>
              {#if item.learned || detail.known}
                <svg role="img" aria-label="geleerd" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--good-line)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
              {:else}
                <span class="reps" aria-label="{item.repsDone} van {item.repsTotal} keer goed">{item.repsDone}/{item.repsTotal}</span>
              {/if}
            </button>
          {/each}
        </div>
      </section>
    {/each}

    {#if detail.meanings[0]?.exampleNl}
      <p class="example"><span class="ex-label">Voorbeeld</span><em><LookupText text={detail.meanings[0].exampleNl} /></em><br /><span class="muted">{detail.meanings[0].exampleEn}</span></p>
    {/if}

    <div class="actions">
      <a class="btn-primary" href={links.oefenen(`entry:${detail.row.id}`)}>Oefen dit woord</a>
      <a class="btn-secondary" href={links.woord(detail.row.lemma)}>Bekijk in woordenboek</a>
      <button class="text-link center" onclick={toggleKnown}>
        {detail.known ? 'Toch weer oefenen' : 'Markeer als al bekend'}
      </button>
    </div>
  {:else}
    <section class="head" role="status" aria-label="Laden…">
      <Skeleton width="64px" height={64} radius={18} />
      <div><Skeleton width="160px" height={30} /><Skeleton width="200px" height={13} /></div>
    </section>
    <Skeleton height={6} radius={3} />
    <SkeletonRows count={6} tile={false} />
  {/if}
</main>

{#if picked && detail}
  <Sheet label="Oefen {picked.value}" onclose={() => (picked = null)}>
    <div class="sheet-head">
      <span class="label-caps">{picked.kind === 'form' ? (picked.prompt ?? picked.group) : itemTitle(picked)}</span>
      <h2>{picked.kind === 'form' ? `${picked.person ?? ''} ${picked.value}`.trim() : picked.value}</h2>
      <span class="muted">{detail.row.lemma} · {picked.learned || detail.known ? 'geleerd' : picked.repsDone === 0 ? 'nog niet geoefend' : `${picked.repsDone} van ${picked.repsTotal} keer goed`}</span>
    </div>
    <button class="btn-primary" onclick={() => go(links.oefenen(`item:${picked!.id}`))}>
      Oefen {picked.kind === 'form' ? 'deze vorm' : picked.kind === 'tense' ? 'deze tijd' : 'dit onderdeel'}
    </button>
    <button class="btn-secondary" onclick={() => (picked = null)}>Annuleer</button>
  </Sheet>
{/if}

<style>
  .head {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .head > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  h1 {
    margin: 0;
    font-size: 30px;
    font-weight: 700;
  }
  .sub {
    font-size: 14px;
    color: var(--ink-2);
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
  }
  .line strong {
    font-weight: 600;
  }
  h2.label-caps {
    margin-bottom: 4px;
    font-size: 12px;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    column-gap: 16px;
  }
  .grid.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .item {
    min-height: var(--tap);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid var(--line);
    background: none;
    text-align: left;
    font-size: 14px;
    cursor: pointer;
  }
  .what {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .what strong {
    font-weight: 600;
  }
  .reps {
    font-size: 12px;
    color: var(--ink-3);
  }
  .example {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
  }
  .actions {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .center {
    align-self: center;
  }
  .sheet-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .sheet-head h2 {
    margin: 0;
    font-size: 26px;
  }
</style>
