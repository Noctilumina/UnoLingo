<script lang="ts">
  /** Home of the Cultuur course: what you know, a button to practise, and the eight topics. */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import CourseSwitcher from '../components/CourseSwitcher.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import { links } from '../lib/router.svelte'
  import { cultuurApi, loadItems, topics, type CultureItem } from '../lib/cultuur'
  import type { PlaceProgress } from '../lib/topo'

  let items = $state<CultureItem[] | null>(null)
  let progress = $state<Map<string, PlaceProgress>>(new Map())

  $effect(() => {
    Promise.all([loadItems(), cultuurApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const of = (topic?: string) => (items ?? []).filter((i) => !topic || i.topic === topic)
  const learned = (topic?: string) => of(topic).filter((i) => progress.get(i.id)?.mastered).length
  const learning = (topic?: string) => of(topic).filter((i) => progress.has(i.id) && !progress.get(i.id)!.mastered).length
</script>

<AppHeader><CourseSwitcher /></AppHeader>

<main class="page">
  {#if items}
    <section class="hero">
      <h1>Cultuur</h1>
      <span class="sub">{learned()} van {items.length} geleerd · {learning()} aan het leren</span>
      <a class="btn-primary" href={links.cultuurOefenen()}>Oefenen</a>
    </section>

    <h2 class="label-caps">Onderwerpen</h2>
    <div class="topics">
      {#each topics as t (t.id)}
        <a class="topic" href={links.cultuurOefenen(t.id)}>
          <span class="tile" style:background={t.tint}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={t.color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={t.icon} /></svg>
          </span>
          <span class="name">{t.name}</span>
          <span class="status">{learned(t.id)} van {of(t.id).length} geleerd</span>
        </a>
      {/each}
    </div>
  {:else}
    <section class="hero"><Skeleton width="40%" height={28} /><Skeleton width="60%" height={14} /><Skeleton height={52} radius={26} /></section>
  {/if}
</main>

<BottomNav />

<style>
  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 18px 14px 14px;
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
    margin: 18px 0 10px;
  }
  .topics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .topic {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    color: inherit;
    text-decoration: none;
  }
  .tile {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .name {
    font-weight: 600;
    font-size: 14px;
  }
  .status {
    font-size: 12px;
    color: var(--ink-3);
  }
</style>
