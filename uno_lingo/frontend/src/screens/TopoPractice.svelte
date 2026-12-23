<script lang="ts">
  /**
   * Practising topography: questions about one area (or one kind of place in it), without end;
   * every five minutes it asks whether to go on, as in Nederlands.
   * Recognise a highlighted place, find one on the map, or name a capital, city, river or
   * mountain range. The server keeps the repetition schedule; the questions are made here.
   */
  import TopoMap from '../components/TopoMap.svelte'
  import PracticeTools from '../components/PracticeTools.svelte'
  import CheckIn from '../components/CheckIn.svelte'
  import { practiceClock } from '../lib/checkIn.svelte'
  import Throbber from '../components/Throbber.svelte'
  import { go, links } from '../lib/router.svelte'
  import { byId, kindInfo, loadArea, makeQuestion, nextPlace, topoApi, type Area, type Kind, type Outcome, type Place, type PlaceProgress, type Question } from '../lib/topo'

  let { areaId, kind }: { areaId: string; kind: string } = $props()

  // Right answers needed to learn it (as on the server).
  const NEEDED = 3
  const pc = practiceClock()
  let checkIn = $state(false)
  let area = $state<Area | null>(null)
  let progress = $state(new Map<string, PlaceProgress>())
  let q = $state<Question | null>(null)
  let picked = $state<string | null>(null)
  let tapped = $state<Place | null>(null)
  let result = $state<'right' | 'wrong' | 'shown' | null>(null)
  let done = $state(0)
  let finished = $state(false)
  let last: string | null = null
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`
  // What was on screen, for feedback on this question.
  const snapshot = () => ({
    course: 'topo',
    area: areaId,
    areaName: area?.name,
    type: q?.type,
    question: q?.prompt,
    place: q?.place.name,
    itemId: q?.place.id,
    options: q?.options,
    answer: q?.answer,
    userAnswer: picked ?? tapped?.name ?? '',
    outcome: result === 'right' ? 'correct' : result === 'wrong' ? 'wrong' : result ?? 'open',
  })

  const focusKind = $derived((kind || null) as Kind | null)

  $effect(() => {
    Promise.all([loadArea(areaId), topoApi.progress(areaId)]).then(([a, p]) => {
      area = a
      progress = new Map(p.map((x) => [x.itemId, x]))
      ask()
    })
  })

  function ask() {
    if (!area) return
    const place = nextPlace(area, progress, focusKind, last)
    if (!place) {
      finished = true
      return
    }
    last = place.id
    q = makeQuestion(area, place, progress.get(place.id)?.seen ?? 0)
    picked = null
    tapped = null
    result = null
  }

  async function send(outcome: Outcome) {
    if (!q) return
    const p = await topoApi.answer(q.place.id, outcome)
    progress = new Map(progress).set(p.itemId, p)
  }

  function answer(outcome: 'correct' | 'wrong' | 'shown') {
    if (!q || result) return
    result = outcome === 'correct' ? 'right' : outcome
    done++
    if (outcome !== 'shown') pc.count(outcome === 'correct')
    send(outcome)
  }

  // "Al bekend" or "Later" in the bar above the question: on to the next one.
  async function skip(outcome: 'known' | 'later') {
    await send(outcome)
    done++
    proceed()
  }

  function pick(option: string) {
    if (result || !q) return
    picked = option
    answer(option === q.answer ? 'correct' : 'wrong')
  }

  function tap(p: Place) {
    if (result || !q || q.type !== 'locate') return
    tapped = p
    answer(p.id === q.place.id ? 'correct' : 'wrong')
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
  const reps = $derived(q ? Math.min(progress.get(q.place.id)?.reps ?? 0, NEEDED) : 0)

  // On the map: after a tap the right place turns green, a wrong one red.
  const fills = $derived.by(() => {
    const f: Record<string, string> = {}
    if (q && result && (q.show.kind === 'prov' || q.show.kind === 'country' || q.show.kind === 'gem')) f[q.show.id] = '#8FD9B6'
    if (tapped && result === 'wrong') f[tapped.id] = '#F2A7A7'
    if (q && !result && q.type === 'locate') return {}
    return f
  })
  const dots = $derived.by(() => {
    if (!area || !q) return []
    // The other cities of the province, in grey, so there is something to go by.
    if (q.type === 'city') {
      const asked = q.place
      const prov = asked.in
      const others = area.items.filter(
        (i) => i.id !== asked.id && (i.kind === 'city' || i.kind === 'cap') && (!prov || i.in === prov || i.of === prov),
      )
      return [...others, asked]
    }
    if (q.type === 'capital' && result) return [q.place]
    return []
  })
  const optionState = (o: string) => (!result ? (picked === o ? 'picked' : '') : o === q?.answer ? 'right' : o === picked ? 'wrong' : 'dim')
</script>

<div class="shell">
  <header class="top">
    <a class="close" href={links.home()} aria-label="Stoppen">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </a>
    {#if q && !checkIn && !finished}
      <span class="bar" aria-label="Voortgang met deze plek: {reps} van {NEEDED}">
        {#each Array(NEEDED) as _, i (i)}<span class={{ on: i < reps }}></span>{/each}
      </span>
      <span class="count">{reps}/{NEEDED}</span>
    {/if}
  </header>
  {#if q && !finished && !checkIn}
    <!-- The same bar as in every course: known, show the answer, later, feedback. -->
    {#key q.place.id + done}<PracticeTools name={q.place.name} answered={!!result} onKnown={() => skip('known')} onShow={() => answer('shown')} onLater={() => skip('later')} {sessionId} itemId={q.place.id} {snapshot} />{/key}
  {/if}

  {#if finished}
    <main class="end">
      <h1>Niets te oefenen</h1>
      <a class="btn-secondary" href={links.home()}>Naar Topografie</a>
    </main>
  {:else if checkIn}
    <CheckIn active={pc.clock.active} right={pc.clock.right} wrong={pc.clock.wrong} onStop={() => go(links.home())} onGo={keepGoing} />
  {:else if area && q}
    {#key q.place.id + done}
      <main class="ask">
        <span class="chip" style:background={kindInfo[q.place.kind].tint} style:color={kindInfo[q.place.kind].color}>{area.name} · {kindInfo[q.place.kind].one}</span>
        <h1>{q.prompt}</h1>
        {#if q.hint}<p class="hint">{q.hint}</p>{/if}
        <div class="map">
          <TopoMap
            {area}
            fills={fills}
            show={q.type === 'locate' && !result ? null : q.show}
            rivers={q.type === 'river' || !!area.clip}
            dots={dots}
            focus={q.type === 'city' ? byId(area, q.place.in) : null}
            onTap={q.type === 'locate' && !result ? tap : undefined}
            label={q.type === 'locate' ? `Kaart van ${area.name}: tik op ${q.place.name}` : `Kaart van ${area.name}`}
          />
        </div>
        {#if q.options.length}
          <div class="options" role="radiogroup" aria-label="Antwoorden">
            {#each q.options as o (o)}
              <button role="radio" aria-checked={picked === o} class="option {optionState(o)}" disabled={!!result} onclick={() => pick(o)}>{o}</button>
            {/each}
          </div>
        {/if}
      </main>
    {/key}
    {#if result}
      <div class="feedback {result}" role="status">
        <h2>{result === 'right' ? 'Goed' : result === 'shown' ? (q.type === 'locate' ? 'Hier ligt het' : 'Het antwoord') : 'Niet goed'}</h2>
        <p>
          {#if q.type === 'capital'}<strong>{q.answer}</strong> is de hoofdstad van {q.show.name}.
          {:else if q.type === 'locate'}Dit is <strong>{q.place.name}</strong>{#if tapped && result === 'wrong'}; je tikte {tapped.name}{/if}.
          {:else}Dit is <strong>{q.answer}</strong>.{/if}
        </p>
        <button class="btn-primary" onclick={proceed}>Verder</button>
      </div>
    {/if}
  {:else}
    <main class="loading"><Throbber label="Kaart laden…" /></main>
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
    gap: 10px;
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
  h1 {
    margin: 0;
    font-size: 28px;
    line-height: 1.2;
  }
  .hint {
    margin: 0;
    color: var(--ink-2);
  }
  .map {
    flex: 1;
    display: flex;
    align-items: center;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .option {
    min-height: 54px;
    padding: 8px 12px;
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
  .option.picked {
    border: 2px solid var(--ink);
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
