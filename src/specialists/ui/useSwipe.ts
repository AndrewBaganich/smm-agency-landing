import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

const EDGE = 24 // iPhones use swipes from the edge to go back
const START = 12
const FAR = 80
const FAST = 0.4 // pixels per millisecond

const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Moves the page with the finger, and opens the section next to it after a swipe. */
export const useSwipe = (pathname: string, previous?: string, next?: string) => {
  const router = useRouter()
  const leaving = useRef<Animation | null>(null)

  // The new section slides in from the side that the finger came from
  useEffect(() => {
    const main = document.querySelector('main')
    const from = main?.dataset.from
    if (!main || !from) return
    delete main.dataset.from
    leaving.current?.cancel()
    leaving.current = null
    if (isStill()) return
    main.animate(
      { transform: [`translateX(${from})`, 'none'], opacity: [0, 1] },
      { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    )
  }, [pathname])

  useEffect(() => {
    const main = document.querySelector('main')
    if (!main || (!previous && !next)) return
    let start: { x: number; y: number; time: number } | null = null
    let moved = 0
    let swiping = false

    const begin = ({ touches, target }: TouchEvent) => {
      start = null
      swiping = false
      moved = 0
      const { clientX: x, clientY: y } = touches[0]
      const busy = touches.length > 1 || leaving.current
      const edge = x < EDGE || x > window.innerWidth - EDGE
      if (busy || edge || (target as Element).closest('input, select, textarea, video')) return
      start = { x, y, time: Date.now() }
    }

    const move = ({ touches }: TouchEvent) => {
      if (!start) return
      const [x, y] = [touches[0].clientX - start.x, touches[0].clientY - start.y]
      if (!swiping) {
        if (Math.abs(y) > START && Math.abs(y) >= Math.abs(x)) start = null
        if (!start || Math.abs(x) < START) return
        swiping = true
      }
      moved = x
      const target = x < 0 ? next : previous
      // Past the last section the page moves only a little
      if (!isStill()) main.style.transform = `translateX(${target ? x : x / 5}px)`
    }

    const end = () => {
      if (!start || !swiping) return
      const speed = Math.abs(moved) / (Date.now() - start.time)
      const target = moved < 0 ? next : previous
      const position = main.style.transform || 'none'
      start = null
      main.style.transform = ''

      if (!target || (Math.abs(moved) < FAR && speed < FAST)) {
        main.animate({ transform: [position, 'none'] }, { duration: 250, easing: 'ease-out' })
        return
      }
      const side = moved < 0 ? 1 : -1
      const animation = main.animate(
        { transform: [position, `translateX(${-side * 100}%)`], opacity: [1, 0] },
        { duration: isStill() ? 0 : 160, easing: 'ease-in', fill: 'forwards' },
      )
      leaving.current = animation
      main.dataset.from = `${side * 60}px`
      router.push(target)
      // Without a connection the section may never open, so the page comes back
      setTimeout(() => {
        if (leaving.current !== animation) return
        animation.cancel()
        leaving.current = null
        delete main.dataset.from
      }, 4000)
    }

    const cancel = () => {
      start = null
      main.style.transform = ''
    }

    const options = { passive: true }
    main.addEventListener('touchstart', begin, options)
    main.addEventListener('touchmove', move, options)
    main.addEventListener('touchend', end, options)
    main.addEventListener('touchcancel', cancel, options)
    return () => {
      main.removeEventListener('touchstart', begin)
      main.removeEventListener('touchmove', move)
      main.removeEventListener('touchend', end)
      main.removeEventListener('touchcancel', cancel)
    }
  }, [router, previous, next])
}
