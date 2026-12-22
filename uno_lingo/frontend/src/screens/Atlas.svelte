<script lang="ts">
  /**
   * The Atlas, Topografie's counterpart of the dictionary: every place of the chosen area, to
   * search and to look up on the map. With a place chosen, it is shown on the map with its facts.
   */
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import TopoMap from '../components/TopoMap.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import { course } from '../lib/course.svelte'
  import { links } from '../lib/router.svelte'
  import { areaName, kindInfo, loadArea, topoApi, type Area, type Place, type PlaceProgress } from '../lib/topo'

  let { id }: { id: string } = $props()

  let area = $state<Area | null>(null)
  let progress = $state(new Map<string, PlaceProgress>())
  let query = $state('')

  const areaId = $derived(id ? id.split('-')[0] : course.area)
  $effect(() => {
    const a = areaId
    Promise.all([loadArea(a), topoApi.progress(a)]).then(([x, p]) => {
      area = x
      progress = new Map(p.map((g) => [g.itemId, g]))
    })
  })

  const place = $derived(area?.items.find((i) => i.id === id) ?? null)
  const byId = (pid?: string) => area?.items.find((i) => i.id === pid)
  const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const results = $derived.by(() => {
    if (!area) return []
    const q = fold(query.trim())
    return area.items.filter((i) => !q || fold(i.name).includes(q))
  })
  const status = (p: Place) => {
    const g = progress.get(p.id)
    return g?.mastered ? 'Geleerd' : g ? 'Aan het leren' : 'Nog niet geoefend'
  }
  const capitalOf = (p: Place) => area?.items.find((i) => i.kind === 'cap' && i.of === p.id)
  const citiesIn = (p: Place) => area?.items.filter((i) => i.kind === 'city' && i.in === p.id) ?? []
  const describe = (p: Place) => {
    if (p.kind === 'cap') return `Hoofdstad van ${byId(p.of)?.name ?? ''}`
    if (p.kind === 'city') return `Stad in ${byId(p.in)?.name ?? ''}`
    if (p.kind === 'region' || p.kind === 'water') return p.sub ?? 'Gebied'
    if (p.kind === 'river2') return 'Kleinere rivier'
    const cap = capitalOf(p)
    return `${kindInfo[p.kind].one[0].toUpperCase()}${kindInfo[p.kind].one.slice(1)}${cap ? ` · hoofdstad ${cap.name}` : ''}`
  }
  const shown = $derived(place ? (place.kind === 'cap' ? byId(place.of) ?? place : place) : null)
  const dots = $derived(place ? (place.kind === 'cap' || place.kind === 'city' ? [place] : citiesIn(place)) : [])
  // Zoomed in on the province or country the place belongs to (not on the smallest countries).
  const focus = $derived.by(() => {
    if (!place) return null
    if (place.kind === 'city') return byId(place.in) ?? null
    if (place.kind === 'cap') return byId(place.of) ?? null
    if ((place.kind === 'prov' || place.kind === 'country') && !place.small) return place
    return null
  })
</script>

{#if place && area}
  <AppHeader back={links.atlas()} title="Atlas" />
  <main class="page narrow">
    <h1>{place.name}</h1>
    <p class="sub">{describe(place)} · {status(place)}</p>
    <div class="map"><TopoMap {area} show={shown} {dots} {focus} rivers={place.kind === 'river' || !!area.clip} regions={place.kind === 'region'} label="{place.name} op de kaart" /></div>
    {#if capitalOf(place) || citiesIn(place).length}
      <ul class="list">
        {#each [capitalOf(place), ...citiesIn(place)].filter((x) => !!x) as c (c!.id)}
          <li><a href={links.atlas(c!.id)}><span class="dot" style:background={kindInfo[c!.kind].color}></span><span class="t">{c!.name}</span><span class="s">{c!.kind === 'cap' ? 'hoofdstad' : 'stad'}</span></a></li>
        {/each}
      </ul>
    {/if}
    <a class="btn-primary" href={links.topoOefenen(area.id)}>Oefen {area.name}</a>
  </main>
{:else}
  <AppHeader title="Atlas" />
  <main class="page">
    <label class="search">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
      <input type="search" bind:value={query} placeholder="Zoek in {areaName(areaId)}" />
    </label>
    {#if area}
      {#if !query.trim()}<div class="map"><TopoMap {area} rivers={!!area.clip} label="Kaart van {area.name}" /></div>{/if}
      {#each area.kinds as [k, name] (k)}
        {@const rows = results.filter((r) => r.kind === k)}
        {#if rows.length}
          <h2 class="label-caps">{name}</h2>
          <ul class="list">
            {#each rows as r (r.id)}
              <li><a href={links.atlas(r.id)}><span class="dot" style:background={kindInfo[r.kind].color}></span><span class="t">{r.name}</span><span class="s">{status(r)}</span></a></li>
            {/each}
          </ul>
        {/if}
      {/each}
      <p class="credit">Kaarten: Kadaster (TOP250NL, CC BY 4.0), CBS en Natural Earth.</p>
    {:else}
      <Skeleton height={280} radius={14} />
    {/if}
  </main>
{/if}

<BottomNav />

<style>
  h1 {
    margin: 4px 0 4px;
    font-size: 28px;
  }
  .sub {
    margin: 0 0 12px;
    color: var(--ink-3);
    font-size: 14px;
  }
  .map {
    margin: 8px 0 14px;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 50px;
    padding: 0 16px;
    border: 1.5px solid var(--ink);
    border-radius: 25px;
  }
  .search input {
    flex: 1;
    border: 0;
    outline: 0;
    font: inherit;
    font-size: 16px;
    background: none;
  }
  h2 {
    margin: 18px 0 4px;
  }
  .credit {
    margin: 8px 0 24px;
    color: var(--ink-3);
    font-size: 12px;
  }
  .list {
    list-style: none;
    margin: 0 0 16px;
    padding: 0;
  }
  .list a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .t {
    flex: 1;
    font-weight: 600;
  }
  .s {
    font-size: 12px;
    color: var(--ink-3);
  }
</style>
