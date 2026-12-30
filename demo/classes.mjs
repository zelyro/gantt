const GANTT_CLASSES = Object.freeze({
  root: 'zg-root',
  topbar: 'zg-topbar',
  brand: 'zg-brand',
  toolbar: 'zg-toolbar',
  toolbarGroup: 'zg-toolbar-group',
  toolbarDivider: 'zg-toolbar-divider',
  toolbarBtn: 'zg-toolbar-btn',
  toolbarBtnActive: 'zg-toolbar-btn--active',
  toolbarBtnPrimary: 'zg-toolbar-btn--primary',
  toolbarBtnDisabled: 'zg-toolbar-btn--disabled',
  toolbarSegmented: 'zg-toolbar-seg',
  toolbarMenu: 'zg-toolbar-menu',
  toolbarMenuItem: 'zg-toolbar-menu-item',
  statusStrip: 'zg-status-strip',
  stats: 'zg-stats',
  stripActions: 'zg-strip-actions',
  backdrop: 'zg-backdrop',
  backdropOpen: 'zg-backdrop--open',
  shell: 'zg-shell',

  // Task Tree / Table
  tree: 'zg-tree',
  treeDrawerOpen: 'zg-tree--open',
  treeHeader: 'zg-tree-header',
  treeBody: 'zg-tree-body',
  row: 'zg-row',
  rowSummary: 'zg-row--summary',
  rowSelected: 'zg-row--selected',
  rowFocused: 'zg-row--focused',
  rowCritical: 'zg-row--critical',
  rowToggle: 'zg-row-toggle',
  rowToggleSpacer: 'zg-row-toggle-spacer',
  dot: 'zg-dot',
  dotTask: 'zg-dot--task',
  dotSummary: 'zg-dot--summary',
  dotMilestone: 'zg-dot--milestone',
  dotCritical: 'zg-dot--critical',
  cellWbs: 'zg-cell-wbs',
  cellName: 'zg-cell-name',
  cellMeta: 'zg-cell-meta',

  // Timeline Grid & Header
  timeline: 'zg-timeline',
  timelineHeader: 'zg-timeline-header',
  timelineHeaderInner: 'zg-timeline-header-inner',
  headerTier: 'zg-header-tier',
  headerTierTop: 'zg-header-tier--top',
  headerTierBottom: 'zg-header-tier--bottom',
  tick: 'zg-tick',
  tickDay: 'zg-tick-day',
  tickMonth: 'zg-tick-month',
  tickWeekend: 'zg-tick--weekend',
  timelineScroll: 'zg-timeline-scroll',
  canvas: 'zg-canvas',
  gridLine: 'zg-grid-line',
  weekendBand: 'zg-weekend-band',
  rowBand: 'zg-row-band',
  rowBandSelected: 'zg-row-band--selected',
  marker: 'zg-marker',
  markerLabel: 'zg-marker-label',

  // Bars, Segments, Baselines, Deadlines, Constraints
  bar: 'zg-bar',
  barTask: 'zg-bar--task',
  barSummary: 'zg-bar--summary',
  barMilestone: 'zg-bar--milestone',
  barCritical: 'zg-bar--critical',
  barSelected: 'zg-bar--selected',
  barDragging: 'zg-bar--dragging',
  barSegmented: 'zg-bar--segmented',
  barViolated: 'zg-bar--violated',
  barProgress: 'zg-bar-progress',
  barLabel: 'zg-bar-label',
  barLabelOutside: 'zg-bar-label--outside',
  barSegment: 'zg-bar-segment',
  barHandle: 'zg-bar-handle',
  barHandleStart: 'zg-bar-handle--start',
  barHandleEnd: 'zg-bar-handle--end',
  barLinkHandle: 'zg-bar-link-handle',
  milestoneLabel: 'zg-milestone-label',
  baseline: 'zg-baseline',
  baselineMilestone: 'zg-baseline--milestone',
  deadline: 'zg-deadline',
  deadlineMissed: 'zg-deadline--missed',
  constraintPill: 'zg-constraint',
  constraintViolated: 'zg-constraint--violated',
  barConstraint: 'zg-bar-constraint',
  barConstraintViolated: 'zg-bar-constraint--violated',

  // Dependency SVG
  depSvg: 'zg-dep-svg',
  depPath: 'zg-dep-path',
  depPathCritical: 'zg-dep-path--critical',
  depPathFS: 'zg-dep-path--fs',
  depPathSS: 'zg-dep-path--ss',
  depPathFF: 'zg-dep-path--ff',
  depPathSF: 'zg-dep-path--sf',
  depGhost: 'zg-dep-ghost',
  depGhostInvalid: 'zg-dep-ghost--invalid',

  // Inspector & Cards
  inspector: 'zg-inspector',
  inspectorDrawerOpen: 'zg-inspector--open',
  inspectorBody: 'zg-inspector-body',
  card: 'zg-card',
  cardTitle: 'zg-card-title',
  badge: 'zg-badge',
  badgeCritical: 'zg-badge--critical',
  badgeSlack: 'zg-badge--slack',
  badgeWarning: 'zg-badge--warning',
  badgeConstraint: 'zg-badge--constraint',
  badgeManual: 'zg-badge--manual',

  // Column Filter Popover & Active Chip
  filterBtn: 'zg-filter-btn',
  filterBtnActive: 'zg-filter-btn--active',
  filterPopover: 'zg-filter-popover',
  filterPopoverOpen: 'zg-filter-popover--open',
  filterBar: 'zg-filter-bar',
  filterBarShow: 'zg-filter-bar--show',
  filterRule: 'zg-filter-rule',
  filterGroup: 'zg-filter-group',

  // Controls & Overlays
  btn: 'zg-btn',
  btnPrimary: 'zg-btn--primary',
  btnDanger: 'zg-btn--danger',
  btnToggle: 'zg-btn--toggle',
  btnActive: 'zg-btn--active',
  modalBackdrop: 'zg-modal-backdrop',
  modalBackdropOpen: 'zg-modal-backdrop--open',
  modal: 'zg-modal',
  toast: 'zg-toast',
  toastShow: 'zg-toast--show',
})

function cx(...parts) {
  const out = []
  for (const part of parts) {
    if (!part) continue
    if (Array.isArray(part)) {
      const nested = cx(...part)
      if (nested) out.push(nested)
    } else if (typeof part === 'string') {
      const trimmed = part.trim()
      if (trimmed) out.push(trimmed)
    }
  }
  return out.join(' ')
}

function createGanttClasses(overrides = {}) {
  return { ...GANTT_CLASSES, ...overrides }
}

function getRowClassName(task, state = {}, classes = GANTT_CLASSES) {
  return cx(
    classes.row,
    task?.kind === 'summary' && classes.rowSummary,
    state.isSelected && classes.rowSelected,
    state.isFocused && classes.rowFocused,
    state.isCritical && classes.rowCritical,
  )
}

function getBarClassName(bar, state = {}, classes = GANTT_CLASSES) {
  if (bar?.kind === 'milestone') {
    return cx(
      classes.barMilestone,
      (bar.isCritical || state.isCritical) && classes.barCritical,
      state.isSelected && classes.barSelected,
      state.isDragging && classes.barDragging,
      state.isViolated && classes.barViolated,
    )
  }
  return cx(
    classes.bar,
    bar?.kind === 'summary' ? classes.barSummary : classes.barTask,
    (bar?.isCritical || state.isCritical) && classes.barCritical,
    state.isSelected && classes.barSelected,
    state.isDragging && classes.barDragging,
    Array.isArray(bar?.segments) && bar.segments.length > 0 && classes.barSegmented,
    state.isViolated && classes.barViolated,
  )
}

function getDependencyClassName(dep, classes = GANTT_CLASSES) {
  const typeClass = dep?.type === 'SS'
    ? classes.depPathSS
    : dep?.type === 'FF'
      ? classes.depPathFF
      : dep?.type === 'SF'
        ? classes.depPathSF
        : classes.depPathFS
  return cx(
    classes.depPath,
    typeClass,
    dep?.isCritical && classes.depPathCritical,
  )
}

function getDeadlineClassName(missed = false, classes = GANTT_CLASSES) {
  return cx(classes.deadline, missed && classes.deadlineMissed)
}

function getConstraintClassName(violated = false, classes = GANTT_CLASSES) {
  return cx(classes.constraintPill, violated && classes.constraintViolated)
}

function getFilterButtonClassName(active = false, classes = GANTT_CLASSES) {
  return cx(classes.filterBtn, active && classes.filterBtnActive)
}

function getToolbarButtonClassName(state = {}, classes = GANTT_CLASSES) {
  return cx(
    classes.toolbarBtn,
    state.primary && classes.toolbarBtnPrimary,
    state.active && classes.toolbarBtnActive,
    state.disabled && classes.toolbarBtnDisabled,
  )
}

export {
  GANTT_CLASSES,
  cx,
  createGanttClasses,
  getRowClassName,
  getBarClassName,
  getDependencyClassName,
  getDeadlineClassName,
  getConstraintClassName,
  getFilterButtonClassName,
  getToolbarButtonClassName,
}
