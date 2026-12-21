<script lang="ts">
  /**
   * The outlined word-type shapes behind every screen: three large ones partly off the edges,
   * a few medium ones in the open spaces and small ones spread evenly, never overlapping.
   * Laid out once per screen size; the same layout every time.
   */
  import { backgrounds, theme } from '../lib/theme.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let { hidden = false }: { hidden?: boolean } = $props()

  let width = $state(window.innerWidth)
  let height = $state(window.innerHeight)
  const shapes = Object.values(wordTypes).map((t) => t.shape)

  type Shape = { x: number; y: number; s: number; rot: number; k: number }

  const layout = $derived.by(() => {
    let seed = 11
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
    const placed: (Shape & { r: number })[] = []
    const fits = (x: number, y: number, r: number) => !placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 10)
    const put = (x: number, y: number, s: number, k: number) => placed.push({ x, y, s, r: s * 0.6, rot: rnd() * 360, k })
    const w = width, h = height
    const big = Math.min(170, Math.max(120, w * 0.42))
    put(w + 2, h * 0.14, big, 0)
    put(-6, h * 0.56, big * 0.9, 2)
    put(w - 10, h * 0.9, big * 0.84, 3)
    const spread = (count: number, min: number, max: number, cell: number) => {
      let n = 0
      for (let gy = 0; gy < h && n < count; gy += cell)
        for (let gx = 0; gx < w && n < count; gx += cell) {
          if (rnd() < 0.45) continue
          const s = min + rnd() * (max - min)
          const x = gx + rnd() * cell, y = gy + rnd() * cell
          if (fits(x, y, s * 0.6)) {
            put(x, y, s, n % 4)
            n++
          }
        }
    }
    spread(Math.round((w * h) / 64000), 46, 70, 170)
    spread(Math.round((w * h) / 23000), 14, 26, 95)
    return placed
  })

  const look = $derived(backgrounds[theme.background])
</script>

<svelte:window
  onresize={() => {
    width = window.innerWidth
    height = window.innerHeight
  }}
/>

{#if !hidden}
  <div class="backdrop" aria-hidden="true" style:background={look.bg}>
    {#each look.fill && !theme.hideShapes ? layout : [] as p, i (i)}
      <svg
        width={p.s}
        height={p.s}
        viewBox="0 0 54 54"
        style:left="{p.x - p.s / 2}px"
        style:top="{p.y - p.s / 2}px"
        style:transform="rotate({p.rot}deg)"
        ><path d={shapes[p.k]} fill={look.fill} stroke="#fff" stroke-width={p.s > 100 ? 3.5 : p.s > 40 ? 3 : 2.2} stroke-linejoin="round" vector-effect="non-scaling-stroke" /></svg
      >
    {/each}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    /* Behind the page content, above the page colour. */
    z-index: -1;
    pointer-events: none;
    overflow: hidden;
  }
  svg {
    position: absolute;
    overflow: visible;
  }
</style>
