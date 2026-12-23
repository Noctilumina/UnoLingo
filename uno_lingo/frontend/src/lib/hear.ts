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
}

function recognitionClass(): (new () => Recognition) | null {
  const w = window as unknown as Record<string, unknown>
  return ((w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Recognition) | undefined) ?? null
}

export const canRecognise = () => !!recognitionClass()
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export type Heard = { text: string; alternatives: string[] }

/**
 * Listens once, in Dutch. `onText` gets what is heard so far; the promise ends with all it heard,
 * or fails with the browser's reason ('not-allowed', 'no-speech', 'audio-capture', 'network'...).
 */
export function listen(onText: (s: string) => void): { done: Promise<Heard>; stop: () => void } {
  const R = recognitionClass()!
  const r = new R()
  r.lang = 'nl-NL'
  r.interimResults = true
  r.maxAlternatives = 3
  r.continuous = false
  let finals: string[] = []
  let alternatives: string[] = []
  let interim = ''
  let failed: string | null = null
  const done = new Promise<Heard>((resolve, reject) => {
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
      onText([...finals, interim].join(' ').trim())
    }
    r.onerror = (e) => (failed = e.error)
    r.onend = () => {
      const text = [...finals, interim].join(' ').trim()
      if (text) resolve({ text, alternatives })
      else reject(new Error(failed ?? 'no-speech'))
    }
  })
  r.start()
  return { done, stop: () => r.stop() }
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
