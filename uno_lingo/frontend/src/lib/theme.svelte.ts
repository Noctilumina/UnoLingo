/**
 * The app's background: a light colour with outlined word-type shapes. Chosen in Profiel and
 * saved with the account; also cached on the device so the app opens in the right colour.
 */
export type Background = 'blauw' | 'mint' | 'room' | 'wit'

export const backgrounds: Record<Background, { name: string; bg: string; fill: string }> = {
  blauw: { name: 'Blauw', bg: '#EEF3FF', fill: '#E8EEFF' },
  mint: { name: 'Mint', bg: '#EEF9F6', fill: '#E7F5F1' },
  room: { name: 'Room', bg: '#FBF7EE', fill: '#F7F1E4' },
  wit: { name: 'Wit', bg: '#FFFFFF', fill: '' },
}

const cacheKey = 'unolingo.theme'

function cached(): { background: Background; hideShapes: boolean } {
  try {
    const t = JSON.parse(localStorage.getItem(cacheKey) ?? 'null')
    if (t && t.background in backgrounds) return t
  } catch {}
  return { background: 'blauw', hideShapes: false }
}

export const theme = $state(cached())

/** Applies the colour to the page and remembers it on this device. */
export function applyTheme(background?: string, hideShapes?: boolean) {
  if (background && background in backgrounds) theme.background = background as Background
  if (hideShapes !== undefined) theme.hideShapes = hideShapes
  document.documentElement.style.setProperty('--app-bg', backgrounds[theme.background].bg)
  try {
    localStorage.setItem(cacheKey, JSON.stringify(theme))
  } catch {}
}
