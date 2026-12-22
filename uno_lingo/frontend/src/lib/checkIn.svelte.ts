/**
 * The practice clock of Topografie and Cultuur, as in Nederlands: practising goes on without end,
 * and every five minutes of actual practice (screen open, app on screen) it asks whether to go on.
 */
export const CHECK_IN_EVERY = 5 * 60_000

export function practiceClock() {
  const clock = $state({ active: 0, right: 0, wrong: 0, asked: 0, due: false, paused: false })

  /** Starts counting; returns the function that stops it (for an $effect). */
  function start() {
    let last = Date.now()
    const tick = setInterval(() => {
      const now = Date.now()
      const step = now - last
      last = now
      // A long gap (phone asleep) never counts, nor time spent on the question itself.
      if (document.visibilityState !== 'visible' || clock.paused || step > 5000) return
      clock.active += step
      const mark = Math.floor(clock.active / CHECK_IN_EVERY)
      if (mark > clock.asked) {
        clock.asked = mark
        clock.due = true
      }
    }, 1000)
    return () => clearInterval(tick)
  }

  function count(right: boolean) {
    if (right) clock.right++
    else clock.wrong++
  }

  /** Before the next question: true when the five-minute question should come first. */
  function askNow() {
    if (!clock.due) return false
    clock.due = false
    clock.paused = true
    return true
  }

  function resume() {
    clock.paused = false
  }

  return { clock, start, count, askNow, resume }
}

export const mmss = (ms: number) => {
  const sec = Math.floor(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
