import { api, BASE_URL } from './client'

/** An MCP personal access token as the backend lists it (never includes the secret). */
export interface McpToken {
  id: string
  name: string
  /** Unix ms. */
  createdAt: number
  expiresAt: number
  lastUsedAt: number | null
}

export const MCP_EXPIRY_DAYS = [30, 90, 365] as const
export type McpExpiryDays = (typeof MCP_EXPIRY_DAYS)[number]

/** The URL an MCP client connects to. */
export const MCP_URL = `${BASE_URL}/mcp`

export const mcpApi = {
  /** `GET /mcp/tokens` (auth required): active tokens, newest first. */
  list(token: string, signal?: AbortSignal) {
    return api.get<{ tokens: McpToken[] }>('/mcp/tokens', token, signal)
  },
  /** `POST /mcp/tokens` (auth required). The plaintext `token` in the response is shown once only. */
  create(name: string, expiresInDays: McpExpiryDays, token: string) {
    return api.post<McpToken & { token: string }>('/mcp/tokens', { name, expiresInDays }, token)
  },
  /** `DELETE /mcp/tokens/:id` (auth required): revokes at once. */
  revoke(id: string, token: string) {
    return api.delete<{ ok: true }>(`/mcp/tokens/${id}`, token)
  },
}
