<script lang="ts">
  /**
   * The timeline of Geschiedenis: the ten tijdvakken side by side, each a tenth wide. A tijdvak can
   * be lit (`on`), filled as far as it is learned (`fill`, 0–1 per tijdvak), and events can show as
   * dots on it.
   */
  import { position, tijdvakken } from '../lib/geschiedenis'

  let {
    height = 14,
    on = null,
    fill = null,
    dots = [],
    middle = '1600',
  }: {
    height?: number
    on?: number | null
    fill?: number[] | null
    dots?: { year: number; tv: number; label?: string }[]
    middle?: string
  } = $props()

  const opacity = (n: number) => (fill ? 0.25 + 0.75 * (fill[n - 1] ?? 0) : on == null ? 1 : on === n ? 1 : 0.18)
</script>

<div class="tijdbalk">
  <div class="bar" style:height="{height}px" style:--r="{Math.min(8, height / 2)}px">
    {#each tijdvakken as t (t.n)}<span style:background={t.color} style:opacity={opacity(t.n)} title="{t.n} · {t.name}"></span>{/each}
    {#each dots as d, i (i)}
      <i style:left="{position(d.year, d.tv) * 100}%" style:top="{(height - 12) / 2}px" title={d.label}></i>
    {/each}
  </div>
  <div class="labels" aria-hidden="true"><span>prehistorie</span><span>{middle}</span><span>nu</span></div>
</div>

<style>
  .tijdbalk {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
  }
  .bar {
    position: relative;
    display: flex;
    gap: 2px;
  }
  .bar span {
    flex: 1;
  }
  .bar span:first-of-type {
    border-radius: var(--r) 0 0 var(--r);
  }
  .bar span:nth-of-type(10) {
    border-radius: 0 var(--r) var(--r) 0;
  }
  i {
    position: absolute;
    width: 12px;
    height: 12px;
    margin-left: -6px;
    border-radius: 6px;
    background: #fff;
    box-shadow: 0 0 0 3px var(--ink);
  }
  .labels {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--ink-3);
  }
</style>
