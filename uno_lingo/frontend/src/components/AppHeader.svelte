<script lang="ts">
  import type { Snippet } from 'svelte'
  import { links } from '../lib/router.svelte'
  import { initial } from '../lib/session.svelte'

  let {
    title = '',
    back,
    home = false,
    avatar = true,
    children,
  }: {
    title?: string
    /** Href or handler for a back arrow on the left. */
    back?: string | (() => void)
    /** Show a home button on the left. */
    home?: boolean
    avatar?: boolean
    children?: Snippet
  } = $props()
</script>

<header>
  <div class="left">
    {#if home}
      <a class="icon" href={links.home()} aria-label="Naar home">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z" /></svg>
      </a>
    {:else if typeof back === 'string'}
      <a class="icon" href={back} aria-label="Terug">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6" /></svg>
      </a>
    {:else if back}
      <button class="icon" onclick={back} aria-label="Terug">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6" /></svg>
      </button>
    {/if}
    {#if title}<span class={['title', { indent: !back && !home }]}>{title}</span>{/if}
    {@render children?.()}
  </div>
  {#if avatar}
    <a class="avatar" href={links.profiel()} aria-label="Profiel">{initial()}</a>
  {/if}
</header>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 2;
    height: 60px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 16px 0 8px;
    background: rgba(255, 255, 255, 0.82);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--line);
  }
  @media (min-width: 900px) {
    header {
      padding: 0 24px 0 24px;
    }
  }
  .left {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .icon {
    width: var(--tap);
    height: var(--tap);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
  }
  .title {
    font-size: 17px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title.indent {
    padding-left: 12px;
  }
  .avatar {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 20px;
    border: 1px solid var(--line-strong);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
  }
</style>
