<script lang="ts">
  /** Grey placeholder block with a soft shimmer, shown while data loads. */
  let {
    width = '100%',
    height = 14,
    radius = 8,
    circle = false,
  }: { width?: string; height?: number; radius?: number; circle?: boolean } = $props()
</script>

<span
  class="skel"
  aria-hidden="true"
  style:width={circle ? `${height}px` : width}
  style:height="{height}px"
  style:border-radius={circle ? '50%' : `${radius}px`}
></span>

<style>
  .skel {
    display: block;
    flex-shrink: 0;
    background: linear-gradient(90deg, #f0f0f0 0%, #f7f7f7 40%, #f0f0f0 80%) 0 0 / 300% 100%;
    animation: shimmer 1.4s ease-in-out infinite;
  }
  @keyframes shimmer {
    from {
      background-position: 100% 0;
    }
    to {
      background-position: 0 0;
    }
  }
</style>
