<script lang="ts">
  /** Every Feedback flag from every learner, newest first, to fix the dictionary or the questions. */
  import AppHeader from '../components/AppHeader.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type FlagRow } from '../lib/api'
  import { back, links } from '../lib/router.svelte'

  let flags = $state<FlagRow[] | null>(null)
  $effect(() => {
    api.flags().then((f) => (flags = f))
  })

  const outcome: Record<string, string> = {
    correct: 'Goed beantwoord',
    wrong: 'Fout beantwoord',
    shown: 'Antwoord bekeken',
    open: 'Nog niet beantwoord',
  }
</script>

<AppHeader title="Feedback" back={() => back(links.profiel())} avatar={false} />

<main class="page narrow">
  {#if !flags}
    <SkeletonRows count={5} />
  {:else if !flags.length}
    <p class="muted empty">Nog geen feedback. Tik tijdens het oefenen op Feedback als er iets niet klopt.</p>
  {:else}
    <p class="muted count">{flags.length} {flags.length === 1 ? 'melding' : 'meldingen'}</p>
    {#each flags as { exercise: ex, ...f } (f.id)}
      <article>
        <header>
          {#if ex.course === 'topo'}
            <span class="topo-tile" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" /></svg></span>
          {:else}
            <WordTypeTile type={ex.type} size={34} radius={10} />
          {/if}
          <span class="head">
            {#if ex.course === 'topo'}
              <a class="lemma" href={links.atlas(ex.itemId)}>{ex.place}</a>
            {:else}
              <a class="lemma" href={links.entry(ex.entryId)}>{ex.lemma}</a>
            {/if}
            <span class="meta">{f.who || 'Onbekend'} · {f.createdAt}</span>
          </span>
        </header>
        {#if f.reason}<p class="reason">{f.reason}</p>{:else}<p class="reason none">Geen toelichting</p>{/if}
        <dl>
          {#if ex.course === 'topo'}<div><dt>Vraag</dt><dd>Topografie · {ex.areaName}: <strong>{ex.question}</strong></dd></div>
          {:else}<div><dt>Vraag</dt><dd>{ex.instruction.replace(/\*\*/g, '')} <strong>{ex.question}</strong></dd></div>{/if}
          {#if ex.sentence}<div><dt>Zin</dt><dd>{ex.sentence.replace(/\[\[|\]\]/g, '')}</dd></div>{/if}
          {#if ex.options?.length}<div><dt>Keuzes</dt><dd>{ex.options.join(' · ')}</dd></div>{/if}
          <div><dt>Antwoord</dt><dd>{ex.answer}</dd></div>
          {#if ex.userAnswer && !ex.userAnswer.startsWith('__')}<div><dt>Gegeven</dt><dd>{ex.userAnswer}</dd></div>{/if}
          <div><dt>Uitkomst</dt><dd>{outcome[ex.outcome] ?? ex.outcome}</dd></div>
        </dl>
      </article>
    {/each}
  {/if}
</main>

<style>
  .topo-tile {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #e4eeff;
    color: #1f5fcc;
  }
  .empty,
  .count {
    margin: 0;
    font-size: 14px;
  }
  article {
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .head {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .lemma {
    font-weight: 700;
    font-size: 17px;
    color: var(--ink);
  }
  .meta {
    font-size: 12px;
    color: var(--ink-3);
  }
  .reason {
    margin: 0;
    font-size: 15px;
    line-height: 1.45;
    white-space: pre-wrap;
  }
  .reason.none {
    color: var(--ink-3);
    font-style: italic;
  }
  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
  }
  dl div {
    display: grid;
    grid-template-columns: 76px 1fr;
    gap: 8px;
  }
  dt {
    color: var(--ink-3);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
