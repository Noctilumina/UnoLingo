<script lang="ts">
  import { randomTip } from '../lib/tips'

  const tip = randomTip()
</script>

<div class="splash" role="status" aria-label="Uno Lingo wordt geladen">
  <div class="centre">
    <img src="./logo.svg" alt="" width="120" height="120" />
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
  img {
    animation: splash-in 500ms ease-out;
  }
  @keyframes splash-in {
    from {
      opacity: 0;
      transform: scale(0.85) rotate(-6deg);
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
