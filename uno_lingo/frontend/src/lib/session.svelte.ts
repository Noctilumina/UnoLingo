import type { User } from './api'

/** App-wide state: the signed-in user. */
export const app = $state<{ user: User | null }>({ user: null })

export const initial = () => (app.user?.displayName ?? '?').slice(0, 1).toUpperCase()

const sessionKey = 'unolingo.session'

/** The current practice session id; a new one starts after the summary. */
export function currentSession(): string {
  let id = sessionStorage.getItem(sessionKey)
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    sessionStorage.setItem(sessionKey, id)
  }
  return id
}

/** Ends the practice session: a new one, with its own timer, starts next time. */
export function endSession() {
  const id = sessionStorage.getItem(sessionKey)
  if (id) sessionStorage.removeItem(`unolingo.timer.${id}`)
  sessionStorage.removeItem(sessionKey)
}

/** Opened through Home Assistant's sidebar (ingress) rather than on the app's own address. */
export const inHomeAssistant = location.pathname.includes('/api/hassio_ingress/')
