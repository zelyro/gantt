const TOOLBAR_ZOOM_ORDER = Object.freeze(['hour', 'day', 'week', 'month', 'quarter', 'year'])

const DEFAULT_TOOLBAR_ITEMS = [
  { id: 'undo', group: 'edit', label: 'Undo', shortcut: 'Ctrl+Z' },
  { id: 'redo', group: 'edit', label: 'Redo', shortcut: 'Ctrl+Shift+Z' },
  { id: 'add-task', group: 'edit', label: 'Task', primary: false },
  { id: 'delete-task', group: 'edit', label: 'Delete', danger: true },

  { id: 'move-up', group: 'wbs', label: 'Move up', shortcut: 'Alt+Up' },
  { id: 'move-down', group: 'wbs', label: 'Move down', shortcut: 'Alt+Down' },
  { id: 'outdent', group: 'wbs', label: 'Outdent', shortcut: 'Alt+Left' },
  { id: 'indent', group: 'wbs', label: 'Indent', shortcut: 'Alt+Right' },
  { id: 'expand-all', group: 'wbs', label: 'Expand all' },
  { id: 'collapse-all', group: 'wbs', label: 'Collapse all' },

  { id: 'zoom-out', group: 'view', label: 'Zoom out' },
  { id: 'zoom-in', group: 'view', label: 'Zoom in' },
  { id: 'fit-project', group: 'view', label: 'Fit' },
  { id: 'scroll-today', group: 'view', label: 'Today' },

  { id: 'auto-schedule', group: 'schedule', label: 'Auto-Schedule', primary: true },
  { id: 'critical-path', group: 'schedule', label: 'Critical Path', toggle: true },
  { id: 'skip-weekends', group: 'schedule', label: 'Skip Weekends', toggle: true },
  { id: 'baseline-toggle', group: 'schedule', label: 'Baselines', toggle: true },
  { id: 'baseline-capture', group: 'schedule', label: 'Set Baseline' },

  { id: 'filter', group: 'data', label: 'Filter', toggle: true },
  { id: 'import', group: 'data', label: 'Import' },
  { id: 'export-json', group: 'data', label: 'Export JSON' },
  { id: 'export-csv', group: 'data', label: 'Export CSV' },
  { id: 'export-xml', group: 'data', label: 'Export XML' },
  { id: 'reset', group: 'data', label: 'Reset' },
]

function createDefaultToolbarItems(overrides = {}) {
  return DEFAULT_TOOLBAR_ITEMS.map((item) => {
    const patch = overrides[item.id]
    return patch ? { ...item, ...patch } : { ...item }
  })
}

function getToolbarState(store, viewState = {}) {
  const snapshot = store.getSnapshot()
  const doc = snapshot.document
  const tasks = doc.tasks || []
  const selectedTaskId = viewState.selectedTaskId ?? null
  const task = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : null
  const siblings = task
    ? tasks.filter((t) => (t.parentId ?? null) === (task.parentId ?? null))
    : []
  const sibIdx = task ? siblings.findIndex((t) => t.id === task.id) : -1
  const prevSiblingSummary = sibIdx > 0 && siblings[sibIdx - 1].kind === 'summary'
    ? siblings[sibIdx - 1]
    : null
  const hasSummaries = tasks.some((t) => t.kind === 'summary')
  const zoomOrder = Array.isArray(viewState.zoomLevels) && viewState.zoomLevels.length
    ? viewState.zoomLevels
    : TOOLBAR_ZOOM_ORDER
  const zoom = viewState.zoom ?? 'day'
  const zoomIdx = zoomOrder.indexOf(zoom)
  const canZoomIn = zoomIdx > 0
  const canZoomOut = zoomIdx >= 0 && zoomIdx < zoomOrder.length - 1

  const disabled = {
    undo: !store.canUndo(),
    redo: !store.canRedo(),
    'delete-task': !task,
    'move-up': !(task && sibIdx > 0),
    'move-down': !(task && sibIdx >= 0 && sibIdx < siblings.length - 1),
    outdent: !(task && Boolean(task.parentId)),
    indent: !(task && Boolean(prevSiblingSummary)),
    'expand-all': !hasSummaries,
    'collapse-all': !hasSummaries,
    'zoom-in': !canZoomIn,
    'zoom-out': !canZoomOut,
  }

  const active = {
    'critical-path': Boolean(viewState.showCritical),
    'skip-weekends': Boolean(viewState.skipWeekends),
    'baseline-toggle': Boolean(viewState.showBaseline),
    filter: Boolean(viewState.filterActive),
  }

  return {
    items: createDefaultToolbarItems(viewState.overrides),
    disabled,
    active,
    canZoomIn,
    canZoomOut,
    selectedTaskId,
  }
}

function getToolbarItemAriaProps(item, state = {}) {
  const isDisabled = Boolean(state.disabled?.[item.id])
  const isActive = Boolean(state.active?.[item.id])
  const label = item.shortcut ? `${item.label} (${item.shortcut})` : item.label
  const props = {
    'aria-label': item.label,
    title: label,
  }
  if (isDisabled) props['aria-disabled'] = true
  if (item.toggle) props['aria-pressed'] = isActive
  return props
}

function executeToolbarAction(actionId, context = {}) {
  const { store, selectedTaskId, calendar, zoomLevels = TOOLBAR_ZOOM_ORDER, currentZoom = 'day' } = context
  if (!store) return { handled: false, accepted: false }
  const doc = store.getSnapshot().document
  const tasks = doc.tasks || []
  const task = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : null
  const siblings = task
    ? tasks.filter((t) => (t.parentId ?? null) === (task.parentId ?? null))
    : []
  const sibIdx = task ? siblings.findIndex((t) => t.id === task.id) : -1

  switch (actionId) {
    case 'undo':
      return { handled: true, accepted: store.undo() }
    case 'redo':
      return { handled: true, accepted: store.redo() }
    case 'move-up': {
      if (!task || sibIdx <= 0) return { handled: true, accepted: false }
      return {
        handled: true,
        ...store.dispatch({ type: 'task.move', taskId: task.id, beforeTaskId: siblings[sibIdx - 1].id }),
      }
    }
    case 'move-down': {
      if (!task || sibIdx < 0 || sibIdx >= siblings.length - 1) return { handled: true, accepted: false }
      return {
        handled: true,
        ...store.dispatch({ type: 'task.move', taskId: task.id, afterTaskId: siblings[sibIdx + 1].id }),
      }
    }
    case 'outdent': {
      if (!task || !task.parentId) return { handled: true, accepted: false }
      const parent = tasks.find((t) => t.id === task.parentId)
      return {
        handled: true,
        ...store.dispatch({
          type: 'task.move',
          taskId: task.id,
          parentId: parent?.parentId ?? null,
          afterTaskId: task.parentId,
        }),
      }
    }
    case 'indent': {
      if (!task || sibIdx <= 0 || siblings[sibIdx - 1].kind !== 'summary') {
        return { handled: true, accepted: false }
      }
      const targetParent = siblings[sibIdx - 1]
      if (typeof context.onExpandParent === 'function') context.onExpandParent(targetParent.id)
      return {
        handled: true,
        ...store.dispatch({ type: 'task.move', taskId: task.id, parentId: targetParent.id }),
      }
    }
    case 'delete-task': {
      if (!task) return { handled: true, accepted: false }
      return {
        handled: true,
        ...store.dispatch({ type: 'task.delete', taskId: task.id, cascade: task.kind === 'summary' }),
      }
    }
    case 'expand-all': {
      const next = new Set(tasks.filter((t) => t.kind === 'summary').map((t) => t.id))
      return { handled: true, accepted: true, expanded: next }
    }
    case 'collapse-all':
      return { handled: true, accepted: true, expanded: new Set() }
    case 'zoom-in': {
      const idx = zoomLevels.indexOf(currentZoom)
      if (idx <= 0) return { handled: true, accepted: false, zoom: currentZoom }
      return { handled: true, accepted: true, zoom: zoomLevels[idx - 1] }
    }
    case 'zoom-out': {
      const idx = zoomLevels.indexOf(currentZoom)
      if (idx < 0 || idx >= zoomLevels.length - 1) return { handled: true, accepted: false, zoom: currentZoom }
      return { handled: true, accepted: true, zoom: zoomLevels[idx + 1] }
    }
    case 'auto-schedule': {
      if (typeof context.scheduleDocument !== 'function') return { handled: false, accepted: false }
      const res = context.scheduleDocument(doc, calendar ? { calendar } : {})
      const fatal = res.diagnostics.find((d) => d.severity === 'error')
      if (fatal) return { handled: true, accepted: false, diagnostics: res.diagnostics }
      if (!res.changes.length) return { handled: true, accepted: true, changed: 0, diagnostics: res.diagnostics }
      const commands = res.changes.map((c) => ({
        type: 'task.update',
        taskId: c.taskId,
        patch: { start: c.toStart, end: c.toEnd },
      }))
      return {
        handled: true,
        changed: res.changes.length,
        ...store.dispatch({ type: 'batch', commands }),
      }
    }
    case 'baseline-capture': {
      if (typeof context.captureBaseline !== 'function') return { handled: false, accepted: false }
      const snapped = context.captureBaseline(doc)
      const commands = snapped.tasks
        .filter((t) => Number.isFinite(t.baselineStart) && Number.isFinite(t.baselineEnd))
        .map((t) => ({
          type: 'task.update',
          taskId: t.id,
          patch: { baselineStart: t.baselineStart, baselineEnd: t.baselineEnd },
        }))
      if (!commands.length) return { handled: true, accepted: false, changed: 0 }
      return {
        handled: true,
        changed: commands.length,
        ...store.dispatch({ type: 'batch', commands }),
      }
    }
    default:
      return { handled: false, accepted: false }
  }
}

export {
  TOOLBAR_ZOOM_ORDER,
  DEFAULT_TOOLBAR_ITEMS,
  createDefaultToolbarItems,
  getToolbarState,
  getToolbarItemAriaProps,
  executeToolbarAction,
}
