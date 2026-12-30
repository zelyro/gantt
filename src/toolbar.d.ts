import type {
  Diagnostic,
  GanttDocument,
  GanttStore,
  ScheduleOptions,
  ScheduleResult,
  TimelineUnit,
  WorkingCalendar,
} from './index.js'

export type ToolbarGroup = 'edit' | 'wbs' | 'view' | 'schedule' | 'data'

export interface ToolbarItem {
  id: string
  group: ToolbarGroup
  label: string
  shortcut?: string
  toggle?: boolean
  primary?: boolean
  danger?: boolean
}

export interface ToolbarViewState {
  selectedTaskId?: string | null
  zoom?: TimelineUnit
  zoomLevels?: TimelineUnit[]
  showCritical?: boolean
  skipWeekends?: boolean
  showBaseline?: boolean
  filterActive?: boolean
  overrides?: Record<string, Partial<ToolbarItem>>
}

export interface ToolbarState {
  items: ToolbarItem[]
  disabled: Record<string, boolean>
  active: Record<string, boolean>
  canZoomIn: boolean
  canZoomOut: boolean
  selectedTaskId: string | null
}

export interface ToolbarActionContext {
  store: GanttStore
  selectedTaskId?: string | null
  calendar?: WorkingCalendar
  zoomLevels?: TimelineUnit[]
  currentZoom?: TimelineUnit
  onExpandParent?: (parentId: string) => void
  scheduleDocument?: (doc: GanttDocument, options?: ScheduleOptions) => ScheduleResult
  captureBaseline?: (doc: GanttDocument) => GanttDocument
}

export interface ToolbarActionResult {
  handled: boolean
  accepted: boolean
  changed?: number
  zoom?: TimelineUnit
  expanded?: Set<string>
  diagnostics?: Diagnostic[]
}

export const TOOLBAR_ZOOM_ORDER: readonly TimelineUnit[]
export const DEFAULT_TOOLBAR_ITEMS: ToolbarItem[]

export function createDefaultToolbarItems(overrides?: Record<string, Partial<ToolbarItem>>): ToolbarItem[]
export function getToolbarState(store: GanttStore, viewState?: ToolbarViewState): ToolbarState
export function getToolbarItemAriaProps(item: ToolbarItem, state?: Partial<ToolbarState>): Record<string, string | boolean>
export function executeToolbarAction(actionId: string, context: ToolbarActionContext): ToolbarActionResult
