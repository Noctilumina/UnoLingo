<script lang="ts">
  /**
   * A real map of one topography area. Provinces or countries and lakes are always drawn; rivers,
   * regions and city dots when asked for; smaller rivers and seas only when they are shown. Colours come from `fills` (progress, right/wrong answers);
   * `show` is drawn highlighted. With `onTap`, provinces or countries can be tapped. With `focus`
   * the map zooms in on that province or country; the land around it is drawn paler.
   */
  import { bounds, type Area, type Place } from '../lib/topo'

  let {
    area,
    fills = {},
    show = null,
    rivers = false,
    regions = false,
    dots = [],
    onTap,
    focus = null,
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
    /** A province or country to zoom in on. */
    focus?: Place | null
    label?: string
  } = $props()

  const LAND = '#E1E6EB'
  const HI = '#7C5CFF'
  const WATER = '#DCEBF7'
  const WATER_HI = '#5B9BE6'
  const RIVER_HI = '#1F5FCC'
  /** Towns that are not asked about. */
  const GREY = '#7A838C'
  const id = `clip-${Math.random().toString(36).slice(2, 8)}`
  const lands = $derived(area.items.filter((i) => (i.kind === 'prov' || i.kind === 'country' || i.kind === 'gem') && i.d))
  const riverItems = $derived(area.items.filter((i) => i.kind === 'river' || (i.kind === 'river2' && i.id === show?.id)))
  const lakes = $derived(area.items.filter((i) => i.kind === 'water' && !i.under))
  const sea = $derived(show?.kind === 'water' && show.under ? show : null)
  const regionItems = $derived(area.items.filter((i) => i.kind === 'region'))
  // The part of the map shown: all of it, or the focus with a margin, in the map's own shape.
  const box = $derived.by((): [number, number, number, number] => {
    if (!focus?.d) return [0, 0, area.w, area.h]
    const [x0, y0, x1, y1] = bounds(focus)
    const pad = Math.max(x1 - x0, y1 - y0) * 0.08
    let w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad
    const aspect = area.w / area.h
    if (w / h < aspect) w = h * aspect
    else h = w / aspect
    return [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h]
  })
  // Strokes stay about one screen pixel wide whatever the size of the map.
  const unit = $derived(box[2] / 360)
  // A town drawn as its own outline when that is big enough to see; else a dot.
  const outlined = (c: Place) => {
    if (!c.d) return false
    const [x0, y0, x1, y1] = bounds(c)
    return Math.max(x1 - x0, y1 - y0) > unit * 9
  }
  const shownArea = $derived(show && (show.kind === 'prov' || show.kind === 'country' || show.kind === 'gem') ? show : null)
  const fillOf = (p: Place) => fills[p.id] ?? (shownArea?.id === p.id ? HI : focus && focus.id !== p.id ? '#F3F4F6' : LAND)
</script>

<svg viewBox={box.join(' ')} role="img" aria-label={label} class={{ tappable: !!onTap }}>
  <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill={WATER} />
  <!-- A sea that is asked about lies under the land, so the land gives it its coast. -->
  {#if sea?.d}
    {#if sea.cut}<defs><clipPath id="{id}-sea"><path d={sea.cut} /></clipPath></defs>{/if}
    <path d={sea.d} fill={WATER_HI} clip-path={sea.cut ? `url(#${id}-sea)` : undefined} />
  {/if}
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
  <!-- Towns drawn as their own outline lie under the water, so a river runs through them. -->
  {#each dots.filter(outlined) as c (c.id)}
    <!-- A stroke in the same colour joins the pieces of a town into one shape. -->
    <path d={c.d} fill={c.id === show?.id ? HI : GREY} fill-opacity={c.id === show?.id ? 1 : 0.45} stroke={c.id === show?.id ? HI : GREY} stroke-opacity={c.id === show?.id ? 1 : 0.45} stroke-width={unit * 2.4} stroke-linejoin="round" />
  {/each}
  <!-- Rivers, canals and harbours inside the land, which the province shapes cover. -->
  {#if area.wet}<path d={area.wet} fill={WATER} stroke="#A9CBEC" stroke-width={unit * 0.7} stroke-linejoin="round" />{/if}
  {#each lakes as w (w.id)}
    <path d={w.d} fill={w.id === show?.id ? WATER_HI : WATER} stroke={w.id === show?.id ? RIVER_HI : 'none'} stroke-width={unit * 0.8} />
  {/each}
  {#if regions || show?.kind === 'region'}
    {#each regionItems.filter((r) => regions || r.id === show?.id) as r (r.id)}
      <path d={r.d} fill="#3FA372" fill-opacity={r.id === show?.id ? 0.75 : 0.25} stroke={r.id === show?.id && !r.soft ? '#2B7A53' : 'none'} stroke-width={unit} />
    {/each}
  {/if}
  {#if rivers || show?.kind === 'river' || show?.kind === 'river2'}
    <g clip-path={area.clip ? `url(#${id})` : undefined}>
      {#each riverItems.filter((r) => rivers || r.id === show?.id) as r (r.id)}
        {#if r.f}<path d={r.f} fill={r.id === show?.id ? RIVER_HI : '#8EC5FF'} stroke={r.id === show?.id ? RIVER_HI : 'none'} stroke-width={unit * 1.6} stroke-linejoin="round" />{/if}
        {#if r.d}<path d={r.d} fill="none" stroke={r.id === show?.id ? RIVER_HI : '#8EC5FF'} stroke-width={unit * (r.id === show?.id ? 3.2 : 1.6)} stroke-linecap="round" stroke-linejoin="round" />{/if}
      {/each}
    </g>
  {/if}
  <!-- A small country, municipality, lake or region that is asked about: a ring around it, so it can be seen. -->
  {#if show?.small && show.p}
    <circle cx={show.p[0]} cy={show.p[1]} r={unit * 9} fill="none" stroke={show.kind === 'water' ? RIVER_HI : show.kind === 'region' ? '#2B7A53' : HI} stroke-width={unit * 2.4} />
  {/if}
  {#each dots as c (c.id)}
    {#if !outlined(c) && c.p}
      <circle cx={c.p[0]} cy={c.p[1]} r={unit * (c.id === show?.id ? 5.5 : 3.4)} fill={c.id === show?.id ? HI : GREY} stroke="#fff" stroke-width={unit * 1.3} />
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
