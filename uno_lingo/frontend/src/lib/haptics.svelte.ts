/**
 * A tiny tick under your finger for every button and key, like a phone keyboard.
 * Saved per device; phones that cannot vibrate from a web page (iPhone) simply stay silent.
 */
const key = 'unolingo.haptics'

export const haptics = $state({ on: localStorage.getItem(key) !== 'off' })

export function saveHaptics() {
  localStorage.setItem(key, haptics.on ? 'on' : 'off')
}

const pressable = 'button, [role="button"], [role="radio"], [role="switch"], a.btn-primary, a.btn-secondary, a.row, a.word-link'

/** Ticks on the press itself (not on release), so it feels immediate. */
export function listenForTaps() {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!haptics.on || e.pointerType === 'mouse') return
      const el = (e.target as Element | null)?.closest(pressable)
      if (!el || el.matches(':disabled, [aria-disabled="true"]')) return
      navigator.vibrate(8)
    },
    { capture: true, passive: true },
  )
}
