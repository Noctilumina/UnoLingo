<script lang="ts">
  /** Progress in Topografie: per area, how many places are learned and being learned. */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import { setArea } from '../lib/course.svelte'
  import { go, links } from '../lib/router.svelte'
  import { areas, loadArea, mainKind, provinceAreas, topoApi, type Area, type PlaceProgress } from '../lib/topo'

  type Row = { id: string; name: string; main: string; learned: number; learning: number; total: number }
  let rows = $state<Row[]>([])

  $effect(() => {
    // Areas load one by one; most users only have a few started.
    // Provinces only once started; the big areas always.
    const all = [...areas, ...provinceAreas]
    all.forEach((a, i) => {
      topoApi.progress(a.id).then(async (p: PlaceProgress[]) => {
        if (a.id.startsWith('p') && !p.length) return
        const area: Area = await loadArea(a.id)
        const k = mainKind(area)
        const mine = area.items.filter((x) => x.kind === k)
        const by = new Map(p.map((x) => [x.itemId, x]))
        const row = {
          id: a.id,
          name: a.name,
          main: k === 'prov' ? 'provincies' : k === 'gem' ? 'gemeenten' : 'landen',
          learned: mine.filter((x) => by.get(x.id)?.mastered).length,
          learning: mine.filter((x) => by.has(x.id) && !by.get(x.id)!.mastered).length,
          total: mine.length,
        }
        const next = [...rows.filter((r) => r.id !== a.id), row]
        rows = next.sort((x, y) => all.findIndex((q) => q.id === x.id) - all.findIndex((q) => q.id === y.id))
        void i
      })
    })
  })

  function open(id: string) {
    setArea(id)
    go(links.home())
  }
</script>

<AppHeader title="Voortgang" />

<main class="page narrow">
  <h2 class="label-caps">Per gebied</h2>
  <ul>
    {#each rows as r (r.id)}
      <li>
        <button onclick={() => open(r.id)}>
          <span class="t">{r.name}</span>
          <span class="s">{r.learned} van {r.total} {r.main} geleerd{r.learning ? ` · ${r.learning} aan het leren` : ''}</span>
          <span class="track"><span style:width="{r.total ? (r.learned / r.total) * 100 : 0}%"></span></span>
        </button>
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
  button {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 14px 0;
    border: 0;
    border-bottom: 1px solid var(--line);
    background: none;
    font: inherit;
    text-align: left;
    color: var(--ink);
    cursor: pointer;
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
    background: #3fa372;
  }
</style>
