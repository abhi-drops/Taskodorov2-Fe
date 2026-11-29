import { useEffect, useState } from 'react'
import { getDashboardById } from '../lib/db/dashboards'
import { onLocalChange } from '../lib/db/localChange'
import { useSync } from '../lib/sync/useSync'
import type { Dashboard } from '../types/dashboard'

/**
 * One stored dashboard, re-read after local writes and sync pulls (a rename or edit on
 * another device shows up). `status` is 'missing' once it doesn't exist (or was deleted).
 */
export function useDashboard(id: string | undefined) {
  const { appliedAt } = useSync()
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [version, setVersion] = useState(0)

  useEffect(() => onLocalChange(() => setVersion((v) => v + 1)), [])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getDashboardById(id).then((found) => {
      if (cancelled) return
      setDashboard(found)
      setStatus(found ? 'ready' : 'missing')
    })
    return () => {
      cancelled = true
    }
  }, [id, appliedAt, version])

  return { dashboard, status: id ? status : 'missing' }
}
