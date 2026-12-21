<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, ApiError, type LemmaPage, type Status } from '../lib/api'
  import { back, links } from '../lib/router.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let { lemma }: { lemma: string } = $props()

  let page = $state<LemmaPage | null>(null)
  let missing = $state(false)

  $effect(() => {
    api
      .lemma(lemma)
      .then((p) => (page = p))
      .catch((e) => (missing = e instanceof ApiError && e.status === 404))
  })

  const meaningCount = $derived(page ? page.entries.reduce((n, e) => n + e.meanings.length, 0) : 0)
  const statusText: Record<Status, string> = { learned: 'Geleerd', busy: 'Bezig', new: 'Nog niet geoefend' }
  // Practise the first entry that is not learned yet.
  const practise = $derived(page ? (page.entries.find((e) => e.row.status !== 'learned') ?? page.entries[0]) : null)
</script>

<AppHeader back={() => back(links.woordenboek())} title="Woordenboek" />

<main class="page narrow">
  {#if missing}
    <p class="muted">Dit woord staat (nog) niet in het woordenboek.</p>
  {:else if page}
    <div class="head">
      <h1>{page.lemma}</h1>
      <span class="muted">{#if page.pronunciation}<span class="ipa">/{page.pronunciation}/</span> · {/if}{meaningCount === 1 ? '1 betekenis' : `${meaningCount} betekenissen`}</span>
    </div>

    <ol class="meanings">
      {#each page.entries as entry (entry.row.id)}
        {#each entry.meanings as m, i (i)}
          <li>
            <WordTypeTile type={entry.row.type} size={40} radius={12} />
            <span class="m-main">
              <span class="label-caps small">{wordTypes[entry.row.type].singular}</span>
              <a class="m-title" href={links.entry(entry.row.id)}>{entry.article ? `${entry.article} ${page.lemma} · ` : ''}{m.english}</a>
              {#if entry.altArticle}<span class="muted forms">ook goed: {entry.altArticle} {page.lemma}</span>{/if}
              {#if m.exampleNl}<span class="ex"><em>{m.exampleNl}</em></span>{/if}
              {#if entry.row.forms}<span class="muted forms">{entry.row.forms}</span>{/if}
              <span class="status status-{entry.known ? 'learned' : entry.row.status}">{entry.known ? 'Geleerd' : statusText[entry.row.status]}</span>
            </span>
          </li>
        {/each}
      {/each}
    </ol>

    {#if page.etymology}
      <p class="etym muted">Herkomst: {page.etymology}.</p>
    {/if}

    <div class="actions">
      {#if practise}
        <a class="btn-primary" href={links.oefenen(`entry:${practise.row.id}`)}>Oefen dit woord</a>
      {/if}
      <a class="btn-secondary" href={page.officialUrl} target="_blank" rel="noopener noreferrer">
        Bekijk in officieel woordenboek
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></svg>
      </a>
    </div>
  {:else}
    <div class="head" role="status" aria-label="Laden…">
      <Skeleton width="140px" height={34} />
      <Skeleton width="120px" height={13} />
    </div>
    <SkeletonRows count={3} />
  {/if}
</main>

<BottomNav />

<style>
  .head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  h1 {
    margin: 0;
    font-size: 34px;
    font-weight: 700;
  }
  .head .muted {
    font-size: 14px;
  }
  .ipa {
    font-family: system-ui, 'Segoe UI', sans-serif;
  }
  .meanings {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    gap: 14px;
    padding: 14px 0;
    border-top: 1px solid var(--line);
  }
  .m-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .small {
    font-size: 12px;
  }
  .m-title {
    font-size: 16px;
    font-weight: 600;
    text-decoration: none;
  }
  .ex {
    font-size: 14px;
    color: var(--ink-2);
  }
  .forms {
    font-size: 13px;
  }
  .status {
    margin-top: 4px;
    font-size: 12px;
    font-weight: 600;
  }
  .etym {
    margin: 0;
    font-size: 13px;
  }
  .actions {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .btn-secondary {
    gap: 8px;
  }
</style>
