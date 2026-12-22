<script lang="ts">
  /** Home of the Geschiedenis course: the timeline filling in as you learn, practise, the ten tijdvakken. */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import CourseSwitcher from '../components/CourseSwitcher.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import Tijdbalk from '../components/Tijdbalk.svelte'
  import { links } from '../lib/router.svelte'
  import { geschiedenisApi, loadItems, tijdvakken, type HistItem } from '../lib/geschiedenis'
  import type { PlaceProgress } from '../lib/topo'

  let items = $state<HistItem[] | null>(null)
  let progress = $state<Map<string, PlaceProgress>>(new Map())

  $effect(() => {
    Promise.all([loadItems(), geschiedenisApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const of = (tv?: number) => (items ?? []).filter((i) => !tv || i.tv === tv)
  const learned = (tv?: number) => of(tv).filter((i) => progress.get(i.id)?.mastered).length
  const learning = (tv?: number) => of(tv).filter((i) => progress.has(i.id) && !progress.get(i.id)!.mastered).length
  const fill = $derived(tijdvakken.map((t) => (of(t.n).length ? learned(t.n) / of(t.n).length : 0)))
</script>

<AppHeader><CourseSwitcher /></AppHeader>

<main class="page">
  {#if items}
    <section class="hero">
      <h1>Geschiedenis</h1>
      <span class="sub">{learned()} van {items.length} geleerd · {learning()} aan het leren</span>
      <Tijdbalk height={28} {fill} />
      <a class="btn-primary" href={links.geschiedenisOefenen()}>Oefenen</a>
    </section>

    <h2 class="label-caps">Tijdvakken</h2>
    <ul class="tijdvakken">
      {#each tijdvakken as t (t.n)}
        <li>
          <a href={links.geschiedenisOefenen(t.n)}>
            <span class="num" style:background={t.color}>{t.n}</span>
            <span class="text"><span class="name">{t.name}</span><span class="when">{t.label}</span></span>
            <span class="count">{learned(t.n)} van {of(t.n).length}</span>
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <section class="hero"><Skeleton width="40%" height={28} /><Skeleton width="60%" height={14} /><Skeleton height={28} /><Skeleton height={52} radius={26} /></section>
  {/if}
</main>

<BottomNav />

<style>
  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 18px 0 14px;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-size: 28px;
  }
  .sub {
    font-size: 14px;
    color: var(--ink-3);
  }
  .hero .btn-primary {
    align-self: stretch;
    margin-top: 6px;
  }
  h2 {
    margin: 18px 0 6px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }
  .num {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    border-radius: 8px;
    color: #fff;
    font-weight: 700;
    font-size: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name {
    font-weight: 600;
    font-size: 15px;
  }
  .when,
  .count {
    font-size: 12px;
    color: var(--ink-3);
  }
  .count {
    flex-shrink: 0;
  }
</style>
