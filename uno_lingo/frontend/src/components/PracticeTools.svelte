<script lang="ts">
  /**
   * The bar above every question, in every course, as in Nederlands: "Al bekend" (asks first,
   * then counts it as learned), "Weet ik niet" (shows the answer, not counted as wrong), "Later"
   * (comes back in a while) and "Feedback". The first three only before answering.
   * Key it on the question, so a half-open confirm does not carry over.
   */
  import FeedbackFlag from './FeedbackFlag.svelte'
  import Throbber from './Throbber.svelte'

  let {
    name,
    answered,
    onKnown,
    onShow,
    onLater,
    sessionId,
    itemId,
    snapshot,
  }: {
    /** What the question is about, for "Zeker weten? Dan komt … niet meer langs." */
    name: string
    answered: boolean
    onKnown: () => Promise<unknown>
    onShow: () => unknown
    onLater: () => Promise<unknown>
    sessionId: string
    itemId: string
    snapshot: () => Record<string, unknown>
  } = $props()

  let confirm = $state(false)
  let pending = $state<'known' | 'later' | null>(null)
  const off = $derived(answered || !!pending)

  async function run(kind: 'known' | 'later', f: () => Promise<unknown>) {
    pending = kind
    try {
      await f()
    } finally {
      pending = null
      confirm = false
    }
  }
</script>

<nav class="toolbar" aria-label="Andere keuzes">
  <button class={['tool', { on: confirm }]} disabled={off} aria-expanded={confirm} onclick={() => (confirm = !confirm)}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
    Al bekend
  </button>
  <button class="tool" disabled={off} onclick={() => { confirm = false; onShow() }}>
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" /></svg>
    Weet ik niet
  </button>
  <button class="tool" disabled={off} onclick={() => run('later', onLater)}>
    {#if pending === 'later'}<Throbber size={20} />{:else}<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{/if}
    Later
  </button>
  <FeedbackFlag {sessionId} {itemId} {snapshot} fromTop={answered} />
</nav>
{#if confirm && !answered}
  <div class="confirm-bar" role="status">
    <p class="confirm">Zeker weten? Dan telt <strong>{name}</strong> als geleerd en komt het voorlopig niet meer langs.</p>
    <div class="links">
      <button class="text-link" onclick={() => (confirm = false)}>Annuleer</button>
      <button class="known-yes" disabled={!!pending} onclick={() => run('known', onKnown)}>{#if pending === 'known'}<Throbber size={16} />{:else}Ja, ik ken het{/if}</button>
    </div>
  </div>
{/if}

<style>
  .toolbar {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 2px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--line);
    flex-shrink: 0;
  }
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
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
  }
  .tool:hover:not(:disabled),
  .tool.on {
    background: #f4f4f4;
    color: var(--ink);
  }
  .tool:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .confirm-bar {
    padding: 12px 20px;
    border-bottom: 1px solid var(--line);
    background: #fafafa;
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex-shrink: 0;
  }
  .links {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .confirm {
    margin: 0 0 2px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .confirm strong {
    color: var(--ink);
    font-weight: 600;
  }
  .known-yes {
    height: var(--tap);
    padding: 0 18px;
    border-radius: 22px;
    border: 0;
    background: var(--ink);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }
</style>
