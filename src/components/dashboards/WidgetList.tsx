import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { MenuIcon, PlusIcon } from '../ui/icons'
import { CHIP } from '../SidebarPanelLayout'
import { WIDGET_REGISTRY } from './widgetRegistry'
import { readingOrder } from '../../lib/dashboards/layout'
import { WIDGET_TYPES, type DashboardWidget, type WidgetType } from '../../types/dashboard'

function Row({ widget, invalid, onOpen }: { widget: DashboardWidget; invalid: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`${CHIP.replace('bg-white', invalid ? 'bg-sticky-coral' : 'bg-white')} gap-2 px-2 py-2 ${isDragging ? 'relative z-10 opacity-80' : ''}`}
    >
      {/* A drag handle, not the whole row, so dragging never fights scrolling on touch. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${widget.title || WIDGET_REGISTRY[widget.type].label}`}
        className="shrink-0 cursor-grab touch-none p-1 text-ink active:cursor-grabbing"
      >
        <AnimatedIcon icon={MenuIcon} size={16} still />
      </button>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-sm font-medium text-ink">{widget.title || 'Untitled'}</span>
        <span className="truncate text-xs text-slate-600">
          {WIDGET_REGISTRY[widget.type].label} · {widget.layout.w}×{widget.layout.h}
        </span>
      </button>
    </li>
  )
}

/**
 * The editor's widget list in reading order. Drag a handle (or focus it and use the arrow
 * keys, then space) to reorder; the grid re-flows in the new order.
 */
export function WidgetList({
  widgets,
  invalidIds,
  onOpen,
  onMove,
}: {
  widgets: DashboardWidget[]
  invalidIds: Set<string>
  onOpen: (id: string) => void
  onMove: (id: string, toIndex: number) => void
}) {
  const ordered = readingOrder(widgets)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    onMove(String(active.id), ordered.findIndex((w) => w.id === over.id))
  }

  if (ordered.length === 0) return <p className="text-sm text-muted">No widgets yet. Add one below.</p>

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={ordered.map((w) => w.id)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col gap-2">
          {ordered.map((widget) => (
            <Row key={widget.id} widget={widget} invalid={invalidIds.has(widget.id)} onOpen={() => onOpen(widget.id)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

/** "Add widget": one chip per type. */
export function WidgetTypePicker({ onPick }: { onPick: (type: WidgetType) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {WIDGET_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onPick(type)}
          className={`${CHIP} flex-col !items-start gap-0 px-3 py-2 text-left hover:bg-sticky-yellow`}
        >
          <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
            <AnimatedIcon icon={PlusIcon} size={14} />
            {WIDGET_REGISTRY[type].label}
          </span>
          <span className="text-xs text-slate-600">{WIDGET_REGISTRY[type].description}</span>
        </button>
      ))}
    </div>
  )
}
