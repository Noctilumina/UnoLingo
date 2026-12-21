<script lang="ts">
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import Throbber from '../components/Throbber.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type LemmaRow } from '../lib/api'
  import { links } from '../lib/router.svelte'

  const queryKey = 'unolingo.search'
  let query = $state(sessionStorage.getItem(queryKey) ?? '')
  let results = $state<LemmaRow[]>([])
  let recent = $state<LemmaRow[] | null>(null)
  /** The query the shown results belong to; differs while a search is running. */
  let resultsFor = $state<string | null>(null)
  const searching = $derived(query.trim() !== '' && resultsFor !== query.trim())

  $effect(() => {
    api.recent().then((r) => (recent = r))
  })

  $effect(() => {
    const q = query.trim()
    sessionStorage.setItem(queryKey, query)
    if (!q) {
      results = []
      resultsFor = null
      return
    }
    const timer = setTimeout(() => {
      api.search(q).then((r) => {
        if (q === query.trim()) {
          results = r
          resultsFor = q
        }
      })
    }, 120)
    return () => clearTimeout(timer)
  })
</script>

<AppHeader title="Woordenboek" />

<main class="page narrow">
  <label class={['search', { active: query.length > 0 }]}>
    {#if searching}
      <Throbber size={18} label="Zoeken…" />
    {:else}
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
    {/if}
    <input
      type="search"
      bind:value={query}
      placeholder="Zoek een Nederlands of Engels woord"
      aria-label="Zoek een Nederlands of Engels woord"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
    />
    {#if query}
      <button class="clear" onclick={() => (query = '')} aria-label="Zoekopdracht wissen">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    {/if}
  </label>

  {#if query.trim() && searching && resultsFor === null}
    <SkeletonRows count={6} />
  {:else if query.trim()}
    <section class={{ stale: searching }}>
      <h2 class="label-caps">{results.length === 1 ? '1 resultaat' : `${results.length} resultaten`}</h2>
      {#each results as r (r.lemma)}
        {@render lemmaRow(r)}
      {/each}
    </section>
  {:else if recent === null}
    <SkeletonRows count={4} />
  {:else if recent.length}
    <section>
      <h2 class="label-caps">Laatst gezocht</h2>
      {#each recent as r (r.lemma)}
        {@render lemmaRow(r)}
      {/each}
    </section>
  {/if}
</main>

{#snippet lemmaRow(r: LemmaRow)}
  <a class="row" href={links.woord(r.lemma)}>
    <WordTypeTile type={r.type} size={36} radius={10} />
    <span class="row-main">
      <span class="row-title">{r.lemma}</span>
      <span class="row-sub">{r.english}{r.meanings > 1 ? ` · ${r.meanings} betekenissen` : ''}</span>
    </span>
  </a>
{/snippet}

<BottomNav />

<style>
  .stale {
    opacity: 0.55;
    transition: opacity 150ms ease;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 50px;
    padding: 0 8px 0 18px;
    border-radius: 25px;
    border: 1px solid var(--line-strong);
    color: var(--ink-3);
  }
  .search.active,
  .search:focus-within {
    border: 2px solid var(--ink);
    color: var(--ink);
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font: 500 16px Sora, sans-serif;
    color: var(--ink);
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
  .clear {
    width: 36px;
    height: 36px;
    border-radius: 18px;
    border: 0;
    background: #f2f2f2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  h2.label-caps {
    margin-bottom: 4px;
  }
</style>
