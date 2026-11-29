import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AppShell } from './AppShell'
import { AppsDesktopLayout } from './AppsSidebar'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'
import { Icon } from './ui/Icon'
import { usePlatform } from '../lib/platform/usePlatform'
import searchIcon from '../assets/search.png'

/**
 * Shared chrome for the Dashboards pages, the same shape as `TemplatesShell`: on desktop
 * the workspace switcher (dashboards are workspace-scoped) and search sit in `AppShell`'s
 * header slots; mobile is a plain full page. The toolbar is `TemplatesToolbar`.
 */
export function DashboardsShell({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  const { isMobile } = usePlatform()

  if (isMobile) {
    return (
      <AppShell>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5">{children}</div>
      </AppShell>
    )
  }

  return (
    <AppShell
      headerStart={<WorkspaceSwitcher />}
      headerEnd={
        <Link to="/search" viewTransition aria-label="Search" className="group">
          <Icon src={searchIcon} alt="" size={20} className="theme-invert transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110 group-active:scale-95 motion-reduce:transition-none" />
        </Link>
      }
    >
      <AppsDesktopLayout activeApp="dashboards" wide={wide}>
        <div className="flex flex-col gap-4">{children}</div>
      </AppsDesktopLayout>
    </AppShell>
  )
}

/** `SidePanel`/`SidebarToggle` key for the dashboard editor's widget sidebar (desktop). */
export const DASHBOARD_EDITOR_PANEL_KEY = 'dashboard-editor'
