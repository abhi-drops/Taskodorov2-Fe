import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth/useAuth'
import { mcpApi, type McpExpiryDays, type McpToken } from '../lib/api/mcp'
import { ApiError } from '../types/api'

/** A token that was just created: the only time its plaintext is available. */
export interface NewMcpToken extends McpToken {
  token: string
}

function errorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Your session has expired. Sign in again in Account & Sync.'
    // The backend's validation errors are `{ error }`, which `ApiError` doesn't read as its message.
    const body = err.body as { error?: string } | undefined
    if (body?.error) return body.error
  }
  return fallback
}

/** Settings → MCP: list, create and revoke the account's MCP tokens (`/mcp/tokens`). */
export function useMcpTokens() {
  const { status, token } = useAuth()
  const signedIn = status === 'authenticated' && !!token
  const [tokens, setTokens] = useState<McpToken[] | null>(null)
  const [created, setCreated] = useState<NewMcpToken | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    if (!signedIn || !token) return
    const controller = new AbortController()
    mcpApi
      .list(token, controller.signal)
      .then((res) => setTokens(res.tokens))
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err, "Couldn't load your tokens."))
      })
    return () => controller.abort()
  }, [signedIn, token])

  const create = useCallback(
    async (name: string, days: McpExpiryDays) => {
      if (!token) return
      setError(null)
      setIsCreating(true)
      try {
        const res = await mcpApi.create(name.trim(), days, token)
        setCreated(res)
        setTokens((prev) => [{ id: res.id, name: res.name, createdAt: res.createdAt, expiresAt: res.expiresAt, lastUsedAt: null }, ...(prev ?? [])])
      } catch (err) {
        setError(errorMessage(err, "Couldn't create the token."))
      } finally {
        setIsCreating(false)
      }
    },
    [token],
  )

  const revoke = useCallback(
    async (id: string) => {
      if (!token) return
      setError(null)
      try {
        await mcpApi.revoke(id, token)
        setTokens((prev) => prev?.filter((t) => t.id !== id) ?? null)
        setCreated((prev) => (prev?.id === id ? null : prev))
      } catch (err) {
        setError(errorMessage(err, "Couldn't revoke the token."))
      }
    },
    [token],
  )

  return {
    signedIn,
    tokens: signedIn ? tokens : null,
    created,
    dismissCreated: () => setCreated(null),
    error,
    isCreating,
    create,
    revoke,
  }
}
