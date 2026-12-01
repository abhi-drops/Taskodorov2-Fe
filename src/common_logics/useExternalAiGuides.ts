import { useEffect, useState } from 'react'
import { loadExternalAiGuides, saveExternalAiGuides } from '../lib/storage/preferences'

/**
 * The Settings switch for the external-assistant AI Guide flow. `null` until the stored
 * value has loaded, so callers show nothing rather than flashing the guide buttons.
 */
export function useExternalAiGuides(): [boolean | null, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    loadExternalAiGuides().then((value) => {
      if (!cancelled) setEnabledState(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function setEnabled(value: boolean) {
    setEnabledState(value)
    void saveExternalAiGuides(value)
  }

  return [enabled, setEnabled]
}
