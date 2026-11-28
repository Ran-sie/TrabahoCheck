import { useState } from 'react'
import { flushSync } from 'react-dom'

/** Where the switch was clicked, so the new theme can grow out from that spot. */
export interface Origin {
  x: number
  y: number
}

function save(dark: boolean) {
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  } catch {
    // Storage can be blocked (private mode); the theme still changes for this visit.
  }
}

/** Light/dark theme. The first value is set before paint by a script in index.html. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  function apply(next: boolean) {
    document.documentElement.classList.toggle('dark', next)
    save(next)
    setDark(next)
  }

  function toggle(origin?: Origin) {
    const next = !dark
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // Browsers without view transitions (or people who turned animations off) switch at once.
    if (reduced || typeof document.startViewTransition !== 'function') {
      apply(next)
      return
    }

    const x = origin?.x ?? window.innerWidth - 40
    const y = origin?.y ?? 40
    // Far enough to cover the farthest corner of the screen.
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

    const transition = document.startViewTransition(() => {
      flushSync(() => apply(next))
    })

    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }

  return { dark, toggle }
}
