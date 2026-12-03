import type { ReactNode } from 'react'
import { SidebarPanelLayout, type SidebarItem } from './SidebarPanelLayout'
import { TAB_ICONS } from './powerToolsTabIcons'

export type PowerToolsTab = 'groups' | 'appearance' | 'ai' | 'mcp' | 'account' | 'about'

const TABS: SidebarItem[] = [
  { id: 'groups', label: 'Groups', to: '/settings?tab=groups', icon: TAB_ICONS.groups },
  { id: 'appearance', label: 'Appearance', to: '/settings?tab=appearance', icon: TAB_ICONS.appearance },
  { id: 'ai', label: 'Gin AI', to: '/settings?tab=ai', icon: TAB_ICONS.ai },
  { id: 'mcp', label: 'MCP', to: '/settings?tab=mcp', icon: TAB_ICONS.mcp },
  { id: 'account', label: 'Account & Sync', to: '/settings?tab=account', icon: TAB_ICONS.account },
  { id: 'about', label: 'About', to: '/settings?tab=about', icon: TAB_ICONS.about },
]

/**
 * Desktop 2-panel shell for Settings (formerly "Power Tools" — internal names kept) —
 * rendered by both `PowerToolsPage` (`/settings`) and `GroupSettingsPage`
 * (`/settings/groups/:id`, always with `activeTab="groups"`) so it reads as one
 * app-like screen even though a group's settings is a real route/page underneath, not
 * client-only state. Tab links carry `?tab=` so they stay reachable directly from a
 * group's settings page too. See `docs/feat-power-tools.md`.
 */
export function PowerToolsDesktopLayout({ activeTab, children }: { activeTab: PowerToolsTab; children: ReactNode }) {
  return (
    <SidebarPanelLayout items={TABS} activeId={activeTab} className="max-w-6xl">
      {children}
    </SidebarPanelLayout>
  )
}
