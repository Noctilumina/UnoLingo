<script lang="ts">
  /**
   * The app's own keyboard for typing Dutch: lower-case letters, the accents Dutch
   * uses, apostrophe and hyphen, a space bar, backspace and check. No numbers, no
   * capitals, and the same on every phone, whatever its own keyboard can do.
   */
  let {
    onkey,
    onback,
    onenter,
    canEnter = true,
  }: { onkey: (ch: string) => void; onback: () => void; onenter: () => void; canEnter?: boolean } = $props()

  const accents = ['é', 'è', 'ë', 'ï', 'ö', 'ü', "'", '-']
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

  // Pointer down, not click: typing fast must not lose taps, and the page must not scroll.
  function press(e: PointerEvent, act: () => void) {
    e.preventDefault()
    act()
  }
</script>

<div class="kb" role="group" aria-label="Toetsenbord">
  <div class="row accents">
    {#each accents as ch (ch)}
      <button class="key" aria-label={ch} onpointerdown={(e) => press(e, () => onkey(ch))}>{ch}</button>
    {/each}
  </div>
  {#each rows as row, r (row)}
    <div class="row">
      {#each [...row] as ch (ch)}
        <button class="key" onpointerdown={(e) => press(e, () => onkey(ch))}>{ch}</button>
      {/each}
      {#if r === 2}
        <button class="key wide back" aria-label="Wissen" onpointerdown={(e) => press(e, onback)}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12z" /><path d="M17 9l-5 6M12 9l5 6" /></svg>
        </button>
      {/if}
    </div>
  {/each}
  <div class="row">
    <button class="key space" aria-label="Spatie" onpointerdown={(e) => press(e, () => onkey(' '))}>spatie</button>
    <button class="key enter" aria-label="Controleren" disabled={!canEnter} onpointerdown={(e) => press(e, onenter)}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  </div>
</div>

<style>
  .kb {
    flex-shrink: 0;
    background: #e9ebef;
    padding: 8px 4px calc(8px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 8px;
    user-select: none;
    -webkit-user-select: none;
    touch-action: manipulation;
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 5px;
  }
  .key {
    flex: 0 1 34px;
    min-width: 0;
    height: 44px;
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
  .key:active {
    background: #d7dae0;
  }
  .accents .key {
    background: #f6f4ff;
    color: #4b2fc9;
  }
  .wide {
    flex-basis: 52px;
    background: #cfd3da;
  }
  .space {
    flex: 1 1 auto;
    max-width: 260px;
    font-size: 15px;
    color: #555;
  }
  .enter {
    flex: 0 0 72px;
    background: var(--ink);
    color: #fff;
  }
  .enter:disabled {
    background: #cfd3da;
    color: #fff;
  }
</style>
