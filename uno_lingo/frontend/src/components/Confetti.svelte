<script lang="ts">
  /** A short burst of the four word-type shapes falling over the screen. */
  import { wordTypes } from '../lib/wordTypes'

  let { count = 36 }: { count?: number } = $props()

  const types = Object.values(wordTypes)
  // Drawn once: a burst does not change while it falls.
  const pieces = $derived(Array.from({ length: count }, (_, i) => {
    const t = types[i % types.length]
    return {
      shape: t.shape,
      color: t.color,
      left: Math.random() * 100,
      size: 10 + Math.random() * 10,
      delay: Math.random() * 0.35,
      duration: 1.3 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 120,
      spin: (Math.random() - 0.5) * 720,
    }
  }))
</script>

<div class="confetti" aria-hidden="true">
  {#each pieces as p, i (i)}
    <svg
      width={p.size}
      height={p.size}
      viewBox="0 0 54 54"
      style:left="{p.left}%"
      style:animation-delay="{p.delay}s"
      style:animation-duration="{p.duration}s"
      style:--drift="{p.drift}px"
      style:--spin="{p.spin}deg"><path d={p.shape} fill={p.color} /></svg
    >
  {/each}
</div>

<style>
  .confetti {
    position: fixed;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 70;
  }
  svg {
    position: absolute;
    top: -24px;
    opacity: 0;
    animation-name: fall;
    animation-timing-function: cubic-bezier(0.25, 0.6, 0.45, 1);
    animation-fill-mode: forwards;
  }
  @keyframes fall {
    0% {
      opacity: 1;
      transform: translate(0, 0) rotate(0);
    }
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(var(--drift), 75vh) rotate(var(--spin));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .confetti {
      display: none;
    }
  }
</style>
