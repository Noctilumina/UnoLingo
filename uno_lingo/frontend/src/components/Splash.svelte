<script lang="ts">
  import { randomTip } from '../lib/tips'

  const tip = randomTip()
</script>

<div class="splash" role="status" aria-label="Uno Lingo wordt geladen">
  <div class="centre">
    <svg class="logo" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
      <path class="shape s1" d="M30 6l24 42H6z" fill="#7C5CFF" />
      <rect class="shape s2" x="66" y="8" width="44" height="40" rx="6" fill="#2EC4B6" />
      <path
        class="shape s3"
        d="M88 64l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z"
        fill="#F25C5C"
      />
      <circle class="shape s4" cx="30" cy="88" r="22" fill="#F4A73B" />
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
  /* An endless loader: the four shapes grow into view one by one,
     stay a moment, and shrink away again. */
  .shape {
    transform-box: fill-box;
    transform-origin: center;
    animation: shape-pulse 1.6s linear infinite both;
  }
  .s2 {
    animation-delay: 120ms;
  }
  .s3 {
    animation-delay: 240ms;
  }
  .s4 {
    animation-delay: 360ms;
  }
  @keyframes shape-pulse {
    0% {
      opacity: 0;
      transform: scale(0);
    }
    15% {
      opacity: 1;
      transform: scale(1);
    }
    70% {
      opacity: 1;
      transform: scale(1);
    }
    85%,
    100% {
      opacity: 0;
      transform: scale(0);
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
