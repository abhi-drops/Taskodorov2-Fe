import { useEffect, useState } from 'react'
import { loadAiGinBlob } from './aiGinPreload'
import thinking from '../../assets/ai-gin/thinking.webp'
import brewing from '../../assets/ai-gin/brewing.webp'
import workout from '../../assets/ai-gin/workout.webp'
import success from '../../assets/ai-gin/success.webp'
import fail from '../../assets/ai-gin/fail.webp'
import usage from '../../assets/ai-gin/usage.webp'
import head from '../../assets/ai-gin/head.webp'

export type AiGinState = 'workout' | 'thinking' | 'brewing' | 'success' | 'fail' | 'usage' | 'head'

/** One pose per state, and the motion that goes with it (keyframes live in `index.css`). */
const POSES: Record<AiGinState, { src: string; motion: string; once?: boolean }> = {
  // Lifting a giant screwdriver like a barbell (`design/ai-gin/workout-source.mp4`): the
  // prompt form's "ready" loop: an animated WebP played forward in a loop (cut at two
  // matching frames; nothing runs backwards).
  workout: { src: workout, motion: '' },
  // An animated WebP (ping-pong loop with transparency, from `design/ai-gin/thinking-source.mp4`):
  // the animation is in the file, so no CSS motion.
  thinking: { src: thinking, motion: '' },
  // The hardworking magician stirring a potion, from `design/ai-gin/brewing-source.mp4`: a
  // forward loop like `workout`. The loading state's animation.
  brewing: { src: brewing, motion: '' },
  // One-shot animated WebPs (loop count 1, so they play once and stay on their last frame):
  // the brew works (`design/ai-gin/success-source.mp4`: a golden card rises out of the
  // cauldron, shades off, thumbs-up) and the brew fails (`fail-source.mp4`: a sock goes in and
  // is spat back at his forehead). A new element restarts them; see the `key` below.
  success: { src: success, motion: '', once: true },
  fail: { src: fail, motion: '', once: true },
  // Lounging on a sofa, tossing a golden coin-sized spark from paw to paw
  // (`design/ai-gin/usage-source.mp4`): a forward loop with no magic or pop-ins. The usage
  // card's state, whatever the tier or uses left.
  usage: { src: usage, motion: '' },
  // Head only, for small spots; gently bobs like the full body.
  head: { src: head, motion: 'animate-[ai-gin-bob_3s_ease-in-out_infinite]' },
}

/**
 * A play-once animation must start from its first frame every time it shows, but the
 * browser shares one decoded copy per URL and keeps it finished after the first play, so a
 * second `<img>` of the same URL would jump to the last frame. Each showing therefore gets
 * its own object URL for the same downloaded bytes (`aiGinPreload.ts`), which restarts it.
 * `null` until the bytes are in, and for animations that loop.
 */
function useFreshUrl(src: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!src) return
    let cancelled = false
    let objectUrl: string | null = null
    loadAiGinBlob(src)
      .then((blob) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      // Offline or blocked: show the file as it is (it may start late or end early).
      .catch(() => !cancelled && setUrl(src))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [src])
  return src ? url : null
}

/**
 * "AI Gin", the ginger cat that stands for the app's AI features. A cut-out illustration
 * per state (`assets/ai-gin/`, from `design/ai-gin/character-sheet.png`), animated (a WebP
 * per state; the head bobs with CSS, and `prefers-reduced-motion` keeps that still). Size it with `className` (a height).
 * It is decorative, so it is hidden from assistive tech.
 */
export function AiGin({ state = 'workout', className = 'h-28' }: { state?: AiGinState; className?: string }) {
  const pose = POSES[state]
  const freshUrl = useFreshUrl(pose.once ? pose.src : null)
  const src = pose.once ? freshUrl : pose.src
  // A play-once clip shows nothing until it can start from its first frame.
  if (!src) return <span className={`inline-block ${className}`} aria-hidden="true" />
  return (
    <img
      // A new key makes a new element, which restarts the play-once animations on a state change.
      key={state}
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`w-auto origin-bottom select-none object-contain motion-reduce:animate-none ${pose.motion} ${className}`}
    />
  )
}
