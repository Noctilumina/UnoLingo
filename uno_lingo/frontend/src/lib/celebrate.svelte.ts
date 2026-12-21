/**
 * How a learned word is celebrated on this device: a short vibration and a small chime.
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

/** Two short rising notes, like a small bell. */
function chime(big: boolean) {
  try {
    audio ??= new AudioContext()
    const notes = big ? [784, 988, 1319] : [880, 1319]
    notes.forEach((freq, i) => {
      const t = audio!.currentTime + i * 0.11
      const osc = audio!.createOscillator()
      const gain = audio!.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      osc.connect(gain).connect(audio!.destination)
      osc.start(t)
      osc.stop(t + 0.5)
    })
  } catch {
    // No sound on this device: the confetti still shows.
  }
}

/** A word was learned: vibrate and chime, as set on this device. */
export function cheer(big = false) {
  if (celebrate.vibrate && canVibrate) navigator.vibrate(big ? [40, 60, 40, 60, 90] : [35, 50, 60])
  if (celebrate.chime) chime(big)
}
