<script lang="ts">
  /**
   * Developer tools: what this browser can do with the microphone and speech recognition, and a
   * live log of every event while listening. Only shown to developers (locally, or the accounts in
   * the add-on's developers option).
   */
  import { onDestroy } from 'svelte'
  import { canRecognise, canRecord, compare, listen, record } from '../lib/hear'
  import { askMic, checkMic, frameBlocksMic, inFrame, mic } from '../lib/mic.svelte'

  type Line = { t: string; text: string; bad?: boolean }
  let log = $state<Line[]>([])
  const t0 = performance.now()
  function note(text: string, bad = false) {
    const t = ((performance.now() - t0) / 1000).toFixed(2).padStart(7)
    log = [...log, { t, text, bad }].slice(-200)
  }

  let lang = $state('nl-NL')
  let continuous = $state(false)
  let interim = $state(true)
  let sentence = $state('Ik heb vandaag geen tijd')

  let voices = $state(0)
  const w = window as unknown as Record<string, unknown>
  const facts = $derived([
    ['Veilig adres (https)', window.isSecureContext ? 'ja' : 'nee'],
    ['In een frame', inFrame() ? 'ja' : 'nee'],
    ['Frame staat microfoon toe', frameBlocksMic() ? 'nee' : 'ja'],
    ['SpeechRecognition', w.SpeechRecognition ? 'ja' : w.webkitSpeechRecognition ? 'alleen webkit' : 'nee'],
    ['MediaRecorder', canRecord() ? 'ja' : 'nee'],
    ['Toestemming microfoon', mic.state],
    ['Stemmen nl', String(voices)],
    ['Browser', navigator.userAgent],
  ])
  const countVoices = () => (voices = speechSynthesis?.getVoices().filter((v) => v.lang.toLowerCase().startsWith('nl')).length ?? 0)
  if (typeof speechSynthesis !== 'undefined') {
    countVoices()
    speechSynthesis.onvoiceschanged = countVoices
  }
  checkMic()

  async function ask() {
    note('getUserMedia({audio}) …')
    const s = await askMic()
    note(`toestemming: ${s}${mic.error ? ` (${mic.error})` : ''}`, s !== 'granted')
  }

  // Raw recognition: every event as it comes.
  type Rec = {
    lang: string
    continuous: boolean
    interimResults: boolean
    maxAlternatives: number
    start(): void
    stop(): void
    abort(): void
    [k: string]: unknown
  }
  let rec = $state<Rec | null>(null)
  function raw() {
    const R = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Rec) | undefined
    if (!R) return note('geen SpeechRecognition in deze browser', true)
    const r = new R()
    r.lang = lang
    r.continuous = continuous
    r.interimResults = interim
    r.maxAlternatives = 3
    for (const ev of ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'nomatch']) r['on' + ev] = () => note(ev)
    r.onresult = (e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        const alts = Array.from({ length: res.length }, (_, j) => `"${res[j].transcript}" ${(res[j].confidence ?? 0).toFixed(2)}`)
        note(`result ${i}${res.isFinal ? ' final' : ''}: ${alts.join(' | ')}`)
      }
    }
    r.onerror = (e: { error: string; message?: string }) => note(`error: ${e.error}${e.message ? ` (${e.message})` : ''}`, true)
    r.onend = () => {
      note('end')
      rec = null
    }
    try {
      note(`start (${lang}, continuous ${continuous}, interim ${interim})`)
      r.start()
      rec = r
    } catch (e) {
      note(`start mislukt: ${e}`, true)
    }
  }

  // As the exercise does it.
  let lessonStop = $state<(() => void) | null>(null)
  async function lesson() {
    if (!canRecognise()) return note('geen SpeechRecognition in deze browser', true)
    note('oefening: luisteren …')
    const l = listen(
      (text) => note(`gehoord: ${text}`),
      (p) => note(`fase: ${p}`),
    )
    lessonStop = l.stop
    try {
      const h = await l.done
      const m = compare(sentence, h)
      note(`klaar: "${h.text}"${h.alternatives.length ? ` (ook: ${h.alternatives.join(' | ')})` : ''}`)
      note(`vergeleken: ${m.map((x) => (x.heard ? x.word : `[${x.word}]`)).join(' ')}`)
    } catch (e) {
      note(`oefening mislukt: ${e instanceof Error ? e.message : e}`, true)
    } finally {
      lessonStop = null
    }
  }

  // Recording with a level meter: does the microphone hear anything at all?
  let recording = $state<{ stop: () => Promise<string> } | null>(null)
  let level = $state(0)
  let playback = $state('')
  let meter: { ctx: AudioContext; stream: MediaStream; raf: number } | null = null
  async function startRecording() {
    try {
      recording = await record()
      note('opnemen …')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      ctx.createMediaStreamSource(stream).connect(an)
      const data = new Uint8Array(an.fftSize)
      const tickLevel = () => {
        an.getByteTimeDomainData(data)
        let peak = 0
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128))
        level = peak / 128
        if (meter) meter.raf = requestAnimationFrame(tickLevel)
      }
      meter = { ctx, stream, raf: requestAnimationFrame(tickLevel) }
    } catch (e) {
      note(`opnemen mislukt: ${e instanceof DOMException ? e.name : e}`, true)
    }
  }
  function stopMeter() {
    if (!meter) return
    cancelAnimationFrame(meter.raf)
    meter.stream.getTracks().forEach((t) => t.stop())
    meter.ctx.close()
    meter = null
    level = 0
  }
  async function stopRecording() {
    if (!recording) return
    const r = recording
    recording = null
    stopMeter()
    if (playback) URL.revokeObjectURL(playback)
    playback = await r.stop()
    note('opname klaar')
  }
  onDestroy(() => {
    rec?.abort()
    lessonStop?.()
    stopMeter()
    if (playback) URL.revokeObjectURL(playback)
  })

  async function copy() {
    const text = [...facts.map(([k, v]) => `${k}: ${v}`), '', ...log.map((l) => `${l.t}  ${l.text}`)].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      note('log gekopieerd')
    } catch {
      note('kopiëren lukte niet', true)
    }
  }
</script>

<dl class="facts">
  {#each facts as [k, v] (k)}<div><dt>{k}</dt><dd class={{ wrap: k === 'Browser' }}>{v}</dd></div>{/each}
</dl>

<div class="options">
  <label>Taal <select bind:value={lang}><option>nl-NL</option><option>nl-BE</option><option>en-US</option></select></label>
  <label><input type="checkbox" bind:checked={continuous} /> continuous</label>
  <label><input type="checkbox" bind:checked={interim} /> interim</label>
</div>
<label class="sentence">Zin voor de oefentest <input bind:value={sentence} /></label>

<div class="buttons">
  <button class="btn-secondary" onclick={ask}>Microfoon vragen</button>
  {#if rec}
    <button class="btn-secondary" onclick={() => (note('stop()'), rec?.stop())}>Stop</button>
    <button class="btn-secondary" onclick={() => (note('abort()'), rec?.abort())}>Abort</button>
  {:else}
    <button class="btn-secondary" onclick={raw}>Luisteren (ruw)</button>
  {/if}
  {#if lessonStop}
    <button class="btn-secondary" onclick={() => lessonStop?.()}>Stop oefening</button>
  {:else}
    <button class="btn-secondary" onclick={lesson}>Zoals de oefening</button>
  {/if}
  {#if recording}
    <button class="btn-secondary" onclick={stopRecording}>Stop opname</button>
  {:else}
    <button class="btn-secondary" disabled={!canRecord()} onclick={startRecording}>Opnemen</button>
  {/if}
</div>

{#if recording}<div class="meter" aria-label="Geluidsniveau"><span style:width="{Math.min(100, level * 140)}%"></span></div>{/if}
{#if playback}<audio controls src={playback}></audio>{/if}

<div class="log-head">
  <span class="row-sub">Log</span>
  <span>
    <button class="text-link" onclick={copy}>Kopiëren</button>
    <button class="text-link" onclick={() => (log = [])}>Wissen</button>
  </span>
</div>
<pre class="log">{#each log as l, i (i)}<span class={{ bad: l.bad }}>{l.t}  {l.text}
</span>{:else}Nog niets.{/each}</pre>

<style>
  .facts {
    margin: 8px 0;
    display: grid;
    gap: 4px;
    font-size: 13px;
  }
  .facts div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .facts dt {
    color: var(--ink-2);
  }
  .facts dd {
    margin: 0;
    font-weight: 600;
    text-align: right;
  }
  .facts dd.wrap {
    font-weight: 400;
    font-size: 11px;
    word-break: break-all;
  }
  .options,
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    align-items: center;
    margin: 10px 0;
    font-size: 14px;
  }
  .buttons button {
    flex: 1 1 40%;
  }
  .sentence {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    color: var(--ink-2);
  }
  .sentence input,
  select {
    min-height: 40px;
    padding: 0 10px;
    border: 1px solid var(--line-strong);
    border-radius: 10px;
    font: inherit;
    color: var(--ink);
    background: #fff;
  }
  .meter {
    height: 10px;
    border-radius: 5px;
    background: var(--line);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    background: #2e9d5b;
    transition: width 60ms linear;
  }
  audio {
    width: 100%;
    margin-top: 8px;
  }
  .log-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 12px;
  }
  .log-head .text-link {
    margin-left: 12px;
  }
  .log {
    margin: 6px 0 0;
    max-height: 260px;
    overflow: auto;
    padding: 10px;
    border-radius: 10px;
    background: #f4f4f4;
    font-size: 11px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .bad {
    color: #c0392b;
  }
</style>
