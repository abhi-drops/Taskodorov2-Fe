import success from '../../assets/ai-paw/success.webp'
import fail from '../../assets/ai-paw/fail.webp'

/** The downloaded bytes of each play-once animation, fetched once and kept for the session. */
const blobs = new Map<string, Promise<Blob>>()

export function loadAiPawBlob(src: string): Promise<Blob> {
  let blob = blobs.get(src)
  if (!blob) {
    blob = fetch(src).then((response) => {
      if (!response.ok) throw new Error(`Couldn't load ${src}`)
      return response.blob()
    })
    blobs.set(src, blob)
    // A failed fetch must not stay cached: the next showing tries again.
    blob.catch(() => blobs.delete(src))
  }
  return blob
}

/** Fetches the result animations (success, fail) ahead of time, so they start the moment they show. */
export function preloadAiPawResults() {
  for (const src of [success, fail]) loadAiPawBlob(src).catch(() => {})
}
