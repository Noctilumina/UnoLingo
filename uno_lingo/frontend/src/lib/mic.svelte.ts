/**
 * The microphone permission, for the speaking exercises. Browsers only ask when a page starts
 * listening; this lets the learner give (and check) the permission from Profiel beforehand.
 */
export type MicState = 'granted' | 'prompt' | 'denied' | 'blocked' | 'unsupported' | 'unknown'

export const mic = $state<{ state: MicState; error: string }>({ state: 'unknown', error: '' })

/** Inside a frame (Home Assistant's sidebar) that does not pass the microphone on. */
export function frameBlocksMic(): boolean {
  const d = document as unknown as {
    featurePolicy?: { allowsFeature(f: string): boolean }
    permissionsPolicy?: { allowsFeature(f: string): boolean }
  }
  const policy = d.permissionsPolicy ?? d.featurePolicy
  try {
    return !!policy && !policy.allowsFeature('microphone')
  } catch {
    return false
  }
}

export const inFrame = () => {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

/** Reads the permission without asking. */
export async function checkMic(): Promise<MicState> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) mic.state = 'unsupported'
  else if (frameBlocksMic()) mic.state = 'blocked'
  else {
    try {
      const p = await navigator.permissions.query({ name: 'microphone' as PermissionName })
      mic.state = p.state
      p.onchange = () => (mic.state = p.state)
    } catch {
      mic.state = 'unknown'
    }
  }
  return mic.state
}

/** Asks for the microphone (the browser shows its own question) and lets it go again at once. */
export async function askMic(): Promise<MicState> {
  mic.error = ''
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())
    mic.state = 'granted'
  } catch (e) {
    const name = e instanceof DOMException ? e.name : String(e)
    mic.error = name
    mic.state = name === 'NotAllowedError' || name === 'SecurityError' ? (frameBlocksMic() ? 'blocked' : 'denied') : (await checkMic())
  }
  return mic.state
}
