<script lang="ts">
  /**
   * Practising Geschiedenis: questions from all tijdvakken or one, without end; every five minutes
   * it asks whether to go on, as in every course. A question is multiple choice (a year, a tijdvak,
   * "Wie is dit?" or about the event) or "put these four in order". After the answer a short
   * explanation whose words link to the dictionary, and the event on the timeline.
   */
  import PracticeTools from '../components/PracticeTools.svelte'
  import CheckIn from '../components/CheckIn.svelte'
  import Throbber from '../components/Throbber.svelte'
  import Tijdbalk from '../components/Tijdbalk.svelte'
  import { practiceClock } from '../lib/checkIn.svelte'
  import { go, links } from '../lib/router.svelte'
  import { linkWords } from '../lib/cultuur'
  import { geschiedenisApi, loadItems, makeQuestion, nextItem, tijdvak, yearText, type HistItem, type HistQuestion } from '../lib/geschiedenis'
  import type { Outcome, PlaceProgress } from '../lib/topo'

  let { tv }: { tv: number | null } = $props()

  // Right answers needed to learn it (as on the server).
  const NEEDED = 3
  const pc = practiceClock()
  let checkIn = $state(false)
  let items = $state<HistItem[] | null>(null)
  let progress = $state(new Map<string, PlaceProgress>())
  let q = $state<HistQuestion | null>(null)
  let picked = $state<string | null>(null)
  // For an order question: the cards as the user put them.
  let cards = $state<HistItem[]>([])
  let result = $state<'right' | 'wrong' | 'shown' | null>(null)
  let done = $state(0)
  let finished = $state(false)
  let last: string | null = null
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`
  // What was on screen, for feedback on this question.
  const snapshot = () => ({
    course: 'geschiedenis',
    topic: tv ? `tijdvak ${tv}` : 'alles',
    question: q?.prompt,
    item: q?.item.name,
    itemId: q?.item.id,
    options: q?.kind === 'choice' ? q.options : q?.cards.map((c) => c.order),
    answer: q?.kind === 'choice' ? q.answer : sorted(cards).map((c) => c.order).join(' → '),
    userAnswer: q?.kind === 'choice' ? (picked ?? '') : cards.map((c) => c.order).join(' → '),
    outcome: result === 'right' ? 'correct' : (result ?? 'open'),
  })

  $effect(() => {
    Promise.all([loadItems(), geschiedenisApi.progress()]).then(([i, p]) => {
      items = i
      progress = new Map(p.map((x) => [x.itemId, x]))
      ask()
    })
  })

  const sorted = (xs: HistItem[]) => [...xs].sort((a, b) => a.year - b.year)

  function ask() {
    if (!items) return
    const item = nextItem(items, progress, tv, last)
    if (!item) {
      finished = true
      return
    }
    last = item.id
    q = makeQuestion(items, item, progress.get(item.id)?.seen ?? 0, new Set(progress.keys()), tv)
    cards = q.kind === 'order' ? [...q.cards] : []
    picked = null
    result = null
  }

  async function send(outcome: Outcome) {
    if (!q) return
    const p = await geschiedenisApi.answer(q.item.id, outcome)
    progress = new Map(progress).set(p.itemId, p)
  }

  function answer(ok: boolean) {
    if (!q) return
    result = ok ? 'right' : 'wrong'
    done++
    pc.count(ok)
    send(ok ? 'correct' : 'wrong')
  }

  // The bar above the question: show the answer (the cards fall into place), or skip it.
  function showAnswer() {
    if (result || !q) return
    if (q.kind === 'order') cards = sorted(cards)
    result = 'shown'
    done++
    send('shown')
  }
  async function skip(outcome: 'known' | 'later') {
    await send(outcome)
    done++
    proceed()
  }

  function pick(option: string) {
    if (result || q?.kind !== 'choice') return
    picked = option
    answer(option === q.answer)
  }

  function check() {
    if (result || q?.kind !== 'order') return
    const right = sorted(cards)
    answer(cards.every((c, i) => c.id === right[i].id))
  }

  function move(i: number, d: number) {
    const j = i + d
    if (result || j < 0 || j >= cards.length) return
    const next = [...cards]
    ;[next[i], next[j]] = [next[j], next[i]]
    cards = next
  }

  // Dragging a card by its handle: it swaps with its neighbour once moved past half a card.
  let dragging = $state<string | null>(null)
  let startY = 0
  function grab(e: PointerEvent, id: string) {
    if (result) return
    dragging = id
    startY = e.clientY
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  function drag(e: PointerEvent) {
    if (!dragging) return
    const card = (e.currentTarget as HTMLElement).closest('li')
    const step = (card?.offsetHeight ?? 60) + 8
    const i = cards.findIndex((c) => c.id === dragging)
    const dy = e.clientY - startY
    if (dy > step / 2 && i < cards.length - 1) {
      move(i, 1)
      startY += step
    } else if (dy < -step / 2 && i > 0) {
      move(i, -1)
      startY -= step
    }
  }
  const drop = () => (dragging = null)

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

  const optionState = (o: string) => (q?.kind !== 'choice' || !result ? '' : o === q.answer ? 'right' : o === picked ? 'wrong' : 'dim')
  const rightOrder = $derived(q?.kind === 'order' ? sorted(q.cards) : [])
  const cardState = (c: HistItem, i: number) => (!result ? '' : rightOrder[i]?.id === c.id ? 'right' : 'wrong')
  const t = $derived(tijdvak(q?.item.tv ?? 1))
  // The tijdvak is a hint, unless it is what is asked.
  const showTv = $derived(q?.kind === 'choice' && !q.hideTijdvak)
  const wide = $derived(q?.kind === 'choice' && q.options.some((o) => o.length > 16))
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
      <a class="btn-secondary" href={links.home()}>Naar Geschiedenis</a>
    </main>
  {:else if checkIn}
    <CheckIn active={pc.clock.active} right={pc.clock.right} wrong={pc.clock.wrong} onStop={() => go(links.home())} onGo={keepGoing} />
  {:else if items && q}
    {#key q.item.id + done}
      <main class="ask">
        {#if showTv}
          <span class="chip" style:background={t.color}>{t.n} · {t.name}</span>
        {:else}
          <span class="chip neutral">{tv ? `Tijdvak ${tv}` : 'Alle tijdvakken'}</span>
        {/if}
        {#if q.kind === 'choice'}
          {#if q.item.img}
            <img class={['pic', { big: q.picture }]} src={q.item.img} alt={q.picture ? 'Wie staat er op dit portret?' : q.item.name} />
          {/if}
          <h1>{q.prompt}</h1>
          {#if showTv}<Tijdbalk on={q.item.tv} middle="tijdvak {q.item.tv}" />{/if}
          <div class={['options', { wide }]} role="radiogroup" aria-label="Antwoorden">
            {#each q.options as o (o)}
              <button role="radio" aria-checked={picked === o} class="option {optionState(o)}" disabled={!!result} onclick={() => pick(o)}>{o}</button>
            {/each}
          </div>
        {:else}
          <h1>{q.prompt}</h1>
          <p class="hint">Het oudste bovenaan.</p>
          <span class="end-label">Oud</span>
          <ol class="cards">
            {#each cards as c, i (c.id)}
              <li class={['card', cardState(c, i), { dragging: dragging === c.id }]}>
                <span class="handle" role="button" tabindex="-1" aria-label="Verslepen" onpointerdown={(e) => grab(e, c.id)} onpointermove={drag} onpointerup={drop} onpointercancel={drop}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
                </span>
                <span class="what">
                  {c.order}
                  {#if result}<small>{c.circa ? 'ca. ' : ''}{yearText(c.year)}</small>{/if}
                </span>
                {#if !result}
                  <span class="arrows">
                    <button aria-label="Omhoog" disabled={i === 0} onclick={() => move(i, -1)}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6" /></svg></button>
                    <button aria-label="Omlaag" disabled={i === cards.length - 1} onclick={() => move(i, 1)}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6" /></svg></button>
                  </span>
                {/if}
              </li>
            {/each}
          </ol>
          <span class="end-label">Nieuw</span>
          {#if !result}<button class="btn-primary check" onclick={check}>Controleer</button>{/if}
        {/if}
      </main>
    {/key}
    {#if result}
      <div class="feedback {result}" role="status">
        <h2>{result === 'right' ? 'Goed' : result === 'shown' ? 'Het antwoord' : 'Niet goed'}</h2>
        {#if q.kind === 'choice' && result !== 'right'}<p>Het goede antwoord is <strong>{q.answer}</strong>.</p>{/if}
        {#if q.kind === 'order' && result === 'wrong'}<p>Zo is de goede volgorde: {rightOrder.map((c) => yearText(c.year)).join(', ')}.</p>{/if}
        <p class="sub"><strong>{q.item.name}</strong> · {q.item.sub}</p>
        <p class="text">
          {#each linkWords(q.item.text, q.item.words) as part, i (i)}{#if part.lemma}<a href={links.woord(part.lemma)}>{part.s}</a>{:else}{part.s}{/if}{/each}
        </p>
        <Tijdbalk on={q.item.tv} middle="tijdvak {q.item.tv}" dots={[q.item]} />
        {#if q.item.credit && q.kind === 'choice'}<p class="credit">Afbeelding: <a href={q.item.credit.source} target="_blank" rel="noopener">{q.item.credit.by}</a> · {q.item.credit.licence}</p>{/if}
        <div class="buttons">
          <a class="btn-secondary" href={links.tijdlijn(q.item.id)}>In de Tijdlijn</a>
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
    color: #fff;
  }
  .chip.neutral {
    background: #eef0f3;
    color: var(--ink-2);
  }
  .pic {
    width: 100%;
    max-height: 190px;
    object-fit: cover;
    /* Portraits: keep the face, which is usually in the upper part. */
    object-position: 50% 22%;
    border-radius: 16px;
    background: #f2f2f2;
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
  .hint {
    margin: -6px 0 0;
    color: var(--ink-3);
    font-size: 14px;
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
  .end-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
  }
  .cards {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 60px;
    padding: 6px 8px 6px 4px;
    border-radius: 16px;
    border: 1px solid var(--line-strong);
    background: #fff;
  }
  .card.dragging {
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
    border-color: var(--ink);
  }
  .card.right {
    border: 2px solid var(--good-line);
    background: var(--good-bg);
  }
  .card.wrong {
    border: 2px solid var(--bad-line);
    background: var(--bad-bg);
  }
  .handle {
    width: 32px;
    height: 44px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--ink-3);
    cursor: grab;
    touch-action: none;
  }
  .what {
    flex: 1;
    font-size: 15px;
    font-weight: 500;
    line-height: 1.3;
    display: flex;
    flex-direction: column;
  }
  .what small {
    font-size: 12px;
    color: var(--ink-2);
    font-weight: 600;
  }
  .arrows {
    display: flex;
    flex-direction: column;
  }
  .arrows button {
    width: 36px;
    height: 26px;
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .arrows button:disabled {
    color: #ccc;
  }
  .check {
    margin-top: auto;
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
  .feedback .sub {
    color: var(--ink);
    font-size: 14px;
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
  .end .btn-secondary {
    width: 100%;
    max-width: 360px;
  }
</style>
