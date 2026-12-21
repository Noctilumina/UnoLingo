<script lang="ts">
  import { links, router } from '../lib/router.svelte'

  const section = $derived.by(() => {
    switch (router.route.name) {
      case 'woordenboek':
      case 'woord':
        return 'woordenboek'
      case 'voortgang':
      case 'soort':
      case 'entry':
        return 'voortgang'
      default:
        return 'home'
    }
  })

  const items = [
    { key: 'home', label: 'Leren', href: links.home() },
    { key: 'woordenboek', label: 'Woordenboek', href: links.woordenboek() },
    { key: 'voortgang', label: 'Voortgang', href: links.voortgang() },
  ]
</script>

<nav aria-label="Hoofdmenu">
  {#each items as item (item.key)}
    <a href={item.href} aria-current={section === item.key ? 'page' : undefined} class={{ active: section === item.key }}
      >{item.label}</a
    >
  {/each}
</nav>

<style>
  nav {
    position: sticky;
    bottom: 0;
    z-index: 2;
    height: calc(60px + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    flex-shrink: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1px solid var(--line);
    background: var(--paper);
  }
  a {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    color: var(--ink-3);
  }
  a.active {
    color: var(--ink);
  }
</style>
