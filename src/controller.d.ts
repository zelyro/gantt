import type {
  DependencyType,
  Diagnostic,
  DispatchResult,
  GanttCommand,
  GanttState,
  GanttStore,
  GanttTask,
  TimelineScale,
  WorkingCalendar,
} from './index.js'

export type GestureMode = 'move' | 'resize-start' | 'resize-end' | 'link'

export interface ActiveGesture {
  mode: GestureMode
  taskId: string
  startX: number
  startY: number
  currentX: number
  currentY: number
  deltaX: number
  linkType?: DependencyType
  targetTaskId?: string | null
}

export interface ControllerState {
  activeGesture: ActiveGesture | null
  previewState: GanttState | null
  previewCommand: GanttCommand | null
  previewAccepted: boolean
  previewDiagnostics: Diagnostic[]
  selectedTaskId: string | null
  focusedTaskId: string | null
}

export interface StartGestureInput {
  mode: GestureMode
  taskId: string
  clientX: number
  clientY?: number
  linkType?: DependencyType
}

export interface UpdateGestureInput {
  clientX: number
  clientY?: number
  targetTaskId?: string | null
}

export interface KeyLikeEvent {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}

export interface KeyHandleResult {
  handled: boolean
  action?: string
  taskId?: string
  accepted?: boolean
}

export interface GanttControllerOptions {
  scale?: TimelineScale
  getScale?: () => TimelineScale
  calendar?: WorkingCalendar | null
  getCalendar?: () => WorkingCalendar | null
  expanded?: Set<string>
  getExpanded?: () => Set<string> | undefined
  minDurationMs?: number
  snapToWorkingDay?: boolean
  allowDelete?: boolean
  initialSelectedTaskId?: string | null
  initialFocusedTaskId?: string | null
  onToggleExpand?: (taskId: string, expanded: boolean) => void
  onCommit?: (result: DispatchResult, gesture: ActiveGesture | null, command: GanttCommand) => void
  makeLinkId?: (predecessorId: string, successorId: string, type: DependencyType) => string
}

export interface GanttController {
  getState(): ControllerState
  subscribe(listener: (state: ControllerState) => void): () => void
  selectTask(taskId: string | null): void
  focusTask(taskId: string | null): void
  startGesture(input: StartGestureInput): boolean
  updateGesture(input: UpdateGestureInput): ControllerState
  commitGesture(): DispatchResult | null
  cancelGesture(): boolean
  handleKeyDown(event: KeyLikeEvent): KeyHandleResult
}

export interface RowAriaMeta {
  index?: number
  depth?: number
  isExpanded?: boolean
  isSelected?: boolean
  totalRows?: number
}

export interface BarAriaMeta {
  isSelected?: boolean
  isCritical?: boolean
  startLabel?: string
  endLabel?: string
}

export function createGanttController(store: GanttStore, options?: GanttControllerOptions): GanttController
export function getRowAriaProps(task: GanttTask, meta?: RowAriaMeta): Record<string, string | number | boolean>
export function getBarAriaProps(task: GanttTask, meta?: BarAriaMeta): Record<string, string | number | boolean>
