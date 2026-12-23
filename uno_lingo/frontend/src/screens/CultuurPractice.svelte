<script lang="ts">
  /**
   * Practising Cultuur: questions from all topics or one, without end; every five minutes it asks
   * whether to go on, as in Nederlands. A question about a
   * picture ("Wat is dit?") or about the item ("Wanneer is Koningsdag?"); after the answer a short
   * explanation whose words link to the dictionary. Sayings are asked from a card: what one means,
   * the missing word, or which one fits a meaning. The server keeps the repetition schedule.
   */
  import PracticeTools from '../components/PracticeTools.svelte'
  import CheckIn from '../components/CheckIn.svelte'
  import { practiceClock } from '../lib/checkIn.svelte'
  import Throbber from '../components/Throbber.svelte'
  import { go, links } from '../lib/router.svelte'
  import { cultuurApi, GAP, linkWords, loadItems, makeQuestion, nextItem, topicOf, type CultureItem, type CultureQuestion } from '../lib/cultuur'
  import { speak } from '../lib/speak'
  import type { Outcome, PlaceProgress } from '../lib/topo'

  let { topic }: { topic: string } = $props()

  // Right answers needed to learn it (as on the server).
  const NEEDED = 3
  const pc = practiceClock()
  let checkIn = $state(false)
  let items = $state<CultureItem[] | null>(null)
  let progress = $state(new Map<string, PlaceProgress>())
  let q = $state<CultureQuestion | null>(null)
  let picked = $state<string | null>(null)
  let result = $state<'right' | 'wrong' | 'shown' | null>(null)
  let done = $state(0)
  let finished = $state(false)
  let last: string | null = null
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`
  // What was on screen, for feedback on this question.
  const snapshot = () => ({
    course: 'cultuur',
    topic: topic || 'alles',
    question: q?.prompt,
    item: q?.item.name,
    itemId: q?.item.id,
    options: q?.options,
    answer: q?.answer,
    userAnswer: picked ?? '',
    outcome: result === 'right' ? 'correct' : result ?? 'open',
  })

  $effect(() => {
    Promise.all([loadItems(), cultuurApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
      ask()
    })
  })

  function ask() {
    if (!items) return
    const item = nextItem(items, progress, topic || null, last)
    if (!item) {
      finished = true
      return
    }
    last = item.id
    q = makeQuestion(items, item, progress.get(item.id)?.seen ?? 0)
    picked = null
    result = null
  }

  async function send(outcome: Outcome) {
    if (!q) return
    const p = await cultuurApi.answer(q.item.id, outcome)
    progress = new Map(progress).set(p.itemId, p)
  }

  function pick(option: string) {
    if (result || !q) return
    picked = option
    const ok = option === q.answer
    result = ok ? 'right' : 'wrong'
    done++
    pc.count(ok)
    send(ok ? 'correct' : 'wrong')
  }

  // The bar above the question: show the answer, or skip it as known or for later.
  function showAnswer() {
    if (result || !q) return
    result = 'shown'
    done++
    send('shown')
  }
  async function skip(outcome: 'known' | 'later') {
    await send(outcome)
    done++
    proceed()
  }

  function proceed() {
    if (pc.askNow()) checkIn = true
    else ask()
  }

  function keepGoing() {
    checkIn = false
    pc.resume()
    ask()
  }

  $effect(() => pc.start())
  const reps = $derived(q ? Math.min(progress.get(q.item.id)?.reps ?? 0, NEEDED) : 0)

  const optionState = (o: string) => (!result ? '' : o === q?.answer ? 'right' : o === picked ? 'wrong' : 'dim')
  // Long answers get a row each; short ones two to a row.
  const t = $derived(topicOf(q?.item.topic ?? 'feest'))
  const wide = $derived(!!q && q.options.some((o) => o.length > 16))
</script>

<div class="shell">
  <header class="top">
    <a class="close" href={links.home()} aria-label="Stoppen">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </a>
    {#if q && !checkIn && !finished}
      <span class="bar" aria-label="Voortgang met dit onderwerp: {reps} van {NEEDED}">
        {#each Array(NEEDED) as _, i (i)}<span class={{ on: i < reps }}></span>{/each}
      </span>
      <span class="count">{reps}/{NEEDED}</span>
    {/if}
  </header>
  {#if q && !finished && !checkIn}
    {#key q.item.id + done}<PracticeTools name={q.item.name} answered={!!result} onKnown={() => skip('known')} onShow={showAnswer} onLater={() => skip('later')} {sessionId} itemId={q.item.id} {snapshot} />{/key}
  {/if}

  {#if finished}
    <main class="end">
      <h1>Niets te oefenen</h1>
      <a class="btn-secondary" href={links.home()}>Naar Cultuur</a>
    </main>
  {:else if checkIn}
    <CheckIn active={pc.clock.active} right={pc.clock.right} wrong={pc.clock.wrong} onStop={() => go(links.home())} onGo={keepGoing} />
  {:else if items && q}
    {#key q.item.id + done}
      <main class="ask">
        <span class="chip" style:background={t.tint} style:color={t.color}>{t.name}</span>
        {#if q.card}
          <h1>{q.prompt}</h1>
          <div class="card" style:background={t.tint} style:color={t.color}>
            <p class={{ meaning: !q.card.speak && !q.card.gap }}>
              {#if q.card.gap}{q.card.text.split(GAP)[0]}<span class="gap">{result ? q.answer : ''}</span>{q.card.text.split(GAP)[1]}{:else}{q.card.text}{/if}
            </p>
            {#if q.card.speak}
              <button class="speak" aria-label="Uitspreken" onclick={() => speak(q!.card!.text, null)}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h4l5 4V6L8 10H4z" /><path d="M16.5 8.5a5 5 0 010 7" /></svg>
              </button>
            {/if}
          </div>
          {#if q.card.hint}<p class="hint">Betekenis: {q.card.hint}</p>{/if}
        {:else if q.item.img}
          <img class={['pic', { big: q.picture }]} src={q.item.img} alt={q.picture ? 'Wat staat er op deze foto?' : q.item.name} />
        {:else}
          <div class="banner" style:background={t.tint} aria-hidden="true">
            <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke={t.color} stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d={t.icon} /></svg>
          </div>
        {/if}
        {#if !q.card}<h1>{q.prompt}</h1>{/if}
        <div class={['options', { wide }]} role="radiogroup" aria-label="Antwoorden">
          {#each q.options as o (o)}
            <button role="radio" aria-checked={picked === o} class="option {optionState(o)}" disabled={!!result} onclick={() => pick(o)}>{o}</button>
          {/each}
        </div>
      </main>
    {/key}
    {#if result}
      <div class="feedback {result}" role="status">
        <h2>{result === 'right' ? 'Goed' : result === 'shown' ? 'Het antwoord' : 'Niet goed'}</h2>
        {#if result !== 'right'}<p>Het goede antwoord is <strong>{q.answer}</strong>.</p>{/if}
        {#if q.item.saying}
          <p class="said">{q.item.name}</p>
          <h3 class="label-caps">Betekenis</h3>
        {/if}
        <p class="text">
          {#each linkWords(q.item.text, q.item.words) as part, i (i)}{#if part.lemma}<a href={links.woord(part.lemma)}>{part.s}</a>{:else}{part.s}{/if}{/each}
        </p>
        {#if q.item.saying}
          <h3 class="label-caps">Letterlijk</h3>
          <p>{q.item.saying.literal}</p>
          <h3 class="label-caps">Zo zeg je het</h3>
          <p class="example">"{q.item.saying.example}"</p>
        {/if}
        {#if q.item.credit}<p class="credit">Foto: <a href={q.item.credit.source} target="_blank" rel="noopener">{q.item.credit.by}</a> · {q.item.credit.licence}</p>{/if}
        <div class="buttons">
          <a class="btn-secondary" href={links.gids(q.item.id)}>In de Gids</a>
          <button class="btn-primary" onclick={proceed}>Verder</button>
        </div>
      </div>
    {/if}
  {:else}
    <main class="loading"><Throbber label="Laden…" /></main>
  {/if}
</div>

<style>
  .shell {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    background: var(--paper);
  }
  .top {
    height: 60px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 16px 0 8px;
  }
  .close {
    width: 44px;
    height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ink);
  }
  .bar {
    flex: 1;
    display: flex;
    gap: 4px;
  }
  .bar span {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: #eee;
  }
  .bar span.on {
    background: var(--ww);
  }
  .count {
    font-size: 12px;
    color: var(--ink-3);
  }
  .ask {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 8px 20px 24px;
    max-width: 560px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }
  .chip {
    align-self: flex-start;
    padding: 6px 12px;
    border-radius: 16px;
    font-size: 12px;
    font-weight: 600;
  }
  .pic {
    width: 100%;
    max-height: 190px;
    object-fit: cover;
    border-radius: 16px;
    background: #f2f2f2;
  }
  .banner {
    height: 150px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 18px 16px 18px 20px;
    border-radius: 18px;
  }
  .card p {
    flex: 1;
    margin: 0;
    font-size: 20px;
    line-height: 1.45;
    font-weight: 700;
  }
  .card p.meaning {
    font-weight: 600;
  }
  .gap {
    display: inline-block;
    min-width: 84px;
    border-bottom: 3px solid currentColor;
    color: var(--ink);
  }
  .speak {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: 22px;
    border: none;
    background: #fff;
    color: inherit;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .hint {
    margin: 0;
    font-size: 14px;
    color: var(--ink-2);
  }
  .said {
    font-weight: 700;
    color: var(--ink) !important;
  }
  .feedback h3 {
    margin: 6px 0 0;
  }
  .example {
    padding: 10px 12px;
    border-radius: 12px;
    background: #f6f6f6;
    font-style: italic;
  }
  .pic.big {
    max-height: 300px;
    object-fit: contain;
  }
  h1 {
    margin: 4px 0;
    font-size: 24px;
    line-height: 1.25;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-top: auto;
  }
  .options.wide {
    grid-template-columns: 1fr;
  }
  .option {
    min-height: 54px;
    padding: 8px 14px;
    border-radius: 16px;
    border: 1px solid var(--line-strong);
    background: #fff;
    font: inherit;
    font-size: 16px;
    font-weight: 500;
    color: var(--ink);
    cursor: pointer;
  }
  .option:disabled {
    color: var(--ink);
  }
  .option.right {
    border: 2px solid var(--good-line);
    background: var(--good-bg);
    color: var(--good);
    font-weight: 600;
  }
  .option.wrong {
    border: 2px solid var(--bad-line);
    background: var(--bad-bg);
    color: var(--bad);
  }
  .option.dim:disabled {
    opacity: 0.45;
  }
  .feedback {
    position: sticky;
    bottom: 0;
    padding: 16px 20px calc(20px + env(safe-area-inset-bottom));
    border-radius: 22px 22px 0 0;
    background: #fff;
    box-shadow: 0 -6px 24px rgba(0, 0, 0, 0.08);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .feedback h2 {
    margin: 0;
    font-size: 18px;
  }
  .feedback.right h2 {
    color: var(--good);
  }
  .feedback.wrong h2 {
    color: var(--bad);
  }
  .feedback p {
    margin: 0;
    color: var(--ink-2);
    line-height: 1.5;
  }
  .text a {
    color: inherit;
    text-decoration: underline dotted;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
  }
  .credit {
    font-size: 11px;
  }
  .credit a {
    color: inherit;
  }
  .buttons {
    display: flex;
    gap: 10px;
    margin-top: 4px;
  }
  .buttons > * {
    flex: 1;
  }
  .end,
  .loading {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 20px;
  }
  .end h1 {
    font-size: 34px;
  }
  .end p {
    margin: 0;
    color: var(--ink-2);
  }
  .end .btn-primary,
  .end .btn-secondary {
    width: 100%;
    max-width: 360px;
  }
</style>
