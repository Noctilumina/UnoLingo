<script lang="ts">
  /** Progress in Cultuur: per topic, how many items are learned and being learned. */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import { links } from '../lib/router.svelte'
  import { cultuurApi, loadItems, topics, type CultureItem } from '../lib/cultuur'
  import type { PlaceProgress } from '../lib/topo'

  let items = $state<CultureItem[]>([])
  let progress = $state<Map<string, PlaceProgress>>(new Map())

  $effect(() => {
    Promise.all([loadItems(), cultuurApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const rows = $derived(
    topics.map((t) => {
      const mine = items.filter((i) => i.topic === t.id)
      return {
        t,
        total: mine.length,
        learned: mine.filter((i) => progress.get(i.id)?.mastered).length,
        learning: mine.filter((i) => progress.has(i.id) && !progress.get(i.id)!.mastered).length,
      }
    }),
  )
</script>

<AppHeader title="Voortgang" />

<main class="page narrow">
  <h2 class="label-caps">Per onderwerp</h2>
  <ul>
    {#each rows as r (r.t.id)}
      <li>
        <a href={links.cultuurOefenen(r.t.id)}>
          <span class="t">{r.t.name}</span>
          <span class="s">{r.learned} van {r.total} geleerd{r.learning ? ` · ${r.learning} aan het leren` : ''}</span>
          <span class="track"><span style:width="{r.total ? (r.learned / r.total) * 100 : 0}%" style:background={r.t.color}></span></span>
        </a>
      </li>
    {/each}
  </ul>
</main>

<BottomNav />

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  a {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    text-decoration: none;
  }
  .t {
    font-weight: 600;
  }
  .s {
    font-size: 13px;
    color: var(--ink-3);
  }
  .track {
    height: 6px;
    border-radius: 3px;
    background: #eee;
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    border-radius: 3px;
  }
</style>
