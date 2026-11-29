import { useEffect, useRef, useState } from 'react'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts up to `target` on first show and glides to each new value
 * (ease-out, 600 ms). Under reduced motion it is just `target`.
 */
export function useCountUp(target: number, duration = 600): number {
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (reducedMotion()) return
    const start = performance.now()
    const origin = from.current
    let frame = requestAnimationFrame(function tick(now) {
      // Clamped at 0 too: a frame's timestamp can be a little before `start`, and a
      // negative progress would ease the number below where it started (e.g. "-3").
      const p = Math.min(1, Math.max(0, (now - start) / duration))
      const v = origin + (target - origin) * (1 - (1 - p) ** 3)
      from.current = v
      setShown(v)
      if (p < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  if (reducedMotion()) return target
  // Whole numbers count in whole steps, not 2.37.
  return Number.isInteger(target) ? Math.round(shown) : shown
}
