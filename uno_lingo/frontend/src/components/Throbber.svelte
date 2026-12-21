<script lang="ts">
  /** Small spinner for actions in progress (answering, searching, saving). */
  let { size = 18, label = 'Bezig…' }: { size?: number; label?: string } = $props()
</script>

<span class="throbber" role="status" style:width="{size}px" style:height="{size}px">
  <span class="sr-only">{label}</span>
</span>

<style>
  .throbber {
    display: inline-block;
    flex-shrink: 0;
    border-radius: 50%;
    border: 2px solid currentColor;
    border-right-color: transparent;
    opacity: 0.8;
    animation: spin 700ms linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  /* Reduced motion: a steady ring that pulses instead of spinning. */
  @media (prefers-reduced-motion: reduce) {
    .throbber {
      border-right-color: currentColor;
      opacity: 0.5;
    }
  }
</style>
