<script lang="ts">
  /** "Wil je doorgaan?" after every five minutes of practice, with how it went so far. */
  import { mmss } from '../lib/checkIn.svelte'

  let { active, right, wrong, onStop, onGo }: { active: number; right: number; wrong: number; onStop: () => void; onGo: () => void } = $props()
</script>

<main class="check">
  <span class="chip">
    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    Even pauze
  </span>
  <p>Je bent al <strong>{mmss(active)}</strong> bezig.</p>
  <h1>Wil je doorgaan?</h1>
  <dl>
    <div><dt>Beantwoord</dt><dd>{right + wrong}</dd></div>
    <div class="good"><dt>Goed</dt><dd>{right}</dd></div>
    <div class="bad"><dt>Fout</dt><dd>{wrong}</dd></div>
  </dl>
  <div class="buttons" role="group" aria-label="Wil je doorgaan?">
    <button onclick={onStop}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7M6 10v10h12V10" /></svg>
      Nee
    </button>
    <button onclick={onGo}>
      Ja
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
    </button>
  </div>
</main>

<style>
  .check {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 8px 20px 24px;
    max-width: 560px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }
  .chip {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 16px;
    background: #f4f4f4;
    font-size: 12px;
    font-weight: 600;
  }
  p {
    margin: 8px 0 0;
    color: var(--ink-2);
  }
  h1 {
    margin: 0;
    font-size: 28px;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin: 8px 0 0;
  }
  dl div {
    padding: 12px;
    border-radius: 14px;
    background: #f6f6f6;
  }
  dt {
    font-size: 12px;
    color: var(--ink-3);
  }
  dd {
    margin: 2px 0 0;
    font-size: 22px;
    font-weight: 700;
  }
  .good dd {
    color: var(--good);
  }
  .bad dd {
    color: var(--bad);
  }
  .buttons {
    margin-top: auto;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .buttons button {
    min-height: 54px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: 16px;
    border: 1px solid var(--line-strong);
    background: #fff;
    font: inherit;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
  }
</style>
