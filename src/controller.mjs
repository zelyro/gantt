import { createTimelineScale, timeAtPixels } from './time.mjs'
import { flattenVisibleTasks } from './layout.mjs'

const CTRL_DAY_MS = 86_400_000
const CTRL_GESTURE_MODES = new Set(['move', 'resize-start', 'resize-end', 'link'])

function getRowAriaProps(task, meta = {}) {
  const index = meta.index ?? 0
  const depth = meta.depth ?? 0
  const isSelected = Boolean(meta.isSelected)
  const props = {
    role: 'row',
    'aria-level': depth + 1,
    'aria-rowindex': index + 1,
    'aria-selected': isSelected,
    'aria-label': task?.name ?? '',
  }
  if (Number.isFinite(meta.totalRows)) {
    props['aria-setsize'] = meta.totalRows
  }
  if (task?.kind === 'summary') {
    props['aria-expanded'] = Boolean(meta.isExpanded)
  }
  return props
}

function getBarAriaProps(task, meta = {}) {
  const isSelected = Boolean(meta.isSelected)
  const isInteractive = task?.kind === 'task'
  const pct = Math.round((task?.progress ?? 0) * 100)
  const parts = [task?.name ?? '']
  if (meta.startLabel && meta.endLabel) {
    parts.push(meta.startLabel === meta.endLabel ? meta.startLabel : `${meta.startLabel} to ${meta.endLabel}`)
  } else if (meta.startLabel) {
    parts.push(meta.startLabel)
  }
  if (task?.kind === 'task') parts.push(`${pct}% complete`)
  if (meta.isCritical) parts.push('critical path')
  return {
    role: isInteractive ? 'slider' : 'img',
    tabindex: isSelected ? 0 : -1,
    'aria-label': task?.name ?? '',
    'aria-selected': isSelected,
    'aria-roledescription': task?.kind === 'milestone' ? 'milestone' : task?.kind === 'summary' ? 'summary bar' : 'task bar',
    'aria-valuetext': parts.filter(Boolean).join(', '),
  }
}

function createGanttController(store, options = {}) {
  let getScale = typeof options.getScale === 'function'
    ? options.getScale
    : () => options.scale ?? createTimelineScale({ unit: 'day', pixelsPerStep: 44, timeZone: 'UTC' })
  let getCalendar = typeof options.getCalendar === 'function'
    ? options.getCalendar
    : () => options.calendar ?? null
  let getExpanded = typeof options.getExpanded === 'function'
    ? options.getExpanded
    : () => options.expanded
  const minDurationMs = Number.isFinite(options.minDurationMs) && options.minDurationMs >= 0
    ? options.minDurationMs
    : CTRL_DAY_MS
  const snapToWorkingDay = Boolean(options.snapToWorkingDay)
  const allowDelete = Boolean(options.allowDelete)
  const onToggleExpand = typeof options.onToggleExpand === 'function' ? options.onToggleExpand : null
  const onCommit = typeof options.onCommit === 'function' ? options.onCommit : null
  const makeLinkId = typeof options.makeLinkId === 'function'
    ? options.makeLinkId
    : (predId, succId, type) => `dep-${predId}-${succId}-${type.toLowerCase()}-${Date.now().toString(36)}`

  const listeners = new Set()
  let active = null
  let state = {
    activeGesture: null,
    previewState: null,
    previewCommand: null,
    previewAccepted: false,
    previewDiagnostics: [],
    selectedTaskId: options.initialSelectedTaskId ?? null,
    focusedTaskId: options.initialFocusedTaskId ?? options.initialSelectedTaskId ?? null,
  }

  const getState = () => ({
    ...state,
    activeGesture: state.activeGesture ? { ...state.activeGesture } : null,
    previewDiagnostics: [...state.previewDiagnostics],
  })

  const notify = () => {
    const snapshot = getState()
    for (const listener of listeners) listener(snapshot)
  }

  const subscribe = (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  const snapTime = (rawTime, scale, cal) => {
    let next = scale.snap(rawTime)
    if (snapToWorkingDay && cal) next = cal.nextWorkingDay(next)
    return next
  }

  const clearPreview = () => {
    active = null
    state = {
      ...state,
      activeGesture: null,
      previewState: null,
      previewCommand: null,
      previewAccepted: false,
      previewDiagnostics: [],
    }
  }

  const selectTask = (taskId) => {
    const next = taskId ?? null
    if (state.selectedTaskId === next && state.focusedTaskId === next) return
    state = { ...state, selectedTaskId: next, focusedTaskId: next }
    notify()
  }

  const focusTask = (taskId) => {
    const next = taskId ?? null
    if (state.focusedTaskId === next) return
    state = { ...state, focusedTaskId: next }
    notify()
  }

  const startGesture = (input) => {
    if (!input || !CTRL_GESTURE_MODES.has(input.mode)) return false
    if (!Number.isFinite(input.clientX)) return false
    const doc = store.getSnapshot().document
    const task = doc.tasks.find((t) => t.id === input.taskId)
    if (!task) return false
    if (input.mode === 'move' && task.kind === 'summary') return false
    if ((input.mode === 'resize-start' || input.mode === 'resize-end') && task.kind !== 'task') return false
    if (input.mode !== 'link' && (!Number.isFinite(task.start) || !Number.isFinite(task.end))) return false

    const linkType = input.linkType ?? 'FS'
    active = {
      mode: input.mode,
      taskId: task.id,
      startX: input.clientX,
      startY: input.clientY ?? 0,
      origStart: task.start,
      origEnd: task.end,
      duration: Number.isFinite(task.start) && Number.isFinite(task.end) ? task.end - task.start : 0,
      linkType,
      scale: getScale(),
      calendar: getCalendar(),
    }
    state = {
      ...state,
      selectedTaskId: task.id,
      focusedTaskId: task.id,
      activeGesture: {
        mode: input.mode,
        taskId: task.id,
        startX: input.clientX,
        startY: input.clientY ?? 0,
        currentX: input.clientX,
        currentY: input.clientY ?? 0,
        deltaX: 0,
        ...(input.mode === 'link' ? { linkType, targetTaskId: null } : {}),
      },
      previewState: null,
      previewCommand: null,
      previewAccepted: false,
      previewDiagnostics: [],
    }
    notify()
    return true
  }

  const updateGesture = (input) => {
    if (!active || !input || !Number.isFinite(input.clientX)) return getState()
    const currentX = input.clientX
    const currentY = input.clientY ?? active.startY
    const deltaX = currentX - active.startX
    const { mode, taskId, origStart, origEnd, duration, scale, calendar, linkType } = active

    let command = null
    let previewState = null
    let previewAccepted = false
    let previewDiagnostics = []

    if (mode === 'link') {
      const targetTaskId = input.targetTaskId ?? null
      if (targetTaskId && targetTaskId !== taskId) {
        const doc = store.getSnapshot().document
        const alreadyExists = doc.dependencies.some(
          (d) => d.predecessorId === taskId && d.successorId === targetTaskId && d.type === linkType,
        )
        if (alreadyExists) {
          previewAccepted = false
          previewDiagnostics = [{
            code: 'dependency.duplicate',
            message: `Dependency ${linkType} already exists between ${taskId} and ${targetTaskId}`,
            severity: 'error',
          }]
        } else {
          command = {
            type: 'dependency.create',
            dependency: {
              id: makeLinkId(taskId, targetTaskId, linkType),
              predecessorId: taskId,
              successorId: targetTaskId,
              type: linkType,
            },
          }
          const res = store.preview(command)
          previewAccepted = res.accepted
          previewDiagnostics = res.diagnostics
          if (res.accepted) previewState = res.state
        }
      } else if (targetTaskId === taskId) {
        previewAccepted = false
        previewDiagnostics = [{
          code: 'dependency.self',
          message: 'A dependency cannot connect a task to itself',
          severity: 'error',
        }]
      }
      state = {
        ...state,
        activeGesture: {
          mode,
          taskId,
          startX: active.startX,
          startY: active.startY,
          currentX,
          currentY,
          deltaX,
          linkType,
          targetTaskId,
        },
        previewState,
        previewCommand: previewAccepted ? command : null,
        previewAccepted,
        previewDiagnostics,
      }
      notify()
      return getState()
    }

    if (mode === 'move') {
      const rawStart = timeAtPixels(origStart, deltaX, scale)
      const nextStart = Math.max(0, snapTime(rawStart, scale, calendar))
      if (nextStart !== origStart) {
        command = {
          type: 'task.update',
          taskId,
          patch: { start: nextStart, end: nextStart + duration },
        }
      }
    } else if (mode === 'resize-start') {
      const rawStart = timeAtPixels(origStart, deltaX, scale)
      const maxStart = Math.max(0, origEnd - minDurationMs)
      const nextStart = Math.max(0, Math.min(maxStart, snapTime(rawStart, scale, calendar)))
      if (nextStart !== origStart) {
        command = {
          type: 'task.update',
          taskId,
          patch: { start: nextStart },
        }
      }
    } else if (mode === 'resize-end') {
      const rawEnd = timeAtPixels(origEnd, deltaX, scale)
      const minEnd = origStart + minDurationMs
      const nextEnd = Math.max(minEnd, snapTime(rawEnd, scale, calendar))
      if (nextEnd !== origEnd) {
        command = {
          type: 'task.update',
          taskId,
          patch: { end: nextEnd },
        }
      }
    }

    if (command) {
      const res = store.preview(command)
      previewAccepted = res.accepted
      previewDiagnostics = res.diagnostics
      if (res.accepted) previewState = res.state
    }

    state = {
      ...state,
      activeGesture: {
        mode,
        taskId,
        startX: active.startX,
        startY: active.startY,
        currentX,
        currentY,
        deltaX,
      },
      previewState,
      previewCommand: previewAccepted ? command : null,
      previewAccepted,
      previewDiagnostics,
    }
    notify()
    return getState()
  }

  const commitGesture = () => {
    if (!active) return null
    const gesture = state.activeGesture
    const command = state.previewCommand
    const accepted = state.previewAccepted
    clearPreview()
    let result = null
    if (command && accepted) {
      result = store.dispatch(command)
      if (onCommit) onCommit(result, gesture, command)
    }
    notify()
    return result
  }

  const cancelGesture = () => {
    if (!active) return false
    clearPreview()
    notify()
    return true
  }

  const handleKeyDown = (event) => {
    if (!event || typeof event.key !== 'string') return { handled: false }
    const key = event.key
    const lower = key.toLowerCase()

    if (key === 'Escape') {
      if (active) {
        cancelGesture()
        return { handled: true, action: 'cancel-gesture' }
      }
      return { handled: false }
    }

    if ((event.ctrlKey || event.metaKey) && lower === 'z') {
      if (event.shiftKey) {
        const ok = store.redo()
        return { handled: true, action: 'redo', accepted: ok }
      }
      const ok = store.undo()
      return { handled: true, action: 'undo', accepted: ok }
    }

    const doc = store.getSnapshot().document
    const expandedSet = getExpanded()
    const visible = flattenVisibleTasks(doc.tasks, expandedSet)
    const currentId = state.focusedTaskId ?? state.selectedTaskId ?? visible[0]?.task.id ?? null
    const currentIndex = visible.findIndex((row) => row.task.id === currentId)
    const currentTask = currentIndex >= 0 ? visible[currentIndex].task : null

    if (event.altKey && currentTask) {
      const siblings = doc.tasks.filter((t) => (t.parentId ?? null) === (currentTask.parentId ?? null))
      const sibIdx = siblings.findIndex((t) => t.id === currentTask.id)
      if (key === 'ArrowUp' && sibIdx > 0) {
        const res = store.dispatch({ type: 'task.move', taskId: currentTask.id, beforeTaskId: siblings[sibIdx - 1].id })
        if (onCommit) onCommit(res, null, { type: 'task.move' })
        return { handled: true, action: 'move-up', accepted: res.accepted }
      }
      if (key === 'ArrowDown' && sibIdx >= 0 && sibIdx < siblings.length - 1) {
        const res = store.dispatch({ type: 'task.move', taskId: currentTask.id, afterTaskId: siblings[sibIdx + 1].id })
        if (onCommit) onCommit(res, null, { type: 'task.move' })
        return { handled: true, action: 'move-down', accepted: res.accepted }
      }
      if (key === 'ArrowRight' && sibIdx > 0 && siblings[sibIdx - 1].kind === 'summary') {
        const targetParentId = siblings[sibIdx - 1].id
        if (onToggleExpand) onToggleExpand(targetParentId, true)
        const res = store.dispatch({ type: 'task.move', taskId: currentTask.id, parentId: targetParentId })
        if (onCommit) onCommit(res, null, { type: 'task.move' })
        return { handled: true, action: 'indent', accepted: res.accepted }
      }
      if (key === 'ArrowLeft' && currentTask.parentId) {
        const parent = doc.tasks.find((t) => t.id === currentTask.parentId)
        const nextParent = parent?.parentId ?? null
        const res = store.dispatch({
          type: 'task.move',
          taskId: currentTask.id,
          parentId: nextParent,
          afterTaskId: currentTask.parentId,
        })
        if (onCommit) onCommit(res, null, { type: 'task.move' })
        return { handled: true, action: 'outdent', accepted: res.accepted }
      }
      return { handled: false }
    }

    if (key === 'ArrowDown' && visible.length) {
      const nextIdx = Math.min(visible.length - 1, currentIndex < 0 ? 0 : currentIndex + 1)
      selectTask(visible[nextIdx].task.id)
      return { handled: true, action: 'focus-next', taskId: visible[nextIdx].task.id }
    }

    if (key === 'ArrowUp' && visible.length) {
      const nextIdx = Math.max(0, currentIndex < 0 ? 0 : currentIndex - 1)
      selectTask(visible[nextIdx].task.id)
      return { handled: true, action: 'focus-prev', taskId: visible[nextIdx].task.id }
    }

    if (key === 'ArrowRight' && currentTask?.kind === 'summary' && onToggleExpand) {
      onToggleExpand(currentTask.id, true)
      return { handled: true, action: 'expand', taskId: currentTask.id }
    }

    if (key === 'ArrowLeft' && currentTask?.kind === 'summary' && onToggleExpand) {
      onToggleExpand(currentTask.id, false)
      return { handled: true, action: 'collapse', taskId: currentTask.id }
    }

    if ((key === 'Delete' || key === 'Backspace') && allowDelete && currentTask) {
      const res = store.dispatch({
        type: 'task.delete',
        taskId: currentTask.id,
        cascade: currentTask.kind === 'summary',
      })
      if (res.accepted) {
        const remaining = store.getSnapshot().document.tasks
        selectTask(remaining[0]?.id ?? null)
      }
      if (onCommit) onCommit(res, null, { type: 'task.delete' })
      return { handled: true, action: 'delete', accepted: res.accepted }
    }

    return { handled: false }
  }

  return {
    getState,
    subscribe,
    selectTask,
    focusTask,
    startGesture,
    updateGesture,
    commitGesture,
    cancelGesture,
    handleKeyDown,
  }
}

export {
  createGanttController,
  getRowAriaProps,
  getBarAriaProps,
}
