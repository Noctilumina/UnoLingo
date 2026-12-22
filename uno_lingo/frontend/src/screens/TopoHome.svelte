<script lang="ts">
  /** Home of the Topografie course: the area, its map with what you know, and its subjects. */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import CourseSwitcher from '../components/CourseSwitcher.svelte'
  import TopoMap from '../components/TopoMap.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import { course, setArea } from '../lib/course.svelte'
  import { links } from '../lib/router.svelte'
  import { areas, isProvince, kindInfo, loadArea, mainKind, provinceAreas, topoApi, type Area, type PlaceProgress } from '../lib/topo'

  let area = $state<Area | null>(null)
  let choosingProvince = $state(false)
  let progress = $state<Map<string, PlaceProgress>>(new Map())

  $effect(() => {
    const id = course.area
    area = null
    Promise.all([loadArea(id), topoApi.progress(id)]).then(([a, p]) => {
      if (course.area !== id) return
      area = a
      progress = new Map(p.map((x) => [x.itemId, x]))
    })
  })

  const DONE = '#9EDFD3'
  const LEARNING = '#FFD98A'
  const main = $derived(area ? mainKind(area) : 'prov')
  const fills = $derived.by(() => {
    const f: Record<string, string> = {}
    for (const p of area?.items ?? []) {
      const g = progress.get(p.id)
      if (p.kind === main && g) f[p.id] = g.mastered ? DONE : LEARNING
    }
    return f
  })
  const count = (kind: string, test: (g?: PlaceProgress) => boolean) => (area?.items ?? []).filter((i) => i.kind === kind && test(progress.get(i.id))).length
  const total = (kind: string) => (area?.items ?? []).filter((i) => i.kind === kind).length
</script>

<AppHeader><CourseSwitcher /></AppHeader>

<main class="page">
  <div class="areas" data-no-swipe role="tablist" aria-label="Gebied">
    {#each areas.slice(0, 1) as a (a.id)}
      <button role="tab" aria-selected={course.area === a.id} class={{ on: course.area === a.id }} onclick={() => setArea(a.id)}>{a.name}</button>
    {/each}
    <!-- One province at a time: its municipalities, towns and rivers. -->
    <button role="tab" aria-selected={isProvince(course.area)} aria-haspopup="listbox" class={{ on: isProvince(course.area) }} onclick={() => (choosingProvince = !choosingProvince)}>
      {isProvince(course.area) ? provinceAreas.find((p) => p.id === course.area)?.name : 'Provincie'} ▾
    </button>
    {#each areas.slice(1) as a (a.id)}
      <button role="tab" aria-selected={course.area === a.id} class={{ on: course.area === a.id }} onclick={() => setArea(a.id)}>{a.name}</button>
    {/each}
  </div>
  {#if choosingProvince}
    <div class="provinces" role="listbox" aria-label="Kies een provincie">
      {#each provinceAreas as p (p.id)}
        <button role="option" aria-selected={course.area === p.id} class={{ on: course.area === p.id }} onclick={() => { setArea(p.id); choosingProvince = false }}>{p.name}</button>
      {/each}
    </div>
  {/if}

  {#if area}
    <section class="hero">
      <div class="map"><TopoMap {area} {fills} rivers={!!area.clip} label="Kaart van {area.name}" /></div>
      <div class="legend" aria-hidden="true">
        <span><i style:background={DONE}></i>Geleerd</span>
        <span><i style:background={LEARNING}></i>Aan het leren</span>
        <span><i style:background="#E1E6EB"></i>Nog niet</span>
      </div>
      <span class="sub">
        {count(main, (g) => !!g?.mastered)} van {total(main)} {kindInfo[main].label.toLowerCase()} geleerd · {count(main, (g) => !!g && !g.mastered)} aan het leren
      </span>
      <a class="btn-primary" href={links.topoOefenen(area.id)}>Oefenen</a>
    </section>

    <div class="kinds">
      {#each area.kinds as [k, name] (k)}
        <a class="kind" href={links.topoOefenen(area.id, k)}>
          <span class="tile" style:background={kindInfo[k].tint}>
            <svg aria-hidden="true" width="40" height="40" viewBox="0 0 54 54">
              {#if k === 'river' || k === 'river2'}
                <path d={kindInfo[k].icon} fill="none" stroke={kindInfo[k].color} stroke-width="5" stroke-linecap="round" />
              {:else}
                <path d={kindInfo[k].icon} fill={kindInfo[k].color} fill-rule="evenodd" />
              {/if}
            </svg>
          </span>
          <span class="name">{name}</span>
          <span class="status">{count(k, (g) => !!g?.mastered)} van {total(k)} geleerd</span>
        </a>
      {/each}
    </div>
  {:else}
    <section class="hero"><Skeleton height={300} radius={14} /><Skeleton width="60%" height={14} /><Skeleton height={52} radius={26} /></section>
  {/if}
</main>

<BottomNav />

<style>
  .areas {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    margin: 0 -20px 14px;
    padding: 2px 20px;
    scrollbar-width: none;
  }
  .areas::-webkit-scrollbar {
    display: none;
  }
  .areas button {
    flex-shrink: 0;
    padding: 9px 14px;
    border: 0;
    border-radius: 20px;
    background: #f2f2f2;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
  .areas button.on {
    background: var(--ink);
    color: #fff;
  }
  .provinces {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: -4px 0 14px;
    padding: 10px;
    border-radius: var(--radius-card);
    background: #f6f6f6;
  }
  .provinces button {
    padding: 10px 6px;
    border: 0;
    border-radius: 12px;
    background: #fff;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
  .provinces button.on {
    background: var(--ink);
    color: #fff;
  }
  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 14px;
    border-radius: var(--radius-card);
    background: #fff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  .map {
    width: 100%;
    max-width: 420px;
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
  .legend i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-3);
    text-align: center;
  }
  .hero .btn-primary {
    align-self: stretch;
  }
  .kinds {
    margin-top: 16px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .kind {
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: inherit;
    text-decoration: none;
  }
  .tile {
    height: 90px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 4px;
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
