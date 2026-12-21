<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import Loading from '../components/Loading.svelte'
  import Segments from '../components/Segments.svelte'
  import Throbber from '../components/Throbber.svelte'
  import SentenceText from '../components/SentenceText.svelte'
  import { api, type Exercise, type Feedback } from '../lib/api'
  import { go, links } from '../lib/router.svelte'
  import { currentSession } from '../lib/session.svelte'
  import { wordTypes } from '../lib/wordTypes'

  let { focus }: { focus: string } = $props()
  // A requested word or form is practised once; after that the normal stream continues.
  let currentFocus = untrack(() => focus)

  const sessionId = currentSession()
  /** First load shows the loading screen with a tip for at least this long. */
  const minimumLoadingMs = 900

  type Result =
    | { kind: 'answered'; feedback: Feedback }
    | { kind: 'shown'; answer: string; note: string }

  let exercise = $state<Exercise | null>(null)
  let finished = $state(false)
  let firstLoad = $state(true)
  let busy = $state(false)
  let selected = $state<string | null>(null)
  let typed = $state('')
  let confirmKnown = $state(false)
  let spoken = $state(false)
  let result = $state<Result | null>(null)
  let answered = $state(0)
  /** Which action is waiting for the server, so its button can show a spinner. */
  /** Height of the answer panel at the top, so the exercise moves down beneath it. */
  let feedbackHeight = $state(0)
  let pending = $state<'submit' | 'next' | 'known' | 'good' | 'bad' | 'show' | null>(null)
  let lastItem = ''

  let input: HTMLInputElement | undefined = $state()
  let continueButton: HTMLButtonElement | undefined = $state()

  const info = $derived(exercise ? wordTypes[exercise.type] : null)
  const isTyped = $derived(exercise?.kind === 'letters' || exercise?.kind === 'typing')
  const canSubmit = $derived(
    !!exercise && !result && !busy && (isTyped ? typed.trim().length > 0 : selected !== null),
  )
  // Points for this item: after an answer the new total, with the change shown beside it.
  const points = $derived(exercise ? (result?.kind === 'answered' ? result.feedback.repsDone : exercise.repsDone) : 0)
  const delta = $derived(exercise && result?.kind === 'answered' ? result.feedback.repsDone - exercise.repsDone : 0)
  const exitHref = $derived(answered > 0 ? links.sessie(sessionId) : links.home())

  async function load() {
    busy = true
    if (!firstLoad) pending = 'next'
    const started = Date.now()
    const res = await api.next(currentFocus, lastItem)
    if (firstLoad) await new Promise((r) => setTimeout(r, Math.max(0, minimumLoadingMs - (Date.now() - started))))
    if (currentFocus.startsWith('item:')) currentFocus = ''
    selected = null
    typed = ''
    confirmKnown = false
    spoken = false
    result = null
    if (res.done || !res.exercise) {
      finished = true
      exercise = null
    } else {
      exercise = res.exercise
      lastItem = res.exercise.itemId
    }
    firstLoad = false
    busy = false
    pending = null
    await tick()
    if (isTyped) input?.focus()
  }

  onMount(() => {
    load()
  })

  /** Multiple choice: a tap is the answer, checked straight away. */
  function pick(option: string) {
    if (result || busy) return
    confirmKnown = false
    selected = option
    submit()
  }

  async function submit() {
    if (!exercise || !canSubmit) return
    busy = true
    pending = 'submit'
    const answer = isTyped ? typed : selected!
    const feedback = await api.answer(sessionId, exercise, answer)
    answered++
    result = { kind: 'answered', feedback }
    busy = false
    pending = null
    await tick()
    continueButton?.focus()
  }

  async function speakVerdict(good: boolean) {
    if (!exercise) return
    busy = true
    pending = good ? 'good' : 'bad'
    await api.answer(sessionId, exercise, good ? '__goed__' : '__fout__')
    answered++
    await load()
  }

  async function later() {
    if (!exercise) return
    busy = true
    await api.skip(sessionId, exercise.itemId, 'later')
    answered++
    await load()
  }

  async function showAnswer() {
    if (!exercise || result || busy) return
    busy = true
    confirmKnown = false
    pending = 'show'
    const res = await api.skip(sessionId, exercise.itemId, 'show')
    answered++
    result = { kind: 'shown', answer: exercise.answer, note: res.note ?? '' }
    busy = false
    pending = null
    await tick()
    continueButton?.focus()
  }

  async function markKnown() {
    if (!exercise) return
    busy = true
    pending = 'known'
    await api.setKnown(exercise.entryId, true, sessionId)
    answered++
    await load()
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }

  /** Option state while feedback is shown. */
  function optionState(option: string) {
    if (result?.kind === 'shown') return option === exercise?.answer ? 'right' : 'dim'
    if (!result || result.kind !== 'answered') return selected === option ? 'picked' : ''
    if (option === exercise?.answer || option === result.feedback.correctAnswer) return 'right'
    if (option === selected) return 'wrong'
    return 'dim'
  }

  const letterBoxes = $derived(
    exercise?.letterCount ? Array.from({ length: exercise.letterCount }, (_, i) => typed[i] ?? '') : [],
  )
</script>

{#if firstLoad}
  <Loading />
{:else}
  <header>
    <a class="close" href={exitHref} aria-label="Stoppen met oefenen">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </a>
    {#if exercise && info}
      <!-- One bar per item: a new question shows its own progress at once, only an answer animates. -->
      {#key exercise.itemId}
        <Segments
          done={points}
          total={exercise.repsTotal}
          color={info.color}
          label="Voortgang met dit woord: {points} van {exercise.repsTotal} punten"
        />
      {/key}
      <span class="points" aria-hidden="true">
        {#if delta}<span class={['delta', delta > 0 ? 'up' : 'down']}>{delta > 0 ? '+' : '−'}{Math.abs(delta)}</span>{/if}
        {points}/{exercise.repsTotal}
      </span>
    {/if}
  </header>

  {#if finished}
    <main class="page done">
      <h1>Je bent helemaal bij</h1>
      <p class="muted">Er is nu niets meer te oefenen. Kom later terug, dan staan er weer woorden klaar.</p>
      <a class="btn-primary" href={exitHref}>{answered > 0 ? 'Bekijk je sessie' : 'Naar home'}</a>
    </main>
  {:else if exercise && info}
    {#key exercise.itemId}
    <main class={['page', 'exercise', { 'with-feedback': !!result }]} style:padding-top={result ? `${feedbackHeight + 12}px` : null}>
      <div class="ask">
        <span class="chip" style:background={info.tint} style:color={info.ink}>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 54 54"><path d={info.shape} fill={info.color} /></svg>
          {exercise.chip}
        </span>
        <p class="instruction">{exercise.instruction}</p>
        {#if exercise.kind === 'sentence' && exercise.sentence}
          <h1 class="sentence-card"><SentenceText text={exercise.sentence} accent={info.color} /></h1>
        {:else}
          <h1 class={{ long: exercise.question.length > 22 }}>{exercise.question}</h1>
          {#if exercise.translation}<span class="muted translation">{exercise.translation}</span>{/if}
        {/if}
      </div>

      {#if exercise.kind === 'choice' || exercise.kind === 'sentence'}
        <div role="radiogroup" aria-label="Antwoorden" class="options">
          {#each exercise.options as option (option)}
            <button
              role="radio"
              aria-checked={selected === option}
              class="option {optionState(option)}"
              disabled={!!result || busy}
              onclick={() => pick(option)}>{option}</button
            >
          {/each}
        </div>
      {:else if exercise.kind === 'letters'}
        <section class="card">
          {#if exercise.sentence}<p class="sentence"><SentenceText text={exercise.sentence} /></p>{/if}
          <label class="letters">
            <span class="sr-only">Antwoord, {exercise.letterCount} letters</span>
            <span class="boxes" aria-hidden="true">
              {#each letterBoxes as ch, i (i)}
                <span class={['box', { filled: !!ch, current: !result && i === typed.length }]}>{ch}</span>
              {/each}
            </span>
            <input
              bind:this={input}
              bind:value={typed}
              maxlength={exercise.letterCount ?? undefined}
              disabled={!!result}
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              onkeydown={onKey}
            />
          </label>
          <span class="muted small">{exercise.letterCount} letters</span>
        </section>
      {:else if exercise.kind === 'typing'}
        <section class="card">
          {#if exercise.sentence}<p class="sentence big"><SentenceText text={exercise.sentence} /></p>{/if}
          <label class="answer-field">
            <span>Jouw antwoord</span>
            <input
              bind:this={input}
              bind:value={typed}
              disabled={!!result}
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              onkeydown={onKey}
            />
          </label>
        </section>
      {:else if exercise.kind === 'speaking'}
        <section class="speak">
          {#if !spoken}
            <button class="mic" onclick={() => (spoken = true)} aria-label="Ik heb het hardop gezegd">
              <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
            <span class="muted">Zeg het hardop en tik dan op de microfoon</span>
          {:else}
            <span class="label-caps">Zo zeg je het</span>
            <p class="spoken-answer">{exercise.answer}</p>
            <span class="muted">Zei je het goed?</span>
            <div class="verdict">
              <button class={['btn-secondary', { loading: pending === 'bad' }]} disabled={busy} onclick={() => speakVerdict(false)}>{#if pending === 'bad'}<Throbber />{:else}Nog niet{/if}</button>
              <button class={['btn-primary', { loading: pending === 'good' }]} disabled={busy} onclick={() => speakVerdict(true)}>{#if pending === 'good'}<Throbber />{:else}Goed gezegd{/if}</button>
            </div>
          {/if}
        </section>
      {/if}

      {#if !result}
        <div class="bottom">
          {#if confirmKnown}
            <p class="confirm" role="status">Zeker weten? Dan komt <strong>{exercise.lemma}</strong> niet meer langs bij het oefenen.</p>
            <div class="links">
              <button class={['known-yes', { loading: pending === 'known' }]} disabled={busy} onclick={markKnown}>{#if pending === 'known'}<Throbber size={16} />{:else}Ja, ik ken het{/if}</button>
              <button class="text-link" onclick={() => (confirmKnown = false)}>Annuleer</button>
            </div>
          {:else}
            <div class="links">
              {#if exercise.kind === 'speaking'}
                <button class="text-link" disabled={busy} onclick={later}>Kan nu niet praten</button>
              {:else}
                <button class="text-link" disabled={busy} onclick={() => (confirmKnown = true)}>Al bekend</button>
              {/if}
              <button class="text-link" disabled={busy} onclick={later}>Later</button>
            </div>
          {/if}
          {#if isTyped && typed.trim()}
            <button class={['btn-primary', { loading: pending === 'submit' }]} disabled={!canSubmit || confirmKnown} onclick={submit}>{#if pending === 'submit'}<Throbber label="Controleren…" />{:else}Volgende{/if}</button>
          {:else if exercise.kind !== 'speaking'}
            <!-- Stuck: show the answer. The item comes back soon without counting as wrong. -->
            <button class={['btn-secondary', 'give-up', { loading: pending === 'show' }]} disabled={busy || confirmKnown} onclick={showAnswer}>{#if pending === 'show'}<Throbber label="Antwoord ophalen…" />{:else}Ik weet het niet{/if}</button>
          {/if}
        </div>
      {/if}
    </main>
    {/key}

    {#if result}
      <section class="feedback" aria-live="polite" bind:clientHeight={feedbackHeight}>
        {#if result.kind === 'answered'}
          {@render answeredFeedback(result.feedback)}
        {:else}
          <h2 class="shown-title">Het antwoord</h2>
          <span class="a good">{result.answer}</span>
          <span class="note">{result.note}</span>
          <span class="muted small">Dit telt niet als fout. De vraag komt straks nog een keer langs.</span>
        {/if}
        <div class="feedback-actions">
          <a class="btn-secondary" href={links.woord(exercise.lemma)}>Bekijk woord</a>
          <button bind:this={continueButton} class={['btn-primary', { loading: pending === 'next' }]} disabled={busy} onclick={load}>{#if pending === 'next'}<Throbber label="Volgende oefening laden…" />{:else}Verder{/if}</button>
        </div>
      </section>
    {/if}
  {/if}
{/if}

{#snippet answeredFeedback(f: Feedback)}
        <div class="verdict-line {f.correct ? 'good' : 'bad'}">
          <span class="badge">
            {#if f.correct}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            {:else}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            {/if}
          </span>
          <h2>{f.correct ? 'Goed' : 'Niet goed'}</h2>
          {#if f.wordLearned}<span class="learned">Woord geleerd</span>{/if}
        </div>
        {#if f.correct}
          <div class="answers">
            <span class="a-col"><span class="muted small">Jouw antwoord</span><span class="a good">{f.userAnswer}</span></span>
          </div>
        {:else}
          <div class="answers two">
            <span class="a-col"><span class="muted small">Jouw antwoord</span><s class="a bad">{f.userAnswer}</s></span>
            <span class="a-col"><span class="muted small">Juist antwoord</span><span class="a good">{f.correctAnswer}</span></span>
          </div>
        {/if}
        <span class="note">{f.note}</span>
{/snippet}

<style>
  .points {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }
  .delta {
    padding: 2px 7px;
    border-radius: 10px;
    font-size: 12px;
    animation: pop 300ms ease;
  }
  .delta.up {
    background: var(--good-bg);
    color: var(--good);
  }
  .delta.down {
    background: var(--bad-bg);
    color: var(--bad);
  }
  header {
    position: sticky;
    top: 0;
    /* Above the answer panel, which slides out from underneath. */
    z-index: 40;
    height: 60px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px 0 8px;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
  }
  .close {
    width: var(--tap);
    height: var(--tap);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .exercise {
    gap: 24px;
    padding-top: 28px;
    min-height: calc(100vh - 60px);
    min-height: calc(100dvh - 60px);
  }
  @media (min-width: 900px) {
    .exercise {
      max-width: 640px;
    }
    header {
      padding: 0 calc(50% - 320px);
    }
  }
  .with-feedback {
    transition: padding-top 200ms ease-out;
  }
  .ask {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .chip {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px 6px 8px;
    border-radius: 16px;
    font-size: 12px;
    font-weight: 600;
  }
  .instruction {
    margin: 0;
    font-size: 15px;
    color: var(--ink-2);
  }
  h1 {
    margin: 0;
    font-size: 36px;
    font-weight: 700;
    letter-spacing: -0.5px;
    line-height: 1.15;
  }
  h1.long {
    font-size: 26px;
    line-height: 1.3;
  }
  .sentence-card {
    font-size: 24px;
    font-weight: 600;
    line-height: 1.4;
    padding: 18px;
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
  }
  .translation {
    font-size: 14px;
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .option {
    min-height: 56px;
    border-radius: 16px;
    padding: 10px 18px;
    text-align: left;
    font-size: 17px;
    font-weight: 500;
    border: 1px solid var(--line-strong);
    background: #fff;
    cursor: pointer;
  }
  .option {
    transition:
      border-color 150ms ease,
      background-color 150ms ease,
      transform 120ms ease;
  }
  .option:active:not(:disabled) {
    transform: scale(0.98);
  }
  .option.picked {
    border: 2px solid var(--ink);
    background: #f5f5f5;
  }
  .option.right {
    animation: pop 300ms ease;
    border: 2px solid var(--good-line);
    background: var(--good-bg);
    color: var(--good);
    font-weight: 600;
    opacity: 1;
  }
  .option.wrong {
    animation: shake 300ms ease;
    border: 2px solid var(--bad-line);
    background: var(--bad-bg);
    color: var(--bad);
    opacity: 1;
  }
  .option.dim:disabled {
    opacity: 0.45;
  }
  .card {
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 22px 18px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
  }
  .sentence {
    margin: 0;
    font-size: 17px;
    line-height: 1.5;
    text-align: center;
  }
  .sentence.big {
    text-align: left;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
  }
  .letters {
    position: relative;
    align-self: center;
  }
  .boxes {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .box {
    width: 38px;
    height: 50px;
    border-radius: 12px;
    border: 1px solid var(--line);
    background: #f7f7f7;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    font-weight: 600;
  }
  .box.filled {
    animation: pop 180ms ease;
    background: #fff;
    border-color: var(--line-strong);
  }
  .box.current {
    border: 2px solid var(--ink);
    background: #fff;
  }
  .letters input {
    position: absolute;
    inset: 0;
    opacity: 0;
    font-size: 16px;
    caret-color: transparent;
  }
  .small {
    font-size: 13px;
  }
  .card > .small {
    align-self: center;
  }
  .answer-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .answer-field input {
    height: 52px;
    border-radius: 14px;
    border: 2px solid var(--ink);
    padding: 0 16px;
    font: 500 18px Sora, sans-serif;
    color: var(--ink);
    outline: 0;
  }
  .speak {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    text-align: center;
  }
  .mic {
    width: 112px;
    height: 112px;
    border-radius: 56px;
    border: 0;
    background: var(--ink);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 0 12px #f2f2f2;
    cursor: pointer;
  }
  .spoken-answer {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    color: var(--good);
  }
  .verdict {
    width: 100%;
    display: flex;
    gap: 10px;
  }
  .bottom {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .links {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .confirm {
    margin: 0 0 2px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .confirm strong {
    color: var(--ink);
    font-weight: 600;
  }
  .known-yes {
    height: var(--tap);
    padding: 0 18px;
    border-radius: 22px;
    border: 0;
    background: var(--ink);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }
  .feedback {
    position: fixed;
    left: 50%;
    /* Just below the top bar: the progress and the stop cross stay in view. */
    top: 60px;
    z-index: 30;
    width: 100%;
    max-width: 560px;
    transform: translateX(-50%);
    background: var(--paper);
    border-bottom: 1px solid var(--line);
    border-radius: 0 0 24px 24px;
    padding: 20px 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
    animation: down 200ms ease-out;
  }
  .feedback h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
  }
  .verdict-line {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .badge {
    animation: pop 300ms ease 100ms;
    width: 30px;
    height: 30px;
    border-radius: 15px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .good .badge {
    background: var(--good-bg);
    color: var(--good);
  }
  .good h2 {
    color: var(--good);
  }
  .bad .badge {
    background: var(--bad-bg);
    color: var(--bad);
  }
  .bad h2 {
    color: var(--bad);
  }
  .learned {
    animation: pop 400ms ease 200ms;
    margin-left: auto;
    font-size: 12px;
    font-weight: 600;
    color: var(--good);
    background: var(--good-bg);
    padding: 4px 10px;
    border-radius: 12px;
  }
  .answers {
    display: grid;
    gap: 12px;
  }
  .answers.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .a-col {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .a {
    font-size: 22px;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .a.good {
    color: var(--good);
  }
  .a.bad {
    color: var(--bad);
  }
  .note {
    font-size: 14px;
    color: var(--ink-2);
  }
  .feedback-actions {
    display: flex;
    gap: 10px;
  }
  .feedback-actions .btn-secondary {
    flex: 1;
    height: 52px;
    border-radius: 26px;
  }
  .feedback-actions .btn-primary {
    flex: 1.4;
  }
  .done {
    justify-content: center;
    text-align: center;
  }
  .done h1 {
    font-size: 26px;
  }
  /* The panel slides down from the top, where the eyes and thumb already are. */
  @keyframes down {
    from {
      transform: translate(-50%, -40px);
      opacity: 0;
    }
  }
</style>
