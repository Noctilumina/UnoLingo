<script lang="ts">
  import { langAdjective } from '../lib/course.svelte'
  import Skeleton from '../components/Skeleton.svelte'
  import SkeletonRows from '../components/SkeletonRows.svelte'
  import AppHeader from '../components/AppHeader.svelte'
  import BottomNav from '../components/BottomNav.svelte'
  import Segments from '../components/Segments.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import { api, type Overview } from '../lib/api'
  import { links } from '../lib/router.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let overview = $state<Overview | null>(null)

  $effect(() => {
    api.overview().then((o) => (overview = o))
  })

  const nl = (n: number) => n.toLocaleString('nl-NL')
</script>

<AppHeader title="Voortgang" />

<main class="page">
  {#if overview}
    <section class="total">
      <span class="big">{nl(overview.learnedWords)}</span>
      <span class="sub">woorden geleerd, van alle {langAdjective()} woorden in het woordenboek</span>
      <span class="sub learning">En {nl(overview.learningWords)} {overview.learningWords === 1 ? 'woord' : 'woorden'} aan het leren.</span>
      <Segments
        done={overview.learnedWords}
        total={overview.totalWords}
        label="{nl(overview.learnedWords)} van {nl(overview.totalWords)} woorden geleerd"
        gap={3}
      />
    </section>

    <div class="columns">
    <section>
      <h2 class="label-caps">Per woordsoort</h2>
      {#each overview.types as t (t.type)}
        <a class="row" href={links.soort(t.type)}>
          <WordTypeTile type={t.type} size={44} />
          <span class="row-main type-main">
            <span class="line">
              <span class="row-title">{wordTypes[t.type].name}</span>
              <span class="count">{nl(t.learned)} van {nl(t.total)}</span>
            </span>
            <span class="track"><span style:width="{t.total ? (t.learned / t.total) * 100 : 0}%" style:background={wordTypes[t.type].color}></span></span>
          </span>
        </a>
      {/each}
    </section>

    <section class="extra">
      <h2 class="label-caps">Extra onderdelen</h2>
      <div class="soon"><span>Nederland: land en cultuur</span><span>Binnenkort</span></div>
      <div class="soon"><span>Leesniveau-toets</span><span>Binnenkort</span></div>
    </section>
    </div>
  {:else}
    <div class="total" role="status" aria-label="Laden…">
      <Skeleton width="120px" height={40} />
      <Skeleton width="80%" height={14} />
      <Skeleton height={6} radius={3} />
    </div>
    <SkeletonRows count={4} />
  {/if}
</main>

<BottomNav />

<style>
  .columns {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  @media (min-width: 900px) {
    .columns {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      gap: 40px;
      align-items: start;
    }
    .big {
      font-size: 52px;
    }
  }
  .total {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .big {
    font-size: 40px;
    font-weight: 700;
    letter-spacing: -1px;
    line-height: 1;
  }
  .sub {
    font-size: 14px;
    color: var(--ink-2);
  }
  h2 {
    margin-bottom: 6px;
  }
  .type-main {
    gap: 8px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .count {
    font-size: 12px;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .track {
    height: 4px;
    border-radius: 2px;
    background: var(--line);
    display: block;
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    transition: width 500ms ease;
  }
  .extra {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .soon {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border: 1px dashed var(--line-strong);
    border-radius: var(--radius-tile);
    color: var(--ink-3);
    font-size: 14px;
  }
  .soon span:last-child {
    font-size: 12px;
  }
</style>
