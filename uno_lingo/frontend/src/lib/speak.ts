import { lang, speechLang } from './course.svelte'
/**
 * Hearing a Dutch word: a recording from Wikimedia Commons when there is one, made by a
 * volunteer speaker, otherwise the Dutch voice of the device.
 */
const commons = 'https://upload.wikimedia.org/wikipedia/commons/'

let current: HTMLAudioElement | undefined

/** The Commons page of a recording, which names its speaker and licence. */
export function recordingPage(path: string) {
  // "transcoded/9/93/Nl-lopen.ogg/Nl-lopen.ogg.mp3" or "9/93/Nl-lopen.mp3": the file is the third part.
  const parts = path.replace(/^transcoded\//, '').split('/')
  return `https://commons.wikimedia.org/wiki/File:${parts[2]}`
}

/** Plays the word; resolves when it has finished. */
export function speak(word: string, path: string | null | undefined): Promise<void> {
  current?.pause()
  speechSynthesis?.cancel()
  if (path) {
    return new Promise((done) => {
      const audio = new Audio(commons + path)
      current = audio
      audio.onended = () => done()
      audio.onerror = () => voice(word).then(done)
      audio.play().catch(() => voice(word).then(done))
    })
  }
  return voice(word)
}

/** The device's own Dutch voice. */
function voice(word: string): Promise<void> {
  return new Promise((done) => {
    if (typeof speechSynthesis === 'undefined') return done()
    const u = new SpeechSynthesisUtterance(word)
    u.lang = speechLang()
    const nl = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang()))
    if (nl) u.voice = nl
    u.onend = () => done()
    u.onerror = () => done()
    speechSynthesis.speak(u)
  })
}
