<script lang="ts">
  import type { Snippet } from 'svelte'

  /** Slide-up panel from the bottom with a dimmed backdrop. */
  let { onclose, label, children }: { onclose: () => void; label: string; children: Snippet } = $props()

  let panel: HTMLElement | undefined = $state()

  $effect(() => {
    panel?.querySelector<HTMLElement>('a, button')?.focus()
  })
</script>

<div class="backdrop" onclick={onclose} aria-hidden="true"></div>
<div
  bind:this={panel}
  class="sheet"
  role="dialog"
  aria-modal="true"
  aria-label={label}
  tabindex="-1"
  onkeydown={(e) => e.key === 'Escape' && onclose()}
>
  <span class="grip" aria-hidden="true"></span>
  {@render children()}
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 20;
    background: rgba(17, 17, 17, 0.45);
    animation: fade 160ms ease-out;
  }
  .sheet {
    position: fixed;
    left: 50%;
    bottom: 0;
    z-index: 21;
    width: 100%;
    max-width: 560px;
    transform: translateX(-50%);
    background: var(--paper);
    border-radius: 24px 24px 0 0;
    padding: 12px 20px calc(28px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 14px;
    animation: up 200ms ease-out;
  }
  .grip {
    align-self: center;
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--line-strong);
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes up {
    from {
      transform: translate(-50%, 40px);
      opacity: 0;
    }
  }
</style>
