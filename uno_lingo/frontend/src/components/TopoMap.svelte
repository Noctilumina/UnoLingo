<script lang="ts">
  /**
   * A real map of one topography area. Provinces or countries are always drawn; rivers, regions
   * and city dots when asked for. Colours come from `fills` (progress, right/wrong answers);
   * `show` is drawn highlighted. With `onTap`, provinces or countries can be tapped.
   */
  import type { Area, Place } from '../lib/topo'

  let {
    area,
    fills = {},
    show = null,
    rivers = false,
    regions = false,
    dots = [],
    onTap,
    label = 'Kaart',
  }: {
    area: Area
    fills?: Record<string, string>
    show?: Place | null
    rivers?: boolean
    regions?: boolean
    /** Places drawn as dots (cities, capitals); the shown one stands out. */
    dots?: Place[]
    onTap?: (place: Place) => void
    label?: string
  } = $props()

  const LAND = '#E1E6EB'
  const HI = '#7C5CFF'
  const id = `clip-${Math.random().toString(36).slice(2, 8)}`
  const lands = $derived(area.items.filter((i) => (i.kind === 'prov' || i.kind === 'country' || i.kind === 'gem') && i.d))
  const riverItems = $derived(area.items.filter((i) => i.kind === 'river'))
  const regionItems = $derived(area.items.filter((i) => i.kind === 'region'))
  // Strokes stay about one screen pixel wide whatever the size of the map.
  const unit = $derived(area.w / 360)
  const shownArea = $derived(show && (show.kind === 'prov' || show.kind === 'country' || show.kind === 'gem') ? show : null)
  const fillOf = (p: Place) => fills[p.id] ?? (shownArea?.id === p.id ? HI : LAND)
</script>

<svg viewBox="0 0 {area.w} {area.h}" role="img" aria-label={label} class={{ tappable: !!onTap }}>
  <rect width={area.w} height={area.h} fill="#DCEBF7" />
  {#each area.base as d, i (i)}
    <path {d} fill="#F3F4F6" stroke="#E4E7EB" stroke-width={unit} />
  {/each}
  {#if area.clip}
    <defs><clipPath {id}><path d={area.clip} /></clipPath></defs>
  {/if}
  {#each lands as p (p.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <path
      d={p.d}
      fill={fillOf(p)}
      stroke="#fff"
      stroke-width={unit * 1.1}
      stroke-linejoin="round"
      onclick={onTap ? () => onTap(p) : undefined}
    />
  {/each}
  {#if regions || show?.kind === 'region'}
    {#each regionItems.filter((r) => regions || r.id === show?.id) as r (r.id)}
      <path d={r.d} fill={r.id === show?.id ? '#3FA372' : '#3FA372'} fill-opacity={r.id === show?.id ? 0.75 : 0.25} stroke={r.id === show?.id ? '#2B7A53' : 'none'} stroke-width={unit} />
    {/each}
  {/if}
  {#if rivers || show?.kind === 'river'}
    <g clip-path={area.clip ? `url(#${id})` : undefined}>
      {#each riverItems.filter((r) => rivers || r.id === show?.id) as r (r.id)}
        <path d={r.d} fill="none" stroke={r.id === show?.id ? '#1F5FCC' : '#8EC5FF'} stroke-width={unit * (r.id === show?.id ? 3.2 : 1.6)} stroke-linecap="round" stroke-linejoin="round" />
      {/each}
    </g>
  {/if}
  <!-- A small country that is asked about: a ring around it, so it can be seen. -->
  {#if shownArea?.small && shownArea.p}
    <circle cx={shownArea.p[0]} cy={shownArea.p[1]} r={unit * 9} fill="none" stroke={HI} stroke-width={unit * 2.4} />
  {/if}
  {#each dots as c (c.id)}
    {#if c.p}
      <circle cx={c.p[0]} cy={c.p[1]} r={unit * (c.id === show?.id ? 5.5 : 3.4)} fill={c.id === show?.id ? HI : '#333'} stroke="#fff" stroke-width={unit * 1.3} />
    {/if}
  {/each}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 14px;
    touch-action: manipulation;
  }
  .tappable path {
    cursor: pointer;
  }
</style>
