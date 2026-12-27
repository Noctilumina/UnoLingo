<script lang="ts">
  import FlagCube from '../components/FlagCube.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import CourseSwitcher from '../components/CourseSwitcher.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Segments from '../components/Segments.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type Overview } from '../lib/api'
  import { links } from '../lib/router.svelte'
  import { wordTypes } from '../lib/wordTypes'
  import { lang, langName } from '../lib/course.svelte'

  let overview = $state<Overview | null>(null)

  $effect(() => {
    api.overview().then((o) => (overview = o))
  })

  const pct = (learned: number, total: number) => (total ? Math.round((learned / total) * 100) : 0)
</script>

<!-- The course in the header: tap it to switch to Topografie. -->
<AppHeader><CourseSwitcher /></AppHeader>

<main class="page">
  {#if overview}
    <div class="home-grid">
    <section class="hero">
      <FlagCube width={overview.started ? 150 : 110} flag={lang()} />
      {#if overview.started}
        <h1>{langName()}</h1>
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
        {#each Array(5) as _, i (i)}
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
  /* Five word types: the last one takes the whole row, so none is left hanging. */
  .type:last-child:nth-child(odd) {
    grid-column: 1 / -1;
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
