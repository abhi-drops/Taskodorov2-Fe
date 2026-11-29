import { useLayoutEffect, useState } from 'react'

/**
 * An element's rendered content size, kept current with a `ResizeObserver`. Used where
 * the space available isn't the window's (a dashboard inside the resizable Apps layout),
 * so a media query would be wrong. Returns a callback ref, so it also works for an element
 * that mounts later than the component.
 */
export function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    if (!element) return
    const update = () => {
      const width = Math.round(element.clientWidth)
      const height = Math.round(element.clientHeight)
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return [setElement, size] as const
}
