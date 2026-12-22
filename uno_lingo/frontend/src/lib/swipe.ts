/**
 * Sideways swipes that follow the finger. On the three main screens (Leren, Woordenboek,
 * Voortgang) they move to the next screen in the order of the bottom bar; a screen can take
 * over with its own neighbours (the tabs of a word type) through setSwipeTarget.
 *
 * While the finger moves, the page's <main> moves with it; where there is nothing to go to it
 * moves only a little. Let go far enough (or with a quick flick) and the page slides out and the
 * next one slides in from the other side; otherwise it springs back.
 */
import { go, links, router } from './router.svelte'
import { course } from './course.svelte'

/** -1: the content to the left (finger moves right), +1: the content to the right. */
export type Side = -1 | 1

export interface SwipeTarget {
  /** Whether there is something on that side. */
  can: (side: Side) => boolean
  /** Goes there; may be async (a route change renders a new page). */
  go: (side: Side) => void
}

// The middle screen is the dictionary, or the Atlas in Topografie.
const screensNow = () => [links.home(), course.id === 'topo' ? links.atlas() : links.woordenboek(), links.voortgang()]
const namesNow = () => ['home', course.id === 'topo' ? 'atlas' : 'woordenboek', 'voortgang']

const mainScreens: SwipeTarget = {
  can: (side) => {
    const at = namesNow().indexOf(router.route.name)
    return at >= 0 && at + side >= 0 && at + side < 3
  },
  go: (side) => go(screensNow()[namesNow().indexOf(router.route.name) + side]),
}

let custom: SwipeTarget | null = null

/** A screen with its own neighbours registers them; returns the function that removes them. */
export function setSwipeTarget(target: SwipeTarget) {
  custom = target
  return () => {
    if (custom === target) custom = null
  }
}

const target = () => custom ?? mainScreens
const page = () => document.querySelector('main') as HTMLElement | null
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function setX(el: HTMLElement, x: number, ms = 0) {
  el.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.2, 0.7, 0.2, 1)` : 'none'
  el.style.transform = x ? `translateX(${x}px)` : ''
}

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Slides the current page out to one side, moves on, and slides the next page in. */
async function move(side: Side, el: HTMLElement) {
  const w = window.innerWidth
  if (!reduced()) {
    setX(el, -side * w, 180)
    await wait(170)
  }
  target().go(side)
  // A route change renders a new <main>; a tab change keeps it. Either way, start it outside.
  await frame()
  await frame()
  const next = page()
  if (!next) return
  if (reduced()) {
    setX(next, 0)
    return
  }
  setX(next, side * w * 0.35)
  next.style.opacity = '0.4'
  await frame()
  setX(next, 0, 220)
  next.style.transition += ', opacity 220ms ease'
  next.style.opacity = ''
  await wait(240)
  next.style.transition = ''
}

export function listenForSwipes() {
  let start: { x: number; y: number; t: number } | null = null
  let el: HTMLElement | null = null
  let dragging = false
  let busy = false

  document.addEventListener(
    'touchstart',
    (e) => {
      const t = e.target as Element
      // Not from text fields, sliders, open sheets or anything that scrolls sideways itself.
      if (busy || e.touches.length !== 1 || t.closest('input, textarea, select, [data-no-swipe], [role="dialog"]')) {
        start = null
        return
      }
      // The Atlas with a place open is a detail page, not a main screen.
      const isMain = namesNow().includes(router.route.name) && !(router.route.name === 'atlas' && router.route.id)
      if (!custom && !isMain) {
        start = null
        return
      }
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }
      el = page()
      dragging = false
    },
    { passive: true },
  )

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!start || !el) return
      const dx = e.touches[0].clientX - start.x
      const dy = e.touches[0].clientY - start.y
      if (!dragging) {
        // Decide once: sideways drags move the page, everything else scrolls as usual.
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
        if (Math.abs(dx) < Math.abs(dy) * 1.3) {
          start = null
          return
        }
        dragging = true
      }
      e.preventDefault()
      const side: Side = dx < 0 ? 1 : -1
      setX(el, target().can(side) ? dx : dx * 0.2)
    },
    { passive: false },
  )

  const end = (e: TouchEvent) => {
    if (!start || !el) return
    const dx = (e.changedTouches[0]?.clientX ?? start.x) - start.x
    const fast = Math.abs(dx) / Math.max(1, Date.now() - start.t) > 0.5
    const current = el
    const wasDragging = dragging
    start = null
    dragging = false
    if (!wasDragging) return
    const side: Side = dx < 0 ? 1 : -1
    const far = Math.abs(dx) > window.innerWidth * 0.28 || (fast && Math.abs(dx) > 40)
    if (far && target().can(side)) {
      busy = true
      move(side, current).finally(() => (busy = false))
    } else {
      setX(current, 0, 220)
    }
  }
  document.addEventListener('touchend', end, { passive: true })
  document.addEventListener('touchcancel', end, { passive: true })
}
