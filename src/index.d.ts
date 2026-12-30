export type TaskKind = 'task' | 'summary' | 'milestone'
export type DependencyType = 'FS'
export type TimelineUnit = 'day' | 'week' | 'month'

export interface GanttProject {
  id: string
  name?: string
  timeZone?: string
  locale?: string
  [key: string]: unknown
}

export interface GanttTask {
  id: string
  kind: TaskKind
  name: string
  parentId?: string
  start?: number
  end?: number
  progress?: number
  custom?: Record<string, unknown>
  [key: string]: unknown
}

export interface GanttDependency {
  id: string
  predecessorId: string
  successorId: string
  type: DependencyType
  lag?: number
  [key: string]: unknown
}

export interface GanttDocument {
  schemaVersion: 1
  project: GanttProject
  tasks: GanttTask[]
  dependencies: GanttDependency[]
}

export interface Diagnostic {
  code: string
  message: string
  severity: 'error' | 'warning'
  taskIds?: string[]
  dependencyIds?: string[]
}

export type GanttCommand =
  | { type: 'task.create'; task: GanttTask }
  | { type: 'task.update'; taskId: string; patch: Partial<Omit<GanttTask, 'id'>> & { id?: string } }
  | { type: 'task.delete'; taskId: string; cascade?: boolean }
  | { type: 'dependency.create'; dependency: GanttDependency }
  | { type: 'dependency.delete'; dependencyId: string }

export interface DispatchResult {
  accepted: boolean
  diagnostics: Diagnostic[]
  state: GanttState
}

export interface GanttState {
  document: GanttDocument
  revision: number
}

export interface GanttStore {
  getSnapshot(): GanttState
  subscribe(listener: (state: GanttState) => void): () => void
  preview(command: GanttCommand): DispatchResult
  dispatch(command: GanttCommand): DispatchResult
  undo(): boolean
  redo(): boolean
}

export interface TimelineScaleOptions {
  unit?: TimelineUnit
  step?: number
  pixelsPerStep?: number
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  locale?: string
  timeZone?: string
}

export interface TimelineScale {
  unit: TimelineUnit
  step: number
  pixelsPerStep: number
  weekStartsOn: number
  locale: string
  timeZone: string
  startOf(epoch: number): number
  add(epoch: number, amount?: number): number
  durationAt(epoch: number): number
  snap(epoch: number): number
  format(epoch: number): string
}

export interface TimelineTick {
  time: number
  label: string
  x: number
}

export interface TimeRange {
  start: number
  end: number
}

export interface VisibleTaskRow {
  task: GanttTask
  depth: number
}

export interface GanttViewport {
  top?: number
  left?: number
  width?: number
  height?: number
}

export interface GanttLayoutOptions {
  scale?: TimelineScale
  range?: TimeRange
  rowHeight?: number
  overscanRows?: number
  viewport?: GanttViewport
  expanded?: Set<string>
}

export interface GanttRowLayout {
  taskId: string
  index: number
  top: number
  height: number
  depth: number
}

export interface GanttBarLayout {
  taskId: string
  x: number
  width: number
  y: number
  height: number
  kind: TaskKind
  progress: number
  rolledUp?: boolean
}

export interface DependencyPoint {
  x: number
  y: number
}

export interface GanttDependencyPath {
  dependencyId: string
  predecessorId: string
  successorId: string
  type: DependencyType
  points: DependencyPoint[]
  d: string
}

export interface GanttLayout {
  rows: GanttRowLayout[]
  bars: GanttBarLayout[]
  dependencyPaths: GanttDependencyPath[]
  ticks: TimelineTick[]
  visibleTimeRange: TimeRange
  totalWidth: number
  totalHeight: number
}

export function isTaskId(value: unknown): value is string
export function validateDocument(document: unknown): Diagnostic[]
export function normalizeDocument(document: GanttDocument): GanttDocument
export function createGanttStore(document: GanttDocument): GanttStore

export function createTimelineScale(options?: TimelineScaleOptions): TimelineScale
export function distanceInPixels(start: number, end: number, scale: TimelineScale): number
export function timeAtPixels(start: number, pixels: number, scale: TimelineScale): number
export function generateTimelineTicks(
  start: number,
  end: number,
  scale: TimelineScale,
  origin?: number,
): TimelineTick[]

export function flattenVisibleTasks(tasks: GanttTask[], expanded?: Set<string>): VisibleTaskRow[]
export function datedTaskRange(document: GanttDocument): TimeRange
export function layoutGantt(document: GanttDocument, options?: GanttLayoutOptions): GanttLayout
