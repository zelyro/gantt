import {
  createGanttStore,
  createTimelineScale,
  createWorkingCalendar,
  generateHeaderTiers,
  scheduleDocument,
  summarizeSchedule,
  computeResourceLoad,
  computeWbsCodes,
  filterTasks,
  layoutGantt,
  datedTaskRange,
  distanceInPixels,
  captureBaseline,
} from './gantt.mjs'
import {
  createGanttController,
  getRowAriaProps,
  getBarAriaProps,
} from './controller.mjs'
import {
  getOperatorsForType,
  operatorNeedsValue,
  operatorNeedsSecondValue,
  hasActiveFilter,
  filterTree,
  formatFilterSummary,
} from './filter.mjs'
import {
  GANTT_CLASSES,
  cx,
  getRowClassName,
  getBarClassName,
  getDependencyClassName,
  getDeadlineClassName,
  getConstraintClassName,
  getFilterButtonClassName,
} from './classes.mjs'
import {
  getToolbarState,
  executeToolbarAction,
} from './toolbar.mjs'
import {
  exportToCsv,
  parseCsvTasks,
  exportToMspXml,
  parseMspXml,
  migrateDocument,
} from './interop.mjs'

const DAY = 86_400_000
const ROW_H = 40
const d = (iso) => Date.parse(iso + 'T00:00:00Z')
const toIso = (epoch) => (Number.isFinite(epoch) ? new Date(epoch).toISOString().slice(0, 10) : '')
const fmtShort = (epoch) =>
  Number.isFinite(epoch)
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(epoch))
    : '—'
const fmtVar = (ms) => {
  if (!Number.isFinite(ms)) return '—'
  const days = Math.round(ms / DAY)
  return (days > 0 ? '+' : '') + days + 'd'
}
const varClass = (ms) => {
  if (!Number.isFinite(ms)) return 'var-on'
  const days = Math.round(ms / DAY)
  return days > 0 ? 'var-late' : days < 0 ? 'var-early' : 'var-on'
}
const fmtLag = (dep) => {
  if (!dep.lag) return ''
  const sign = dep.lag > 0 ? '+' : ''
  return dep.lagUnit === 'workingDays' ? sign + dep.lag + 'wd' : sign + Math.round(dep.lag / DAY) + 'd'
}
const esc = (s) =>
  String(s).replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]))

const SUN_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 3v2" /><path d="M12 19v2" /><path d="m5.6 5.6 1.4 1.4" /><path d="m17 17 1.4 1.4" /><path d="M3 12h2" /><path d="M19 12h2" /><path d="m5.6 18.4 1.4-1.4" /><path d="m17 7 1.4-1.4" /></svg>'
const MOON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.4 14.3A8.5 8.5 0 0 1 9.7 3.6a8.5 8.5 0 1 0 10.7 10.7Z" /></svg>'
const CHEV_DOWN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>'
const CHEV_RIGHT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>'
const ICON_X = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>'
const ICON_TRASH = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>'
const ICON_PIN = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5" /><path d="M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z" /></svg>'
const ICON_ALERT = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-2.9L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>'
const ICON_UP = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5" /><path d="m6 11 6-6 6 6" /></svg>'
const ICON_DOWN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14" /><path d="m18 13-6 6-6-6" /></svg>'
const ICON_LEFT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></svg>'
const ICON_RIGHT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>'
const ICON_USERS = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17.5" cy="9" r="2.5" /><path d="M16.5 14.5a5 5 0 0 1 5 5.5" /></svg>'

const createDemoDocument = () => ({
  schemaVersion: 1,
  project: { id: 'zelyro-v2', name: 'Zelyro Platform v2 Launch' },
  resources: [
    { id: 'alice', name: 'Alice (Core)', maxUnits: 1 },
    { id: 'bob', name: 'Bob (UI)', maxUnits: 1 },
    { id: 'carol', name: 'Carol (QA/Ops)', maxUnits: 1 },
  ],
  tasks: [
    { id: 'phase-1', kind: 'summary', name: 'Discovery & Spec' },
    { id: 'spec', kind: 'task', name: 'Architecture Spec', parentId: 'phase-1', start: d('2025-01-06'), end: d('2025-01-10'), baselineStart: d('2025-01-06'), baselineEnd: d('2025-01-10'), progress: 1 },
    { id: 'ux', kind: 'task', name: 'UI/UX Wireframes', parentId: 'phase-1', start: d('2025-01-08'), end: d('2025-01-14'), baselineStart: d('2025-01-08'), baselineEnd: d('2025-01-14'), progress: 0.9 },
    { id: 'signoff', kind: 'milestone', name: 'Spec Sign-off', parentId: 'phase-1', start: d('2025-01-14'), end: d('2025-01-14'), baselineStart: d('2025-01-14'), baselineEnd: d('2025-01-14'), constraintType: 'FNLT', constraintDate: d('2025-01-14'), deadline: d('2025-01-14') },

    { id: 'phase-2', kind: 'summary', name: 'Core Engineering' },
    { id: 'core-api', kind: 'task', name: 'Scheduling Engine', parentId: 'phase-2', start: d('2025-01-14'), end: d('2025-01-21'), baselineStart: d('2025-01-14'), baselineEnd: d('2025-01-20'), progress: 0.65 },
    {
      id: 'ui-grid',
      kind: 'task',
      name: 'Timeline Renderer',
      parentId: 'phase-2',
      start: d('2025-01-15'),
      end: d('2025-01-22'),
      baselineStart: d('2025-01-14'),
      baselineEnd: d('2025-01-20'),
      segments: [
        { start: d('2025-01-15'), end: d('2025-01-17'), label: 'Grid' },
        { start: d('2025-01-19'), end: d('2025-01-22'), label: 'SVG Links' },
      ],
      progress: 0.4,
    },
    { id: 'docs', kind: 'task', name: 'API Docs & Guides', parentId: 'phase-2', start: d('2025-01-15'), end: d('2025-01-17'), baselineStart: d('2025-01-16'), baselineEnd: d('2025-01-19'), constraintType: 'ALAP', progress: 0.25 },
    { id: 'qa', kind: 'task', name: 'Integration Tests', parentId: 'phase-2', start: d('2025-01-21'), end: d('2025-01-25'), baselineStart: d('2025-01-20'), baselineEnd: d('2025-01-24'), deadline: d('2025-01-24'), progress: 0.1 },

    { id: 'phase-3', kind: 'summary', name: 'Launch & Rollout' },
    { id: 'beta', kind: 'task', name: 'Beta Preview Deploy', parentId: 'phase-3', start: d('2025-01-25'), end: d('2025-01-29'), baselineStart: d('2025-01-24'), baselineEnd: d('2025-01-28'), constraintType: 'SNET', constraintDate: d('2025-01-24'), progress: 0 },
    { id: 'launch', kind: 'milestone', name: 'Public Release', parentId: 'phase-3', start: d('2025-01-29'), end: d('2025-01-29'), baselineStart: d('2025-01-28'), baselineEnd: d('2025-01-28'), constraintType: 'MSO', constraintDate: d('2025-01-29'), deadline: d('2025-01-29') },
  ],
  dependencies: [
    { id: 'dep-spec-ux', predecessorId: 'spec', successorId: 'ux', type: 'SS', lag: 2, lagUnit: 'workingDays' },
    { id: 'dep-ux-sign', predecessorId: 'ux', successorId: 'signoff', type: 'FS' },
    { id: 'dep-sign-core', predecessorId: 'signoff', successorId: 'core-api', type: 'FS' },
    { id: 'dep-core-ui', predecessorId: 'core-api', successorId: 'ui-grid', type: 'SS', lag: 1, lagUnit: 'workingDays' },
    { id: 'dep-core-qa', predecessorId: 'core-api', successorId: 'qa', type: 'FS', lag: -1, lagUnit: 'workingDays' },
    { id: 'dep-ui-qa', predecessorId: 'ui-grid', successorId: 'qa', type: 'FF' },
    { id: 'dep-qa-beta', predecessorId: 'qa', successorId: 'beta', type: 'FS' },
    { id: 'dep-docs-beta', predecessorId: 'docs', successorId: 'beta', type: 'FS' },
    { id: 'dep-beta-launch', predecessorId: 'beta', successorId: 'launch', type: 'FS' },
  ],
  assignments: [
    { id: 'as-spec', taskId: 'spec', resourceId: 'alice', units: 1 },
    { id: 'as-ux', taskId: 'ux', resourceId: 'bob', units: 1 },
    { id: 'as-core', taskId: 'core-api', resourceId: 'alice', units: 0.75 },
    { id: 'as-ui', taskId: 'ui-grid', resourceId: 'alice', units: 0.5 },
    { id: 'as-ui-bob', taskId: 'ui-grid', resourceId: 'bob', units: 0.75 },
    { id: 'as-docs', taskId: 'docs', resourceId: 'bob', units: 0.25 },
    { id: 'as-qa', taskId: 'qa', resourceId: 'carol', units: 1 },
    { id: 'as-beta', taskId: 'beta', resourceId: 'carol', units: 0.75 },
  ],
})

const $ = (id) => document.getElementById(id)
const ZOOM_CONFIG = {
  day: { unit: 'day', pixelsPerStep: 44 },
  week: { unit: 'week', pixelsPerStep: 112 },
  month: { unit: 'month', pixelsPerStep: 180 },
  quarter: { unit: 'quarter', pixelsPerStep: 280 },
}

let store = createGanttStore(createDemoDocument())
let zoom = 'day'
let showCritical = true
let showBaseline = true
let skipWeekends = true
let filterAst = {
  combinator: 'and',
  rules: [{ field: 'name', type: 'text', operator: 'contains', value: '', valueTo: '', caseSensitive: false }],
}
let filterKeepParents = true
let draftFilterAst = structuredClone(filterAst)
let selectedTaskId = 'core-api'
let expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
let dragPreviewState = null

const calendar = () => (skipWeekends ? createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' }) : undefined)
const getScale = () => createTimelineScale({ ...ZOOM_CONFIG[zoom], timeZone: 'UTC', locale: 'en-US' })
let controller = null
let linkGhost = null

function createControllerForStore() {
  return createGanttController(store, {
    getScale,
    getCalendar: calendar,
    getExpanded: () => expanded,
    initialSelectedTaskId: selectedTaskId,
    onToggleExpand: (id, open) => {
      if (open) expanded.add(id)
      else expanded.delete(id)
      renderAll()
    },
    onCommit: (res, gesture, command) => {
      syncUndoButtons()
      if (!res?.accepted) {
        showToast(res?.diagnostics?.[0]?.message || 'Action rejected')
        return
      }
      if (gesture?.mode === 'link') showToast('Created dependency link')
      else if (gesture?.mode === 'move') showToast('Moved task')
      else if (gesture?.mode === 'resize-start' || gesture?.mode === 'resize-end') showToast('Resized task')
      else if (command?.type === 'task.move') showToast('Reordered WBS')
    },
  })
}
controller = createControllerForStore()

function showToast(msg) {
  const el = $('toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(showToast._t)
  showToast._t = setTimeout(() => el.classList.remove('show'), 1800)
}

function applyTheme(next) {
  document.documentElement.setAttribute('data-theme', next)
  localStorage.setItem('zelyro-gantt-theme', next)
  $('themeToggle').innerHTML = next === 'light' ? MOON_SVG : SUN_SVG
}

function syncUndoButtons() {
  $('btnUndo').disabled = !store.canUndo()
  $('btnRedo').disabled = !store.canRedo()
}

function commitCommand(command, toastMsg) {
  const res = store.dispatch(command)
  if (!res.accepted) {
    showToast(res.diagnostics[0]?.message || 'Command rejected')
    return false
  }
  syncUndoButtons()
  if (toastMsg) showToast(toastMsg)
  return true
}

const FILTER_COLUMNS = [
  { field: 'name', label: 'Name', type: 'text' },
  { field: 'wbs', label: 'WBS', type: 'text' },
  { field: 'kind', label: 'Kind', type: 'enum' },
  { field: 'constraint', label: 'Constraint', type: 'enum' },
  { field: 'resource', label: 'Resource', type: 'text' },
  { field: 'progress', label: 'Progress %', type: 'number' },
  { field: 'deadline', label: 'Deadline', type: 'date' },
]

const FILTER_FIELD_LABELS = Object.fromEntries(FILTER_COLUMNS.map((c) => [c.field, c.label]))
const getColumnType = (field) => FILTER_COLUMNS.find((c) => c.field === field)?.type ?? 'text'

function getTaskFieldValue(task, field, doc, wbsCodes) {
  switch (field) {
    case 'wbs':
      return wbsCodes[task.id] ?? ''
    case 'kind':
      return task.kind ?? ''
    case 'constraint':
      return task.constraintType ?? ''
    case 'progress':
      return Math.round((task.progress ?? 0) * 100)
    case 'deadline':
      return Number.isFinite(task.deadline) ? toIso(task.deadline) : ''
    case 'resource': {
      const ids = (doc.assignments || []).filter((a) => a.taskId === task.id).map((a) => a.resourceId)
      return ids.map((id) => (doc.resources || []).find((r) => r.id === id)?.name ?? id).join(', ')
    }
    case 'name':
    default:
      return task.name ?? ''
  }
}

const DEMO_ZOOM_LEVELS = ['day', 'week', 'month', 'quarter']

function syncToolbar() {
  const tbState = getToolbarState(store, {
    selectedTaskId,
    zoom,
    zoomLevels: DEMO_ZOOM_LEVELS,
    showCritical,
    skipWeekends,
    showBaseline,
    filterActive: hasActiveFilter(filterAst),
  })
  const map = {
    btnUndo: 'undo',
    btnRedo: 'redo',
    btnTbDelete: 'delete-task',
    btnTbUp: 'move-up',
    btnTbDown: 'move-down',
    btnTbOutdent: 'outdent',
    btnTbIndent: 'indent',
    btnExpandAll: 'expand-all',
    btnCollapseAll: 'collapse-all',
    btnZoomOut: 'zoom-out',
    btnZoomIn: 'zoom-in',
  }
  for (const [elId, key] of Object.entries(map)) {
    const el = $(elId)
    if (el) el.disabled = Boolean(tbState.disabled[key])
  }
  $('btnTbFilter').classList.toggle('zg-toolbar-btn--active', tbState.active.filter)
  $('btnTbFilter').classList.toggle('active', tbState.active.filter)
  document.querySelectorAll('[data-zoom]').forEach((b) => b.classList.toggle('active', b.dataset.zoom === zoom))
}

function renderAll() {
  const state = dragPreviewState ?? store.getSnapshot()
  const doc = state.document
  const scale = getScale()
  const cal = calendar()
  const analysis = scheduleDocument(doc, cal ? { calendar: cal } : {})
  const summary = summarizeSchedule(doc, analysis)
  const resourceLoad = computeResourceLoad(doc, cal ? { calendar: cal } : {})
  const wbsCodes = computeWbsCodes(doc.tasks)
  const rawRange = datedTaskRange(doc)
  const padDays = zoom === 'day' ? 3 : zoom === 'week' ? 7 : zoom === 'quarter' ? 45 : 15
  const range = { start: rawRange.start - padDays * DAY, end: rawRange.end + padDays * DAY }
  const totalPx = Math.max(840, distanceInPixels(range.start, range.end, scale))

  const activeFilter = hasActiveFilter(filterAst)
  const visibleTasks = activeFilter
    ? filterTree(doc.tasks, filterAst, {
        keepParents: filterKeepParents,
        getField: (t, field) => getTaskFieldValue(t, field, doc, wbsCodes),
      })
    : doc.tasks
  const btnFilter = $('btnColFilter')
  btnFilter.className = cx('col-filter-btn', activeFilter && 'active', getFilterButtonClassName(activeFilter))
  const filterBar = $('activeFilterBar')
  filterBar.classList.toggle('show', activeFilter)
  if (activeFilter) {
    $('activeFilterText').textContent = formatFilterSummary(filterAst, FILTER_FIELD_LABELS)
  }
  const layoutDoc = visibleTasks === doc.tasks ? doc : { ...doc, tasks: visibleTasks }

  const layout = layoutGantt(layoutDoc, {
    scale,
    range,
    rowHeight: ROW_H,
    overscanRows: 50,
    expanded,
    viewport: { top: 0, left: 0, width: totalPx, height: Math.max(600, visibleTasks.length * ROW_H) },
    criticalTaskIds: showCritical ? analysis.criticalPath : [],
    criticalDependencyIds: showCritical ? analysis.criticalDependencyIds : [],
    markers: [{ id: 'status-date', time: d('2025-01-16'), label: 'Status', kind: 'today' }],
  })

  const taskById = new Map(doc.tasks.map((t) => [t.id, t]))
  const barById = new Map(layout.bars.map((b) => [b.taskId, b]))

  // Status strip
  const totalDays = Math.max(0, Math.round((analysis.projectEnd - analysis.projectStart) / DAY))
  const warnCount = analysis.diagnostics.filter((diag) => diag.severity === 'warning').length
  const overCount = Object.values(resourceLoad.resources).filter((r) => r.overallocatedDays > 0).length
  $('statsBar').innerHTML =
    '<span class="stat">Tasks: <strong>' + summary.totalTasks + '</strong></span>' +
    '<span class="stat">Progress: <strong>' + Math.round(summary.overallProgress * 100) + '%</strong></span>' +
    '<span class="stat">Critical: <strong class="crit-num">' + summary.criticalCount + '</strong></span>' +
    (summary.deadlineMissedCount ? '<span class="stat">Late DL: <strong class="warn-num">' + summary.deadlineMissedCount + '</strong></span>' : '') +
    (overCount ? '<span class="stat">Overalloc: <strong class="warn-num">' + overCount + '</strong></span>' : '') +
    (warnCount ? '<span class="stat">Warnings: <strong class="warn-num">' + warnCount + '</strong></span>' : '') +
    '<span class="stat">Span: <strong>' + totalDays + 'd</strong> (' + fmtShort(analysis.projectStart) + ' – ' + fmtShort(analysis.projectEnd) + ')</span>'
  $('treeCount').textContent = String(layout.rows.length)
  $('inspRev').textContent = 'rev ' + state.revision

  // Tree body
  const treeHtml = layout.rows
    .map((row) => {
      const task = taskById.get(row.taskId)
      const isSummary = task.kind === 'summary'
      const m = analysis.metrics[task.id]
      const isCrit = showCritical && m?.isCritical
      const bar = barById.get(task.id)
      const hasConstraint = task.constraintType && task.constraintType !== 'ASAP'
      const durDays = task.kind === 'milestone' ? '0d' : Math.round(((task.end ?? m?.earlyFinish ?? 0) - (task.start ?? m?.earlyStart ?? 0)) / DAY) + 'd'
      const padLeft = 10 + row.depth * 14
      const toggle = isSummary
        ? '<button class="chevron-btn" type="button" data-toggle="' + esc(task.id) + '" aria-label="Toggle ' + esc(task.name) + '">' + (expanded.has(task.id) ? CHEV_DOWN : CHEV_RIGHT) + '</button>'
        : '<span class="chevron-spacer"></span>'
      const dotClass = cx('kind-dot', task.kind, isCrit && 'critical', GANTT_CLASSES.dot, isCrit && GANTT_CLASSES.dotCritical)
      const wbs = wbsCodes[task.id] || ''
      const constraintPill = hasConstraint
        ? '<span class="' + cx('constraint-pill mono', m?.constraintViolated && 'violated', getConstraintClassName(m?.constraintViolated)) + '" title="' + esc(task.constraintType + (task.constraintDate ? ' ' + fmtShort(task.constraintDate) : '') + (m?.constraintViolated ? ' (conflict)' : '')) + '">' + esc(task.constraintType) + '</span>'
        : ''
      const meta = task.kind === 'milestone' ? '◆' : durDays + ' · ' + Math.round((bar?.progress ?? task.progress ?? 0) * 100) + '%'
      const rowCls = cx('tree-row', isSummary && 'summary', selectedTaskId === task.id && 'selected', getRowClassName(task, { isSelected: selectedTaskId === task.id, isCritical: isCrit }))
      return (
        '<div class="' + rowCls + '" data-select="' + esc(task.id) + '" style="padding-left:' + padLeft + 'px">' +
          toggle +
          '<span class="' + dotClass + '"></span>' +
          '<span class="wbs-code mono ' + GANTT_CLASSES.cellWbs + '">' + esc(wbs) + '</span>' +
          '<span class="row-name ' + GANTT_CLASSES.cellName + '" title="' + esc(task.name) + '">' + esc(task.name) + '</span>' +
          constraintPill +
          '<span class="row-meta mono ' + GANTT_CLASSES.cellMeta + '">' + meta + '</span>' +
        '</div>'
      )
    })
    .join('')
  $('treeBody').innerHTML = treeHtml

  // Timeline Header (powered by generateHeaderTiers)
  const headerInner = $('timelineHeaderInner')
  headerInner.style.width = totalPx + 'px'
  const fmtWeekDay = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' })
  const tiers = generateHeaderTiers(range.start, range.end, scale, range.start)
  const topHtml = tiers.top
    .map((cell) => '<div class="tick-month" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' + esc(cell.label) + '</div>')
    .join('')
  const bottomHtml = tiers.bottom
    .map((cell) => {
      if (zoom === 'day') {
        const dt = new Date(cell.time)
        const dow = dt.getUTCDay()
        const isWknd = skipWeekends && (dow === 0 || dow === 6)
        return (
          '<div class="tick-day mono' + (isWknd ? ' weekend' : '') + '" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' +
            '<span class="wd">' + fmtWeekDay.format(dt) + '</span>' +
            '<span class="dn">' + dt.getUTCDate() + '</span>' +
          '</div>'
        )
      }
      return '<div class="tick-label mono" style="left:' + cell.x + 'px;width:' + cell.width + 'px">' + esc(cell.label) + '</div>'
    })
    .join('')
  headerInner.innerHTML =
    '<div class="header-tier-top">' + topHtml + '</div>' +
    '<div class="header-tier-bottom">' + bottomHtml + '</div>'

  // Timeline Canvas
  const canvas = $('timelineCanvas')
  canvas.style.width = totalPx + 'px'
  canvas.style.height = Math.max(layout.totalHeight + 80, 420) + 'px'

  let bgHtml = ''
  if (skipWeekends && zoom === 'day') {
    for (let t = scale.startOf(range.start); t <= range.end; t = scale.add(t, 1)) {
      const dow = new Date(t).getUTCDay()
      if (dow === 0 || dow === 6) {
        const x = distanceInPixels(range.start, t, scale)
        bgHtml += '<div class="weekend-band" style="left:' + x + 'px;width:' + scale.pixelsPerStep + 'px"></div>'
      }
    }
  }
  for (const tick of layout.ticks) {
    bgHtml += '<div class="grid-line-v" style="left:' + tick.x + 'px"></div>'
  }
  for (const row of layout.rows) {
    bgHtml += '<div class="row-band' + (selectedTaskId === row.taskId ? ' selected' : '') + '" style="top:' + row.top + 'px"></div>'
  }
  for (const mk of layout.markers || []) {
    bgHtml +=
      '<div class="marker-line" style="left:' + mk.x + 'px">' +
        (mk.label ? '<span class="marker-tag mono">' + esc(mk.label) + '</span>' : '') +
      '</div>'
  }

  // Dependency SVG overlay
  const depById = new Map(doc.dependencies.map((dep) => [dep.id, dep]))
  const depPathsHtml = layout.dependencyPaths
    .map((p) => {
      const dep = depById.get(p.dependencyId)
      const lagLabel = dep ? fmtLag(dep) : ''
      const tip = p.type + (lagLabel ? ' ' + lagLabel + (dep?.lagUnit === 'workingDays' ? ' (working days)' : ' (elapsed)') : '')
      const cls = cx('dep-path', p.isCritical && 'critical', getDependencyClassName(p))
      const marker = p.isCritical ? 'url(#arrow-crit)' : 'url(#arrow-norm)'
      return '<path class="' + cls + '" d="' + p.d + '" marker-end="' + marker + '"><title>' + esc(tip) + '</title></path>'
    })
    .join('')
  const svgGhost = linkGhost
    ? '<line class="link-ghost' + (linkGhost.valid ? '' : ' invalid') + '" x1="' + linkGhost.x1 + '" y1="' + linkGhost.y1 + '" x2="' + linkGhost.x2 + '" y2="' + linkGhost.y2 + '" />'
    : ''
  const svgHtml =
    '<svg class="dep-svg" width="' + totalPx + '" height="' + layout.totalHeight + '" viewBox="0 0 ' + totalPx + ' ' + Math.max(1, layout.totalHeight) + '">' +
    '<defs>' +
      '<marker id="arrow-norm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--text-muted)"/></marker>' +
      '<marker id="arrow-crit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L7 4L0 7Z" fill="var(--critical)"/></marker>' +
    '</defs>' +
    depPathsHtml +
    svgGhost +
    '</svg>'

  // Bars + Baselines
  const barsHtml = layout.bars
    .map((bar) => {
      const task = taskById.get(bar.taskId)
      const m = analysis.metrics[bar.taskId]
      const isCrit = Boolean(bar.isCritical)
      const isSel = selectedTaskId === bar.taskId
      const hasConstraint = task.constraintType && task.constraintType !== 'ASAP'
      const isViolated = Boolean(m?.constraintViolated)
      const cTooltip = hasConstraint ? ' · ' + task.constraintType + ' ' + fmtShort(task.constraintDate) + (isViolated ? ' (conflict!)' : '') : ''
      const baselineHtml =
        showBaseline && bar.baseline
          ? bar.kind === 'milestone'
            ? '<div class="baseline-milestone ' + GANTT_CLASSES.baselineMilestone + '" style="left:' + bar.baseline.x + 'px;top:' + (bar.y + 18) + 'px" title="Baseline: ' + fmtShort(task.baselineStart) + '"></div>'
            : '<div class="baseline-bar ' + GANTT_CLASSES.baseline + '" style="left:' + bar.baseline.x + 'px;top:' + (bar.y + bar.height + 2) + 'px;width:' + Math.max(6, bar.baseline.width) + 'px" title="Baseline"></div>'
          : ''
      const deadlineHtml = Number.isFinite(bar.deadlineX)
        ? '<div class="' + cx('deadline-marker', m?.deadlineMissed && 'missed', getDeadlineClassName(m?.deadlineMissed)) + '" style="left:' + bar.deadlineX + 'px;top:' + (bar.y - 2) + 'px;height:' + (bar.height + 6) + 'px" title="Deadline: ' + fmtShort(task.deadline) + (m?.deadlineMissed ? ' (missed!)' : '') + '"></div>'
        : ''
      if (bar.kind === 'milestone') {
        const msCls = cx('milestone-bar', isCrit && 'critical', isSel && 'selected', isViolated && 'violated', getBarClassName(bar, { isSelected: isSel, isCritical: isCrit, isViolated }))
        return (
          baselineHtml +
          deadlineHtml +
          '<div class="' + msCls + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" style="left:' + bar.x + 'px;top:' + (bar.y + 4) + 'px" title="' + esc(task.name) + ' (' + fmtShort(task.start) + ')' + esc(cTooltip) + '"></div>' +
          '<span class="milestone-label ' + GANTT_CLASSES.milestoneLabel + '" style="left:' + (bar.x + 14) + 'px;top:' + (bar.y + 4) + 'px">' + esc(task.name) + (hasConstraint ? ' <span class="' + cx('constraint-pill mono', isViolated && 'violated', getConstraintClassName(isViolated)) + '">' + esc(task.constraintType) + '</span>' : '') + '</span>'
        )
      }
      const hasSegs = Array.isArray(bar.segments) && bar.segments.length > 0
      const cls = cx('bar', bar.kind, hasSegs && 'segmented', isCrit && 'critical', isSel && 'selected', getBarClassName(bar, { isSelected: isSel, isCritical: isCrit, isViolated }))
      const pct = Math.round((bar.progress ?? 0) * 100)
      const labelHtml =
        (zoom === 'month' || zoom === 'quarter') && bar.width < 60
          ? ''
          : '<span class="' + (bar.width < 120 ? 'bar-label outside' : 'bar-label') + '">' + esc(task.name) + '</span>'
      const segsHtml = hasSegs
        ? bar.segments.map((seg) => '<div class="bar-segment" style="left:' + (seg.x - bar.x) + 'px;width:' + Math.max(4, seg.width) + 'px" title="' + esc(seg.label ?? '') + '"></div>').join('')
        : ''
      const pinHtml = hasConstraint
        ? '<span class="bar-constraint' + (isViolated ? ' violated' : '') + '" title="' + esc(task.constraintType + ' ' + fmtShort(task.constraintDate) + (isViolated ? ' (conflict)' : '')) + '">' + (isViolated ? ICON_ALERT : ICON_PIN) + '</span>'
        : ''
      const handleLeft = bar.kind === 'task' ? '<div class="resize-handle left" data-bar="' + esc(bar.taskId) + '" data-mode="resize-start" title="Drag left edge to resize start"></div>' : ''
      const handleRight = bar.kind === 'task' ? '<div class="resize-handle" data-bar="' + esc(bar.taskId) + '" data-mode="resize-end" title="Drag right edge to resize end"></div>' : ''
      const linkDot = bar.kind === 'task' ? '<div class="link-handle" data-bar="' + esc(bar.taskId) + '" data-mode="link" title="Drag to link successor task"></div>' : ''
      const barAria = getBarAriaProps(task, { isSelected: isSel, isCritical: isCrit, startLabel: fmtShort(task.start), endLabel: fmtShort(task.end) })
      return (
        baselineHtml +
        deadlineHtml +
        '<div class="' + cls + '" data-bar="' + esc(bar.taskId) + '" data-mode="move" role="' + esc(barAria.role) + '" aria-label="' + esc(barAria['aria-label']) + '" aria-valuetext="' + esc(barAria['aria-valuetext']) + '" style="left:' + bar.x + 'px;top:' + bar.y + 'px;width:' + Math.max(8, bar.width) + 'px;height:' + bar.height + 'px" title="' + esc(task.name) + ' · ' + pct + '%' + esc(cTooltip) + '">' +
          segsHtml +
          '<div class="bar-progress" style="width:' + pct + '%"></div>' +
          labelHtml +
          pinHtml +
          handleLeft +
          handleRight +
          linkDot +
        '</div>'
      )
    })
    .join('')

  canvas.innerHTML = bgHtml + svgHtml + barsHtml

  // Bind tree clicks
  $('treeBody').querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation()
      const id = btn.dataset.toggle
      if (expanded.has(id)) expanded.delete(id)
      else expanded.add(id)
      renderAll()
    }
  })
  $('treeBody').querySelectorAll('[data-select]').forEach((row) => {
    row.onclick = () => {
      selectedTaskId = row.dataset.select
      renderAll()
    }
  })

  // Bind drag, left/right resize, and drag-to-link via headless createGanttController
  canvas.querySelectorAll('[data-bar]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      const taskId = el.dataset.bar
      const mode = el.dataset.mode
      selectedTaskId = taskId
      controller.selectTask(taskId)
      const started = controller.startGesture({ mode, taskId, clientX: e.clientX, clientY: e.clientY, linkType: 'FS' })
      if (!started) {
        renderAll()
        return
      }
      e.preventDefault()
      e.stopPropagation()

      const srcBar = barById.get(taskId)
      const canvasRect = canvas.getBoundingClientRect()

      const onMove = (ev) => {
        if (mode === 'link') {
          const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-bar]')
          const targetTaskId = hit ? hit.dataset.bar : null
          const ctrlState = controller.updateGesture({ clientX: ev.clientX, clientY: ev.clientY, targetTaskId })
          if (srcBar) {
            linkGhost = {
              x1: srcBar.x + srcBar.width,
              y1: srcBar.y + srcBar.height / 2,
              x2: ev.clientX - canvasRect.left,
              y2: ev.clientY - canvasRect.top,
              valid: !targetTaskId || ctrlState.previewAccepted,
            }
          }
          renderAll()
          return
        }
        const ctrlState = controller.updateGesture({ clientX: ev.clientX, clientY: ev.clientY })
        dragPreviewState = ctrlState.previewAccepted ? ctrlState.previewState : null
        renderAll()
      }

      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        dragPreviewState = null
        linkGhost = null
        const prevCtrl = controller.getState()
        const res = controller.commitGesture()
        if (mode === 'link' && prevCtrl.activeGesture?.targetTaskId && !prevCtrl.previewAccepted) {
          showToast(prevCtrl.previewDiagnostics[0]?.message || 'Cannot link these tasks')
        }
        if (res?.accepted) syncUndoButtons()
        renderAll()
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    })
  })

  renderInspector(doc, analysis, resourceLoad, wbsCodes)
  syncToolbar()
}

function renderInspector(doc, analysis, resourceLoad, wbsCodes) {
  const host = $('inspectorBody')
  const task = doc.tasks.find((t) => t.id === selectedTaskId) ?? doc.tasks[0]
  if (!task) {
    host.innerHTML = '<div style="color:var(--text-muted);font-size:13px">Select a task to inspect details and CPM metrics.</div>'
    return
  }
  selectedTaskId = task.id
  const m = analysis.metrics[task.id]
  const slackDays = m ? Math.round(m.totalFloat / DAY) : 0
  const freeDays = m ? Math.round(m.freeFloat / DAY) : 0
  const relatedDeps = doc.dependencies.filter((d) => d.predecessorId === task.id || d.successorId === task.id)
  const otherTasks = doc.tasks.filter((t) => t.id !== task.id)
  const taskAssignments = (doc.assignments || []).filter((a) => a.taskId === task.id)
  const siblings = doc.tasks.filter((t) => (t.parentId ?? null) === (task.parentId ?? null))
  const sibIdx = siblings.findIndex((t) => t.id === task.id)
  const canMoveUp = sibIdx > 0
  const canMoveDown = sibIdx >= 0 && sibIdx < siblings.length - 1
  const prevSiblingSummary = sibIdx > 0 && siblings[sibIdx - 1].kind === 'summary' ? siblings[sibIdx - 1] : null
  const canOutdent = Boolean(task.parentId)

  const depsHtml = relatedDeps.length
    ? relatedDeps
        .map((dep) => {
          const isOut = dep.predecessorId === task.id
          const peerId = isOut ? dep.successorId : dep.predecessorId
          const peer = doc.tasks.find((t) => t.id === peerId)
          const arrow = isOut ? '→ ' : '← '
          return (
            '<div class="dep-item">' +
              '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + arrow + esc(peer?.name ?? peerId) + '</span>' +
              '<span style="display:flex;align-items:center;gap:4px">' +
                '<span class="dep-type mono" title="' + esc(dep.lagUnit === 'workingDays' ? 'Working-day lag/lead' : 'Elapsed lag/lead') + '">' + dep.type + fmtLag(dep) + '</span>' +
                '<button class="dep-del" type="button" data-del-dep="' + esc(dep.id) + '" aria-label="Delete dependency">' + ICON_X + '</button>' +
              '</span>' +
            '</div>'
          )
        })
        .join('')
    : '<div style="font-size:11.5px;color:var(--text-muted)">No dependencies</div>'

  const resHtml = taskAssignments.length
    ? taskAssignments
        .map((a) => {
          const res = (doc.resources || []).find((r) => r.id === a.resourceId)
          const loadInfo = resourceLoad.resources[a.resourceId]
          const isOver = Boolean(loadInfo && loadInfo.overallocatedDays > 0)
          return (
            '<div class="res-item' + (isOver ? ' over' : '') + '">' +
              '<span style="display:flex;align-items:center;gap:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ICON_USERS + esc(res?.name ?? a.resourceId) + '</span>' +
              '<span class="res-badge mono' + (isOver ? ' over' : '') + '">' + Math.round(a.units * 100) + '%' + (isOver ? ' · peak ' + Math.round(loadInfo.peakUnits * 100) + '%' : '') + '</span>' +
            '</div>'
          )
        })
        .join('')
    : '<div style="font-size:11.5px;color:var(--text-muted)">No resources assigned</div>'

  const cType = task.constraintType ?? 'ASAP'
  const needsDate = !['ASAP', 'ALAP'].includes(cType)
  const hasConstraint = cType !== 'ASAP'
  const hasVariance = m && (Number.isFinite(m.startVariance) || Number.isFinite(m.endVariance))
  const wbs = wbsCodes[task.id] || ''

  host.innerHTML =
    '<div class="insp-head">' +
      '<div class="insp-title"><span class="mono" style="color:var(--text-muted);font-size:12px;margin-right:6px">' + esc(wbs) + '</span>' + esc(task.name) + '</div>' +
      '<div class="badges">' +
        '<span class="badge">' + esc(task.kind) + '</span>' +
        (m?.isCritical ? '<span class="badge critical">Critical Path</span>' : '<span class="badge slack">Slack ' + slackDays + 'd</span>') +
        (hasConstraint ? '<span class="badge constraint mono">' + esc(cType) + '</span>' : '') +
        (task.manuallyScheduled ? '<span class="badge">Manual</span>' : '') +
        (m?.deadlineMissed ? '<span class="badge warning">Deadline Missed</span>' : '') +
        (m?.constraintViolated ? '<span class="badge warning">Conflict</span>' : '') +
      '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">WBS Order</div>' +
      '<div class="move-row">' +
        '<button class="btn" id="btnMoveUp" type="button" title="Move up among siblings"' + (canMoveUp ? '' : ' disabled') + '>' + ICON_UP + '</button>' +
        '<button class="btn" id="btnMoveDown" type="button" title="Move down among siblings"' + (canMoveDown ? '' : ' disabled') + '>' + ICON_DOWN + '</button>' +
        '<button class="btn" id="btnOutdent" type="button" title="Outdent to parent level"' + (canOutdent ? '' : ' disabled') + '>' + ICON_LEFT + '</button>' +
        '<button class="btn" id="btnIndent" type="button" title="Indent under previous summary"' + (prevSiblingSummary ? '' : ' disabled') + '>' + ICON_RIGHT + '</button>' +
      '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">Properties</div>' +
      '<div class="field"><label for="inspName">Name</label><input id="inspName" type="text" value="' + esc(task.name) + '" /></div>' +
      (task.kind !== 'summary'
        ? '<div class="field-row">' +
            '<div class="field"><label for="inspStart">Start</label><input id="inspStart" type="date" value="' + toIso(task.start) + '" /></div>' +
            '<div class="field"><label for="inspEnd">End</label><input id="inspEnd" type="date" value="' + toIso(task.end) + '"' + (task.kind === 'milestone' ? ' disabled' : '') + ' /></div>' +
          '</div>' +
          '<div class="field"><label for="inspDeadline">Deadline (soft target)</label><input id="inspDeadline" type="date" value="' + toIso(task.deadline) + '" /></div>' +
          '<label class="check-row" for="inspManual"><span>Manually scheduled</span><input id="inspManual" type="checkbox"' + (task.manuallyScheduled ? ' checked' : '') + ' /></label>' +
          (task.kind === 'task'
            ? '<div class="field"><label for="inspProgress"><span>Progress</span><span class="mono" id="inspPctVal">' + Math.round((task.progress ?? 0) * 100) + '%</span></label><input id="inspProgress" type="range" min="0" max="100" step="5" value="' + Math.round((task.progress ?? 0) * 100) + '" /></div>'
            : '')
        : '<div style="font-size:11.5px;color:var(--text-muted)">Summary dates and progress roll up from child tasks.</div>') +
    '</div>' +

    (task.kind !== 'summary'
      ? '<div class="section-card">' +
          '<div class="section-label">Scheduling Constraint</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="inspConstraintType">Type</label>' +
              '<select id="inspConstraintType">' +
                ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'].map((t) => '<option value="' + t + '"' + (cType === t ? ' selected' : '') + '>' + t + '</option>').join('') +
              '</select>' +
            '</div>' +
            '<div class="field"><label for="inspConstraintDate">Date</label>' +
              '<input id="inspConstraintDate" type="date" value="' + (needsDate ? toIso(task.constraintDate) : '') + '"' + (needsDate ? '' : ' disabled') + ' />' +
            '</div>' +
          '</div>' +
          (m?.constraintViolated
            ? '<div class="constraint-warn">' + ICON_ALERT + '<span>Constraint conflicts with dependencies or duration.</span></div>'
            : '') +
          (m?.deadlineMissed
            ? '<div class="constraint-warn">' + ICON_ALERT + '<span>Deadline missed by ' + fmtVar(m.deadlineVariance) + '.</span></div>'
            : '') +
        '</div>'
      : '') +

    (m
      ? '<div class="section-card">' +
          '<div class="section-label">CPM &amp; Baseline Metrics</div>' +
          '<div class="cpm-grid">' +
            '<div class="cpm-cell"><span>Early Start</span><strong class="mono">' + fmtShort(m.earlyStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Early Finish</span><strong class="mono">' + fmtShort(m.earlyFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Start</span><strong class="mono">' + fmtShort(m.lateStart) + '</strong></div>' +
            '<div class="cpm-cell"><span>Late Finish</span><strong class="mono">' + fmtShort(m.lateFinish) + '</strong></div>' +
            '<div class="cpm-cell"><span>Total Float</span><strong class="mono">' + slackDays + 'd</strong></div>' +
            '<div class="cpm-cell"><span>Free Float</span><strong class="mono">' + freeDays + 'd</strong></div>' +
            (hasVariance
              ? '<div class="cpm-cell"><span>Start Var</span><strong class="mono ' + varClass(m.startVariance) + '">' + fmtVar(m.startVariance) + '</strong></div>' +
                '<div class="cpm-cell"><span>End Var</span><strong class="mono ' + varClass(m.endVariance) + '">' + fmtVar(m.endVariance) + '</strong></div>'
              : '') +
          '</div>' +
        '</div>'
      : '') +

    '<div class="section-card">' +
      '<div class="section-label">Resources</div>' +
      '<div class="res-list">' + resHtml + '</div>' +
    '</div>' +

    '<div class="section-card">' +
      '<div class="section-label">Dependencies</div>' +
      '<div class="dep-list">' + depsHtml + '</div>' +
      (otherTasks.length
        ? '<div class="dep-add">' +
            '<select id="depPred">' + otherTasks.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>').join('') + '</select>' +
            '<div class="dep-add-row">' +
              '<select id="depType" aria-label="Dependency type"><option value="FS">FS</option><option value="SS">SS</option><option value="FF">FF</option><option value="SF">SF</option></select>' +
              '<input id="depLag" type="number" min="-30" max="60" step="1" value="0" aria-label="Lag or negative lead" title="Positive = lag, negative = lead" />' +
              '<select id="depLagUnit" aria-label="Lag unit" title="Lag unit"><option value="workingDays">wd</option><option value="ms">d</option></select>' +
              '<button class="btn" id="btnAddDep" type="button">Add</button>' +
            '</div>' +
          '</div>'
        : '') +
    '</div>' +

    '<button class="btn btn-danger" id="btnDeleteTask" type="button">' + ICON_TRASH + (task.kind === 'summary' ? 'Delete Phase & Children' : 'Delete Task') + '</button>'

  $('btnMoveUp').onclick = () => {
    if (!canMoveUp) return
    commitCommand({ type: 'task.move', taskId: task.id, beforeTaskId: siblings[sibIdx - 1].id }, 'Moved up')
    renderAll()
  }
  $('btnMoveDown').onclick = () => {
    if (!canMoveDown) return
    commitCommand({ type: 'task.move', taskId: task.id, afterTaskId: siblings[sibIdx + 1].id }, 'Moved down')
    renderAll()
  }
  $('btnOutdent').onclick = () => {
    if (!canOutdent) return
    const parent = doc.tasks.find((t) => t.id === task.parentId)
    const nextParent = parent?.parentId ?? null
    commitCommand({ type: 'task.move', taskId: task.id, parentId: nextParent, afterTaskId: task.parentId }, 'Outdented task')
    renderAll()
  }
  $('btnIndent').onclick = () => {
    if (!prevSiblingSummary) return
    expanded.add(prevSiblingSummary.id)
    commitCommand({ type: 'task.move', taskId: task.id, parentId: prevSiblingSummary.id }, 'Indented under ' + prevSiblingSummary.name)
    renderAll()
  }
  const dlEl = $('inspDeadline')
  if (dlEl) {
    dlEl.onchange = () => {
      const next = dlEl.value ? d(dlEl.value) : undefined
      commitCommand({ type: 'task.update', taskId: task.id, patch: { deadline: next } }, next ? 'Updated deadline' : 'Cleared deadline')
      renderAll()
    }
  }
  const manualEl = $('inspManual')
  if (manualEl) {
    manualEl.onchange = () => {
      commitCommand({ type: 'task.update', taskId: task.id, patch: { manuallyScheduled: manualEl.checked } }, manualEl.checked ? 'Pinned as manual' : 'Auto-scheduled')
      renderAll()
    }
  }

  $('inspName').onchange = (e) => {
    commitCommand({ type: 'task.update', taskId: task.id, patch: { name: e.target.value.trim() || task.name } }, 'Renamed task')
    renderAll()
  }
  const startEl = $('inspStart')
  const endEl = $('inspEnd')
  if (startEl) {
    startEl.onchange = () => {
      const s = d(startEl.value)
      if (!Number.isFinite(s)) return
      const patch = task.kind === 'milestone' ? { start: s, end: s } : { start: s, end: Math.max(s, task.end ?? s) }
      commitCommand({ type: 'task.update', taskId: task.id, patch }, 'Updated start date')
      renderAll()
    }
  }
  if (endEl && task.kind !== 'milestone') {
    endEl.onchange = () => {
      const eVal = d(endEl.value)
      if (!Number.isFinite(eVal)) return
      commitCommand({ type: 'task.update', taskId: task.id, patch: { end: eVal } }, 'Updated end date')
      renderAll()
    }
  }
  const progEl = $('inspProgress')
  if (progEl) {
    progEl.oninput = () => { $('inspPctVal').textContent = progEl.value + '%' }
    progEl.onchange = () => {
      commitCommand({ type: 'task.update', taskId: task.id, patch: { progress: Number(progEl.value) / 100 } }, 'Updated progress')
      renderAll()
    }
  }
  const cTypeEl = $('inspConstraintType')
  const cDateEl = $('inspConstraintDate')
  if (cTypeEl) {
    cTypeEl.onchange = () => {
      const nextType = cTypeEl.value
      if (nextType === 'ASAP' || nextType === 'ALAP') {
        commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: nextType, constraintDate: undefined } }, 'Set ' + nextType)
      } else {
        const defaultDate = Number.isFinite(task.constraintDate)
          ? task.constraintDate
          : nextType === 'FNLT' || nextType === 'MFO' || nextType === 'FNET'
            ? (task.end ?? task.start)
            : task.start
        commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: nextType, constraintDate: defaultDate } }, 'Set ' + nextType + ' constraint')
      }
      renderAll()
    }
  }
  if (cDateEl) {
    cDateEl.onchange = () => {
      const dt = d(cDateEl.value)
      if (!Number.isFinite(dt)) return
      commitCommand({ type: 'task.update', taskId: task.id, patch: { constraintType: cTypeEl.value, constraintDate: dt } }, 'Updated constraint date')
      renderAll()
    }
  }
  host.querySelectorAll('[data-del-dep]').forEach((btn) => {
    btn.onclick = () => {
      commitCommand({ type: 'dependency.delete', dependencyId: btn.dataset.delDep }, 'Removed dependency')
      renderAll()
    }
  })
  const addDepBtn = $('btnAddDep')
  if (addDepBtn) {
    addDepBtn.onclick = () => {
      const predId = $('depPred').value
      const type = $('depType').value
      const lagRaw = Math.round(Number($('depLag').value) || 0)
      const lagUnit = $('depLagUnit').value
      const id = 'dep-' + predId + '-' + task.id + '-' + Date.now().toString(36)
      const dependency = { id, predecessorId: predId, successorId: task.id, type }
      if (lagRaw !== 0) {
        dependency.lagUnit = lagUnit
        dependency.lag = lagUnit === 'workingDays' ? lagRaw : lagRaw * DAY
      }
      const sign = lagRaw > 0 ? '+' : ''
      const label = type + (lagRaw !== 0 ? sign + lagRaw + (lagUnit === 'workingDays' ? 'wd' : 'd') : '')
      commitCommand({ type: 'dependency.create', dependency }, 'Added ' + label + ' dependency')
      renderAll()
    }
  }
  $('btnDeleteTask').onclick = () => {
    commitCommand({ type: 'task.delete', taskId: task.id, cascade: task.kind === 'summary' }, 'Deleted ' + task.name)
    selectedTaskId = store.getSnapshot().document.tasks[0]?.id ?? null
    renderAll()
  }
}

// Multi-rule typed AST Column Filter Popover (powered by @zelyro/gantt/filter)
const filterPop = $('colFilterPopover')
const rulesHost = $('cfRulesHost')
const closeFilterPopover = () => {
  filterPop.classList.remove('open')
  $('btnColFilter').setAttribute('aria-expanded', 'false')
}
function renderFilterRulesDraft() {
  $('cfCombinator').value = draftFilterAst.combinator
  $('cfKeepParents').checked = filterKeepParents
  rulesHost.innerHTML = draftFilterAst.rules
    .map((rule, idx) => {
      const ops = getOperatorsForType(rule.type)
      const needsVal = operatorNeedsValue(rule.operator)
      const needsVal2 = operatorNeedsSecondValue(rule.operator)
      const inputType = rule.type === 'number' ? 'number' : rule.type === 'date' ? 'date' : 'text'
      return (
        '<div class="cf-rule ' + GANTT_CLASSES.filterRule + '" data-rule-idx="' + idx + '">' +
          '<div class="cf-rule-top">' +
            '<select data-cf="field">' +
              FILTER_COLUMNS.map((col) => '<option value="' + col.field + '"' + (rule.field === col.field ? ' selected' : '') + '>' + esc(col.label) + '</option>').join('') +
            '</select>' +
            '<select data-cf="operator">' +
              ops.map((op) => '<option value="' + op.value + '"' + (rule.operator === op.value ? ' selected' : '') + '>' + esc(op.label) + '</option>').join('') +
            '</select>' +
            '<button class="cf-remove-btn" type="button" data-cf-del="' + idx + '" aria-label="Remove rule"' + (draftFilterAst.rules.length <= 1 ? ' disabled style="opacity:0.3"' : '') + '>' + ICON_X + '</button>' +
          '</div>' +
          '<div class="cf-rule-vals">' +
            '<input data-cf="value" type="' + inputType + '" value="' + esc(rule.value ?? '') + '" placeholder="' + (needsVal ? 'Value...' : '—') + '"' + (needsVal ? '' : ' disabled') + ' />' +
            (needsVal2 ? '<input data-cf="valueTo" type="' + inputType + '" value="' + esc(rule.valueTo ?? '') + '" placeholder="To..." />' : '') +
          '</div>' +
        '</div>'
      )
    })
    .join('')

  rulesHost.querySelectorAll('[data-rule-idx]').forEach((card) => {
    const idx = Number(card.dataset.ruleIdx)
    const rule = draftFilterAst.rules[idx]
    card.querySelector('[data-cf="field"]').onchange = (e) => {
      const nextField = e.target.value
      const nextType = getColumnType(nextField)
      const nextOps = getOperatorsForType(nextType)
      draftFilterAst.rules[idx] = {
        field: nextField,
        type: nextType,
        operator: nextOps[0].value,
        value: '',
        valueTo: '',
        caseSensitive: false,
      }
      renderFilterRulesDraft()
    }
    card.querySelector('[data-cf="operator"]').onchange = (e) => {
      rule.operator = e.target.value
      renderFilterRulesDraft()
    }
    const v1 = card.querySelector('[data-cf="value"]')
    if (v1) v1.oninput = (e) => { rule.value = e.target.value }
    const v2 = card.querySelector('[data-cf="valueTo"]')
    if (v2) v2.oninput = (e) => { rule.valueTo = e.target.value }
  })
  rulesHost.querySelectorAll('[data-cf-del]').forEach((btn) => {
    btn.onclick = () => {
      if (draftFilterAst.rules.length <= 1) return
      draftFilterAst.rules.splice(Number(btn.dataset.cfDel), 1)
      renderFilterRulesDraft()
    }
  })
}
const clearColFilter = () => {
  filterAst = {
    combinator: 'and',
    rules: [{ field: 'name', type: 'text', operator: 'contains', value: '', valueTo: '', caseSensitive: false }],
  }
  filterKeepParents = true
  draftFilterAst = structuredClone(filterAst)
  closeFilterPopover()
  renderAll()
}
$('cfCombinator').onchange = (e) => { draftFilterAst.combinator = e.target.value }
$('cfAddRule').onclick = () => {
  draftFilterAst.rules.push({ field: 'progress', type: 'number', operator: 'gte', value: '', valueTo: '', caseSensitive: false })
  renderFilterRulesDraft()
}
$('btnColFilter').onclick = (e) => {
  e.stopPropagation()
  const willOpen = !filterPop.classList.contains('open')
  if (willOpen) {
    draftFilterAst = structuredClone(filterAst)
    renderFilterRulesDraft()
    filterPop.classList.add('open')
    $('btnColFilter').setAttribute('aria-expanded', 'true')
  } else {
    closeFilterPopover()
  }
}
filterPop.onsubmit = (e) => {
  e.preventDefault()
  filterAst = structuredClone(draftFilterAst)
  filterKeepParents = $('cfKeepParents').checked
  closeFilterPopover()
  renderAll()
}
$('cfClear').onclick = clearColFilter
$('btnClearFilterChip').onclick = clearColFilter
document.addEventListener('click', (e) => {
  if (filterPop.classList.contains('open') && !filterPop.contains(e.target) && e.target !== $('btnColFilter') && !$('btnColFilter').contains(e.target)) {
    closeFilterPopover()
  }
})

// Synchronized scrolling
$('timelineScroll').addEventListener('scroll', () => {
  $('timelineHeader').scrollLeft = $('timelineScroll').scrollLeft
  $('treeBody').scrollTop = $('timelineScroll').scrollTop
})
$('treeBody').addEventListener('scroll', () => {
  $('timelineScroll').scrollTop = $('treeBody').scrollTop
})

// Toolbar actions
document.querySelectorAll('[data-zoom]').forEach((btn) => {
  btn.onclick = () => {
    zoom = btn.dataset.zoom
    document.querySelectorAll('[data-zoom]').forEach((b) => b.classList.toggle('active', b === btn))
    renderAll()
  }
})

$('btnCritical').onclick = () => {
  showCritical = !showCritical
  $('btnCritical').classList.toggle('active', showCritical)
  $('btnCritical').setAttribute('aria-pressed', String(showCritical))
  renderAll()
}

$('btnWeekends').onclick = () => {
  skipWeekends = !skipWeekends
  $('btnWeekends').classList.toggle('active', skipWeekends)
  $('btnWeekends').setAttribute('aria-pressed', String(skipWeekends))
  renderAll()
}

$('btnBaseline').onclick = () => {
  showBaseline = !showBaseline
  $('btnBaseline').classList.toggle('active', showBaseline)
  $('btnBaseline').setAttribute('aria-pressed', String(showBaseline))
  renderAll()
}

$('btnSaveBaseline').onclick = () => {
  const res = executeToolbarAction('baseline-capture', { store, captureBaseline })
  if (!res.accepted) return
  syncUndoButtons()
  showToast('Captured baseline for ' + res.changed + ' task(s)')
  if (!showBaseline) $('btnBaseline').click()
  else renderAll()
}

const runTbAction = (actionId, okMsg) => {
  const res = executeToolbarAction(actionId, {
    store,
    selectedTaskId,
    calendar: calendar(),
    zoomLevels: DEMO_ZOOM_LEVELS,
    currentZoom: zoom,
    scheduleDocument,
    captureBaseline,
    onExpandParent: (pid) => expanded.add(pid),
  })
  if (res.expanded) {
    expanded = res.expanded
    renderAll()
    return
  }
  if (res.zoom) {
    zoom = res.zoom
    renderAll()
    return
  }
  syncUndoButtons()
  if (res.accepted) {
    if (actionId === 'delete-task') {
      selectedTaskId = store.getSnapshot().document.tasks[0]?.id ?? null
    }
    if (okMsg) showToast(okMsg)
    renderAll()
  }
}

$('btnTbDelete').onclick = () => runTbAction('delete-task', 'Deleted task')
$('btnTbUp').onclick = () => runTbAction('move-up', 'Moved up')
$('btnTbDown').onclick = () => runTbAction('move-down', 'Moved down')
$('btnTbOutdent').onclick = () => runTbAction('outdent', 'Outdented task')
$('btnTbIndent').onclick = () => runTbAction('indent', 'Indented task')
$('btnExpandAll').onclick = () => runTbAction('expand-all')
$('btnCollapseAll').onclick = () => runTbAction('collapse-all')
$('btnZoomIn').onclick = () => runTbAction('zoom-in')
$('btnZoomOut').onclick = () => runTbAction('zoom-out')
$('btnFit').onclick = () => {
  $('timelineScroll').scrollTo({ left: 0, behavior: 'smooth' })
  showToast('Fit to project start')
}
$('btnToday').onclick = () => {
  const doc = store.getSnapshot().document
  const scale = getScale()
  const rawRange = datedTaskRange(doc)
  const padDays = zoom === 'day' ? 3 : zoom === 'week' ? 7 : zoom === 'quarter' ? 45 : 15
  const start = rawRange.start - padDays * DAY
  const x = distanceInPixels(start, d('2025-01-16'), scale)
  $('timelineScroll').scrollTo({ left: Math.max(0, x - 200), behavior: 'smooth' })
}
$('btnTbFilter').onclick = (e) => {
  e.stopPropagation()
  if (window.innerWidth <= 720) {
    $('treePane').classList.add('drawer-open')
    $('drawerBackdrop').classList.add('open')
  }
  $('btnColFilter').click()
}

// Import (JSON / CSV / MS Project XML via @zelyro/gantt/interop)
$('btnImport').onclick = () => $('importFileInput').click()
$('importFileInput').onchange = async (e) => {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    const text = await file.text()
    let nextDoc
    if (file.name.endsWith('.csv')) nextDoc = parseCsvTasks(text, { projectName: file.name })
    else if (file.name.endsWith('.xml')) nextDoc = parseMspXml(text, { projectName: file.name })
    else nextDoc = migrateDocument(JSON.parse(text))
    store = createGanttStore(nextDoc)
    expanded = new Set(nextDoc.tasks.filter((t) => t.kind === 'summary').map((t) => t.id))
    selectedTaskId = nextDoc.tasks[0]?.id ?? null
    controller = createControllerForStore()
    syncUndoButtons()
    showToast('Imported ' + nextDoc.tasks.length + ' task(s) from ' + file.name)
    renderAll()
  } catch (err) {
    showToast('Import failed: ' + (err?.message || 'Invalid file'))
  }
}

// Export dropdown menu (JSON / CSV / MS Project XML)
const exportMenu = $('exportMenu')
const closeExportMenu = () => {
  exportMenu.classList.remove('open')
  $('btnExportMenu').setAttribute('aria-expanded', 'false')
}
$('btnExportMenu').onclick = (e) => {
  e.stopPropagation()
  const willOpen = !exportMenu.classList.contains('open')
  if (willOpen) {
    const rect = $('btnExportMenu').getBoundingClientRect()
    exportMenu.style.top = (rect.bottom + 4) + 'px'
    exportMenu.style.left = Math.max(8, Math.min(window.innerWidth - 180, rect.right - 168)) + 'px'
    exportMenu.classList.add('open')
    $('btnExportMenu').setAttribute('aria-expanded', 'true')
  } else {
    closeExportMenu()
  }
}
exportMenu.querySelectorAll('[data-export]').forEach((btn) => {
  btn.onclick = () => {
    const fmt = btn.dataset.export
    const doc = store.getSnapshot().document
    let content = ''
    let mime = 'application/json'
    let ext = 'json'
    if (fmt === 'csv') {
      content = exportToCsv(doc)
      mime = 'text/csv'
      ext = 'csv'
    } else if (fmt === 'xml') {
      content = exportToMspXml(doc)
      mime = 'application/xml'
      ext = 'xml'
    } else {
      content = JSON.stringify(doc, null, 2)
    }
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'zelyro-gantt-document.' + ext
    a.click()
    URL.revokeObjectURL(url)
    closeExportMenu()
    showToast('Exported ' + ext.toUpperCase())
  }
})
document.addEventListener('click', (e) => {
  if (exportMenu.classList.contains('open') && !exportMenu.contains(e.target) && !$('btnExportMenu').contains(e.target)) {
    closeExportMenu()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && exportMenu.classList.contains('open')) {
    closeExportMenu()
  }
})

$('btnAutoSchedule').onclick = () => {
  const doc = store.getSnapshot().document
  const cal = calendar()
  const res = scheduleDocument(doc, cal ? { calendar: cal } : {})
  const fatal = res.diagnostics.find((diag) => diag.severity === 'error')
  if (fatal) {
    showToast(fatal.message)
    return
  }
  if (!res.changes.length) {
    const warn = res.diagnostics.find((diag) => diag.severity === 'warning')
    showToast(warn ? warn.message : 'Schedule already satisfies all constraints')
    return
  }
  const cmds = res.changes.map((c) => ({
    type: 'task.update',
    taskId: c.taskId,
    patch: { start: c.toStart, end: c.toEnd },
  }))
  const warnCount = res.diagnostics.filter((diag) => diag.severity === 'warning').length
  const note = warnCount ? ' (' + warnCount + ' warning' + (warnCount > 1 ? 's' : '') + ')' : ' (1 undo step)'
  commitCommand({ type: 'batch', commands: cmds }, 'Scheduled ' + res.changes.length + ' task(s)' + note)
  renderAll()
}

$('btnUndo').onclick = () => {
  if (store.undo()) {
    syncUndoButtons()
    showToast('Undid last action')
    renderAll()
  }
}

$('btnRedo').onclick = () => {
  if (store.redo()) {
    syncUndoButtons()
    showToast('Redid action')
    renderAll()
  }
}

$('btnReset').onclick = () => {
  store = createGanttStore(createDemoDocument())
  expanded = new Set(['phase-1', 'phase-2', 'phase-3'])
  selectedTaskId = 'core-api'
  controller = createControllerForStore()
  syncUndoButtons()
  showToast('Demo reset')
  renderAll()
}

$('themeToggle').onclick = () => {
  const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  applyTheme(current === 'light' ? 'dark' : 'light')
}

// Add Task modal
const modal = $('taskModal')
$('btnAddTask').onclick = () => {
  const summaries = store.getSnapshot().document.tasks.filter((t) => t.kind === 'summary')
  $('newParent').innerHTML = '<option value="">(Root)</option>' + summaries.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('')
  $('newName').value = ''
  $('newKind').value = 'task'
  $('newStart').value = '2025-01-20'
  $('newEnd').value = '2025-01-24'
  modal.classList.add('open')
  $('newName').focus()
}
$('btnCancelModal').onclick = () => modal.classList.remove('open')
modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open') })
$('newKind').onchange = () => {
  $('newEnd').disabled = $('newKind').value === 'milestone'
  if ($('newKind').value === 'milestone') $('newEnd').value = $('newStart').value
}
$('taskForm').onsubmit = (e) => {
  e.preventDefault()
  const name = $('newName').value.trim()
  const kind = $('newKind').value
  const parentId = $('newParent').value || undefined
  const id = 'task-' + Date.now().toString(36)
  const task = { id, kind, name, ...(parentId ? { parentId } : {}) }
  if (kind !== 'summary') {
    task.start = d($('newStart').value)
    task.end = kind === 'milestone' ? task.start : d($('newEnd').value)
    task.progress = 0
  }
  if (commitCommand({ type: 'task.create', task }, 'Created ' + name)) {
    if (kind === 'summary') expanded.add(id)
    selectedTaskId = id
    modal.classList.remove('open')
    renderAll()
  }
}

// Responsive drawers
function closeDrawers() {
  $('treePane').classList.remove('drawer-open')
  $('inspectorPane').classList.remove('drawer-open')
  $('drawerBackdrop').classList.remove('open')
}
$('btnOpenTree').onclick = () => {
  closeDrawers()
  $('treePane').classList.add('drawer-open')
  $('drawerBackdrop').classList.add('open')
}
$('btnCloseTree').onclick = closeDrawers
$('btnOpenInspector').onclick = () => {
  closeDrawers()
  $('inspectorPane').classList.add('drawer-open')
  $('drawerBackdrop').classList.add('open')
}
$('btnCloseInspector').onclick = closeDrawers
$('drawerBackdrop').onclick = closeDrawers

// Keyboard shortcuts (via headless controller)
window.addEventListener('keydown', (e) => {
  const inInput = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)
  if (e.key === 'Escape') {
    if (filterPop.classList.contains('open')) {
      closeFilterPopover()
      return
    }
    const ctrlRes = controller.handleKeyDown({ key: 'Escape' })
    if (ctrlRes.handled) {
      dragPreviewState = null
      linkGhost = null
      renderAll()
      return
    }
    modal.classList.remove('open')
    closeDrawers()
    return
  }
  if (inInput) return
  controller.focusTask(selectedTaskId)
  const res = controller.handleKeyDown({
    key: e.key,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    shiftKey: e.shiftKey,
    altKey: e.altKey,
  })
  if (res.handled) {
    e.preventDefault()
    if (res.taskId) selectedTaskId = res.taskId
    syncUndoButtons()
    renderAll()
  }
})

// Boot
applyTheme(localStorage.getItem('zelyro-gantt-theme') || 'dark')
syncUndoButtons()
renderAll()
