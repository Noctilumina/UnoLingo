<script lang="ts">
  import { randomTip } from '../lib/tips'
  import { wordTypeOrder, wordTypes } from '../lib/wordTypes'

  let { text = 'Woorden ophalen…' }: { text?: string } = $props()
  const tip = randomTip()
</script>

<div class="loading">
  <div role="status" class="status">
    <span class="shapes" aria-hidden="true">
      {#each wordTypeOrder as key, i (key)}
        <svg width="22" height="22" viewBox="0 0 54 54" style:animation-delay="{i * 150}ms">
          <path d={wordTypes[key].shape} fill={wordTypes[key].color} />
        </svg>
      {/each}
    </span>
    <span class="text">{text}</span>
  </div>
  <section class="tip">
    <span class="label">Tip</span>
    <p>{tip}</p>
  </section>
</div>

<style>
  .loading {
    flex: 1;
    min-height: 70vh;
    padding: 0 28px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 36px;
  }
  .status {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }
  .shapes {
    display: flex;
    gap: 10px;
  }
  .shapes svg {
    animation: pulse 1.2s ease-in-out infinite;
  }
  .text {
    font-size: 15px;
    color: var(--ink-2);
  }
  .tip {
    width: 100%;
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .label {
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 1px;
  }
  p {
    margin: 0;
    font-size: 16px;
    line-height: 1.5;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
</style>
