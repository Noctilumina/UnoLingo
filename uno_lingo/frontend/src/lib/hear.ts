import { speechLang } from './course.svelte'
/**
 * Listening to the learner for the speaking exercise. Where the browser can recognise Dutch
 * speech (Chrome, Edge, Safari), we hear what was said and compare it with the sentence. Where it
 * cannot, we record the learner so they can play themselves back next to the example.
 */

type Recognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onaudiostart: (() => void) | null
  onspeechstart: (() => void) | null
  onspeechend: (() => void) | null
}

function recognitionClass(): (new () => Recognition) | null {
  const w = window as unknown as Record<string, unknown>
  return ((w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Recognition) | undefined) ?? null
}

export const canRecognise = () => !!recognitionClass()
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export type Heard = { text: string; alternatives: string[] }
/** What the listening is doing: waiting for a voice, hearing one, or working out what was said. */
export type Phase = 'quiet' | 'speech' | 'processing'

/**
 * Listens once, in Dutch. `onText` gets what is heard so far, `onPhase` what is going on; the
 * promise ends with all it heard, or fails with a reason ('not-allowed', 'no-speech',
 * 'audio-capture', 'deaf' when the browser never starts listening...).
 * It listens until stop(), or until two seconds pass without new words once something was said:
 * when the browser ends by itself after a pause, it starts again and keeps what was heard. Some browsers never end after stop() (or never start at all), so we do not
 * wait for them: a stop ends it at once with what was heard, and one that never starts gives up.
 */
export function listen(onText: (s: string) => void, onPhase: (p: Phase) => void): { done: Promise<Heard>; stop: () => void } {
  const R = recognitionClass()!
  const r = new R()
  r.lang = speechLang()
  r.interimResults = true
  r.maxAlternatives = 3
  r.continuous = false
  let finals: string[] = []
  let alternatives: string[] = []
  let interim = ''
  let failed: string | null = null
  let started = false
  let over = false
  let stopping = false
  let silence: ReturnType<typeof setTimeout> | undefined
  // Two seconds without new words after the learner began: done.
  const quietFor = 2000
  const waitForSilence = () => {
    clearTimeout(silence)
    if (all()) silence = setTimeout(() => stop(), quietFor)
  }
  // What earlier rounds heard, when the browser ended by itself and was started again.
  const kept: string[] = []
  const keptAlternatives: string[] = []
  const all = () => [...kept, ...finals, interim].join(' ').replace(/\s+/g, ' ').trim()
  let finish: () => void = () => {}
  const timers: ReturnType<typeof setTimeout>[] = []
  const done = new Promise<Heard>((resolve, reject) => {
    finish = () => {
      if (over) return
      over = true
      timers.forEach(clearTimeout)
      clearTimeout(silence)
      try {
        r.abort()
      } catch {
        // Already ended.
      }
      const text = all()
      if (text) resolve({ text, alternatives: kept.length ? keptAlternatives : alternatives })
      else reject(new Error(failed ?? (started ? 'no-speech' : 'deaf')))
    }
    r.onresult = (e) => {
      finals = []
      alternatives = []
      interim = ''
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]
        if (res.isFinal) {
          finals.push(res[0].transcript)
          for (let j = 1; j < res.length; j++) alternatives.push(res[j].transcript)
        } else interim += res[0].transcript
      }
      onText(all())
      waitForSilence()
    }
    r.onaudiostart = () => (started = true)
    r.onspeechstart = () => {
      started = true
      if (!over) onPhase('speech')
    }
    r.onspeechend = () => !over && !stopping && onPhase('quiet')
    r.onerror = (e) => (failed = e.error)
    r.onend = () => {
      const fatal = failed && failed !== 'no-speech' && failed !== 'aborted'
      if (stopping || over || fatal || !started) return finish()
      // Ended by itself after a pause: keep what was heard and listen on.
      const round = [...finals, interim].join(' ').trim()
      if (round) kept.push(round)
      keptAlternatives.push(...alternatives)
      finals = []
      alternatives = []
      interim = ''
      failed = null
      try {
        r.start()
        onPhase('quiet')
      } catch {
        finish()
      }
    }
  })
  onPhase('quiet')
  r.start()
  // A browser that has the button but never listens: give up after a few seconds.
  timers.push(setTimeout(() => !started && finish(), 5000))
  // Nobody needs more than a minute for one sentence.
  timers.push(setTimeout(() => finish(), 60_000))
  function stop() {
    if (over || stopping) return
    stopping = true
    clearTimeout(silence)
    onPhase('processing')
    try {
      r.stop()
    } catch {
      // Not running.
    }
    // A moment for the last words to come in, then done, whatever the browser does.
    timers.push(setTimeout(finish, 700))
  }
  return { done, stop }
}

/** Records the microphone until stopped; ends with a playable URL of the recording. */
export async function record(): Promise<{ stop: () => Promise<string> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const rec = new MediaRecorder(stream)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => chunks.push(e.data)
  rec.start()
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop())
          resolve(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })))
        }
        rec.stop()
      }),
  }
}

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

/** Per word of the sentence: was it heard? Matched in order, so a word counts once. */
export function compare(answer: string, heard: Heard): { word: string; heard: boolean }[] {
  const target = answer.split(/\s+/).filter(Boolean)
  let best: { word: string; heard: boolean }[] = []
  for (const h of [heard.text, ...heard.alternatives]) {
    const pool = words(h)
    const marks = target.map((w) => {
      const k = words(w)[0]
      const i = k === undefined ? -1 : pool.indexOf(k)
      if (i >= 0) pool.splice(i, 1)
      return { word: w, heard: k === undefined || i >= 0 }
    })
    if (marks.filter((m) => m.heard).length > best.filter((m) => m.heard).length || !best.length) best = marks
  }
  return best
}

/** Good enough: every word heard; in a long sentence one miss per eight words is let go. */
export function goodEnough(marks: { heard: boolean }[]) {
  const missed = marks.filter((m) => !m.heard).length
  return missed <= Math.floor(marks.length / 8)
}
