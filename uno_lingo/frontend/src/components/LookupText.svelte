<script lang="ts">
  /**
   * A sentence in which every word can be looked up: a long press opens a small menu
   * above the word with its dictionary form and meaning, Bekijk woord and Kopieer.
   */
  import { api } from '../lib/api'
  import { links } from '../lib/router.svelte'

  /** browse: offer Bekijk woord (not during practice, where it would leave the question). */
  /** secret: the word a question is about; looking it up shows no meaning. */
  let { text, browse = true, secret = '' }: { text: string; browse?: boolean; secret?: string } = $props()

  const longPressMs = 450
  // Words (letters, with ' and - inside them) and everything in between.
  const parts = $derived(text.split(/(\p{L}[\p{L}'-]*)/u).map((t, i) => ({ t, word: i % 2 === 1 })))

  type Found = { lemma: string; english: string; form: string | null }
  let menu = $state<{ word: string; x: number; y: number; below: boolean; found: Found | null; loading: boolean; secret?: boolean } | null>(null)
  let copied = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let start = { x: 0, y: 0 }

  function down(e: PointerEvent, word: string) {
    start = { x: e.clientX, y: e.clientY }
    const el = e.currentTarget as HTMLElement
    clearTimeout(timer)
    timer = setTimeout(() => open(el, word), longPressMs)
  }

  function move(e: PointerEvent) {
    // Scrolling or selecting, not holding still: no menu.
    if (Math.abs(e.clientX - start.x) > 8 || Math.abs(e.clientY - start.y) > 8) clearTimeout(timer)
  }

  function stop() {
    clearTimeout(timer)
  }

  async function open(el: HTMLElement, word: string) {
    const r = el.getBoundingClientRect()
    const below = r.top < 170
    copied = false
    menu = { word, x: r.left + r.width / 2, y: below ? r.bottom : r.top, below, found: null, loading: true }
    try {
      const found = await api.lookup(word)
      if (menu?.word === word) {
        if (secret && found.lemma.toLowerCase() === secret.toLowerCase()) menu.secret = true
        else menu.found = found
      }
    } catch {
      // Not in the dictionary: the menu still offers copying.
    }
    if (menu?.word === word) menu.loading = false
  }

  async function copy() {
    if (!menu) return
    try {
      await navigator.clipboard.writeText(menu.word)
      copied = true
      setTimeout(() => (menu = null), 700)
    } catch {
      copied = false
    }
  }
</script>

{#each parts as p, i (i)}{#if p.word}<span
      class={['w', { on: menu?.word === p.t }]}
      role="button"
      tabindex="-1"
      onpointerdown={(e) => down(e, p.t)}
      onpointermove={move}
      onpointerup={stop}
      onpointercancel={stop}
      oncontextmenu={(e) => e.preventDefault()}>{p.t}</span
    >{:else}{p.t}{/if}{/each}

{#if menu}
  <!-- A tap anywhere else closes the menu without pressing what is underneath. -->
  <span class="backdrop" role="presentation" onclick={() => (menu = null)}></span>
  <span
    class={['menu', { below: menu.below }]}
    role="dialog"
    aria-label={menu.word}
    style:left="{Math.max(12, Math.min(window.innerWidth - 262, menu.x - 125))}px"
    style:top={menu.below ? `${menu.y + 10}px` : null}
    style:bottom={menu.below ? null : `${window.innerHeight - menu.y + 10}px`}
  >
    {#if menu.loading}
      <span class="m-title">{menu.word}</span>
      <span class="m-sub">Opzoeken…</span>
    {:else if menu.secret}
      <span class="m-title">{menu.word}</span>
      <span class="m-sub">Dit woord hoort bij de vraag: dat verklappen we niet.</span>
    {:else if menu.found}
      <span class="m-head"><span class="m-title">{menu.found.lemma}</span><span class="m-sub">{menu.found.english}</span></span>
      {#if menu.found.form}<span class="m-form"><strong>{menu.word}</strong> is {menu.found.form}</span>{/if}
    {:else}
      <span class="m-title">{menu.word}</span>
      <span class="m-sub">Staat niet in het woordenboek</span>
    {/if}
    <span class="m-actions">
      {#if menu.found && browse}<a class="m-go" href={links.woord(menu.found.lemma)} onclick={() => (menu = null)}>Bekijk woord</a>{/if}
      <button class="m-copy" onclick={copy}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h10" /></svg>
        {copied ? 'Gekopieerd' : 'Kopieer'}
      </button>
    </span>
  </span>
{/if}

<style>
  .w {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    border-radius: 4px;
    cursor: default;
  }
  .w.on {
    background: var(--ww-bg, #efeaff);
    font-style: normal;
    font-weight: 600;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
  }
  .menu {
    position: fixed;
    z-index: 61;
    width: 250px;
    box-sizing: border-box;
    padding: 14px;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: 0 12px 34px rgba(0, 0, 0, 0.22);
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-style: normal;
    font-family: Sora, sans-serif;
    text-align: left;
    animation: pop 160ms ease;
  }
  .m-head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 8px;
  }
  .m-title {
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
  }
  .m-sub,
  .m-form {
    font-size: 13px;
    color: var(--ink-2);
    font-weight: 400;
  }
  .m-form strong {
    color: var(--ink);
  }
  .m-actions {
    display: flex;
    gap: 8px;
    margin-top: 2px;
  }
  .m-go,
  .m-copy {
    height: 40px;
    border-radius: 20px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font: 600 14px Sora, sans-serif;
    text-decoration: none;
    cursor: pointer;
  }
  .m-go {
    flex: 1;
    background: var(--ink);
    color: #fff;
  }
  .m-copy {
    padding: 0 14px;
    border: 1.5px solid var(--line-strong);
    background: var(--paper);
    color: var(--ink);
  }
  .m-copy:only-child {
    flex: 1;
  }
</style>
