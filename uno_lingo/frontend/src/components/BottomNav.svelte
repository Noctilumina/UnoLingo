<script lang="ts">
  import { links, router } from '../lib/router.svelte'
  import { course } from '../lib/course.svelte'
  import { wordTypeOrder, wordTypes } from '../lib/wordTypes'

  /** On phones a bar at the bottom; on wide screens a sidebar on the left. */
  const section = $derived.by(() => {
    switch (router.route.name) {
      case 'woordenboek':
      case 'woord':
      case 'atlas':
      case 'gids':
      case 'tijdlijn':
        return 'woordenboek'
      case 'voortgang':
      case 'soort':
      case 'entry':
        return 'voortgang'
      case 'profiel':
        return 'profiel'
      default:
        return 'home'
    }
  })

  // In Topografie the middle tab is the Atlas, in Cultuur the Gids, in Geschiedenis the Tijdlijn.
  const items = $derived([
    { key: 'home', label: 'Leren', href: links.home(), icon: 'M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z' },
    course.id === 'topo'
      ? { key: 'woordenboek', label: 'Atlas', href: links.atlas(), icon: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14' }
      : course.id === 'cultuur'
        ? { key: 'woordenboek', label: 'Gids', href: links.gids(), icon: 'M4 19a2 2 0 0 1 2-2h13V3H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13v-4' }
        : course.id === 'geschiedenis'
          ? { key: 'woordenboek', label: 'Tijdlijn', href: links.tijdlijn(), icon: 'M3 12h18M7 8v8M12 6v12M17 9v6' }
          : { key: 'woordenboek', label: 'Woordenboek', href: links.woordenboek(), icon: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4' },
    { key: 'voortgang', label: 'Voortgang', href: links.voortgang(), icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  ])
</script>

<nav aria-label="Hoofdmenu" class="main-nav">
  <a class="brand" href={links.home()} aria-label="Uno Lingo, naar home">
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 120 120">
      {#each wordTypeOrder as key, i (key)}
        <g transform="translate({(i % 2) * 62} {Math.floor(i / 2) * 62}) scale(1.05)">
          <path d={wordTypes[key].shape} fill={wordTypes[key].color} />
        </g>
      {/each}
    </svg>
    <span>Uno Lingo</span>
  </a>
  {#each items as item (item.key)}
    <a href={item.href} aria-current={section === item.key ? 'page' : undefined} class={['item', { active: section === item.key }]}>
      <svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={item.icon} /></svg>
      {item.label}
    </a>
  {/each}
  <a href={links.profiel()} aria-current={section === 'profiel' ? 'page' : undefined} class={['item', 'wide-only', { active: section === 'profiel' }]}>
    <svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
    Profiel
  </a>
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
    background: rgba(255, 255, 255, 0.82);
    -webkit-backdrop-filter: blur(12px);
    backdrop-filter: blur(12px);
  }
  .brand,
  .icon,
  .item.wide-only {
    display: none;
  }
  .item {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    color: var(--ink-3);
  }
  .item.active {
    color: var(--ink);
  }

  @media (min-width: 900px) {
    nav {
      position: fixed;
      top: 0;
      bottom: 0;
      left: 0;
      width: var(--sidebar);
      height: auto;
      padding: 20px 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      border-top: 0;
      border-right: 1px solid var(--line);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 12px 22px;
      font-size: 17px;
      font-weight: 700;
      text-decoration: none;
    }
    .icon {
      display: inline-block;
    }
    .item.wide-only {
      display: flex;
    }
    .item {
      justify-content: flex-start;
      gap: 12px;
      height: 44px;
      padding: 0 12px;
      border-radius: 12px;
      font-size: 14px;
    }
    .item:hover {
      background: #f5f5f5;
    }
    .item.active {
      background: #f0f0f0;
    }
  }
</style>
