/**
 * Opening practice: a circle grows from where you tapped until it fills the screen with the
 * practice screen. Uses the browser's view transitions; without them the screen just opens.
 */
import { tick } from 'svelte'

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => Promise<void>) => unknown }

export function listenForPracticeWipe() {
  const doc = document as ViewTransitionDocument
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return

  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element | null)?.closest('a[href^="#/oefenen"]') as HTMLAnchorElement | null
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return
      e.preventDefault()
      const root = document.documentElement
      root.style.setProperty('--wipe-x', `${e.clientX}px`)
      root.style.setProperty('--wipe-y', `${e.clientY}px`)
      root.classList.add('wiping')
      const href = link.getAttribute('href')!
      const done = doc.startViewTransition!(async () => {
        const changed = new Promise<void>((res) => window.addEventListener('hashchange', () => res(), { once: true }))
        location.hash = href
        await changed
        await tick()
      }) as { finished: Promise<void> }
      done.finished.finally(() => root.classList.remove('wiping'))
    },
    { capture: true },
  )
}
