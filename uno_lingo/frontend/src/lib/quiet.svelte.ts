/**
 * "Ik kan nu niet praten": while on, practice skips the speaking exercises. A switch at the top of
 * the practice screen, saved per device, until the learner turns it off again.
 */
const key = 'unolingo.quiet'

export const quiet = $state({ on: localStorage.getItem(key) === 'on' })

export function saveQuiet() {
  localStorage.setItem(key, quiet.on ? 'on' : 'off')
}
