<script lang="ts">
  /**
   * Four confetti cannons, one in each corner: the word-type shapes shoot diagonally into the
   * screen, fast, and then drift down slowly while they sway and spin.
   */
  import { wordTypes } from '../lib/wordTypes'

  let { count = 144, spread = 0.35 }: { count?: number; /** seconds over which the shots go off */ spread?: number } = $props()

  const types = Object.values(wordTypes)
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)

  /** Where a piece starts (a corner) and where its shot carries it, in vw/vh. */
  function shot(corner: number) {
    const right = corner % 2 === 1
    const bottom = corner < 2
    const dx = rnd(8, 85) * (right ? -1 : 1)
    return {
      left: right ? 100 : 0,
      bottom,
      dx,
      // Bottom cannons fire high up; top cannons fire inwards with a small upward kick.
      dy: bottom ? -rnd(40, 88) : rnd(-12, 22),
      endY: bottom ? 6 : 108,
    }
  }
  // Drawn once: a burst does not change while it falls.
  const pieces = $derived(Array.from({ length: count }, (_, i) => {
    const t = types[i % types.length]
    return {
      shape: t.shape,
      color: t.color,
      ...shot(i % 4),
      size: 9 + Math.random() * 11,
      delay: Math.random() * spread,
      duration: 3.2 + Math.random() * 2.3,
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
      class={['piece', p.bottom ? 'from-bottom' : 'from-top']}
      style:--dx="{p.dx}vw"
      style:--dy="{p.dy}vh"
      style:--end-y="{p.endY}vh"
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
    opacity: 0;
    animation-fill-mode: forwards;
  }
  .piece.from-top {
    top: -12px;
  }
  .piece.from-bottom {
    top: calc(100% - 12px);
  }
  .piece {
    animation-name: burst;
  }
  svg {
    display: block;
    animation-name: sway, spin;
    animation-timing-function: ease-in-out, linear;
    animation-iteration-count: infinite, 1;
    animation-direction: alternate, normal;
    animation-fill-mode: both, forwards;
  }
  /* Fired fast from the corner, slowing at the end of the shot, then a slow fall. */
  @keyframes burst {
    0% {
      opacity: 1;
      transform: translate(0, 0);
      animation-timing-function: cubic-bezier(0.1, 0.85, 0.3, 1);
    }
    22% {
      transform: translate(var(--dx), var(--dy));
      animation-timing-function: cubic-bezier(0.4, 0, 0.75, 0.8);
    }
    90% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(var(--dx), var(--end-y));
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
