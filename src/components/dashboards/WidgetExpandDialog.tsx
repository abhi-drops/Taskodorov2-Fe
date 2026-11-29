import { Modal } from '../ui/Modal'
import { DIALOG_OVERLAY, DIALOG_SHADOW } from '../ui/dialogStyles'
import { TableWidget } from './simpleWidgets'
import { WIDGET_REGISTRY } from './widgetRegistry'
import { usePlatform } from '../../lib/platform/usePlatform'
import type { DashboardWidget } from '../../types/dashboard'
import type { QueryResult } from '../../lib/dashboards/query'

/** One widget shown big, with its numbers underneath. Render it only while open. */
export function WidgetExpandDialog({ widget, result, onClose }: { widget: DashboardWidget; result: QueryResult; onClose: () => void }) {
  const { isMobile } = usePlatform()
  const Body = WIDGET_REGISTRY[widget.type].component
  const showTable = !['table', 'list'].includes(widget.type)
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={widget.title || WIDGET_REGISTRY[widget.type].label}
      variant={isMobile ? 'full-page' : 'center'}
      size={isMobile ? 'default' : 'large'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      <div className="flex flex-col gap-5 p-1 text-left">
        <div className="flex h-[min(55vh,32rem)] flex-col border-2 border-line bg-paper p-4 shadow-card">
          <Body widget={widget} result={result} />
        </div>
        {showTable && (
          <div className="max-h-72 overflow-auto border border-edge bg-paper p-3">
            <TableWidget widget={widget} result={result} />
          </div>
        )}
      </div>
    </Modal>
  )
}
