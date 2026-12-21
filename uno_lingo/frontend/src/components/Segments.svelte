<script lang="ts">
  /** Segmented progress bar: the house style's only way of showing progress. */
  let {
    done,
    total,
    color = 'var(--ink)',
    label,
    gap = 4,
    height = 6,
  }: { done: number; total: number; color?: string; label: string; gap?: number; height?: number } = $props()

  const count = $derived(Math.max(1, Math.min(total, 24)))
  // With many units, each segment stands for a share; the last one may be partial.
  const filled = $derived(total <= 0 ? 0 : (done / total) * count)
</script>

<span class="bar" role="img" aria-label={label} style:gap="{gap}px">
  {#each Array(count) as _, i (i)}
    <span class="seg" style:height="{height}px" style:border-radius="{height / 2}px">
      <span class="fill" style:background={color} style:width="{Math.max(0, Math.min(1, filled - i)) * 100}%"></span>
    </span>
  {/each}
</span>

<style>
  .bar {
    display: flex;
    width: 100%;
  }
  .seg {
    flex: 1;
    background: var(--line);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    transition: width 400ms ease;
  }
</style>
