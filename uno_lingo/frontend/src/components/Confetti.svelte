<script lang="ts">
  /**
   * The four word-type shapes drifting down over the screen: not one burst, but a slow
   * rain that keeps starting for a few seconds and takes its time to fall.
   */
  import { wordTypes } from '../lib/wordTypes'

  let { count = 144, spread = 2.5 }: { count?: number; /** seconds over which pieces keep starting */ spread?: number } = $props()

  const types = Object.values(wordTypes)
  // Drawn once: a burst does not change while it falls.
  const pieces = $derived(Array.from({ length: count }, (_, i) => {
    const t = types[i % types.length]
    return {
      shape: t.shape,
      color: t.color,
      left: Math.random() * 100,
      size: 9 + Math.random() * 11,
      delay: Math.random() * spread,
      duration: 3 + Math.random() * 2.5,
      drift: (Math.random() - 0.5) * 160,
      spin: (Math.random() - 0.5) * 900,
      sway: 0.8 + Math.random() * 0.9,
    }
  }))
</script>

<div class="confetti" aria-hidden="true">
  {#each pieces as p, i (i)}
    <!-- The outer piece falls at an even pace; the shape inside sways and spins on its own. -->
    <span
      class="piece"
      style:left="{p.left}%"
      style:animation-delay="{p.delay}s"
      style:animation-duration="{p.duration}s"
      ><svg
        width={p.size}
        height={p.size}
        viewBox="0 0 54 54"
        style:animation-delay="{p.delay}s, {p.delay}s"
        style:animation-duration="{p.sway}s, {p.duration}s"
        style:--drift="{p.drift}px"
        style:--spin="{p.spin}deg"><path d={p.shape} fill={p.color} /></svg
      ></span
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
  .piece {
    display: block;
    position: absolute;
    top: -24px;
    opacity: 0;
    animation-name: fall;
    animation-timing-function: linear;
    animation-fill-mode: forwards;
  }
  svg {
    display: block;
    animation-name: sway, spin;
    animation-timing-function: ease-in-out, linear;
    animation-iteration-count: infinite, 1;
    animation-direction: alternate, normal;
    animation-fill-mode: both, forwards;
  }
  @keyframes fall {
    0% {
      opacity: 1;
      transform: translateY(0);
    }
    90% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(105vh);
    }
  }
  @keyframes sway {
    from {
      translate: calc(var(--drift) * -0.5) 0;
    }
    to {
      translate: calc(var(--drift) * 0.5) 0;
    }
  }
  @keyframes spin {
    to {
      rotate: var(--spin);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .confetti {
      display: none;
    }
  }
</style>
