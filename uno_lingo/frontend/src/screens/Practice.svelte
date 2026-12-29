<script lang="ts">
  import { onMount, tick, untrack } from 'svelte'
  import Loading from '../components/Loading.svelte'
  import Segments from '../components/Segments.svelte'
  import Throbber from '../components/Throbber.svelte'
  import DutchKeyboard from '../components/DutchKeyboard.svelte'
  import Confetti from '../components/Confetti.svelte'
  import Milestone from '../components/Milestone.svelte'
  import FeedbackSheet from '../components/FeedbackSheet.svelte'
  import WordTypeTile from '../components/WordTypeTile.svelte'
  import Listen from '../components/Listen.svelte'
  import { guideRuleForWord } from '../lib/guide'
  import LookupText from '../components/LookupText.svelte'
  import GrammarText from '../components/GrammarText.svelte'
  import { cheer } from '../lib/celebrate.svelte'
  import { appKeyboard } from '../lib/appKeyboard.svelte'
  import SentenceText from '../components/SentenceText.svelte'
  import { api, type Exercise, type Feedback } from '../lib/api'
  import { go, links } from '../lib/router.svelte'
  import { currentSession, endSession } from '../lib/session.svelte'
  import { wordTypes } from '../lib/wordTypes'
  import { canRecognise, canRecord, compare, goodEnough, listen, record, type Phase } from '../lib/hear'
  import { quiet, saveQuiet } from '../lib/quiet.svelte'
  import { askMic, checkMic, frameBlocksMic, mic as micPermission } from '../lib/mic.svelte'

  let { focus }: { focus: string } = $props()
  // A requested word or form is practised once; after that the normal stream continues.
  let currentFocus = untrack(() => focus)

  const sessionId = currentSession()
  /** First load shows the loading screen with a tip for at least this long. */
  const minimumLoadingMs = 900

  type Result =
    | { kind: 'answered'; feedback: Feedback }
    | { kind: 'shown'; answer: string; note: string; example: { nl: string; en: string } | null }

  let exercise = $state<Exercise | null>(null)
  let finished = $state(false)
  let firstLoad = $state(true)
  let busy = $state(false)
  let selected = $state<string | null>(null)
  let typed = $state('')
  // Table: a field per row, and the row being typed in.
  let cells = $state<string[]>([])
  let cell = $state(0)
  let cellInputs: (HTMLInputElement | undefined)[] = $state([])
  let confirmKnown = $state(false)
  // Speaking: listening to the learner, then what was heard against the sentence.
  let hearing = $state<'idle' | 'listening' | 'recording' | 'done'>('idle')
  let heardText = $state('')
  let marks = $state<{ word: string; heard: boolean }[] | null>(null)
  let myRecording = $state<string | null>(null)
  let micNote = $state('')
  let phase = $state<Phase>('quiet')
  // A browser that offers recognition but never listens: record instead for the rest of the visit.
  let recogniserDeaf = false
  let stopHearing: (() => void) | null = null
  const heardWell = $derived(marks ? goodEnough(marks) : null)
  let result = $state<Result | null>(null)
  let answered = $state(0)
  /** Which action is waiting for the server, so its button can show a spinner. */
  /** Height of the answer panel at the top, so the exercise moves down beneath it. */
  let feedbackHeight = $state(0)
  let pending = $state<'submit' | 'next' | 'known' | 'good' | 'bad' | 'show' | null>(null)
  let lastItem = ''

  // Session timer: counts only the time you actually practise (this screen open and the app
  // on screen); every five minutes of that it asks whether to go on.
  const checkInEveryMs = 5 * 60_000
  const timerKey = `unolingo.timer.${sessionId}`
  type Timer = { active: number; right: number; wrong: number; asked: number }
  const loadTimer = (): Timer => {
    try {
      const t = JSON.parse(sessionStorage.getItem(timerKey) ?? 'null')
      if (t && typeof t.active === 'number') return t
    } catch {}
    return { active: 0, right: 0, wrong: 0, asked: 0 }
  }
  let timer = $state<Timer>(loadTimer())
  /** The five-minute question is shown instead of the next exercise. */
  let checkIn = $state(false)
  let checkInDue = false
  let ended = false
  const saveTimer = () => {
    if (ended) return
    try {
      sessionStorage.setItem(timerKey, JSON.stringify(timer))
    } catch {}
  }
  const elapsed = $derived(timer.active)
  const mmss = (ms: number) => {
    const sec = Math.floor(ms / 1000)
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  }
  function count(right: boolean) {
    if (right) timer.right++
    else timer.wrong++
    saveTimer()
  }
  // Flag: the learner thinks this exercise is wrong. It stays flagged; the reason is optional.
  let flagId = $state<string | null>(null)
  let flagOpen = $state(false)
  let flagReason = $state('')
  let flagTimer: ReturnType<typeof setTimeout> | undefined

  let input: HTMLInputElement | undefined = $state()

  // The on-screen keyboard takes the bottom of the screen; the visual viewport says how much is left.
  let keyboardOpen = $state(false)
  let fullHeight = 0
  function fitToKeyboard() {
    const vv = window.visualViewport
    const h = vv?.height ?? window.innerHeight
    const root = document.documentElement.style
    root.setProperty('--vvh', `${h}px`)
    root.setProperty('--vv-top', `${vv?.offsetTop ?? 0}px`)
    // Compared with the tallest the screen has been: a keyboard takes well over 150px.
    fullHeight = Math.max(fullHeight, h)
    keyboardOpen = fullHeight - h > 150 && document.activeElement?.tagName === 'INPUT'
  }
  let continueButton: HTMLButtonElement | undefined = $state()

  const info = $derived(exercise ? wordTypes[exercise.type] : null)
  const isTable = $derived(exercise?.kind === 'table')
  const isTyped = $derived(exercise?.kind === 'letters' || exercise?.kind === 'typing' || exercise?.kind === 'table')
  /** The app's Dutch keyboard is shown instead of the phone's. */
  const ownKeyboard = $derived(appKeyboard.on && isTyped && !result)
  const canSubmit = $derived(
    !!exercise && !result && !busy && (isTable ? cells.length > 0 && cells.every((c) => c.trim().length > 0) : isTyped ? typed.trim().length > 0 : selected !== null),
  )
  // Points for this item: after an answer the new total, with the change shown beside it.
  const points = $derived(exercise ? (result?.kind === 'answered' ? result.feedback.repsDone : exercise.repsDone) : 0)
  const delta = $derived(exercise && result?.kind === 'answered' ? result.feedback.repsDone - exercise.repsDone : 0)
  const exitHref = $derived(answered > 0 ? links.sessie(sessionId) : links.home())

  async function load() {
    busy = true
    if (!firstLoad) pending = 'next'
    const started = Date.now()
    const res = await api.next(currentFocus, lastItem, quiet.on)
    if (firstLoad) await new Promise((r) => setTimeout(r, Math.max(0, minimumLoadingMs - (Date.now() - started))))
    if (currentFocus.startsWith('item:')) currentFocus = ''
    selected = null
    typed = ''
    cells = []
    cell = 0
    confirmKnown = false
    stopHearing?.()
    stopHearing = null
    hearing = 'idle'
    heardText = ''
    marks = null
    if (myRecording) URL.revokeObjectURL(myRecording)
    myRecording = null
    micNote = ''
    result = null
    flagId = null
    flagOpen = false
    flagReason = ''
    if (checkInDue && !firstLoad) {
      checkInDue = false
      checkIn = true
      busy = false
      pending = null
      return
    }
    if (res.done || !res.exercise) {
      finished = true
      exercise = null
    } else {
      exercise = res.exercise
      cells = res.exercise.rows.map(() => '')
      lastItem = res.exercise.itemId
      // Flagged before: show it, so it can be taken back.
      flagId = res.flag?.id ?? null
      flagReason = res.flag?.reason ?? ''
    }
    firstLoad = false
    busy = false
    pending = null
    await tick()
    if (isTable) {
      if (!appKeyboard.on) cellInputs[0]?.focus()
    } else if (isTyped && !appKeyboard.on) input?.focus()
  }

  onMount(() => {
    fitToKeyboard()
    const vv = window.visualViewport
    vv?.addEventListener('resize', fitToKeyboard)
    vv?.addEventListener('scroll', fitToKeyboard)
    window.addEventListener('resize', fitToKeyboard)
    document.addEventListener('focusin', fitToKeyboard)
    document.addEventListener('focusout', fitToKeyboard)
    const unfit = () => {
      vv?.removeEventListener('resize', fitToKeyboard)
      vv?.removeEventListener('scroll', fitToKeyboard)
      window.removeEventListener('resize', fitToKeyboard)
      document.removeEventListener('focusin', fitToKeyboard)
      document.removeEventListener('focusout', fitToKeyboard)
      document.documentElement.style.removeProperty('--vvh')
      document.documentElement.style.removeProperty('--vv-top')
    }
    load()
    saveTimer()
    let last = Date.now()
    const tick = setInterval(() => {
      const now = Date.now()
      // Only while the app is on screen and you are not answering the five-minute question;
      // a long gap (phone asleep) never counts.
      const step = now - last
      last = now
      if (document.visibilityState !== 'visible' || checkIn || step > 5000) return
      timer.active += step
      if (timer.active % 10_000 < 1000) saveTimer()
      // Past the next five-minute mark: ask once for that mark.
      const mark = Math.floor(timer.active / checkInEveryMs)
      if (mark > timer.asked) {
        // Not in the middle of a question: it comes as the next one.
        timer.asked = mark
        saveTimer()
        checkInDue = true
      }
    }, 1000)
    return () => {
      clearInterval(tick)
      saveTimer()
      unfit()
    }
  })

  function stopPractice() {
    checkIn = false
    // Stopping ends the session: the timer starts again from zero next time.
    ended = true
    endSession()
    go(links.home())
  }

  function keepGoing() {
    checkIn = false
    load()
  }

  /** Multiple choice: a tap is the answer, checked straight away. */
  function pick(option: string) {
    if (result || busy) return
    confirmKnown = false
    selected = option
    submit()
  }

  /** Bumped for each learned word, so the confetti plays again. */
  let confetti = $state(0)
  let milestone = $state<Feedback['milestone']>(null)

  function celebrateWord(f: Feedback) {
    if (!f.wordLearned) return
    confetti++
    milestone = f.milestone
    cheer(!!f.milestone)
  }

  async function submit() {
    if (!exercise || !canSubmit) return
    busy = true
    pending = 'submit'
    const answer = isTable ? cells.map((c) => c.trim()).join('\n') : isTyped ? typed : selected!
    const feedback = await api.answer(sessionId, exercise, answer)
    answered++
    count(feedback.correct)
    result = { kind: 'answered', feedback }
    celebrateWord(feedback)
    busy = false
    pending = null
    await tick()
    continueButton?.focus()
  }

  /** The microphone: listen (or record) on the first tap, stop on the next. */
  async function mic() {
    if (!exercise) return
    if (hearing === 'listening' || hearing === 'recording') {
      stopHearing?.()
      return
    }
    const id = exercise.itemId
    const answer = exercise.answer
    micNote = ''
    // Ask for the microphone first, so the browser's question does not run into the listening.
    if (micPermission.state !== 'granted') {
      const state = await checkMic()
      if (state === 'prompt' || state === 'unknown') await askMic()
      if (exercise?.itemId !== id) return
    }
    if (canRecognise() && !recogniserDeaf) {
      hearing = 'listening'
      heardText = ''
      try {
        const l = listen(
          (t) => exercise?.itemId === id && (heardText = t),
          (p) => exercise?.itemId === id && (phase = p),
        )
        stopHearing = l.stop
        const h = await l.done
        if (exercise?.itemId !== id) return
        heardText = h.text
        marks = compare(answer, h)
        hearing = 'done'
      } catch (e) {
        if (exercise?.itemId !== id) return
        const why = e instanceof Error ? e.message : String(e)
        hearing = 'idle'
        micNote =
          (why === 'not-allowed' || why === 'service-not-allowed') && frameBlocksMic()
            ? 'In de zijbalk van Home Assistant mag Uno Lingo de microfoon niet gebruiken. Open Uno Lingo op zijn eigen adres, of beoordeel jezelf.'
            : why === 'not-allowed' || why === 'service-not-allowed'
            ? 'Uno Lingo mag de microfoon niet gebruiken. Geef toestemming bij Profiel, of beoordeel jezelf.'
            : why === 'no-speech' || why === 'aborted'
              ? 'Ik hoorde niets. Tik op de microfoon en zeg het nog eens.'
              : why === 'audio-capture'
                ? 'Er is geen microfoon gevonden.'
                : why === 'deaf' && canRecord()
                  ? ((recogniserDeaf = true), 'Je browser kan hier niet meeluisteren. Tik op de microfoon om jezelf op te nemen.')
                : 'Luisteren lukte niet. Probeer het nog eens, of beoordeel jezelf.'
      } finally {
        stopHearing = null
      }
    } else if (canRecord()) {
      try {
        const r = await record()
        hearing = 'recording'
        phase = 'speech'
        stopHearing = async () => {
          stopHearing = null
          phase = 'processing'
          const url = await r.stop()
          if (exercise?.itemId !== id) return URL.revokeObjectURL(url)
          myRecording = url
          hearing = 'done'
        }
      } catch {
        micNote = frameBlocksMic()
          ? 'In de zijbalk van Home Assistant mag Uno Lingo de microfoon niet gebruiken. Open Uno Lingo op zijn eigen adres, of beoordeel jezelf.'
          : 'Uno Lingo mag de microfoon niet gebruiken. Geef toestemming bij Profiel, of beoordeel jezelf.'
      }
    } else hearing = 'done'
  }

  // "Ik kan nu niet praten": a switch at the top. On, the speaking exercises are skipped until it is off.
  let quietNote = $state('')
  // Speaking off in Profiel: then there is nothing to switch here.
  let speakingSetting = $state(true)
  api.settings().then((st) => (speakingSetting = st.speaking))
  let quietTimer: ReturnType<typeof setTimeout> | undefined
  async function toggleQuiet() {
    quiet.on = !quiet.on
    saveQuiet()
    quietNote = quiet.on ? 'Spreekoefeningen staan uit tot je ze weer aanzet' : 'Spreekoefeningen staan weer aan'
    clearTimeout(quietTimer)
    quietTimer = setTimeout(() => (quietNote = ''), 3000)
    // Standing on a speaking exercise: on to the next one, without it counting.
    if (quiet.on && exercise?.kind === 'speaking' && !result && !busy) await load()
  }

  async function speakVerdict(good: boolean) {
    if (!exercise) return
    busy = true
    pending = good ? 'good' : 'bad'
    const feedback = await api.answer(sessionId, exercise, good ? '__goed__' : '__fout__')
    answered++
    count(good)
    if (feedback.wordLearned) {
      // A learned word always gets its moment, also after a spoken answer.
      result = { kind: 'answered', feedback }
      celebrateWord(feedback)
      busy = false
      pending = null
      await tick()
      continueButton?.focus()
    } else await load()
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
    result = { kind: 'shown', answer: exercise.answer, note: res.note ?? '', example: res.example ?? null }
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

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

  function saveFlag() {
    if (!exercise || !flagId) return
    const userAnswer = result?.kind === 'answered' ? result.feedback.userAnswer : isTable ? cells.join(' · ') : isTyped ? typed : selected
    api.flag(flagId, {
      sessionId,
      itemId: exercise.itemId,
      entryId: exercise.entryId,
      // What was on screen, so the mistake can be found later.
      exercise: JSON.stringify({ ...exercise, userAnswer, outcome: result?.kind === 'answered' ? (result.feedback.correct ? 'correct' : 'wrong') : (result?.kind ?? 'open') }),
      reason: flagReason.trim(),
    })
  }

  /** A toggle: the first tap flags (and asks why), the next tap takes the flag back. */
  async function flag() {
    if (!exercise) return
    if (flagId) {
      const id = flagId
      clearTimeout(flagTimer)
      flagId = null
      flagReason = ''
      flagOpen = false
      api.unflag(id)
      return
    }
    flagId = newId()
    saveFlag()
    flagOpen = true
  }

  function onReason() {
    clearTimeout(flagTimer)
    flagTimer = setTimeout(saveFlag, 600)
  }

  function saveFlagNow() {
    clearTimeout(flagTimer)
    saveFlag()
  }

  function typeKey(ch: string) {
    if (!exercise || result || busy) return
    if (exercise.kind === 'letters' && exercise.letterCount && typed.length >= exercise.letterCount) return
    if (isTable) {
      cells[cell] = (cells[cell] ?? '') + ch
      return
    }
    typed += ch
  }

  function backKey() {
    if (result || busy) return
    if (isTable) {
      cells[cell] = (cells[cell] ?? '').slice(0, -1)
      return
    }
    typed = typed.slice(0, -1)
  }

  // Verder sits where the Enter key was: a second tap meant for Enter must not skip the
  // explanation. For a moment after the panel appears, and for any tap that started
  // before it appeared, Verder does nothing.
  const continueLockMs = 700
  let panelAt = 0
  let pressAt = 0
  $effect(() => {
    if (result) panelAt = performance.now()
  })

  function proceed(e: MouseEvent) {
    const early = performance.now() - panelAt < continueLockMs
    const pressedBefore = pressAt > 0 && pressAt < panelAt
    pressAt = 0
    if (early || pressedBefore) {
      e.preventDefault()
      return
    }
    load()
  }

  /** A physical keyboard still works next to the app's own (on a computer). */
  function onWindowKey(e: KeyboardEvent) {
    if (!ownKeyboard || flagOpen || checkIn || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter') submit()
    else if (e.key === 'Backspace') backKey()
    else if (e.key.length === 1 && /[\p{L}' -]/u.test(e.key)) typeKey(e.key.toLowerCase())
    else return
    e.preventDefault()
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    }
  }

  /** Table: whether row i was right, once answered. */
  function rowResult(i: number): boolean | null {
    return result?.kind === 'answered' ? (result.feedback.rows[i]?.correct ?? null) : null
  }

  /** Table: Enter goes to the next empty row, and checks once every row is filled. */
  function onCellKey(e: KeyboardEvent, i: number) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const next = cells.findIndex((c, j) => j > i && !c.trim())
    if (next >= 0) cellInputs[next]?.focus()
    else submit()
  }

  /** The app keyboard's Enter in a table: next empty row first. */
  function enterKey() {
    if (isTable && !canSubmit) {
      const next = cells.findIndex((c) => !c.trim())
      if (next >= 0) cell = next
      return
    }
    submit()
  }

  /** Option state while feedback is shown. */
  function optionState(option: string) {
    if (result?.kind === 'shown') return option === exercise?.answer ? 'right' : 'dim'
    if (!result || result.kind !== 'answered') return selected === option ? 'picked' : ''
    if (option === exercise?.answer || option === result.feedback.correctAnswer) return 'right'
    if (option === selected) return 'wrong'
    return 'dim'
  }


  // German articles: a colour per gender once answered (der blue, die red, das green).
  const genders = ['der', 'die', 'das']
  const genderNames: Record<string, string> = { der: 'mannelijk', die: 'vrouwelijk', das: 'onzijdig' }
  const germanArticle = $derived(exercise?.direction === 'article' && exercise.options.length === 3 && exercise.options.every((o) => genders.includes(o)))

  const letterBoxes = $derived(
    exercise?.letterCount ? Array.from({ length: exercise.letterCount }, (_, i) => typed[i] ?? '') : [],
  )
</script>

<svelte:window onkeydown={onWindowKey} />

{#if firstLoad}
  <Loading />
{:else}
  <!-- Exactly the visible screen above the keyboard: the question never scrolls away. -->
  <div class={['shell', { kb: keyboardOpen }]}>
  <header>
    <a class="close" href={exitHref} aria-label="Stoppen met oefenen">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </a>
    <!-- Spreekoefeningen for now: a switch, on unless the learner cannot talk right now. Hidden when they are off in Profiel. -->
    {#if speakingSetting}
      <button
        class={['speak-switch', { on: !quiet.on }]}
        role="switch"
        aria-checked={!quiet.on}
        aria-label="Spreekoefeningen"
        title={quiet.on ? 'Spreekoefeningen staan uit' : 'Spreekoefeningen staan aan'}
        onclick={toggleQuiet}
      >
        {#if quiet.on}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.9-.7M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11 5.7M12 18v3" /></svg>
        {:else}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        {/if}
        <span class="mini" aria-hidden="true"><span></span></span>
      </button>
    {/if}
    {#if exercise && info && !checkIn}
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

  {#if quietNote}<p class="quiet-note" role="status">{quietNote}</p>{/if}

  {#if finished}
    <main class="page done">
      <h1>Je bent helemaal bij</h1>
      <p class="muted">Er is nu niets meer te oefenen. Kom later terug, dan staan er weer woorden klaar.</p>
      <a class="btn-primary" href={exitHref}>{answered > 0 ? 'Bekijk je sessie' : 'Naar home'}</a>
    </main>
  {:else if checkIn}
    <main class="page exercise">
      <div class="ask">
        <span class="chip pause">
          <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
          Even pauze
        </span>
        <p class="instruction">Je bent al <strong class="time">{mmss(elapsed)}</strong> bezig.</p>
        <h1>Wil je doorgaan?</h1>
        <dl class="stats">
          <div><dt>Beantwoord</dt><dd>{timer.right + timer.wrong}</dd></div>
          <div class="good"><dt>Goed</dt><dd>{timer.right}</dd></div>
          <div class="bad"><dt>Fout</dt><dd>{timer.wrong}</dd></div>
        </dl>
      </div>
      <div class="answer-zone">
        <div class="options grid" role="group" aria-label="Wil je doorgaan?">
          <button class="option with-icon" onclick={stopPractice}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7M6 10v10h12V10" /></svg>
            Nee
          </button>
          <button class="option with-icon" onclick={keepGoing}>
            Ja
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
    </main>
  {:else if exercise && info}
    <!-- Rarely used choices at the top, the answers below by the thumb. -->
    <nav class="toolbar" aria-label="Andere keuzes">
        <button class={['tool', { on: confirmKnown }]} disabled={busy || !!result} aria-expanded={confirmKnown} onclick={() => (confirmKnown = !confirmKnown)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
          Al bekend
        </button>
        <!-- Stuck: show the answer. The item comes back soon without counting as wrong. -->
        <button class={['tool', { loading: pending === 'show' }]} disabled={busy || !!result} onclick={showAnswer}>
          {#if pending === 'show'}<Throbber label="Antwoord ophalen…" />{:else}<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01" /></svg>{/if}
          Weet ik niet
        </button>
      <button class="tool" disabled={busy || !!result} onclick={later}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
        Later
      </button>
      <!-- Report a wrong exercise; also after answering. -->
      <button class={['tool', 'flag', { flagged: !!flagId }]} aria-pressed={!!flagId} aria-label={flagId ? 'Feedback gegeven, tik om in te trekken' : 'Feedback geven op deze oefening'} onclick={flag}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill={flagId ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
        Feedback
      </button>
    </nav>
    {#if confirmKnown && !result}
      <div class="confirm-bar" role="status">
        <p class="confirm">Zeker weten? Dan komt <strong>{exercise.lemma}</strong> niet meer langs bij het oefenen.</p>
        <div class="links">
          <button class="text-link" onclick={() => (confirmKnown = false)}>Annuleer</button>
          <button class={['known-yes', { loading: pending === 'known' }]} disabled={busy} onclick={markKnown}>{#if pending === 'known'}<Throbber size={16} />{:else}Ja, ik ken het{/if}</button>
        </div>
      </div>
    {/if}

    {#key exercise.itemId}
    <main class="page exercise" style:padding-bottom={result ? `${feedbackHeight}px` : null}>
      <div class="ask">
        <span class="chip" style:background={info.tint} style:color={info.ink}>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 54 54"><path d={info.shape} fill={info.color} /></svg>
          {exercise.chip}
        </span>
        <p class="instruction"><GrammarText text={exercise.instruction} /></p>
        {#if exercise.kind === 'sentence' && exercise.sentence}
          <h1 class="sentence-card"><SentenceText text={exercise.sentence} accent={info.color} lookup answer={exercise.lemma} /></h1>
        {:else if exercise.kind === 'gap' && exercise.sentence}
          <!-- A functiewoord: which word fits the gap? The translation shows what is meant. -->
          <h1 class="sentence-card"><SentenceText text={exercise.sentence} accent={info.color} lookup answer={exercise.lemma} /></h1>
          {#if exercise.translation}<span class="muted translation">{exercise.translation}</span>{/if}
        {:else}
          {#if exercise.spoken}
            <div class="q-row">
              <h1 class={{ long: exercise.question.length > 22 }}>{exercise.question}</h1>
              <Listen word={exercise.spoken} audio={exercise.audio} />
            </div>
          {:else}
            <h1 class={{ long: exercise.question.length > 22 }}>{exercise.question}</h1>
          {/if}
          {#if exercise.translation}<span class="muted translation">{exercise.translation}</span>{/if}
          {#if isTyped && exercise.sentence}<p class="sentence"><span class="ex-label">Voorbeeld</span><SentenceText text={exercise.sentence} lookup answer={exercise.lemma} /></p>{/if}
          <!-- English to Dutch: the English example shows which meaning is meant. -->
          {#if exercise.kind === 'choice' && exercise.sentence}<p class="sentence en"><span class="ex-label">Voorbeeld</span><SentenceText text={exercise.sentence} accent={info.color} /></p>{/if}
        {/if}
      </div>

      <div class="answer-zone">
        {#if exercise.kind === 'choice' || exercise.kind === 'sentence' || exercise.kind === 'gap'}
          <div role="radiogroup" aria-label="Antwoorden" class={['options', { grid: exercise.options.every((o) => o.length <= 14), three: germanArticle }]}>
            {#each exercise.options as option, i (option)}
              <span class="opt-wrap">
                <button
                  role="radio"
                  aria-checked={selected === option}
                  class={['option', optionState(option), { 'has-listen': result && exercise.optionAudio.length > 0, [`g-${option}`]: germanArticle && optionState(option) === 'right' }]}
                  disabled={!!result || busy}
                  onclick={() => pick(option)}>{option}</button
                >
                <!-- Dutch options can be heard once answered, so listening gives nothing away. -->
                {#if result && exercise.optionAudio.length > 0}
                  <span class="opt-listen"><Listen word={option} audio={exercise.optionAudio[i]} size={32} /></span>
                {/if}
              </span>
            {/each}
          </div>
          {#if germanArticle && result}
            <p class="gender-key">
              {#each genders as g (g)}<span><i class="dot g-{g}"></i>{g} = {genderNames[g]}</span>{/each}
            </p>
          {/if}
        {:else if exercise.kind === 'letters'}
          <div class="entry-row">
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
                readonly={appKeyboard.on}
                inputmode={appKeyboard.on ? 'none' : undefined}
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                onkeydown={onKey}
              />
            </label>
            {#if !appKeyboard.on}{@render check()}{/if}
          </div>
          <span class="muted small center">{exercise.letterCount} letters</span>
        {:else if exercise.kind === 'table'}
          <div class="table-card">
            {#each exercise.rows as persons, i (i)}
              <label class="t-row">
                <span class="t-persons">{persons}</span>
                <input
                  bind:this={cellInputs[i]}
                  bind:value={cells[i]}
                  class={{ current: appKeyboard.on && !result && cell === i, good: rowResult(i) === true, bad: rowResult(i) === false }}
                  disabled={!!result}
                  readonly={appKeyboard.on}
                  inputmode={appKeyboard.on ? 'none' : undefined}
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                  onfocus={() => (cell = i)}
                  onkeydown={(e) => onCellKey(e, i)}
                />
              </label>
            {/each}
            {#if !appKeyboard.on}<div class="t-check">{@render check()}</div>{/if}
          </div>
        {:else if exercise.kind === 'typing'}
          <div class="entry-row">
            <label class="answer-field">
              <span>Jouw antwoord</span>
              <input
                bind:this={input}
                bind:value={typed}
                disabled={!!result}
                readonly={appKeyboard.on}
                inputmode={appKeyboard.on ? 'none' : undefined}
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                onkeydown={onKey}
              />
            </label>
            {#if !appKeyboard.on}{@render check()}{/if}
          </div>
        {:else if exercise.kind === 'speaking'}
          <section class="speak">
            {#if hearing !== 'done'}
              <button class={['mic', { live: hearing !== 'idle' && phase !== 'processing' }]} onclick={mic} aria-label={hearing === 'idle' ? 'Inspreken' : 'Stoppen'}>
                {#if hearing === 'idle'}
                  <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                {:else}
                  <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
                {/if}
              </button>
              {#if hearing === 'idle'}
                <span class="muted">Tik op de microfoon en zeg het hardop</span>
              {:else}
                <!-- Lines that move with the voice; a slow wave while what was said is worked out. -->
                <span class={['wave', phase]} role="status" aria-label={phase === 'processing' ? 'Bezig met verwerken' : 'Luistert'}>
                  {#each Array(7) as _, i (i)}<i style:animation-delay="{i * 0.11}s"></i>{/each}
                </span>
                {#if heardText}<p class="heard">{heardText}</p>{/if}
              {/if}
              {#if micNote}
                <p class="mic-note">{micNote}</p>
                <button class="text-link" onclick={() => (hearing = 'done')}>Zelf beoordelen</button>
              {/if}
            {:else}
              {#if marks}
                <span class="label-caps">Ik hoorde</span>
                <p class="heard">{heardText}</p>
              {:else if myRecording}
                <span class="label-caps">Jouw opname</span>
                <audio controls src={myRecording}></audio>
              {/if}
              <span class="label-caps">Zo zeg je het</span>
              <p class="spoken-answer">
                {#if marks}{#each marks as m, i (i)}<span class={{ missed: !m.heard }}>{m.word}</span>{' '}{/each}{:else}{exercise.answer}{/if}
              </p>
              <Listen word={exercise.answer} />
              <span class="muted">
                {#if heardWell === true}Dat klinkt goed!{:else if heardWell === false}Niet alles kwam goed door. Klopt dat?{:else}Zei je het goed?{/if}
              </span>
              <div class="verdict">
                <button class={[heardWell === false ? 'btn-primary' : 'btn-secondary', { loading: pending === 'bad' }]} disabled={busy} onclick={() => speakVerdict(false)}>{#if pending === 'bad'}<Throbber />{:else}Nog niet{/if}</button>
                <button class={[heardWell === false ? 'btn-secondary' : 'btn-primary', { loading: pending === 'good' }]} disabled={busy} onclick={() => speakVerdict(true)}>{#if pending === 'good'}<Throbber />{:else}Goed gezegd{/if}</button>
              </div>
              {#if marks || myRecording}<button class="text-link" disabled={busy} onclick={() => { hearing = 'idle'; marks = null; heardText = ''; mic() }}>Nog een keer</button>{/if}
            {/if}
          </section>
        {/if}
      </div>
    </main>
    {/key}

    {#if ownKeyboard}
      <DutchKeyboard onkey={typeKey} onback={backKey} onenter={enterKey} canEnter={canSubmit || (isTable && !result)} />
    {/if}

    {#if result}
      <section class="feedback" aria-live="polite" bind:clientHeight={feedbackHeight}>
        {#if result.kind === 'answered'}
          {@render answeredFeedback(result.feedback)}
        {:else}
          <h2 class="shown-title">Het antwoord</h2>
          <span class="a good">{result.answer.replaceAll('\n', ' · ')}</span>
          <span class="note">{result.note}</span>
          {#if result.example}<span class="panel-example"><span class="ex-label">Voorbeeld</span><em><LookupText text={result.example.nl} /></em><span>{result.example.en}</span></span>{/if}
          <span class="muted small">Dit telt niet als fout. De vraag komt straks nog een keer langs.</span>
        {/if}
        <div class="feedback-actions">
          <a class="btn-secondary" href={links.woord(exercise.lemma)}>Bekijk woord</a>
          <button bind:this={continueButton} class={['btn-primary', { loading: pending === 'next' }]} disabled={busy} onpointerdown={(e) => (pressAt = e.timeStamp)} onclick={proceed}>{#if pending === 'next'}<Throbber label="Volgende oefening laden…" />{:else}Verder{/if}</button>
        </div>
      </section>
    {/if}
  {/if}
  </div>
{/if}

{#key confetti}{#if confetti > 0}<Confetti />{/if}{/key}
{#if milestone}<Milestone {...milestone} onclose={() => (milestone = null)} />{/if}

{#if flagOpen && exercise}
  <FeedbackSheet bind:reason={flagReason} fromTop={!!result} oninput={onReason} onsave={saveFlagNow} onclose={() => (flagOpen = false)} />
{/if}


{#snippet check()}
  <button class={['check', { loading: pending === 'submit' }]} aria-label="Controleren" disabled={!canSubmit || confirmKnown} onclick={submit}>
    {#if pending === 'submit'}<Throbber label="Controleren…" />{:else}<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>{/if}
  </button>
{/snippet}

{#snippet answeredFeedback(f: Feedback)}
        {#if f.wordLearned && exercise}
          <div class="learned-line">
            <WordTypeTile type={exercise.type} size={44} radius={14} />
            <span class="learned-text"><h2>Woord geleerd!</h2><span>{f.display} zit nu in je geheugen</span></span>
          </div>
        {:else}
        <div class="verdict-line {f.correct ? 'good' : 'bad'}">
          <span class="badge">
            {#if f.correct}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            {:else}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            {/if}
          </span>
          <h2>{f.correct ? 'Goed' : 'Niet goed'}</h2>
        </div>
        {/if}
        {#if f.rows.length > 0}
          <!-- A table: every row with the right form; a wrong one shows what was typed. -->
          <div class="t-answers listen-row">
            <span class="t-list">
              {#each f.rows as r, i (i)}
                <span class="t-line"><span class="muted">{r.persons}</span> <b class={r.correct ? 'good' : 'bad'}>{r.expected}</b>{#if !r.correct && r.given}<s class="muted">{r.given}</s>{/if}</span>
              {/each}
            </span>
            <Listen word={f.spoken} audio={f.audio} />
          </div>
        {:else if f.correct}
          <div class="answers listen-row">
            <span class="a-col"><span class="muted small">{f.userAnswer.startsWith('__') ? 'Het antwoord' : 'Jouw antwoord'}</span><span class="a good">{f.userAnswer.startsWith('__') ? f.correctAnswer : f.userAnswer}</span></span>
            <Listen word={f.spoken} audio={f.audio} />
          </div>
        {:else}
          <div class="answers two listen-row">
            <span class="a-col"><span class="muted small">Jouw antwoord</span><s class="a bad">{f.userAnswer}</s></span>
            <span class="a-col"><span class="muted small">Juist antwoord</span><span class="a good">{f.correctAnswer}</span></span>
            <Listen word={f.spoken} audio={f.audio} />
          </div>
        {/if}
        <span class="note">{f.note}</span>
        {#if exercise?.type === 'fw'}
          {@const rule = guideRuleForWord(exercise.lemma, exercise.chip.split(' · ')[1] ?? null)}
          {#if rule}<a class="how" href={links.regel(rule.id)}>Meer uitleg: {rule.title} →</a>{/if}
        {/if}
        {#if f.example}<span class="panel-example"><span class="ex-label">Voorbeeld</span><em><LookupText text={f.example.nl} /></em><span>{f.example.en}</span></span>{/if}
{/snippet}

<style>
  .how {
    align-self: flex-start;
    color: var(--ww);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
  }
  .learned-line {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .learned-text {
    display: flex;
    flex-direction: column;
  }
  .learned-text h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    color: #146b47;
  }
  .learned-text span {
    font-size: 13px;
    color: var(--ink-2);
  }
  .sentence.en {
    font-size: 17px;
    font-weight: 500;
    line-height: 1.45;
    color: var(--ink-2);
  }
  .chip.pause {
    background: #f4f4f4;
    color: var(--ink);
  }
  .option.with-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-weight: 600;
  }
  .shell {
    position: fixed;
    left: 0;
    right: 0;
    top: var(--vv-top, 0px);
    height: var(--vvh, 100dvh);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    /* The backdrop behind it carries the chosen colour and shapes. */
    background: transparent;
  }
  .shell > header,
  .shell > .toolbar,
  .shell > .confirm-bar {
    flex-shrink: 0;
  }
  .shell > main {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  /* Keyboard open: room for the question first; the toolbar steps aside and
     the answer area is clipped at the bottom rather than the question scrolling away. */
  .shell.kb > .toolbar,
  .shell.kb > .confirm-bar,
  .shell.kb .chip {
    display: none;
  }
  .shell.kb > main {
    overflow: hidden;
    padding-top: 14px;
    gap: 14px;
  }
  .shell.kb h1 {
    font-size: 28px;
  }
  .time {
    font-variant-numeric: tabular-nums;
    color: var(--ww);
  }
  .stats {
    margin: 4px 0 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .stats div {
    padding: 10px 12px;
    border-radius: 14px;
    background: #f6f6f6;
  }
  .stats dt {
    font-size: 12px;
    color: var(--ink-2);
  }
  .stats dd {
    margin: 2px 0 0;
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .stats .good {
    background: var(--good-bg);
  }
  .stats .good dd {
    color: var(--good);
  }
  .stats .bad {
    background: var(--bad-bg);
  }
  .stats .bad dd {
    color: var(--bad);
  }
  .tool.flagged {
    color: var(--bad);
  }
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
    z-index: 3;
    height: 60px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px 0 8px;
    background: rgba(255, 255, 255, 0.95);
    border-bottom: 1px solid var(--line);
  }
  .speak-switch {
    flex-shrink: 0;
    height: 36px;
    margin-left: -6px;
    padding: 0 5px 0 8px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid var(--line-strong);
    border-radius: 18px;
    background: none;
    color: var(--ink-2);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }
  .speak-switch.on {
    color: var(--ink);
  }
  .mini {
    width: 28px;
    height: 18px;
    flex-shrink: 0;
    padding: 2px;
    display: flex;
    border-radius: 9px;
    background: var(--line-strong);
    transition: background 150ms;
  }
  .mini span {
    width: 14px;
    height: 14px;
    border-radius: 7px;
    background: #fff;
    transition: transform 150ms;
  }
  .speak-switch.on .mini {
    background: var(--ink);
  }
  .speak-switch.on .mini span {
    transform: translateX(10px);
  }
.quiet-note {
    position: absolute;
    top: 66px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 4;
    margin: 0;
    padding: 8px 14px;
    border-radius: 18px;
    background: var(--ink);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
    animation: pop 200ms ease;
  }
  .close {
    width: var(--tap);
    height: var(--tap);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .toolbar {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 2px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--line);
  }
  .tool {
    min-width: 0;
    min-height: 56px;
    padding: 0 2px;
    border: 0;
    border-radius: 14px;
    background: transparent;
    color: var(--ink-2);
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    font: 500 11.5px Sora, sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
  }
  .tool:hover:not(:disabled),
  .tool.on {
    background: #f4f4f4;
    color: var(--ink);
  }
  .tool:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .confirm-bar {
    padding: 12px 20px;
    border-bottom: 1px solid var(--line);
    background: #fafafa;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .exercise {
    gap: 24px;
    padding-top: 22px;
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
  }
  .answer-zone {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .table-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .t-row {
    display: grid;
    grid-template-columns: minmax(96px, 40%) 1fr;
    align-items: center;
    gap: 10px;
  }
  .t-persons {
    font-size: 15px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .t-row input {
    min-width: 0;
    height: 48px;
    border-radius: 14px;
    border: 2px solid var(--line, #dadada);
    padding: 0 14px;
    font: 500 18px Sora, sans-serif;
    color: var(--ink);
    background: #fff;
    outline: 0;
  }
  .t-row input:focus,
  .t-row input.current {
    border-color: var(--ink);
  }
  .t-row input.good {
    border-color: var(--good);
    color: var(--good);
  }
  .t-row input.bad {
    border-color: var(--bad, #c0392b);
    color: var(--bad, #c0392b);
  }
  .t-check {
    display: flex;
    justify-content: flex-end;
  }
  .t-answers {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .t-list {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 16px;
  }
  .t-line b.good {
    color: var(--good);
  }
  .t-line b.bad {
    color: var(--bad, #c0392b);
  }
  .t-line s {
    margin-left: 8px;
  }
  .entry-row {
    display: flex;
    align-items: flex-end;
    gap: 10px;
  }
  .entry-row .answer-field {
    flex: 1;
  }
  .entry-row .letters {
    flex: 1;
  }
  .check {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    border-radius: 26px;
    border: 0;
    background: var(--ink);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .check:disabled {
    background: var(--line-strong);
    cursor: default;
  }
  .center {
    align-self: center;
  }
  @media (min-width: 900px) {
    .exercise {
      max-width: 640px;
    }
    header {
      padding: 0 calc(50% - 320px);
    }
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
    font-size: 16px;
    line-height: 1.45;
    color: var(--ink-2);
  }
  .instruction :global(strong) {
    color: var(--ink);
    font-weight: 700;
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
  .options.grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .options.grid .option {
    text-align: center;
  }
  .options.three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  /* German genders, also used for the dots of the key below the options. */
  .g-der {
    --g: #2f6fe0;
    --g-bg: #e6eefc;
  }
  .g-die {
    --g: #d6455d;
    --g-bg: #fce8ec;
  }
  .g-das {
    --g: #1f9d6b;
    --g-bg: #e3f5ec;
  }
  .option.right.g-der,
  .option.right.g-die,
  .option.right.g-das {
    border-color: var(--g);
    background: var(--g-bg);
    color: var(--g);
  }
  .gender-key {
    margin: 2px 0 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px 14px;
    font-size: 12px;
    color: var(--ink-2);
  }
  .gender-key span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 5px;
    background: var(--g);
  }
  .opt-wrap {
    position: relative;
    display: flex;
  }
  .opt-wrap .option {
    flex: 1;
    min-width: 0;
  }
  .option.has-listen {
    padding-right: 48px;
  }
  .opt-listen {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    animation: opt-listen-in 200ms ease both;
  }
  @keyframes opt-listen-in {
    from {
      opacity: 0;
    }
  }
  .q-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .q-row h1 {
    min-width: 0;
    overflow-wrap: anywhere;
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
  .sentence {
    margin: 0;
    padding: 16px 18px;
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    font-size: 20px;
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
  .mic.live {
    background: var(--bad);
    animation: pulse 1.4s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      box-shadow: 0 0 0 20px #f7dede;
    }
  }
  .wave {
    height: 36px;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .wave i {
    width: 5px;
    height: 8px;
    border-radius: 3px;
    background: var(--ink);
    animation: wave 0.9s ease-in-out infinite;
  }
  .wave.quiet i {
    animation-name: wave-quiet;
    animation-duration: 1.6s;
  }
  .wave.processing i {
    background: var(--ink-3);
    animation-name: wave-busy;
    animation-duration: 1s;
  }
  @keyframes wave {
    0%, 100% { height: 8px; }
    50% { height: 34px; }
  }
  @keyframes wave-quiet {
    0%, 100% { height: 6px; }
    50% { height: 12px; }
  }
  @keyframes wave-busy {
    0%, 100% { height: 6px; opacity: 0.4; }
    50% { height: 18px; opacity: 1; }
  }
  .heard {
    margin: 0;
    font-size: 18px;
    color: var(--ink-2);
  }
  .mic-note {
    margin: 0;
    font-size: 14px;
    color: var(--bad);
  }
  .spoken-answer .missed {
    color: var(--bad);
    text-decoration: underline wavy;
    text-underline-offset: 4px;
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
    /* From below, where the thumb already is; the question stays in view above it. */
    bottom: 0;
    z-index: 30;
    width: 100%;
    max-width: 560px;
    transform: translateX(-50%);
    background: var(--paper);
    border-top: 1px solid var(--line);
    border-radius: 24px 24px 0 0;
    padding: 22px 20px calc(26px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 14px;
    box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.08);
    animation: up 200ms ease-out;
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
  /* The listen button sits at the end of the answer row. */
  .answers.listen-row {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
  .answers.two.listen-row {
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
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
  .panel-example {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border-radius: 12px;
    background: #f6f6f6;
    font-size: 15px;
    line-height: 1.45;
  }
  .panel-example span {
    font-size: 13px;
    color: var(--ink-2);
  }
  .panel-example .ex-label {
    margin-bottom: 1px;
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
  @keyframes up {
    from {
      transform: translate(-50%, 40px);
      opacity: 0;
    }
  }
  /* On the practice background, cards are white (a little see-through), never transparent. */
  .sentence-card,
  .sentence,
  .answer-field,
  .toolbar {
    background: rgba(255, 255, 255, 0.95);
  }
  .sentence-card,
  .sentence {
    border-radius: 16px;
  }
  .option:not(.picked):not(.right):not(.wrong) {
    background: rgba(255, 255, 255, 0.97);
  }
</style>
