/**
 * "Scherm aan houden": keeps the phone screen on while the app is open (Screen Wake
 * Lock API). After the chosen number of minutes without a tap or key press the lock
 * is released, so the phone's own screen timeout applies again. A setting of this
 * device, not of the account.
 */
const key = 'unolingo.screenAwake'

type Saved = { on: boolean; minutes: number }

function read(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (s && typeof s.on === 'boolean' && typeof s.minutes === 'number') return s
  } catch {}
  return { on: false, minutes: 10 }
}

export const screenAwake = $state({
  ...read(),
  supported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
})

/** Choices for "Toch uit na": minutes without activity, 0 = never. */
export const awakeChoices = [5, 10, 15, 30, 0]

let lock: WakeLockSentinel | null = null
let idle: ReturnType<typeof setTimeout> | undefined

async function acquire() {
  if (!screenAwake.on || !screenAwake.supported || lock || document.visibilityState !== 'visible') return
  try {
    lock = await navigator.wakeLock.request('screen')
    lock.addEventListener('release', () => (lock = null))
  } catch {
    // Refused (battery saver, not allowed here): the phone keeps its own timeout.
    lock = null
  }
}

function release() {
  lock?.release().catch(() => {})
  lock = null
}

/** Any tap or key press: keep the screen on, and restart the countdown to letting go. */
function activity() {
  if (!screenAwake.on) return
  acquire()
  clearTimeout(idle)
  if (screenAwake.minutes > 0) idle = setTimeout(release, screenAwake.minutes * 60_000)
}

let started = false

export function startScreenAwake() {
  if (started || typeof document === 'undefined') return
  started = true
  // The browser drops the lock when the app is hidden; take it again on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') activity()
  })
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, activity, { passive: true })
  activity()
}

export function saveScreenAwake() {
  try {
    localStorage.setItem(key, JSON.stringify({ on: screenAwake.on, minutes: screenAwake.minutes }))
  } catch {}
  if (screenAwake.on) {
    activity()
  } else {
    clearTimeout(idle)
    release()
  }
}
