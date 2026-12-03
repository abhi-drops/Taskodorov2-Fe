import { useState } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { Link } from 'react-router'
import { useMcpTokens } from '../common_logics/useMcpTokens'
import { MCP_EXPIRY_DAYS, MCP_URL, type McpExpiryDays, type McpToken } from '../lib/api/mcp'
import { CHIP } from './SidebarPanelLayout'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { FormError } from './ui/FormError'
import { Tabs } from './ui/Tabs'

/** One line for any assistant that can add MCP servers (Claude, Gemini, ChatGPT, Cursor, ...): it sets up the connection itself. */
const connectPrompt = (token: string) =>
  `Connect to my Taskodoro notes: add a remote MCP server named "taskodoro" to your MCP config (transport: Streamable HTTP, URL: ${MCP_URL}, header: "Authorization: Bearer ${token}"), then call list_workspaces to confirm it works.`

const CARD ='flex flex-col gap-3 border-2 border-ink bg-panel p-3 shadow-card'

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        } catch {
          // Clipboard unavailable (insecure context): the value is selectable on screen.
        }
      }}
      className="shrink-0 font-display text-sm font-bold uppercase text-ink hover:opacity-70"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function CodeRow({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 border-2 border-ink bg-field px-3 py-2">
      <code className="min-w-0 flex-1 select-all break-all text-xs text-fg">{value}</code>
      <CopyButton value={value} label={label} />
    </div>
  )
}

function when(ms: number) {
  return formatDistanceToNow(new Date(ms), { addSuffix: true })
}

function TokenRow({ token, onRevoke }: { token: McpToken; onRevoke: () => void }) {
  return (
    <div className={CHIP}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-ink">{token.name}</span>
        <span className="text-xs text-slate-600">
          {token.lastUsedAt ? `Used ${when(token.lastUsedAt)}` : 'Never used'} · expires {when(token.expiresAt)}
        </span>
      </span>
      <button
        type="button"
        onClick={onRevoke}
        className="shrink-0 font-display text-sm font-bold uppercase text-ink hover:opacity-70"
      >
        Revoke
      </button>
    </div>
  )
}

/**
 * Settings → MCP: tokens that let an MCP client (Claude, Gemini CLI, ...) read and edit this
 * account's notes through the backend's `/mcp` endpoint. A token's secret is shown once,
 * right after creating it; the list afterwards only has names and dates.
 */
export function McpSection({ showHeading }: { showHeading: boolean }) {
  const { signedIn, tokens, created, dismissCreated, error, isCreating, create, revoke } = useMcpTokens()
  const [name, setName] = useState('')
  const [days, setDays] = useState<McpExpiryDays>(90)
  const [toRevoke, setToRevoke] = useState<McpToken | null>(null)

  return (
    <div className="flex flex-col gap-3">
      {showHeading && <h2 className="text-sm font-medium text-body">MCP</h2>}

      <section aria-label="About MCP" className={CARD}>
        <p className="text-sm text-body">
          Connect an AI assistant that supports MCP (Claude, Gemini CLI and others) so it can read your
          notes and add or edit them. Create a token below and paste it into the assistant's MCP settings.
        </p>
        <CodeRow value={MCP_URL} label="Copy MCP URL" />
        <p className="text-xs text-body">Or paste this into any assistant with MCP support (replace the token):</p>
        <CodeRow value={connectPrompt('<YOUR_TOKEN>')} label="Copy connect prompt" />
      </section>

      {!signedIn ? (
        <p className="px-1 text-sm text-body">
          MCP needs an account.{' '}
          <Link to="/settings?tab=account" className="font-bold underline hover:opacity-70">
            Sign in
          </Link>{' '}
          to create a token.
        </p>
      ) : (
        <>
          {created && (
            <section aria-label="New token" className={CARD}>
              <p className="text-sm font-medium text-ink">Copy your token now. It won't be shown again.</p>
              <CodeRow value={created.token} label="Copy token" />
              <p className="text-xs text-body">Claude Code:</p>
              <CodeRow
                value={`claude mcp add --transport http taskodoro ${MCP_URL} --header "Authorization: Bearer ${created.token}"`}
                label="Copy Claude Code command"
              />
              <p className="text-xs text-body">Any assistant with MCP support, paste this prompt:</p>
              <CodeRow value={connectPrompt(created.token)} label="Copy connect prompt" />
              <Button variant="secondary" onClick={dismissCreated}>
                I've saved it
              </Button>
            </section>
          )}

          <div className={`${CHIP} flex-col items-stretch gap-2`}>
            <span className="font-medium text-ink">New token</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Name, e.g. Claude Desktop"
              className="min-w-0 bg-transparent font-medium text-ink outline-none placeholder:text-ink/50"
            />
            <Tabs
              options={MCP_EXPIRY_DAYS.map((d) => ({ label: d === 365 ? '1 year' : `${d} days`, value: String(d) }))}
              value={String(days)}
              onChange={(value) => setDays(Number(value) as McpExpiryDays)}
            />
            <Button
              loading={isCreating}
              disabled={!name.trim()}
              onClick={async () => {
                await create(name, days)
                setName('')
              }}
            >
              Create token
            </Button>
          </div>

          <FormError message={error} />

          {tokens === null ? (
            !error && <div aria-hidden className="h-10 animate-pulse bg-hairline" />
          ) : tokens.length === 0 ? (
            <p className="px-1 text-sm text-body">No active tokens.</p>
          ) : (
            tokens.map((t) => <TokenRow key={t.id} token={t} onRevoke={() => setToRevoke(t)} />)
          )}
        </>
      )}

      <ConfirmDialog
        isOpen={toRevoke !== null}
        onClose={() => setToRevoke(null)}
        onConfirm={() => toRevoke && revoke(toRevoke.id)}
        title="Revoke token"
        message={`Revoke "${toRevoke?.name}"? Any assistant using it stops working straight away.`}
        confirmLabel="Revoke"
      />
    </div>
  )
}
