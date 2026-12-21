/**
 * "Toetsenbord van de taal die je leert": type answers on the app's own Dutch keyboard
 * instead of the phone's. On by default; a setting of this device.
 */
const key = 'unolingo.appKeyboard'

function read(): boolean {
  try {
    const v = localStorage.getItem(key)
    return v === null ? true : v === 'true'
  } catch {
    return true
  }
}

export const appKeyboard = $state({ on: read() })

export function saveAppKeyboard() {
  try {
    localStorage.setItem(key, String(appKeyboard.on))
  } catch {}
}
