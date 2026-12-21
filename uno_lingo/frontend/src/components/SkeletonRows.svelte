<script lang="ts">
  import Skeleton from './Skeleton.svelte'

  /** Placeholder list rows: an optional tile, a title line and a sub line. */
  let { count = 5, tile = true, trailing = false }: { count?: number; tile?: boolean; trailing?: boolean } = $props()
  const widths = ['62%', '48%', '70%', '55%', '40%', '66%', '52%', '58%']
</script>

<div class="rows" role="status" aria-label="Laden…">
  {#each Array(count) as _, i (i)}
    <div class="row-skel">
      {#if tile}<Skeleton height={40} radius={12} width="40px" />{/if}
      <div class="lines">
        <Skeleton width={widths[i % widths.length]} height={14} />
        <Skeleton width="35%" height={11} />
      </div>
      {#if trailing}<Skeleton width="72px" height={30} radius={15} />{/if}
    </div>
  {/each}
</div>

<style>
  .row-skel {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
  }
  .lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
</style>
