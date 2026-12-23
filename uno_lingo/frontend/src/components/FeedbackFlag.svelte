<script lang="ts">
  /**
   * "Feedback" on a question, for every course: the first tap flags it and asks what is wrong
   * (optional, saved as you type), the next tap takes the flag back. What was on screen is sent
   * along, so the mistake can be found later in the feedback list.
   */
  import { tick } from 'svelte'
  import { api } from '../lib/api'

  let {
    sessionId,
    itemId,
    entryId = '',
    snapshot,
    fromTop = false,
  }: {
    sessionId: string
    itemId: string
    entryId?: string
    /** What the learner sees now; read when the flag is saved. */
    snapshot: () => Record<string, unknown>
    /** Open the panel from the top (when an answer panel sits at the bottom). */
    fromTop?: boolean
  } = $props()

  let flagId = $state<string | null>(null)
  let reason = $state('')
  let open = $state(false)
  let field = $state<HTMLTextAreaElement | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

  function save() {
    if (!flagId) return
    api.flag(flagId, { sessionId, itemId, entryId, exercise: JSON.stringify(snapshot()), reason: reason.trim() })
  }

  async function toggle() {
    if (flagId) {
      clearTimeout(timer)
      api.unflag(flagId)
      flagId = null
      reason = ''
      open = false
      return
    }
    flagId = newId()
    save()
    open = true
    await tick()
    field?.focus()
  }

  function close() {
    clearTimeout(timer)
    save()
    open = false
  }
</script>

<button class={['tool', { flagged: !!flagId }]} aria-pressed={!!flagId} aria-label={flagId ? 'Feedback gegeven, tik om in te trekken' : 'Feedback geven op deze vraag'} onclick={toggle}>
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={flagId ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
  Feedback
</button>

{#if open}
  <div class="backdrop" role="presentation" onclick={close}></div>
  <section class={['sheet', fromTop ? 'from-top' : 'from-bottom']} aria-label="Feedback">
    <label class="label" for="feedback-reason">Wat klopt er niet, optioneel.</label>
    <textarea
      id="feedback-reason"
      bind:this={field}
      bind:value={reason}
      oninput={() => {
        clearTimeout(timer)
        timer = setTimeout(save, 600)
      }}
      rows="3"
      maxlength="2000"
    ></textarea>
    <button class="btn-secondary" onclick={close}>Sluiten</button>
  </section>
{/if}

<style>
  /* As the other buttons in the practice bar. */
  .tool {
    min-width: 0;
    min-height: 56px;
    padding: 0 2px;
    border: 0;
    border-radius: 14px;
    background: transparent;
    color: var(--ink-2);
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    font: 500 11.5px Sora, sans-serif;
    white-space: nowrap;
    cursor: pointer;
  }
  .tool:hover {
    background: #f4f4f4;
    color: var(--ink);
  }
  .tool.flagged {
    color: var(--bad);
  }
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
    padding: 20px 20px 22px;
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
  }
  .sheet.from-top {
    top: 0;
    border-radius: 0 0 24px 24px;
    padding-top: calc(20px + env(safe-area-inset-top));
  }
  .label {
    font-size: 16px;
    font-weight: 600;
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
</style>
