<script lang="ts">
  import { wordTypes, type WordType } from '../lib/wordTypes'

  let {
    type,
    size = 44,
    radius = 12,
    fill = false,
  }: { type: WordType; size?: number; radius?: number; /** stretch to the full width */ fill?: boolean } =
    $props()

  const info = $derived(wordTypes[type])
</script>

<span
  aria-hidden="true"
  class="tile"
  style:width={fill ? '100%' : `${size}px`}
  style:height="{size}px"
  style:border-radius="{radius}px"
  style:background={info.tint}
>
  <svg width={Math.round(size * (fill ? 0.6 : 0.5))} height={Math.round(size * (fill ? 0.6 : 0.5))} viewBox="0 0 54 54">
    <path d={info.shape} fill={info.color} />
  </svg>
</span>

<style>
  .tile {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
</style>
