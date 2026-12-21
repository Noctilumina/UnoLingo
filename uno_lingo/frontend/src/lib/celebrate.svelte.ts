/**
 * How a learned word is celebrated on this device: a short vibration, applause and cheering.
 * Both are saved per device, like the keyboard and screen settings.
 */
const vibrateKey = 'unolingo.celebrate.vibrate'
const chimeKey = 'unolingo.celebrate.chime'

const read = (key: string) => localStorage.getItem(key) !== 'off'

export const celebrate = $state({ vibrate: read(vibrateKey), chime: read(chimeKey) })

export function saveCelebrate() {
  localStorage.setItem(vibrateKey, celebrate.vibrate ? 'on' : 'off')
  localStorage.setItem(chimeKey, celebrate.chime ? 'on' : 'off')
}

/** Can this device vibrate at all? iPhones cannot, from a web page. */
export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator

let audio: AudioContext | undefined
let noise: AudioBuffer | undefined

const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** One hand clap: a very short burst of filtered noise. */
function clap(ctx: AudioContext, out: AudioNode, t: number, level: number) {
  const src = ctx.createBufferSource()
  src.buffer = noise!
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = rand(900, 2400)
  band.Q.value = rand(0.7, 1.6)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(level, t + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + rand(0.05, 0.1))
  src.connect(band).connect(gain).connect(out)
  src.start(t, rand(0, 0.8), 0.12)
}

/** A room clapping: every clapper at their own pace, swelling and dying away. */
function applause(ctx: AudioContext, out: AudioNode, t0: number, clappers: number, seconds: number) {
  for (let c = 0; c < clappers; c++) {
    const pace = rand(0.13, 0.2)
    for (let t = rand(0, 0.25); t < seconds; t += pace + rand(-0.02, 0.02)) {
      // Louder in the middle, softer as people stop.
      const swell = Math.min(1, t / 0.3) * Math.min(1, (seconds - t) / (seconds * 0.45))
      if (Math.random() < 0.9) clap(ctx, out, t0 + t, 0.05 + 0.25 * swell * rand(0.6, 1))
    }
  }
}

/** One voice saying "yay": a buzzing voice through mouth shapes that move from y to a to ee. */
function yay(ctx: AudioContext, out: AudioNode, t: number, long: boolean) {
  const len = long ? rand(1.2, 1.6) : rand(0.8, 1.15)
  // Excited voices are high: men around 180-260 Hz, women and children 280-420 Hz.
  const f0 = Math.random() < 0.4 ? rand(180, 260) : rand(280, 420)
  const voice = ctx.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(f0 * 0.9, t)
  // Up with a jump on "yaa", holding high, a little fall at the very end.
  voice.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + len * 0.25)
  voice.frequency.setValueAtTime(f0 * 1.6, t + len * 0.75)
  voice.frequency.exponentialRampToValueAtTime(f0 * 1.35, t + len)
  const wobble = ctx.createOscillator()
  wobble.frequency.value = rand(4.5, 6.5)
  const depth = ctx.createGain()
  depth.gain.value = f0 * 0.05
  wobble.connect(depth).connect(voice.frequency)

  const level = ctx.createGain()
  level.gain.setValueAtTime(0.0001, t)
  level.gain.exponentialRampToValueAtTime(0.16, t + 0.05)
  level.gain.setValueAtTime(0.16, t + len * 0.75)
  level.gain.exponentialRampToValueAtTime(0.0001, t + len)
  level.connect(out)

  // Three formants: y (ee-like), then a wide a, closing to ee.
  const shapes = [
    [280, 2250, 2900],
    [780, 1250, 2600],
    [380, 2100, 2800],
  ]
  const weights = [1, 0.6, 0.3]
  for (let n = 0; n < 3; n++) {
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 6 + n * 2
    f.frequency.setValueAtTime(shapes[0][n], t)
    f.frequency.linearRampToValueAtTime(shapes[1][n], t + 0.12)
    f.frequency.setValueAtTime(shapes[1][n], t + len * 0.55)
    f.frequency.linearRampToValueAtTime(shapes[2][n], t + len * 0.9)
    const g = ctx.createGain()
    g.gain.value = weights[n]
    voice.connect(f).connect(g).connect(level)
  }
  voice.start(t)
  wobble.start(t)
  voice.stop(t + len + 0.05)
  wobble.stop(t + len + 0.05)
}

/** One brass note: two slightly detuned buzzes through a filter that opens like a trumpet blast. */
function brass(ctx: AudioContext, out: AudioNode, freq: number, t: number, len: number, level: number) {
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = 2
  tone.frequency.setValueAtTime(freq * 1.5, t)
  tone.frequency.exponentialRampToValueAtTime(freq * 7, t + 0.06)
  tone.frequency.exponentialRampToValueAtTime(freq * 4, t + Math.min(len, 0.3))
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(level, t + 0.03)
  gain.gain.setValueAtTime(level * 0.8, t + len * 0.8)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12)
  tone.connect(gain).connect(out)
  for (const detune of [-6, 6]) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = freq
    osc.detune.value = detune
    osc.connect(tone)
    osc.start(t)
    osc.stop(t + len + 0.15)
  }
}

/** A short trumpet fanfare: three quick notes up, then a long major chord. */
function fanfare(ctx: AudioContext, out: AudioNode, t: number) {
  const G4 = 392, C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5
  brass(ctx, out, G4, t, 0.13, 0.12)
  brass(ctx, out, C5, t + 0.15, 0.13, 0.12)
  brass(ctx, out, E5, t + 0.3, 0.13, 0.12)
  brass(ctx, out, G5, t + 0.45, 0.35, 0.12)
  brass(ctx, out, E5, t + 0.85, 0.13, 0.1)
  for (const f of [C5, E5, G5, C6]) brass(ctx, out, f, t + 1.0, 1.3, 0.08)
}

/**
 * Recorded sounds from Pixabay, when the add-on has them: bonus points for a word, a
 * victory fanfare for a milestone. They are not in the public repository (the licence
 * forbids passing them on as files), so a build without them uses the generated sound.
 */
const recorded: Record<string, Promise<AudioBuffer | null>> = {}

function loadSound(ctx: AudioContext, name: string) {
  recorded[name] ??= fetch(`sounds/${name}.mp3`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => null)
  return recorded[name]
}

/** Plays a recorded sound; false when there is none. */
async function playRecorded(ctx: AudioContext, name: string) {
  const buffer = await loadSound(ctx, name)
  if (!buffer) return false
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.connect(ctx.destination)
  src.start()
  return true
}

/** Applause and a cheering crowd; a milestone opens with a fanfare and gets a bigger crowd. */
function cheerSound(big: boolean) {
  try {
    audio ??= new AudioContext()
    const ctx = audio
    if (ctx.state === 'suspended') void ctx.resume()
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const out = ctx.createDynamicsCompressor()
    out.connect(ctx.destination)
    const t0 = ctx.currentTime + 0.03
    if (big) fanfare(ctx, out, t0)
    // For a milestone the crowd comes in on the final chord.
    const crowd = big ? t0 + 1.0 : t0
    applause(ctx, out, crowd, big ? 18 : 8, big ? 4 : 2)
    const voices = big ? 14 : 7
    for (let v = 0; v < voices; v++) yay(ctx, out, crowd + rand(0, 0.35), big)
  } catch {
    // No sound on this device: the confetti still shows.
  }
}

/** The recorded sound if the add-on has it, otherwise applause and cheering. */
async function celebrateSound(big: boolean) {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') await audio.resume()
    if (await playRecorded(audio, big ? 'mijlpaal' : 'woord')) return
  } catch {
    // Fall through to the generated sound.
  }
  cheerSound(big)
}

/** A word was learned: vibrate and chime, as set on this device. */
export function cheer(big = false) {
  if (celebrate.vibrate && canVibrate) navigator.vibrate(big ? [40, 60, 40, 60, 90] : [35, 50, 60])
  if (celebrate.chime) void celebrateSound(big)
}
