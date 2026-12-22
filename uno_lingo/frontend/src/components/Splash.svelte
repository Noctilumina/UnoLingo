<script lang="ts">
  import { randomTip } from '../lib/tips'

  const tip = randomTip()
</script>

<div class="splash" role="status" aria-label="Uno Lingo wordt geladen">
  <div class="centre">
    <svg class="logo" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
      <g transform="translate(40.0 8.0) scale(0.7407)"><path class="shape s1" d="M27 4l23 40H4z" fill="#7C5CFF" /></g>
      <g transform="translate(73.3 32.2) scale(0.7407)"><path class="shape s2" d="M12 6h30a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill="#2EC4B6" /></g>
      <g transform="translate(60.6 71.3) scale(0.7407)"><path class="shape s3" d="M27 4l7 15 16 2-12 11 3 16-14-8-14 8 3-16L4 21l16-2z" fill="#F25C5C" /></g>
      <g transform="translate(19.4 71.3) scale(0.7407)"><path class="shape s4" d="M27 4a23 23 0 1 0 0.01 0z" fill="#F4A73B" /></g>
      <g transform="translate(6.7 32.2) scale(0.7407)"><path class="shape s5" d="M27 3l23 24-23 24L4 27z" fill="#3A86FF" /></g>
    </svg>
    <div class="name">
      <span class="title">Uno Lingo</span>
      <span class="sub">Nederlands, woord voor woord</span>
    </div>
  </div>
  <p class="tip"><strong>Tip</strong>{tip}</p>
</div>

<style>
  .splash {
    position: fixed;
    inset: 0;
    z-index: 10;
    background: var(--paper);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0 32px calc(56px + env(safe-area-inset-bottom));
  }
  .centre {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 28px;
  }
  .name {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  /* An endless loader: the five shapes, in a circle, grow into view one after another around it,
     stay a moment, and shrink away again. */
  /* A throbber: one cycle of 1s, the five shapes evenly spaced around it (200 ms apart), so a
     wave of growing and shrinking runs round the circle without pause. Negative delays start it
     mid-cycle, so the circle is never empty. */
  .shape {
    transform-box: fill-box;
    transform-origin: center;
    animation: shape-pulse 1s linear infinite both;
  }
  .s1 {
    animation-delay: -1000ms;
  }
  .s2 {
    animation-delay: -800ms;
  }
  .s3 {
    animation-delay: -600ms;
  }
  .s4 {
    animation-delay: -400ms;
  }
  .s5 {
    animation-delay: -200ms;
  }
  @keyframes shape-pulse {
    0% {
      opacity: 0;
      transform: scale(0.15);
    }
    15% {
      opacity: 1;
      transform: scale(1);
    }
    55%,
    100% {
      opacity: 0;
      transform: scale(0.15);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .shape {
      animation: none;
    }
  }
  .tip {
    animation: fade-in 600ms ease-out 300ms both;
  }
  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }
  .title {
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.5px;
  }
  .sub {
    font-size: 14px;
    color: var(--ink-3);
  }
  .tip {
    margin: 0;
    max-width: 300px;
    text-align: center;
    font-size: 14px;
    line-height: 1.55;
    color: var(--ink-2);
  }
  .tip strong {
    display: block;
    margin-bottom: 4px;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink);
    text-transform: uppercase;
    letter-spacing: 1px;
  }
</style>
