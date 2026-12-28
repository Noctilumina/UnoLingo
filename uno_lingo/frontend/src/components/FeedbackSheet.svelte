<script lang="ts">
  /**
   * The panel that asks what is wrong with a question. The flag itself is already saved when it
   * opens; the text is saved as you type. "Versturen" saves it once more and says so, the cross
   * (or a tap outside) only closes it.
   */
  import { onMount } from 'svelte'

  let {
    reason = $bindable(''),
    fromTop = false,
    oninput,
    onsave,
    onclose,
  }: {
    reason?: string
    /** Open from the top (when an answer panel sits at the bottom). */
    fromTop?: boolean
    oninput: () => void
    /** Save the flag with the text as it is now. */
    onsave: () => void
    onclose: () => void
  } = $props()

  let field = $state<HTMLTextAreaElement | null>(null)
  let sent = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  onMount(() => {
    field?.focus()
    return () => clearTimeout(timer)
  })

  function close() {
    clearTimeout(timer)
    onsave()
    onclose()
  }

  function send() {
    onsave()
    sent = true
    field?.blur()
    timer = setTimeout(onclose, 1400)
  }
</script>

<!-- Taps outside the panel only close it: nothing underneath is pressed. -->
<div class="backdrop" role="presentation" onclick={close}></div>
<section class={['sheet', fromTop ? 'from-top' : 'from-bottom']} aria-label="Feedback">
  <div class="head">
    <h2>Feedback</h2>
    <button class="x" aria-label="Sluiten" onclick={close}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </div>
  {#if sent}
    <p class="sent" role="status">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      Bedankt! Je feedback is opgeslagen.
    </p>
  {:else}
    <label class="label" for="feedback-reason">Wat klopt er niet? Optioneel.</label>
    <textarea id="feedback-reason" bind:this={field} bind:value={reason} {oninput} rows="3" maxlength="2000"></textarea>
    <button class="btn-primary" onclick={send}>Versturen</button>
  {/if}
</section>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(0, 0, 0, 0.18);
  }
  .sheet {
    position: fixed;
    left: 50%;
    z-index: 51;
    width: 100%;
    max-width: 560px;
    transform: translateX(-50%);
    background: var(--paper);
    padding: 14px 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-shadow: 0 0 30px rgba(0, 0, 0, 0.12);
    box-sizing: border-box;
  }
  .sheet.from-bottom {
    bottom: 0;
    border-radius: 24px 24px 0 0;
    padding-bottom: calc(22px + env(safe-area-inset-bottom));
    animation: up 200ms ease-out;
  }
  .sheet.from-top {
    top: 0;
    border-radius: 0 0 24px 24px;
    padding-top: calc(14px + env(safe-area-inset-top));
    animation: down 200ms ease-out;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-right: -8px;
  }
  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
  }
  .x {
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink-2);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .x:hover {
    background: #f4f4f4;
    color: var(--ink);
  }
  .label {
    font-size: 15px;
    font-weight: 500;
    color: var(--ink-2);
  }
  textarea {
    font: 400 16px Sora, sans-serif;
    padding: 12px 14px;
    border: 1.5px solid var(--line-strong);
    border-radius: 14px;
    resize: vertical;
    color: var(--ink);
    background: var(--paper);
  }
  textarea:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 1px;
  }
  @keyframes up {
    from {
      transform: translate(-50%, 40px);
      opacity: 0;
    }
  }
  @keyframes down {
    from {
      transform: translate(-50%, -40px);
      opacity: 0;
    }
  }
  .sent {
    margin: 6px 0 4px;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 16px;
    font-weight: 600;
    color: var(--good);
    min-height: 56px;
  }
</style>
