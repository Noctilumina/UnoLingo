<script lang="ts">
  /** A round number of learned words: a full-screen moment of its own. */
  import Confetti from './Confetti.svelte'

  let { count, days, hardest, onclose }: { count: number; days: number; hardest: string | null; onclose: () => void } =
    $props()
</script>

<div class="milestone" role="dialog" aria-modal="true" aria-label="Mijlpaal: {count} woorden geleerd">
  <span class="rays" aria-hidden="true">{#each Array(12) as _, i (i)}<span style:transform="rotate({i * 30}deg)"></span>{/each}</span>
  <main>
    <span class="kicker">Mijlpaal</span>
    <span class="count">{count}</span>
    <h1>woorden geleerd!</h1>
    <dl>
      <div><dt>In</dt><dd>{days} {days === 1 ? 'dag' : 'dagen'}</dd></div>
      {#if hardest}<div><dt>Lastigste woord</dt><dd>{hardest}</dd></div>{/if}
    </dl>
  </main>
  <!-- svelte-ignore a11y_autofocus -->
  <button autofocus onclick={onclose}>Verder oefenen</button>
</div>
<Confetti count={60} />

<style>
  .milestone {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: var(--ww);
    color: #fff;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    animation: show 260ms ease;
  }
  .rays {
    position: absolute;
    left: 50%;
    top: 34%;
  }
  .rays span {
    position: absolute;
    width: 3px;
    height: 46vh;
    background: linear-gradient(#ffe27a, transparent);
    transform-origin: 0 0;
    opacity: 0.55;
  }
  main {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 24px;
    text-align: center;
  }
  .kicker {
    font-size: 14px;
    font-weight: 600;
    opacity: 0.9;
  }
  .count {
    font-size: 120px;
    line-height: 1;
    font-weight: 700;
    animation: grow 600ms cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  h1 {
    margin: 0;
    font-size: 30px;
    font-weight: 700;
  }
  dl {
    margin: 18px 0 0;
    width: 100%;
    max-width: 420px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    color: var(--ink);
  }
  dl div {
    padding: 12px;
    border-radius: 14px;
    background: #fff;
    text-align: left;
  }
  dl div:only-child {
    grid-column: span 2;
  }
  dt {
    font-size: 12px;
    color: var(--ink-2);
  }
  dd {
    margin: 2px 0 0;
    font-size: 20px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  button {
    position: relative;
    margin: 0 20px calc(28px + env(safe-area-inset-bottom));
    height: 56px;
    border: 0;
    border-radius: 28px;
    background: #fff;
    color: var(--ink);
    font: 700 16px Sora, sans-serif;
    cursor: pointer;
  }
  @keyframes show {
    from {
      opacity: 0;
    }
  }
  @keyframes grow {
    from {
      transform: scale(0.4);
      opacity: 0;
    }
  }
</style>
