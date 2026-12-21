<script lang="ts" generics="T">
  import { untrack, type Snippet } from 'svelte'
  import Skeleton from './Skeleton.svelte'

  /**
   * Endless, virtualised list on the page's own scroll: only the rows near the
   * viewport are rendered, pages are fetched as they come into view.
   */
  let {
    total,
    rowHeight,
    pageSize = 50,
    first = [],
    load,
    row,
  }: {
    total: number
    rowHeight: number
    pageSize?: number
    /** Rows of page 0, already loaded by the parent. */
    first?: T[]
    load: (offset: number, limit: number) => Promise<T[]>
    row: Snippet<[T, number]>
  } = $props()

  let container: HTMLElement | undefined = $state()
  let pages = $state<Record<number, T[]>>({ 0: untrack(() => first) })
  let range = $state({ start: 0, end: 30 })
  const requested = new Set<number>([0])

  function ensure(page: number) {
    if (requested.has(page) || page * pageSize >= total) return
    requested.add(page)
    load(page * pageSize, pageSize).then((rows) => (pages[page] = rows))
  }

  function update() {
    if (!container) return
    const top = container.getBoundingClientRect().top
    const viewTop = Math.max(0, -top)
    const start = Math.max(0, Math.floor(viewTop / rowHeight) - 6)
    const end = Math.min(total, Math.ceil((viewTop + window.innerHeight) / rowHeight) + 6)
    range = { start, end }
    for (let p = Math.floor(start / pageSize); p <= Math.floor(Math.max(start, end - 1) / pageSize); p++) ensure(p)
  }

  $effect(() => {
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  })

  const visible = $derived.by(() => {
    const out: { index: number; item: T | undefined }[] = []
    for (let i = range.start; i < range.end; i++) {
      out.push({ index: i, item: pages[Math.floor(i / pageSize)]?.[i % pageSize] })
    }
    return out
  })
</script>

<ul bind:this={container} style:height="{total * rowHeight}px">
  {#each visible as v (v.index)}
    <li style:top="{v.index * rowHeight}px" style:height="{rowHeight}px">
      {#if v.item}
        {@render row(v.item, v.index)}
      {:else}
        <span class="placeholder" aria-hidden="true"><Skeleton width="{45 + ((v.index * 37) % 30)}%" height={14} /><Skeleton width="30%" height={11} /></span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    position: absolute;
    left: 0;
    right: 0;
  }
  .placeholder {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
    height: 100%;
    border-bottom: 1px solid var(--line);
  }
</style>
