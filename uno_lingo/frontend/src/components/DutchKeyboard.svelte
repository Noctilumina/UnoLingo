<script lang="ts">
  /**
   * The app's own keyboard for typing Dutch, laid out like the Dutch keyboard of
   * iOS and Android: lower-case letters, accents under a long press (e → é è ê ë …),
   * apostrophe and hyphen, a space bar, backspace and check. The same on every
   * phone, whatever its own keyboard can type. In the German course: QWERTZ with ä ö ü ß.
   */
  import { lang } from '../lib/course.svelte'
  let {
    onkey,
    onback,
    onenter,
    canEnter = true,
  }: { onkey: (ch: string) => void; onback: () => void; onenter: () => void; canEnter?: boolean } = $props()

  // German: the German layout (z and y swapped) with ä ö ü ß on a row of their own.
  const rows = $derived(lang() === 'de' ? ['äöüß', 'qwertzuiop', 'asdfghjkl', 'yxcvbnm'] : ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'])
  /** Long-press variants, as on the Dutch layout of iOS and Android. */
  const variants: Record<string, string[]> = {
    e: ['é', 'è', 'ê', 'ë', 'ē', 'ė', 'ę'],
    a: ['á', 'à', 'â', 'ä', 'æ', 'ã', 'å', 'ā'],
    i: ['í', 'ì', 'î', 'ï', 'į', 'ī'],
    o: ['ó', 'ò', 'ô', 'ö', 'õ', 'ø', 'œ', 'ō'],
    u: ['ú', 'ù', 'û', 'ü', 'ū'],
    c: ['ç', 'ć', 'č'],
    n: ['ñ', 'ń'],
    s: ['ß'],
  }
  const longPressMs = 260

  // The key being held, and the variant popup when it is open.
  let held = $state<string | null>(null)
  let popup = $state<{ key: string; left: number; top: number; choice: number } | null>(null)
  let popupEl: HTMLElement | undefined = $state()
  let timer: ReturnType<typeof setTimeout> | undefined
  let repeat: ReturnType<typeof setInterval> | undefined

  function down(e: PointerEvent, ch: string) {
    e.preventDefault()
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    held = ch
    clearTimeout(timer)
    // Letters without accents type at once; the others wait to see if it becomes a long press.
    if (!variants[ch]) {
      onkey(ch)
      return
    }
    {
      timer = setTimeout(() => {
        const key = el.getBoundingClientRect()
        const kb = el.closest('.kb')!.getBoundingClientRect()
        // Just above the held key, kept inside the keyboard's width.
        const width = variants[ch].length * 36 + 10
        const left = Math.max(4, Math.min(kb.width - width - 4, key.left - kb.left - 6))
        popup = { key: ch, left, top: key.top - kb.top - 52, choice: 0 }
      }, longPressMs)
    }
  }

  function move(e: PointerEvent) {
    if (!popup || !popupEl) return
    // Sliding the finger along the popup picks a variant, as on a phone keyboard.
    const r = popupEl.getBoundingClientRect()
    const n = variants[popup.key].length
    popup.choice = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
  }

  function up(e: PointerEvent, ch: string) {
    e.preventDefault()
    clearTimeout(timer)
    if (popup) onkey(variants[popup.key][popup.choice])
    else if (held === ch && variants[ch]) onkey(ch)
    popup = null
    held = null
  }

  function cancel() {
    clearTimeout(timer)
    popup = null
    held = null
  }

  // Backspace deletes once, and keeps deleting while held.
  function backDown(e: PointerEvent) {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    onback()
    clearTimeout(timer)
    clearInterval(repeat)
    timer = setTimeout(() => (repeat = setInterval(onback, 80)), 450)
  }

  function backUp() {
    clearTimeout(timer)
    clearInterval(repeat)
  }

  function tap(e: PointerEvent, act: () => void) {
    e.preventDefault()
    act()
  }
</script>

<div class="kb" role="group" aria-label="Toetsenbord">
  {#if popup}
    <div class="popup" bind:this={popupEl} role="listbox" aria-label="Varianten van {popup.key}" style:left="{popup.left}px" style:top="{popup.top}px">
      {#each variants[popup.key] as v, i (v)}
        <span role="option" aria-selected={i === popup.choice} class={{ chosen: i === popup.choice }}>{v}</span>
      {/each}
    </div>
  {/if}
  {#each rows as row, r (row)}
    <div class="kb-row">
      {#each [...row] as ch (ch)}
        <button
          class={['key', { held: held === ch, umlaut: row === 'äöüß' }]}
          aria-label={variants[ch] ? `${ch}, lang drukken voor accenten` : ch}
          onpointerdown={(e) => down(e, ch)}
          onpointermove={move}
          onpointerup={(e) => up(e, ch)}
          onpointercancel={cancel}
          oncontextmenu={(e) => e.preventDefault()}
        >
          {ch}
          {#if variants[ch]}<span class="dot" aria-hidden="true"></span>{/if}
        </button>
      {/each}
      {#if r === rows.length - 1}
        <button class="key wide" aria-label="Wissen" onpointerdown={backDown} onpointerup={backUp} onpointercancel={backUp} oncontextmenu={(e) => e.preventDefault()}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12z" /><path d="M17 9l-5 6M12 9l5 6" /></svg>
        </button>
      {/if}
    </div>
  {/each}
  <div class="kb-row">
    <button class="key small" aria-label="Apostrof" onpointerdown={(e) => tap(e, () => onkey("'"))}>'</button>
    <button class="key small" aria-label="Streepje" onpointerdown={(e) => tap(e, () => onkey('-'))}>-</button>
    <button class="key space" aria-label="Spatie" onpointerdown={(e) => tap(e, () => onkey(' '))}>spatie</button>
    <button class="key enter" aria-label="Controleren" disabled={!canEnter} onpointerdown={(e) => tap(e, onenter)}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  </div>
</div>

<style>
  .kb {
    position: relative;
    flex-shrink: 0;
    background: #e9ebef;
    padding: 10px 4px calc(10px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 10px;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    touch-action: none;
  }
  .kb-row {
    display: flex;
    justify-content: center;
    gap: 5px;
  }
  /* Ten letters fill the top row; every letter key has that same width. */
  .key {
    position: relative;
    flex: 0 0 min(calc((100% - 45px) / 10), 64px);
    min-width: 0;
    height: 52px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: #fff;
    color: #111;
    font: 500 19px Sora, sans-serif;
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.18);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .key.umlaut {
    background: #e8f6f2;
  }
  .key.held,
  .key:active {
    background: #d7dae0;
  }
  /* Keys with accents under a long press. */
  .dot {
    position: absolute;
    top: 4px;
    right: 5px;
    width: 3px;
    height: 3px;
    border-radius: 2px;
    background: #b5b5b5;
  }
  /* Backspace: one and a half letter keys. */
  .wide {
    flex: 0 0 calc(1.5 * min(calc((100% - 45px) / 10), 64px));
    background: #cfd3da;
  }
  .small {
    flex: 0 0 min(calc((100% - 45px) / 10), 64px);
  }
  .space {
    flex: 1 1 auto;
    font-size: 15px;
    color: #555;
  }
  .enter {
    flex: 0 0 calc(2 * min(calc((100% - 45px) / 10), 64px) + 5px);
    background: var(--ink);
    color: #fff;
  }
  .enter:disabled {
    background: #cfd3da;
  }
  .popup {
    position: absolute;
    z-index: 2;
    display: flex;
    gap: 2px;
    padding: 5px;
    background: #fff;
    border-radius: 12px;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
  }
  .popup span {
    width: 34px;
    height: 44px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
  }
  .popup .chosen {
    background: var(--ww);
    color: #fff;
  }
</style>
