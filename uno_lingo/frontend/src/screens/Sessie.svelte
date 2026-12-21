<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type SessionSummary } from '../lib/api'
  import { go, links } from '../lib/router.svelte'
  import { endSession } from '../lib/session.svelte'
  import { randomTip } from '../lib/tips'
  import Confetti from '../components/Confetti.svelte'

  let { id }: { id: string } = $props()

  let summary = $state<SessionSummary | null>(null)
  const tip = randomTip()
  const learnedNow = $derived(summary?.words.filter((w) => w.learnedNow) ?? [])

  $effect(() => {
    api.session(id).then((s) => (summary = s))
    // Seeing the summary means you stopped: the next practice is a new session, timer at zero.
    endSession()
  })

  function continuePractising() {
    endSession()
    go(links.oefenen())
  }
</script>

<AppHeader home />

<main class="page narrow">
  {#if summary}
    {#if learnedNow.length}
      <!-- Words learned in this session: the shapes of their word types in a stack. -->
      <Confetti count={96} spread={0.5} />
      <div class="top won">
        <span class="stack">{#each learnedNow.slice(0, 6) as w (w.id)}<WordTypeTile type={w.type} size={52} radius={16} />{/each}</span>
        <h1>{learnedNow.length} {learnedNow.length === 1 ? 'nieuw woord' : 'nieuwe woorden'} geleerd</h1>
        <p class="muted">{summary.minutes} {summary.minutes === 1 ? 'minuut' : 'minuten'} · {summary.exercises} {summary.exercises === 1 ? 'vraag' : 'vragen'} · {summary.correct} goed</p>
      </div>
      <section>
        {#each learnedNow as w (w.id)}
          <a class="row" href={links.entry(w.id)}>
            <WordTypeTile type={w.type} size={34} radius={10} />
            <span class="row-main"><span class="row-title">{w.display}</span><span class="row-sub">{w.english}</span></span>
          </a>
        {/each}
      </section>
    {:else}
    <div class="top">
      <svg aria-hidden="true" width="102" height="70" viewBox="0 0 140 96">
        <path d="M70 6l40 22-40 22-40-22z" fill="#FFD166" /><path d="M30 28v28l40 22V50z" fill="#F4A73B" /><path d="M110 28v28L70 78V50z" fill="#E08A1E" />
        <path d="M18 70l10 17H8z" fill="#7C5CFF" /><rect x="114" y="66" width="16" height="16" rx="3" fill="#2EC4B6" /><circle cx="124" cy="14" r="8" fill="#F25C5C" />
      </svg>
      <h1>Goed bezig</h1>
      <p class="muted">{summary.exercises} {summary.exercises === 1 ? 'oefening' : 'oefeningen'} gedaan, {summary.correct} goed</p>
    </div>
    {/if}

    {#if !learnedNow.length}
    <div class="stats">
      <div><strong>+{summary.learnedWords}</strong><span>woorden geleerd</span></div>
      <div><strong>{summary.newWords}</strong><span>nieuwe woorden geleerd</span></div>
      <div><strong>{summary.skipped}</strong><span>oefeningen overgeslagen</span></div>
    </div>
    {/if}

    {#if summary.words.length}
      <section>
        <h2>Geoefende woorden</h2>
        {#each summary.words as w (w.id)}
          <a class="row" href={links.entry(w.id)}>
            <WordTypeTile type={w.type} size={34} radius={10} />
            <span class="row-main"><span class="row-title">{w.display}</span><span class="row-sub">{w.english}</span></span>
            <span class="w-status status-{w.text === 'Voor het eerst' ? 'new' : w.status}">{w.text}</span>
          </a>
        {/each}
      </section>
    {/if}

    <section class="tip">
      <span class="label-caps">Tip</span>
      <p>{tip}</p>
    </section>

    <button class="btn-primary" onclick={continuePractising}>Verder oefenen</button>
  {:else}
    <div class="top" role="status" aria-label="Laden…">
      <Skeleton width="102px" height={70} radius={16} />
      <Skeleton width="140px" height={26} />
      <Skeleton width="200px" height={13} />
    </div>
    <Skeleton height={70} radius={12} />
    <SkeletonRows count={4} />
  {/if}
</main>

<style>
  .stack {
    display: flex;
  }
  .stack :global(.tile) {
    border: 3px solid var(--paper);
    margin-left: -10px;
  }
  .stack :global(.tile:first-child) {
    margin-left: 0;
  }
  .won h1 {
    font-size: 28px;
  }
  .top {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
  }
  .top p {
    margin: 0;
    font-size: 14px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
  }
  .stats div {
    padding: 14px 8px 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    border-right: 1px solid var(--line);
  }
  .stats div:first-child {
    padding-left: 0;
  }
  .stats div:last-child {
    border-right: 0;
  }
  .stats strong {
    font-size: 24px;
    font-weight: 700;
  }
  .stats span {
    font-size: 12px;
    color: var(--ink-3);
    line-height: 1.35;
  }
  h2 {
    margin: 0 0 4px;
    font-size: 15px;
    font-weight: 700;
  }
  .w-status {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .tip {
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .tip p {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
  }
</style>
