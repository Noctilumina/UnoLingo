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
  const len = long ? rand(1.1, 1.5) : rand(0.6, 0.85)
  const f0 = Math.random() < 0.5 ? rand(120, 170) : rand(200, 300)
  const voice = ctx.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(f0 * 0.9, t)
  voice.frequency.linearRampToValueAtTime(f0 * 1.3, t + len * 0.3)
  voice.frequency.linearRampToValueAtTime(f0 * 0.95, t + len)
  const wobble = ctx.createOscillator()
  wobble.frequency.value = rand(4.5, 6.5)
  const depth = ctx.createGain()
  depth.gain.value = f0 * 0.03
  wobble.connect(depth).connect(voice.frequency)

  const level = ctx.createGain()
  level.gain.setValueAtTime(0.0001, t)
  level.gain.exponentialRampToValueAtTime(0.09, t + 0.06)
  level.gain.setValueAtTime(0.09, t + len * 0.7)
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

/** Applause and a cheering crowd; bigger and longer for a milestone. */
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
    applause(ctx, out, t0, big ? 16 : 8, big ? 4 : 2)
    const voices = big ? 10 : 5
    for (let v = 0; v < voices; v++) yay(ctx, out, t0 + rand(0, 0.25), big)
    // A milestone gets a second cheer.
    if (big) for (let v = 0; v < voices; v++) yay(ctx, out, t0 + 1.6 + rand(0, 0.3), true)
  } catch {
    // No sound on this device: the confetti still shows.
  }
}

/** A word was learned: vibrate and chime, as set on this device. */
export function cheer(big = false) {
  if (celebrate.vibrate && canVibrate) navigator.vibrate(big ? [40, 60, 40, 60, 90] : [35, 50, 60])
  if (celebrate.chime) cheerSound(big)
}
