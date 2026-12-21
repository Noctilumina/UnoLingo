/**
 * Swiping left or right on one of the three main screens (Leren, Woordenboek, Voortgang)
 * moves to the next one, in the order of the bottom bar.
 */
import { go, links, router } from './router.svelte'

const screens = [links.home(), links.woordenboek(), links.voortgang()]
const names = ['home', 'woordenboek', 'voortgang']

export function listenForSwipes() {
  let start: { x: number; y: number; t: number } | null = null

  document.addEventListener(
    'touchstart',
    (e) => {
      const target = e.target as Element
      // Not from text fields, sliders or anything that scrolls sideways itself.
      if (e.touches.length !== 1 || target.closest('input, textarea, select, [data-no-swipe]')) {
        start = null
        return
      }
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }
    },
    { passive: true },
  )

  document.addEventListener(
    'touchend',
    (e) => {
      if (!start) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      const quick = Date.now() - start.t < 700
      start = null
      const at = names.indexOf(router.route.name)
      // A clear sideways swipe: far enough, mostly horizontal, and quick.
      if (at < 0 || !quick || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return
      const next = at + (dx < 0 ? 1 : -1)
      if (next >= 0 && next < screens.length) go(screens[next])
    },
    { passive: true },
  )
}
