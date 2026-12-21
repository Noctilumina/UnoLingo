<script lang="ts">
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Segments from '../components/Segments.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type Overview } from '../lib/api'
  import { greeting } from '../lib/greeting'
  import { links } from '../lib/router.svelte'
  import { app } from '../lib/session.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let overview = $state<Overview | null>(null)

  $effect(() => {
    api.overview().then((o) => (overview = o))
  })

  const name = $derived(app.user?.displayName ?? '')
  const pct = (learned: number, total: number) => (total ? Math.round((learned / total) * 100) : 0)
</script>

<AppHeader title={overview?.started ? `${greeting()}, ${name}` : `Welkom, ${name}`} />

<main class="page">
  {#if overview}
    <div class="home-grid">
    <section class="hero">
      <svg aria-hidden="true" width={overview.started ? 150 : 110} height={overview.started ? 110 : 80} viewBox="0 0 150 110">
        <path d="M75 10l50 28-50 28-50-28z" fill="#FFD166" />
        <path d="M25 38v34l50 28V66z" fill="#F4A73B" />
        <path d="M125 38v34l-50 28V66z" fill="#E08A1E" />
        <circle cx="128" cy="18" r="10" fill="#7C5CFF" />
        <rect x="8" y="80" width="18" height="18" rx="4" fill="#2EC4B6" />
      </svg>
      {#if overview.started}
        <h1>Nederlands</h1>
        <span class="sub">{overview.learnedWords.toLocaleString('nl-NL')} woorden geleerd · {overview.learningWords.toLocaleString('nl-NL')} aan het leren</span>
        <Segments
          done={overview.learnedWords}
          total={overview.totalWords}
          label="{pct(overview.learnedWords, overview.totalWords)} procent van alle woorden geleerd"
          gap={3}
        />
        <a class="btn-primary" href={links.oefenen()}>Oefenen</a>
      {:else}
        <h1 class="first">Begin met de meest gebruikte woorden</h1>
        <a class="btn-primary" href={links.oefenen()}>Beginnen</a>
      {/if}
    </section>

    <div class="types">
      {#each overview.types as t (t.type)}
        <a class="type" href={links.soort(t.type)}>
          <WordTypeTile type={t.type} size={90} radius={16} fill />
          <span class="name">{wordTypes[t.type].name}</span>
          <span class="status">
            {overview.started ? `${pct(t.learned, t.total)}% geleerd` : 'Nog niet begonnen'}
          </span>
        </a>
      {/each}
    </div>
    </div>
  {:else}
    <div class="home-grid" role="status" aria-label="Laden…">
      <section class="hero">
        <Skeleton width="110px" height={80} radius={16} />
        <Skeleton width="60%" height={24} />
        <Skeleton width="100%" height={52} radius={26} />
      </section>
      <div class="types">
        {#each Array(4) as _, i (i)}
          <span class="type"><Skeleton height={90} radius={16} /><Skeleton width="70%" height={13} /><Skeleton width="45%" height={11} /></span>
        {/each}
      </div>
    </div>
  {/if}
</main>

<BottomNav />

<style>
  .home-grid {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  @media (min-width: 900px) {
    .home-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: stretch;
      gap: 32px;
    }
    .hero {
      justify-content: center;
      padding: 32px;
    }
    .types {
      align-content: start;
    }
  }
  .hero {
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    align-items: center;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    line-height: 1.2;
  }
  h1.first {
    font-size: 22px;
    line-height: 1.25;
  }
  .sub {
    font-size: 14px;
    color: var(--ink-2);
    margin-top: -8px;
  }
  .types {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .type {
    display: flex;
    flex-direction: column;
    gap: 8px;
    text-decoration: none;
    transition: transform 150ms ease;
  }
  .type:active {
    transform: scale(0.98);
  }
  @media (hover: hover) {
    .type:hover {
      transform: translateY(-2px);
    }
  }
  .name {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
  }
  .status {
    font-size: 12px;
    color: var(--ink-3);
  }
</style>
