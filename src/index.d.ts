export type TaskKind = 'task' | 'summary' | 'milestone'
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF'
export type ConstraintType = 'ASAP' | 'ALAP' | 'SNET' | 'SNLT' | 'FNET' | 'FNLT' | 'MSO' | 'MFO'
export type LagUnit = 'ms' | 'workingDays'
export type TimelineUnit = 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'

export interface GanttProject {
  id: string
  name?: string
  timeZone?: string
  locale?: string
  calendarId?: string
  [key: string]: unknown
}

export interface GanttBaseline {
  id: string
  label?: string
  start: number
  end: number
  capturedAt?: number
}

export interface CalendarException {
  start: string | number
  end?: string | number
  isWorking: boolean
  label?: string
}

export interface GanttCalendarDefinition {
  id: string
  name?: string
  workingDays?: number[]
  holidays?: Array<string | number>
  exceptions?: CalendarException[]
  timeZone?: string
}

export interface GanttResource {
  id: string
  name: string
  calendarId?: string
  maxUnits?: number
  costPerDay?: number
  [key: string]: unknown
}

export interface GanttAssignment {
  id: string
  taskId: string
  resourceId: string
  units: number
  [key: string]: unknown
}

export interface TaskSegment {
  start: number
  end: number
  label?: string
}

export interface GanttTask {
  id: string
  kind: TaskKind
  name: string
  parentId?: string
  start?: number
  end?: number
  progress?: number
  constraintType?: ConstraintType
  constraintDate?: number
  manuallyScheduled?: boolean
  deadline?: number
  baselineStart?: number
  baselineEnd?: number
  baselines?: GanttBaseline[]
  segments?: TaskSegment[]
  calendarId?: string
  custom?: Record<string, unknown>
  [key: string]: unknown
}

export interface GanttDependency {
  id: string
  predecessorId: string
  successorId: string
  type: DependencyType
  lag?: number
  lagUnit?: LagUnit
  [key: string]: unknown
}

export interface GanttDocument {
  schemaVersion: 1
  project: GanttProject
  tasks: GanttTask[]
  dependencies: GanttDependency[]
  calendars?: GanttCalendarDefinition[]
  resources?: GanttResource[]
  assignments?: GanttAssignment[]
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
  | {
      type: 'task.move'
      taskId: string
      parentId?: string | null
      beforeTaskId?: string | null
      afterTaskId?: string | null
    }
  | { type: 'task.delete'; taskId: string; cascade?: boolean }
  | { type: 'dependency.create'; dependency: GanttDependency }
  | { type: 'dependency.delete'; dependencyId: string }
  | { type: 'resource.create'; resource: GanttResource }
  | { type: 'resource.update'; resourceId: string; patch: Partial<Omit<GanttResource, 'id'>> & { id?: string } }
  | { type: 'resource.delete'; resourceId: string }
  | { type: 'assignment.create'; assignment: GanttAssignment }
  | { type: 'assignment.update'; assignmentId: string; patch: Partial<Omit<GanttAssignment, 'id'>> & { id?: string } }
  | { type: 'assignment.delete'; assignmentId: string }
  | { type: 'batch'; commands: GanttCommand[] }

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
  canUndo(): boolean
  canRedo(): boolean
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

export interface TimelineHeaderCell {
  time: number
  label: string
  x: number
  width: number
}

export interface TimelineHeaderTiers {
  top: TimelineHeaderCell[]
  bottom: TimelineHeaderCell[]
}

export interface GanttMarkerInput {
  id: string
  time: number
  label?: string
  kind?: string
}

export interface GanttMarkerLayout {
  id: string
  time: number
  x: number
  label?: string
  kind?: string
}

export interface GanttBarSegmentLayout {
  x: number
  width: number
  label?: string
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
  criticalTaskIds?: Set<string> | string[]
  criticalDependencyIds?: Set<string> | string[]
  markers?: GanttMarkerInput[]
}

export interface GanttRowLayout {
  taskId: string
  index: number
  top: number
  height: number
  depth: number
}

export interface GanttBarBaseline {
  x: number
  width: number
}

export interface GanttNamedBarBaseline extends GanttBarBaseline {
  id: string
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
  isCritical?: boolean
  baseline?: GanttBarBaseline
  baselines?: GanttNamedBarBaseline[]
  segments?: GanttBarSegmentLayout[]
  deadlineX?: number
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
  isCritical?: boolean
}

export interface WorkingCalendarOptions {
  workingDays?: number[]
  holidays?: Array<string | number>
  exceptions?: CalendarException[]
  timeZone?: string
}

export interface WorkingCalendar {
  timeZone: string
  workingDays: number[]
  holidays: string[]
  isWorkingDay(epoch: number): boolean
  nextWorkingDay(epoch: number): number
  previousWorkingDay(epoch: number): number
  addWorkingDays(epoch: number, days: number): number
  diffWorkingDays(start: number, end: number): number
}

export interface ScheduleOptions {
  calendar?: WorkingCalendar
  calendars?: Map<string, WorkingCalendar> | Record<string, WorkingCalendar>
  baselineId?: string
  projectStart?: number
  constraintEnd?: number
  defaultDurationMs?: number
  floatTolerance?: number
}

export interface CaptureBaselineOptions {
  id?: string
  label?: string
  replaceId?: string
  setPrimary?: boolean
  capturedAt?: number
}

export interface ResourceLoadDay {
  time: number
  date: string
  assignedUnits: number
  capacity: number
  isWorkingDay: boolean
  isOverallocated: boolean
  taskIds: string[]
}

export interface ResourceLoadEntry {
  resourceId: string
  name: string
  maxUnits: number
  peakUnits: number
  overallocatedDays: number
  days: ResourceLoadDay[]
}

export interface ResourceLoadOptions {
  range?: TimeRange
  calendar?: WorkingCalendar
  calendars?: Map<string, WorkingCalendar> | Record<string, WorkingCalendar>
}

export interface ResourceLoadResult {
  range: TimeRange
  resources: Record<string, ResourceLoadEntry>
}

export interface ScheduleChange {
  taskId: string
  fromStart?: number
  fromEnd?: number
  toStart: number
  toEnd: number
}

export interface TaskScheduleMetrics {
  earlyStart: number
  earlyFinish: number
  lateStart: number
  lateFinish: number
  totalFloat: number
  freeFloat: number
  duration: number
  isCritical: boolean
  constraintViolated?: boolean
  startVariance?: number
  endVariance?: number
  deadlineVariance?: number
  deadlineMissed?: boolean
}

export interface ScheduleSummary {
  totalTasks: number
  taskCount: number
  summaryCount: number
  milestoneCount: number
  dependencyCount: number
  overallProgress: number
  criticalCount: number
  criticalRatio: number
  slippedCount: number
  deadlineMissedCount: number
  constraintConflictCount: number
}

export interface ScheduleResult {
  document: GanttDocument
  changes: ScheduleChange[]
  criticalPath: string[]
  criticalDependencyIds: string[]
  metrics: Record<string, TaskScheduleMetrics>
  projectStart: number
  projectEnd: number
  diagnostics: Diagnostic[]
}

export interface GanttLayout {
  rows: GanttRowLayout[]
  bars: GanttBarLayout[]
  dependencyPaths: GanttDependencyPath[]
  ticks: TimelineTick[]
  markers: GanttMarkerLayout[]
  visibleTimeRange: TimeRange
  totalWidth: number
  totalHeight: number
}

export function isTaskId(value: unknown): value is string
export function validateDocument(document: unknown): Diagnostic[]
export function normalizeDocument(document: GanttDocument): GanttDocument
export function captureBaseline(document: GanttDocument, options?: CaptureBaselineOptions): GanttDocument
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
export function generateHeaderTiers(
  start: number,
  end: number,
  scale: TimelineScale,
  origin?: number,
): TimelineHeaderTiers

export function flattenVisibleTasks(tasks: GanttTask[], expanded?: Set<string>): VisibleTaskRow[]
export function filterTasks(tasks: GanttTask[], predicate: (task: GanttTask) => boolean): GanttTask[]
export function computeWbsCodes(tasks: GanttTask[]): Record<string, string>
export function datedTaskRange(document: GanttDocument): TimeRange
export function layoutGantt(document: GanttDocument, options?: GanttLayoutOptions): GanttLayout

export function createWorkingCalendar(options?: WorkingCalendarOptions): WorkingCalendar
export function scheduleDocument(document: GanttDocument, options?: ScheduleOptions): ScheduleResult
export function summarizeSchedule(document: GanttDocument, scheduleResult: ScheduleResult): ScheduleSummary
export function computeResourceLoad(document: GanttDocument, options?: ResourceLoadOptions): ResourceLoadResult
