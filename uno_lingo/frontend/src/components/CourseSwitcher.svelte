<script lang="ts">
  /** The course name in the home header; tapping it opens the list of courses. */
  import { course, setCourse, type CourseId } from '../lib/course.svelte'
  import { go, links } from '../lib/router.svelte'

  let open = $state(false)
  const courses: { id: CourseId; name: string; sub: string; soon?: boolean; fresh?: boolean }[] = [
    { id: 'nl', name: 'Nederlands', sub: 'Woorden en grammatica' },
    { id: 'de', name: 'Duits', sub: 'Woorden en grammatica, met Engelse betekenis', fresh: true },
    { id: 'topo', name: 'Topografie', sub: 'Nederland, Europa en de rest van de wereld' },
    { id: 'cultuur', name: 'Cultuur', sub: 'Feestdagen, eten, kunst en gewoontes' },
    { id: 'geschiedenis', name: 'Geschiedenis', sub: 'Tijdvakken, jaartallen en personen' },
  ]
  const current = $derived(courses.find((c) => c.id === course.id)!)

  // The header blurs what is behind it, which makes fixed children relative to it: the menu
  // lives on the page itself instead.
  function portal(node: HTMLElement) {
    document.body.appendChild(node)
    return { destroy: () => node.remove() }
  }

  function pick(id: CourseId) {
    open = false
    if (id !== course.id) {
      setCourse(id)
      go(links.home())
    }
  }
</script>

<button class={['switch', { open }]} aria-haspopup="menu" aria-expanded={open} onclick={() => (open = !open)}>
  {current.name}
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg>
</button>

{#if open}
  <div use:portal>
  <button class="backdrop" aria-label="Menu sluiten" onclick={() => (open = false)}></button>
  <div class="menu" role="menu">
    <span class="label-caps head">Wat wil je leren?</span>
    {#each courses as c (c.id)}
      <button role="menuitemradio" aria-checked={c.id === course.id} class={['item', { on: c.id === course.id }]} disabled={c.soon} onclick={() => pick(c.id as CourseId)}>
        <span class="icon {c.id}" aria-hidden="true">
          {#if c.id === 'nl' || c.id === 'de'}
            <span class="flag {c.id}"><span></span><span></span><span></span></span>
          {:else if c.id === 'topo'}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></svg>
          {:else if c.id === 'cultuur'}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10L6 4M12 10l6-6M12 10l-6 6M12 10l6 6" /><path d="M10 21l1.2-8h1.6L14 21z" /></svg>
          {:else}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11l3 3v13H5z" /><path d="M9 9h6M9 13h6M9 17h4" /></svg>
          {/if}
        </span>
        <span class="text"><span class="name">{c.name}</span><span class="sub">{c.sub}</span></span>
        {#if c.fresh && c.id !== course.id}<span class="fresh">Nieuw</span>{/if}
        {#if c.soon}<span class="soon">Binnenkort</span>{:else if c.id === course.id}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ww)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>{/if}
      </button>
    {/each}
  </div>
  </div>
{/if}

<style>
  .switch {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: 0;
    padding: 7px 12px;
    border: 0;
    border-radius: 20px;
    background: none;
    font: inherit;
    font-size: 18px;
    font-weight: 700;
    color: var(--ink);
    cursor: pointer;
  }
  .switch.open,
  .switch:hover {
    background: #f0f0f0;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    border: 0;
    background: rgba(0, 0, 0, 0.25);
  }
  .menu {
    position: fixed;
    top: 64px;
    left: 12px;
    right: 12px;
    max-width: 420px;
    z-index: 41;
    padding: 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.2);
    display: flex;
    flex-direction: column;
    gap: 4px;
    animation: pop 160ms ease;
  }
  .head {
    padding: 6px 12px 4px;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border: 0;
    border-radius: 14px;
    background: none;
    font: inherit;
    text-align: left;
    color: var(--ink);
    cursor: pointer;
  }
  .item.on {
    background: #f5f2ff;
  }
  .item:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .icon {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .icon.topo {
    background: #e4eeff;
    color: #1f5fcc;
  }
  .icon.cultuur {
    background: #ffebd6;
    color: #b5530c;
  }
  .icon.geschiedenis {
    background: #fff3d6;
    color: #8a5300;
  }
  .flag {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .flag span {
    flex: 1;
  }
  .flag span:nth-child(1) {
    background: #ae1c28;
  }
  .flag span:nth-child(2) {
    background: #fff;
    box-shadow: inset 1px 0 #eee, inset -1px 0 #eee;
  }
  .flag span:nth-child(3) {
    background: #21468b;
  }
  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-weight: 700;
  }
  .sub {
    font-size: 12px;
    color: var(--ink-3);
  }
  .flag.de span:nth-child(1) {
    background: #000;
  }
  .flag.de span:nth-child(2) {
    background: #dd0000;
    box-shadow: none;
  }
  .flag.de span:nth-child(3) {
    background: #ffce00;
  }
  .fresh {
    padding: 3px 8px;
    border-radius: 10px;
    background: #ddf3ee;
    color: #126b5e;
    font-size: 11px;
    font-weight: 700;
  }
  .soon {
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-3);
  }
</style>
