import type { DependencyType, GanttBarLayout, GanttDependencyPath, GanttTask } from './index.js'

export interface GanttClassMap {
  root: string
  topbar: string
  brand: string
  toolbar: string
  toolbarGroup: string
  toolbarDivider: string
  toolbarBtn: string
  toolbarBtnActive: string
  toolbarBtnPrimary: string
  toolbarBtnDisabled: string
  toolbarSegmented: string
  toolbarMenu: string
  toolbarMenuItem: string
  statusStrip: string
  stats: string
  stripActions: string
  backdrop: string
  backdropOpen: string
  shell: string
  tree: string
  treeDrawerOpen: string
  treeHeader: string
  treeBody: string
  row: string
  rowSummary: string
  rowSelected: string
  rowFocused: string
  rowCritical: string
  rowToggle: string
  rowToggleSpacer: string
  dot: string
  dotTask: string
  dotSummary: string
  dotMilestone: string
  dotCritical: string
  cellWbs: string
  cellName: string
  cellMeta: string
  timeline: string
  timelineHeader: string
  timelineHeaderInner: string
  headerTier: string
  headerTierTop: string
  headerTierBottom: string
  tick: string
  tickDay: string
  tickMonth: string
  tickWeekend: string
  timelineScroll: string
  canvas: string
  gridLine: string
  weekendBand: string
  rowBand: string
  rowBandSelected: string
  marker: string
  markerLabel: string
  bar: string
  barTask: string
  barSummary: string
  barMilestone: string
  barCritical: string
  barSelected: string
  barDragging: string
  barSegmented: string
  barViolated: string
  barProgress: string
  barLabel: string
  barLabelOutside: string
  barSegment: string
  barHandle: string
  barHandleStart: string
  barHandleEnd: string
  barLinkHandle: string
  milestoneLabel: string
  baseline: string
  baselineMilestone: string
  deadline: string
  deadlineMissed: string
  constraintPill: string
  constraintViolated: string
  barConstraint: string
  barConstraintViolated: string
  depSvg: string
  depPath: string
  depPathCritical: string
  depPathFS: string
  depPathSS: string
  depPathFF: string
  depPathSF: string
  depGhost: string
  depGhostInvalid: string
  inspector: string
  inspectorDrawerOpen: string
  inspectorBody: string
  card: string
  cardTitle: string
  badge: string
  badgeCritical: string
  badgeSlack: string
  badgeWarning: string
  badgeConstraint: string
  badgeManual: string
  filterBtn: string
  filterBtnActive: string
  filterPopover: string
  filterPopoverOpen: string
  filterBar: string
  filterBarShow: string
  filterRule: string
  filterGroup: string
  btn: string
  btnPrimary: string
  btnDanger: string
  btnToggle: string
  btnActive: string
  modalBackdrop: string
  modalBackdropOpen: string
  modal: string
  toast: string
  toastShow: string
  [key: string]: string
}

export interface RowClassState {
  isSelected?: boolean
  isFocused?: boolean
  isCritical?: boolean
}

export interface BarClassState {
  isSelected?: boolean
  isDragging?: boolean
  isCritical?: boolean
  isViolated?: boolean
}

export const GANTT_CLASSES: Readonly<GanttClassMap>

export function cx(...parts: Array<string | false | null | undefined | Array<string | false | null | undefined>>): string
export function createGanttClasses(overrides?: Partial<GanttClassMap>): GanttClassMap
export function getRowClassName(task: Pick<GanttTask, 'kind'>, state?: RowClassState, classes?: Partial<GanttClassMap>): string
export function getBarClassName(bar: Pick<GanttBarLayout, 'kind' | 'isCritical' | 'segments'>, state?: BarClassState, classes?: Partial<GanttClassMap>): string
export function getDependencyClassName(dep: Pick<GanttDependencyPath, 'isCritical'> & { type?: DependencyType }, classes?: Partial<GanttClassMap>): string
export function getDeadlineClassName(missed?: boolean, classes?: Partial<GanttClassMap>): string
export function getConstraintClassName(violated?: boolean, classes?: Partial<GanttClassMap>): string
export function getFilterButtonClassName(active?: boolean, classes?: Partial<GanttClassMap>): string
export function getToolbarButtonClassName(
  state?: { active?: boolean; primary?: boolean; disabled?: boolean },
  classes?: Partial<GanttClassMap>,
): string
