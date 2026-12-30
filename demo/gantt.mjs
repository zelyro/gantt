const TASK_KINDS = new Set(['task', 'summary', 'milestone'])
const DEPENDENCY_TYPES = new Set(['FS', 'SS', 'FF', 'SF'])
const COMMAND_TYPES = new Set([
  'task.create',
  'task.update',
  'task.delete',
  'dependency.create',
  'dependency.delete',
  'batch',
])

const clone = (value) => structuredClone(value)

function diagnostic(code, message, details = {}) {
  return { code, message, severity: 'error', ...details }
}

function assertDocumentShape(document) {
  if (!document || typeof document !== 'object') {
    return [diagnostic('document.invalid', 'Document must be an object')]
  }
  const errors = []
  if (document.schemaVersion !== 1) {
    errors.push(diagnostic('document.schema-version', 'schemaVersion must be 1'))
  }
  if (!document.project || typeof document.project !== 'object' || !isTaskId(document.project.id)) {
    errors.push(diagnostic('project.invalid', 'project.id must be a non-empty string'))
  }
  if (!Array.isArray(document.tasks)) {
    errors.push(diagnostic('tasks.invalid', 'tasks must be an array'))
  }
  if (!Array.isArray(document.dependencies)) {
    errors.push(diagnostic('dependencies.invalid', 'dependencies must be an array'))
  }
  return errors
}

function validateTasks(tasks) {
  const errors = []
  const ids = new Set()
  const byId = new Map()

  for (const task of tasks) {
    if (!task || typeof task !== 'object') {
      errors.push(diagnostic('task.invalid', 'Every task must be an object'))
      continue
    }
    if (!isTaskId(task.id)) {
      errors.push(diagnostic('task.id', 'Task id must be a non-empty string'))
    } else if (ids.has(task.id)) {
      errors.push(diagnostic('task.duplicate-id', `Duplicate task id: ${task.id}`, { taskIds: [task.id] }))
    } else {
      ids.add(task.id)
      byId.set(task.id, task)
    }
    if (!TASK_KINDS.has(task.kind)) {
      errors.push(diagnostic('task.kind', `Invalid task kind: ${task.kind}`, { taskIds: [task.id] }))
    }
    if (typeof task.name !== 'string') {
      errors.push(diagnostic('task.name', 'Task name must be a string', { taskIds: [task.id] }))
    }
    if (task.progress !== undefined && (!Number.isFinite(task.progress) || task.progress < 0 || task.progress > 1)) {
      errors.push(diagnostic('task.progress', 'Task progress must be between 0 and 1', { taskIds: [task.id] }))
    }
    if (task.start !== undefined && (!Number.isFinite(task.start) || task.start < 0)) {
      errors.push(diagnostic('task.start', 'Task start must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (task.end !== undefined && (!Number.isFinite(task.end) || task.end < 0)) {
      errors.push(diagnostic('task.end', 'Task end must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (task.start !== undefined && task.end !== undefined && task.end < task.start) {
      errors.push(diagnostic('task.date-range', 'Task end must be greater than or equal to start', { taskIds: [task.id] }))
    }
    if (task.kind === 'milestone' && task.start !== undefined && task.end !== undefined && task.start !== task.end) {
      errors.push(diagnostic('milestone.duration', 'A milestone must have zero duration', { taskIds: [task.id] }))
    }
  }

  for (const task of tasks) {
    if (task?.parentId === task?.id && isTaskId(task?.id)) {
      errors.push(diagnostic('task.parent-self', 'A task cannot be its own parent', { taskIds: [task.id] }))
    } else if (task?.parentId !== undefined && !byId.has(task.parentId)) {
      errors.push(diagnostic('task.parent-missing', `Parent task not found: ${task.parentId}`, { taskIds: [task.id] }))
    }
  }

  errors.push(
    ...findCycle(
      byId,
      (task) => (task.parentId === task.id ? undefined : task.parentId),
      'task.parent-cycle',
      'Task hierarchy contains a cycle',
    ),
  )
  return { errors, byId }
}

function findCycle(items, nextId, code, message) {
  const errors = []
  const visiting = new Set()
  const visited = new Set()

  const visit = (id, trail = []) => {
    if (visiting.has(id)) {
      const index = trail.indexOf(id)
      errors.push(diagnostic(code, message, { taskIds: trail.slice(index).concat(id) }))
      return
    }
    if (visited.has(id) || !items.has(id)) return
    visiting.add(id)
    const next = nextId(items.get(id))
    if (next !== undefined) visit(next, [...trail, id])
    visiting.delete(id)
    visited.add(id)
  }

  for (const id of items.keys()) visit(id)
  return errors
}

function validateDependencies(dependencies, tasks) {
  const errors = []
  const ids = new Set()
  const graph = new Map([...tasks.keys()].map((id) => [id, []]))

  for (const dependency of dependencies) {
    if (!dependency || typeof dependency !== 'object') {
      errors.push(diagnostic('dependency.invalid', 'Every dependency must be an object'))
      continue
    }
    if (!isTaskId(dependency.id)) {
      errors.push(diagnostic('dependency.id', 'Dependency id must be a non-empty string'))
    } else if (ids.has(dependency.id)) {
      errors.push(diagnostic('dependency.duplicate-id', `Duplicate dependency id: ${dependency.id}`))
    } else {
      ids.add(dependency.id)
    }
    if (!DEPENDENCY_TYPES.has(dependency.type)) {
      errors.push(diagnostic('dependency.type', `Unsupported dependency type: ${dependency.type}`))
    }
    const endpoints = [dependency.predecessorId, dependency.successorId]
    for (const endpoint of endpoints) {
      if (!tasks.has(endpoint)) {
        errors.push(diagnostic('dependency.task-missing', `Dependency endpoint not found: ${endpoint}`, { dependencyIds: [dependency.id] }))
      }
    }
    if (dependency.predecessorId === dependency.successorId) {
      errors.push(diagnostic('dependency.self', 'A dependency cannot connect a task to itself', { dependencyIds: [dependency.id] }))
    } else if (tasks.has(dependency.predecessorId) && tasks.has(dependency.successorId)) {
      graph.get(dependency.predecessorId).push(dependency.successorId)
    }
    if (dependency.lag !== undefined && (!Number.isFinite(dependency.lag) || dependency.lag < 0)) {
      errors.push(diagnostic('dependency.lag', 'Dependency lag must be a non-negative number', { dependencyIds: [dependency.id] }))
    }
  }

  errors.push(...findGraphCycle(graph))
  return errors
}

function findGraphCycle(graph) {
  const errors = []
  const visiting = new Set()
  const visited = new Set()
  const visit = (id, trail = []) => {
    if (visiting.has(id)) {
      const index = trail.indexOf(id)
      errors.push(diagnostic('dependency.cycle', 'Dependency graph contains a cycle', { taskIds: trail.slice(index).concat(id) }))
      return
    }
    if (visited.has(id)) return
    visiting.add(id)
    for (const next of graph.get(id) || []) visit(next, [...trail, id])
    visiting.delete(id)
    visited.add(id)
  }
  for (const id of graph.keys()) visit(id)
  return errors
}

function isTaskId(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function validateDocument(document) {
  const shapeErrors = assertDocumentShape(document)
  if (shapeErrors.length) return shapeErrors
  const taskResult = validateTasks(document.tasks)
  return [...taskResult.errors, ...validateDependencies(document.dependencies, taskResult.byId)]
}

function normalizeDocument(document) {
  const errors = validateDocument(document)
  if (errors.length) {
    const error = new Error('Cannot normalize an invalid Gantt document')
    error.diagnostics = errors
    throw error
  }
  return clone({
    schemaVersion: 1,
    project: clone(document.project),
    tasks: document.tasks.map((task) => ({ ...clone(task), progress: task.progress ?? 0 })),
    dependencies: document.dependencies.map((dependency) => clone(dependency)),
  })
}

function stateFromDocument(document) {
  return {
    document: normalizeDocument(document),
    revision: 0,
  }
}

function applyCommandOnDocument(document, command) {
  switch (command.type) {
    case 'task.create': {
      if (!command.task || typeof command.task !== 'object') {
        return [diagnostic('task.invalid', 'Every task must be an object')]
      }
      const nextTask = clone(command.task)
      nextTask.progress = nextTask.progress ?? 0
      document.tasks.push(nextTask)
      break
    }
    case 'task.update': {
      const task = document.tasks.find((item) => item.id === command.taskId)
      if (!task) return [diagnostic('task.not-found', `Task not found: ${command.taskId}`)]
      if (!command.patch || typeof command.patch !== 'object') {
        return [diagnostic('task.invalid', 'Task patch must be an object', { taskIds: [command.taskId] })]
      }
      const patch = clone(command.patch)
      if (Object.hasOwn(patch, 'id') && patch.id !== command.taskId) {
        return [diagnostic('task.id-immutable', 'Task id cannot be changed via task.update', { taskIds: [command.taskId] })]
      }
      Object.assign(task, patch)
      task.progress = task.progress ?? 0
      break
    }
    case 'task.delete': {
      const existing = document.tasks.find((task) => task.id === command.taskId)
      if (!existing) return [diagnostic('task.not-found', `Task not found: ${command.taskId}`)]
      const ids = new Set([command.taskId])
      if (command.cascade) {
        let changed = true
        while (changed) {
          changed = false
          for (const task of document.tasks) {
            if (task.parentId && ids.has(task.parentId) && !ids.has(task.id)) {
              ids.add(task.id)
              changed = true
            }
          }
        }
      }
      document.tasks = document.tasks.filter((task) => !ids.has(task.id))
      document.dependencies = document.dependencies.filter((dependency) => !ids.has(dependency.predecessorId) && !ids.has(dependency.successorId))
      break
    }
    case 'dependency.create':
      document.dependencies.push(clone(command.dependency))
      break
    case 'dependency.delete': {
      const before = document.dependencies.length
      document.dependencies = document.dependencies.filter((dependency) => dependency.id !== command.dependencyId)
      if (before === document.dependencies.length) return [diagnostic('dependency.not-found', `Dependency not found: ${command.dependencyId}`)]
      break
    }
    case 'batch': {
      if (!Array.isArray(command.commands)) {
        return [diagnostic('command.invalid', 'Batch commands must be an array')]
      }
      for (const inner of command.commands) {
        if (!inner || !COMMAND_TYPES.has(inner.type)) {
          return [diagnostic('command.unsupported', `Unsupported command: ${inner?.type}`)]
        }
        const innerErrors = applyCommandOnDocument(document, inner)
        if (innerErrors.length) return innerErrors
      }
      break
    }
    default:
      return [diagnostic('command.unsupported', `Unsupported command: ${command.type}`)]
  }
  return []
}

function applyCommand(state, command) {
  const document = clone(state.document)
  const commandErrors = applyCommandOnDocument(document, command)
  if (commandErrors.length) return { diagnostics: commandErrors }
  const diagnostics = validateDocument(document)
  return diagnostics.length ? { diagnostics } : { state: { document, revision: state.revision + 1 }, diagnostics: [] }
}

function createGanttStore(input) {
  let state = stateFromDocument(input)
  const listeners = new Set()
  const undoStack = []
  const redoStack = []

  const resultFor = (accepted, diagnostics = []) => ({
    accepted,
    diagnostics,
    state: getSnapshot(),
  })

  const getSnapshot = () => clone(state)
  const subscribe = (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  const preview = (command) => {
    if (!command || !COMMAND_TYPES.has(command.type)) return resultFor(false, [diagnostic('command.unsupported', `Unsupported command: ${command?.type}`)])
    const result = applyCommand(state, command)
    return result.state ? { ...resultFor(true), state: clone(result.state) } : resultFor(false, result.diagnostics)
  }
  const dispatch = (command) => {
    const result = preview(command)
    if (!result.accepted) return result
    undoStack.push(clone(state))
    redoStack.length = 0
    state = clone(result.state)
    const snapshot = getSnapshot()
    for (const listener of listeners) listener(snapshot)
    return { ...result, state: snapshot }
  }
  const undo = () => {
    const previous = undoStack.pop()
    if (!previous) return false
    redoStack.push(clone(state))
    state = previous
    const snapshot = getSnapshot()
    for (const listener of listeners) listener(snapshot)
    return true
  }
  const redo = () => {
    const next = redoStack.pop()
    if (!next) return false
    undoStack.push(clone(state))
    state = next
    const snapshot = getSnapshot()
    for (const listener of listeners) listener(snapshot)
    return true
  }

  return { getSnapshot, subscribe, preview, dispatch, undo, redo }
}

const TIME_UNITS = new Set(['day', 'week', 'month'])
const MAX_GUARD = 100000
const dtfCache = new Map()

function assertUnit(unit) {
  if (!TIME_UNITS.has(unit)) throw new Error(`Unsupported timeline unit: ${unit}`)
}

function assertFiniteTime(value, name) {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be a finite epoch millisecond value`)
}

function getPartsFormatter(timeZone) {
  const key = `parts:${timeZone}`
  if (!dtfCache.has(key)) {
    dtfCache.set(
      key,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    )
  }
  return dtfCache.get(key)
}

function getLabelFormatter(unit, locale, timeZone) {
  const key = `label:${unit}:${locale}:${timeZone}`
  if (!dtfCache.has(key)) {
    const formats = {
      day: { weekday: 'short', month: 'short', day: 'numeric' },
      week: { month: 'short', day: 'numeric' },
      month: { month: 'long', year: 'numeric' },
    }
    dtfCache.set(key, new Intl.DateTimeFormat(locale, { ...formats[unit], timeZone }))
  }
  return dtfCache.get(key)
}

function getZonedParts(epoch, timeZone) {
  if (timeZone === 'UTC') {
    const date = new Date(epoch)
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      weekday: date.getUTCDay(),
    }
  }
  const parts = getPartsFormatter(timeZone).formatToParts(new Date(epoch))
  const out = {}
  for (const part of parts) {
    if (part.type !== 'literal') out[part.type] = Number(part.value)
  }
  const hour = out.hour === 24 ? 0 : out.hour
  const weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay()
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour,
    minute: out.minute,
    second: out.second,
    weekday,
  }
}

function zonedOffsetMs(epoch, timeZone) {
  if (timeZone === 'UTC') return 0
  const parts = getZonedParts(epoch, timeZone)
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  const truncatedEpoch = Math.floor(epoch / 1000) * 1000
  return asUtc - truncatedEpoch
}

function zonedMidnightUtc(year, month, day, timeZone) {
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0, 0)
  if (timeZone === 'UTC') return guess
  const firstOffset = zonedOffsetMs(guess, timeZone)
  const candidate = guess - firstOffset
  const secondOffset = zonedOffsetMs(candidate, timeZone)
  return guess - secondOffset
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function calendarStart(epoch, unit, weekStartsOn = 1, timeZone = 'UTC') {
  const parts = getZonedParts(epoch, timeZone)
  if (unit === 'month') {
    return zonedMidnightUtc(parts.year, parts.month, 1, timeZone)
  }
  if (unit === 'week') {
    const delta = (parts.weekday - weekStartsOn + 7) % 7
    const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - delta))
    return zonedMidnightUtc(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate(), timeZone)
  }
  return zonedMidnightUtc(parts.year, parts.month, parts.day, timeZone)
}

function calendarAdd(epoch, unit, amount, timeZone = 'UTC') {
  const parts = getZonedParts(epoch, timeZone)
  const timeOfDayMs =
    epoch - zonedMidnightUtc(parts.year, parts.month, parts.day, timeZone)
  if (unit === 'day') {
    const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + amount))
    return (
      zonedMidnightUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone) +
      timeOfDayMs
    )
  }
  if (unit === 'week') {
    const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + amount * 7))
    return (
      zonedMidnightUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone) +
      timeOfDayMs
    )
  }
  const totalMonths = parts.year * 12 + (parts.month - 1) + amount
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1
  const nextDay = Math.min(parts.day, daysInMonth(nextYear, nextMonth))
  return zonedMidnightUtc(nextYear, nextMonth, nextDay, timeZone) + timeOfDayMs
}

function scaleDuration(epoch, unit, step, timeZone = 'UTC') {
  return calendarAdd(epoch, unit, step, timeZone) - epoch
}

function scaleLabel(epoch, unit, locale, timeZone) {
  return getLabelFormatter(unit, locale, timeZone).format(new Date(epoch))
}

function createTimelineScale(options = {}) {
  const unit = options.unit ?? 'day'
  const step = options.step ?? 1
  const pixelsPerStep = options.pixelsPerStep ?? 96
  const weekStartsOn = options.weekStartsOn ?? 1
  const locale = options.locale ?? 'en-US'
  const timeZone = options.timeZone ?? 'UTC'
  assertUnit(unit)
  if (!Number.isInteger(step) || step < 1) throw new Error('Timeline step must be a positive integer')
  if (!Number.isFinite(pixelsPerStep) || pixelsPerStep <= 0) throw new Error('pixelsPerStep must be positive')
  if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6) {
    throw new Error('weekStartsOn must be an integer between 0 and 6')
  }
  // Validate timeZone early via Intl.DateTimeFormat
  getPartsFormatter(timeZone)

  const scale = {
    unit,
    step,
    pixelsPerStep,
    weekStartsOn,
    locale,
    timeZone,
    startOf(epoch) {
      assertFiniteTime(epoch, 'epoch')
      return calendarStart(epoch, unit, weekStartsOn, timeZone)
    },
    add(epoch, amount = 1) {
      assertFiniteTime(epoch, 'epoch')
      return calendarAdd(epoch, unit, amount, timeZone)
    },
    durationAt(epoch) {
      assertFiniteTime(epoch, 'epoch')
      return scaleDuration(epoch, unit, step, timeZone)
    },
    snap(epoch) {
      assertFiniteTime(epoch, 'epoch')
      const floor = calendarStart(epoch, unit, weekStartsOn, timeZone)
      const next = calendarAdd(floor, unit, step, timeZone)
      return epoch - floor <= next - epoch ? floor : next
    },
    format(epoch) {
      assertFiniteTime(epoch, 'epoch')
      return scaleLabel(epoch, unit, locale, timeZone)
    },
  }
  return scale
}

function distanceInPixels(start, end, scale) {
  assertFiniteTime(start, 'start')
  assertFiniteTime(end, 'end')
  if (start === end) return 0
  if (end < start) return -distanceInPixels(end, start, scale)

  let cursor = start
  let bucketStart = scale.startOf(cursor)
  let pixels = 0
  let guard = 0
  while (cursor < end) {
    const bucketEnd = scale.add(bucketStart, scale.step)
    const span = bucketEnd - bucketStart
    const segmentEnd = Math.min(bucketEnd, end)
    if (span <= 0) throw new Error('Timeline bucket duration must be positive')
    pixels += ((segmentEnd - cursor) / span) * scale.pixelsPerStep
    cursor = segmentEnd
    bucketStart = bucketEnd
    if (++guard > MAX_GUARD) throw new Error('Timeline range is too large to calculate')
  }
  return pixels
}

function timeAtPixels(start, pixels, scale) {
  assertFiniteTime(start, 'start')
  if (!Number.isFinite(pixels)) throw new RangeError('pixels must be a finite number')
  if (pixels === 0) return start

  if (pixels > 0) {
    let remaining = pixels
    let cursor = start
    let bucketStart = scale.startOf(cursor)
    let guard = 0
    while (remaining > 0) {
      const bucketEnd = scale.add(bucketStart, scale.step)
      const span = bucketEnd - bucketStart
      if (span <= 0) throw new Error('Timeline bucket duration must be positive')
      const availablePixels = ((bucketEnd - cursor) / span) * scale.pixelsPerStep
      if (remaining <= availablePixels) {
        return cursor + (remaining / scale.pixelsPerStep) * span
      }
      remaining -= availablePixels
      cursor = bucketEnd
      bucketStart = bucketEnd
      if (++guard > MAX_GUARD) throw new Error('Timeline range is too large to calculate')
    }
    return cursor
  }

  let remaining = -pixels
  let cursor = start
  let bucketStart = scale.startOf(cursor)
  let guard = 0
  while (remaining > 0) {
    if (cursor === bucketStart) {
      const prevBucketStart = scale.add(bucketStart, -scale.step)
      const span = bucketStart - prevBucketStart
      if (span <= 0) throw new Error('Timeline bucket duration must be positive')
      if (remaining <= scale.pixelsPerStep) {
        return bucketStart - (remaining / scale.pixelsPerStep) * span
      }
      remaining -= scale.pixelsPerStep
      cursor = prevBucketStart
      bucketStart = prevBucketStart
    } else {
      const bucketEnd = scale.add(bucketStart, scale.step)
      const span = bucketEnd - bucketStart
      if (span <= 0) throw new Error('Timeline bucket duration must be positive')
      const availablePixels = ((cursor - bucketStart) / span) * scale.pixelsPerStep
      if (remaining <= availablePixels) {
        return cursor - (remaining / scale.pixelsPerStep) * span
      }
      remaining -= availablePixels
      cursor = bucketStart
    }
    if (++guard > MAX_GUARD) throw new Error('Timeline range is too large to calculate')
  }
  return cursor
}

function generateTimelineTicks(start, end, scale, origin = start) {
  assertFiniteTime(start, 'start')
  assertFiniteTime(end, 'end')
  assertFiniteTime(origin, 'origin')
  if (end < start) return []
  const ticks = []
  let cursor = scale.startOf(start)
  let guard = 0
  while (cursor <= end) {
    ticks.push({
      time: cursor,
      label: scale.format(cursor),
      x: distanceInPixels(origin, cursor, scale),
    })
    cursor = scale.add(cursor, scale.step)
    if (++guard > MAX_GUARD) throw new Error('Timeline range is too large to generate')
  }
  return ticks
}

function defaultExpandedSet(tasks) {
  return new Set(tasks.filter((task) => task.kind === 'summary').map((task) => task.id))
}

function flattenVisibleTasks(tasks, expanded = defaultExpandedSet(tasks)) {
  const children = new Map()
  for (const task of tasks) {
    const key = task.parentId ?? null
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(task)
  }
  const rows = []
  const visit = (parentId, depth) => {
    for (const task of children.get(parentId) || []) {
      rows.push({ task, depth })
      if (task.kind === 'summary' && expanded.has(task.id)) visit(task.id, depth + 1)
    }
  }
  visit(null, 0)
  return rows
}

function resolveTaskSchedule(tasks) {
  const children = new Map()
  for (const task of tasks) {
    const key = task.parentId ?? null
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(task)
  }
  const cache = new Map()

  const compute = (task) => {
    if (cache.has(task.id)) return cache.get(task.id)
    const hasStart = Number.isFinite(task.start)
    const hasEnd = Number.isFinite(task.end)
    if (hasStart || hasEnd) {
      const start = task.start ?? task.end
      const end = task.end ?? task.start
      const entry = {
        start,
        end,
        progress: task.progress ?? 0,
        rolledUp: false,
      }
      cache.set(task.id, entry)
      return entry
    }
    if (task.kind !== 'summary') {
      cache.set(task.id, null)
      return null
    }
    const descendants = []
    for (const child of children.get(task.id) || []) {
      const resolved = compute(child)
      if (resolved) descendants.push(resolved)
    }
    if (!descendants.length) {
      cache.set(task.id, null)
      return null
    }
    const start = Math.min(...descendants.map((d) => d.start))
    const end = Math.max(...descendants.map((d) => d.end))
    let totalWeight = 0
    let weightedProgress = 0
    for (const d of descendants) {
      const weight = Math.max(0, d.end - d.start)
      totalWeight += weight
      weightedProgress += weight * d.progress
    }
    const progress =
      totalWeight > 0
        ? weightedProgress / totalWeight
        : descendants.reduce((sum, d) => sum + d.progress, 0) / descendants.length
    const entry = { start, end, progress, rolledUp: true }
    cache.set(task.id, entry)
    return entry
  }

  for (const task of tasks) compute(task)
  return cache
}

function datedTaskRange(document) {
  const schedules = resolveTaskSchedule(document.tasks)
  const dated = [...schedules.values()].filter(Boolean)
  if (!dated.length) return { start: 0, end: 86400000 }
  const start = Math.min(...dated.map((item) => item.start))
  const end = Math.max(...dated.map((item) => item.end))
  return { start, end: end > start ? end : start + 86400000 }
}

function buildBar(task, schedule, rowTop, rowHeight, rangeStart, scale) {
  const barHeight = Math.max(4, Math.round(rowHeight * 0.6))
  const y = rowTop + Math.max(2, Math.round(rowHeight * 0.2))
  const x = distanceInPixels(rangeStart, schedule.start, scale)
  const width =
    task.kind === 'milestone' ? 0 : Math.max(0, distanceInPixels(schedule.start, schedule.end, scale))
  const bar = {
    taskId: task.id,
    x,
    width,
    y,
    height: barHeight,
    kind: task.kind,
    progress: schedule.progress,
  }
  if (schedule.rolledUp) bar.rolledUp = true
  return bar
}

function routeDependency(fromBar, toBar, type = 'FS', stub = 12, rowHeight = 36) {
  const fromStart = type === 'SS' || type === 'SF'
  const toFinish = type === 'FF' || type === 'SF'
  const startX = fromStart ? fromBar.x : fromBar.x + fromBar.width
  const startY = fromBar.y + fromBar.height / 2
  const endX = toFinish ? toBar.x + toBar.width : toBar.x
  const endY = toBar.y + toBar.height / 2

  let points
  if (type === 'SS') {
    const railX = Math.min(startX, endX) - stub
    points = [
      { x: startX, y: startY },
      { x: railX, y: startY },
      { x: railX, y: endY },
      { x: endX, y: endY },
    ]
  } else if (type === 'FF') {
    const railX = Math.max(startX, endX) + stub
    points = [
      { x: startX, y: startY },
      { x: railX, y: startY },
      { x: railX, y: endY },
      { x: endX, y: endY },
    ]
  } else if (type === 'SF') {
    const exitX = startX - stub
    const entryX = endX + stub
    const midY =
      startY <= endY
        ? fromBar.y + fromBar.height + Math.max(4, (rowHeight - fromBar.height) / 2)
        : fromBar.y - Math.max(4, (rowHeight - fromBar.height) / 2)
    points = [
      { x: startX, y: startY },
      { x: exitX, y: startY },
      { x: exitX, y: midY },
      { x: entryX, y: midY },
      { x: entryX, y: endY },
      { x: endX, y: endY },
    ]
  } else if (endX >= startX + stub * 2) {
    const midX = startX + stub
    points = [
      { x: startX, y: startY },
      { x: midX, y: startY },
      { x: midX, y: endY },
      { x: endX, y: endY },
    ]
  } else {
    const exitX = startX + stub
    const entryX = endX - stub
    const midY =
      startY <= endY
        ? fromBar.y + fromBar.height + Math.max(4, (rowHeight - fromBar.height) / 2)
        : fromBar.y - Math.max(4, (rowHeight - fromBar.height) / 2)
    points = [
      { x: startX, y: startY },
      { x: exitX, y: startY },
      { x: exitX, y: midY },
      { x: entryX, y: midY },
      { x: entryX, y: endY },
      { x: endX, y: endY },
    ]
  }

  const d = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${Number(pt.x.toFixed(2))} ${Number(pt.y.toFixed(2))}`)
    .join(' ')
  return { points, d }
}

function isScheduleVisible(schedule, task, visibleStart, visibleEnd) {
  if (task.kind === 'milestone' || schedule.start === schedule.end) {
    return schedule.start >= visibleStart && schedule.start <= visibleEnd
  }
  return schedule.end > visibleStart && schedule.start < visibleEnd
}

function layoutGantt(document, options = {}) {
  const scale = options.scale ?? createTimelineScale()
  const rowHeight = options.rowHeight ?? 36
  if (!Number.isFinite(rowHeight) || rowHeight <= 0) {
    throw new Error('rowHeight must be positive')
  }
  const overscanRows = options.overscanRows ?? 2
  const viewport = {
    top: options.viewport?.top ?? 0,
    left: options.viewport?.left ?? 0,
    width: options.viewport?.width ?? 960,
    height: options.viewport?.height ?? 600,
  }
  const schedules = resolveTaskSchedule(document.tasks)
  const range = options.range ?? datedTaskRange(document)
  const expanded =
    options.expanded instanceof Set ? options.expanded : defaultExpandedSet(document.tasks)
  const allRows = flattenVisibleTasks(document.tasks, expanded)
  const first = Math.max(0, Math.floor(viewport.top / rowHeight) - overscanRows)
  const last = Math.min(
    allRows.length,
    Math.ceil((viewport.top + viewport.height) / rowHeight) + overscanRows,
  )

  const rowIndexById = new Map()
  for (let i = 0; i < allRows.length; i++) {
    rowIndexById.set(allRows[i].task.id, i)
  }

  const rows = allRows.slice(first, last).map((entry, offset) => ({
    taskId: entry.task.id,
    index: first + offset,
    top: (first + offset) * rowHeight,
    height: rowHeight,
    depth: entry.depth,
  }))

  const visibleRowIds = new Set(rows.map((row) => row.taskId))
  const visibleStart = timeAtPixels(range.start, viewport.left, scale)
  const visibleEnd = timeAtPixels(visibleStart, viewport.width, scale)
  const criticalTaskIds =
    options.criticalTaskIds instanceof Set
      ? options.criticalTaskIds
      : Array.isArray(options.criticalTaskIds)
        ? new Set(options.criticalTaskIds)
        : new Set()
  const criticalDependencyIds =
    options.criticalDependencyIds instanceof Set
      ? options.criticalDependencyIds
      : Array.isArray(options.criticalDependencyIds)
        ? new Set(options.criticalDependencyIds)
        : new Set()

  const barById = new Map()
  const bars = []

  for (const row of rows) {
    const task = allRows[row.index].task
    const schedule = schedules.get(task.id)
    if (!schedule) continue
    if (!isScheduleVisible(schedule, task, visibleStart, visibleEnd)) continue
    const bar = buildBar(task, schedule, row.top, rowHeight, range.start, scale)
    if (criticalTaskIds.has(task.id)) bar.isCritical = true
    barById.set(task.id, bar)
    bars.push(bar)
  }

  const dependencyPaths = []
  for (const dependency of document.dependencies || []) {
    if (!['FS', 'SS', 'FF', 'SF'].includes(dependency.type)) continue
    const fromIndex = rowIndexById.get(dependency.predecessorId)
    const toIndex = rowIndexById.get(dependency.successorId)
    if (fromIndex === undefined || toIndex === undefined) continue
    if (!visibleRowIds.has(dependency.predecessorId) && !visibleRowIds.has(dependency.successorId)) {
      continue
    }
    const fromTask = allRows[fromIndex].task
    const toTask = allRows[toIndex].task
    const fromSchedule = schedules.get(fromTask.id)
    const toSchedule = schedules.get(toTask.id)
    if (!fromSchedule || !toSchedule) continue
    const fromBar =
      barById.get(fromTask.id) ??
      buildBar(fromTask, fromSchedule, fromIndex * rowHeight, rowHeight, range.start, scale)
    const toBar =
      barById.get(toTask.id) ??
      buildBar(toTask, toSchedule, toIndex * rowHeight, rowHeight, range.start, scale)
    const routed = routeDependency(fromBar, toBar, dependency.type, 12, rowHeight)
    const depPath = {
      dependencyId: dependency.id,
      predecessorId: dependency.predecessorId,
      successorId: dependency.successorId,
      type: dependency.type,
      points: routed.points,
      d: routed.d,
    }
    if (criticalDependencyIds.has(dependency.id)) depPath.isCritical = true
    dependencyPaths.push(depPath)
  }

  return {
    rows,
    bars,
    dependencyPaths,
    ticks: generateTimelineTicks(visibleStart, visibleEnd, scale, range.start),
    visibleTimeRange: { start: visibleStart, end: visibleEnd },
    totalWidth: distanceInPixels(range.start, range.end, scale),
    totalHeight: allRows.length * rowHeight,
  }
}

const SCHEDULE_DAY_MS = 86_400_000
const MAX_CALENDAR_GUARD = 50_000
const schedDtfCache = new Map()

function schedGetPartsFormatter(timeZone) {
  if (!schedDtfCache.has(timeZone)) {
    schedDtfCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }),
    )
  }
  return schedDtfCache.get(timeZone)
}

function schedZonedParts(epoch, timeZone) {
  if (timeZone === 'UTC') {
    const d = new Date(epoch)
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
      weekday: d.getUTCDay(),
    }
  }
  const parts = schedGetPartsFormatter(timeZone).formatToParts(new Date(epoch))
  const out = {}
  for (const p of parts) {
    if (p.type !== 'literal') out[p.type] = Number(p.value)
  }
  const hour = out.hour === 24 ? 0 : out.hour
  const weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay()
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour,
    minute: out.minute,
    second: out.second,
    weekday,
  }
}

function schedZonedOffsetMs(epoch, timeZone) {
  if (timeZone === 'UTC') return 0
  const p = schedZonedParts(epoch, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(epoch / 1000) * 1000
}

function schedZonedMidnight(year, month, day, timeZone) {
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0, 0)
  if (timeZone === 'UTC') return guess
  const first = schedZonedOffsetMs(guess, timeZone)
  const candidate = guess - first
  const second = schedZonedOffsetMs(candidate, timeZone)
  return guess - second
}

function schedDayStart(epoch, timeZone) {
  const p = schedZonedParts(epoch, timeZone)
  return schedZonedMidnight(p.year, p.month, p.day, timeZone)
}

function schedAddCalendarDays(epoch, days, timeZone) {
  const p = schedZonedParts(epoch, timeZone)
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + days))
  return schedZonedMidnight(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    timeZone,
  )
}

function schedDateKey(epoch, timeZone) {
  const p = schedZonedParts(epoch, timeZone)
  const m = String(p.month).padStart(2, '0')
  const d = String(p.day).padStart(2, '0')
  return `${p.year}-${m}-${d}`
}

function createWorkingCalendar(options = {}) {
  const timeZone = options.timeZone ?? 'UTC'
  // Validate timeZone early
  schedGetPartsFormatter(timeZone)

  const workingDaysInput = options.workingDays ?? [1, 2, 3, 4, 5]
  const workingDays = new Set(workingDaysInput)
  if (workingDays.size === 0) {
    throw new Error('workingDays must contain at least one weekday (0..6)')
  }
  for (const day of workingDays) {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      throw new Error(`Invalid weekday in workingDays: ${day}`)
    }
  }

  const holidayKeys = new Set()
  for (const entry of options.holidays ?? []) {
    if (typeof entry === 'string') {
      holidayKeys.add(entry.slice(0, 10))
    } else if (Number.isFinite(entry)) {
      holidayKeys.add(schedDateKey(entry, timeZone))
    }
  }

  const isWorkingDay = (epoch) => {
    const p = schedZonedParts(epoch, timeZone)
    if (!workingDays.has(p.weekday)) return false
    const key = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    return !holidayKeys.has(key)
  }

  const nextWorkingDay = (epoch) => {
    if (isWorkingDay(epoch)) return epoch
    let cursor = schedDayStart(epoch, timeZone)
    let guard = 0
    while (!isWorkingDay(cursor)) {
      cursor = schedAddCalendarDays(cursor, 1, timeZone)
      if (++guard > MAX_CALENDAR_GUARD) {
        throw new Error('Could not find next working day within guard limit')
      }
    }
    return cursor
  }

  const previousWorkingDay = (epoch) => {
    if (isWorkingDay(epoch)) return epoch
    let cursor = schedDayStart(epoch, timeZone)
    let guard = 0
    while (!isWorkingDay(cursor)) {
      cursor = schedAddCalendarDays(cursor, -1, timeZone)
      if (++guard > MAX_CALENDAR_GUARD) {
        throw new Error('Could not find previous working day within guard limit')
      }
    }
    return cursor
  }

  // Half-open working-day duration arithmetic:
  // addWorkingDays(Fri 00:00, 1) => Sat 00:00 (1 working day: Fri)
  // addWorkingDays(Fri 00:00, 2) => Tue 00:00 (2 working days: Fri, Mon)
  const addWorkingDays = (epoch, days) => {
    if (!Number.isInteger(days)) throw new Error('days must be an integer')
    if (days === 0) return epoch
    const timeOfDay = epoch - schedDayStart(epoch, timeZone)
    let cursor = schedDayStart(epoch, timeZone)
    let remaining = Math.abs(days)
    const dir = days > 0 ? 1 : -1
    let guard = 0

    if (dir > 0) {
      while (remaining > 0) {
        if (isWorkingDay(cursor)) remaining -= 1
        cursor = schedAddCalendarDays(cursor, 1, timeZone)
        if (++guard > MAX_CALENDAR_GUARD) {
          throw new Error('Working day calculation exceeded guard limit')
        }
      }
      return cursor + timeOfDay
    }

    while (remaining > 0) {
      cursor = schedAddCalendarDays(cursor, -1, timeZone)
      if (isWorkingDay(cursor)) remaining -= 1
      if (++guard > MAX_CALENDAR_GUARD) {
        throw new Error('Working day calculation exceeded guard limit')
      }
    }
    return cursor + timeOfDay
  }

  const diffWorkingDays = (start, end) => {
    if (start === end) return 0
    if (end < start) return -diffWorkingDays(end, start)
    let cursor = schedDayStart(start, timeZone)
    const endDay = schedDayStart(end, timeZone)
    let count = 0
    let guard = 0
    while (cursor < endDay) {
      if (isWorkingDay(cursor)) count += 1
      cursor = schedAddCalendarDays(cursor, 1, timeZone)
      if (++guard > MAX_CALENDAR_GUARD) {
        throw new Error('Working day difference exceeded guard limit')
      }
    }
    return count
  }

  return {
    timeZone,
    workingDays: [...workingDays].sort((a, b) => a - b),
    holidays: [...holidayKeys].sort(),
    isWorkingDay,
    nextWorkingDay,
    previousWorkingDay,
    addWorkingDays,
    diffWorkingDays,
  }
}

function schedTopologicalSort(taskIds, outgoing) {
  const inDegree = new Map(taskIds.map((id) => [id, 0]))
  for (const id of taskIds) {
    for (const dep of outgoing.get(id) || []) {
      if (inDegree.has(dep.successorId)) {
        inDegree.set(dep.successorId, inDegree.get(dep.successorId) + 1)
      }
    }
  }
  const queue = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id)
  }
  const order = []
  while (queue.length) {
    const id = queue.shift()
    order.push(id)
    for (const dep of outgoing.get(id) || []) {
      if (!inDegree.has(dep.successorId)) continue
      const nextDeg = inDegree.get(dep.successorId) - 1
      inDegree.set(dep.successorId, nextDeg)
      if (nextDeg === 0) queue.push(dep.successorId)
    }
  }
  return order
}

function scheduleDocument(input, options = {}) {
  const diagnostics = validateDocument(input)
  if (diagnostics.length) {
    return {
      document: structuredClone(input),
      changes: [],
      criticalPath: [],
      criticalDependencyIds: [],
      metrics: {},
      projectStart: 0,
      projectEnd: 0,
      diagnostics,
    }
  }

  const document = normalizeDocument(input)
  const calendar = options.calendar ?? null
  const defaultDurationMs = options.defaultDurationMs ?? SCHEDULE_DAY_MS
  const floatTolerance = options.floatTolerance ?? 0

  const taskById = new Map(document.tasks.map((t) => [t.id, t]))
  const childrenById = new Map()
  for (const task of document.tasks) {
    const key = task.parentId ?? null
    if (!childrenById.has(key)) childrenById.set(key, [])
    childrenById.get(key).push(task)
  }

  const isLeafSummary = (task) =>
    task.kind === 'summary' && !(childrenById.get(task.id) || []).length

  const schedulableIds = document.tasks
    .filter((t) => t.kind !== 'summary' || isLeafSummary(t))
    .map((t) => t.id)
  const schedulableSet = new Set(schedulableIds)

  const incoming = new Map(schedulableIds.map((id) => [id, []]))
  const outgoing = new Map(schedulableIds.map((id) => [id, []]))
  const activeDeps = []
  for (const dep of document.dependencies) {
    if (schedulableSet.has(dep.predecessorId) && schedulableSet.has(dep.successorId)) {
      incoming.get(dep.successorId).push(dep)
      outgoing.get(dep.predecessorId).push(dep)
      activeDeps.push(dep)
    }
  }

  const order = schedTopologicalSort(schedulableIds, outgoing)
  const explicitStarts = document.tasks
    .filter((t) => schedulableSet.has(t.id) && Number.isFinite(t.start))
    .map((t) => t.start)
  const fallbackStart =
    options.projectStart ?? (explicitStarts.length ? Math.min(...explicitStarts) : 0)

  const origById = new Map()
  const wdDuration = new Map()
  const elapsedDuration = new Map()
  for (const id of schedulableIds) {
    const task = taskById.get(id)
    origById.set(id, { start: task.start, end: task.end })
    if (task.kind === 'milestone') {
      elapsedDuration.set(id, 0)
      wdDuration.set(id, 0)
    } else if (Number.isFinite(task.start) && Number.isFinite(task.end)) {
      const dur = Math.max(0, task.end - task.start)
      elapsedDuration.set(id, dur)
      if (calendar) {
        const diff = calendar.diffWorkingDays(task.start, task.end)
        wdDuration.set(id, diff > 0 ? diff : dur > 0 ? Math.max(1, Math.round(dur / SCHEDULE_DAY_MS)) : 0)
      }
    } else {
      elapsedDuration.set(id, defaultDurationMs)
      if (calendar) {
        wdDuration.set(id, Math.max(1, Math.round(defaultDurationMs / SCHEDULE_DAY_MS)))
      }
    }
  }

  const es = new Map()
  const ef = new Map()

  const finishFromStart = (id, start) => {
    const task = taskById.get(id)
    if (task.kind === 'milestone') return start
    if (calendar) return calendar.addWorkingDays(start, wdDuration.get(id))
    return start + elapsedDuration.get(id)
  }

  const startFromFinish = (id, finish) => {
    const task = taskById.get(id)
    if (task.kind === 'milestone') return finish
    if (calendar) return calendar.addWorkingDays(finish, -wdDuration.get(id))
    return finish - elapsedDuration.get(id)
  }

  // Forward pass
  for (const id of order) {
    const task = taskById.get(id)
    let start = Number.isFinite(task.start)
      ? task.start
      : Number.isFinite(task.end)
        ? startFromFinish(id, task.end)
        : fallbackStart

    if (calendar) start = calendar.nextWorkingDay(start)

    for (const dep of incoming.get(id)) {
      const predES = es.get(dep.predecessorId)
      const predEF = ef.get(dep.predecessorId)
      const lag = dep.lag ?? 0
      let requiredStart = start
      if (dep.type === 'FS') requiredStart = predEF + lag
      else if (dep.type === 'SS') requiredStart = predES + lag
      else if (dep.type === 'FF') requiredStart = startFromFinish(id, predEF + lag)
      else if (dep.type === 'SF') requiredStart = startFromFinish(id, predES + lag)
      if (calendar) requiredStart = calendar.nextWorkingDay(requiredStart)
      if (requiredStart > start) start = requiredStart
    }

    const end = finishFromStart(id, start)
    es.set(id, start)
    ef.set(id, end)
  }

  const projectStart = schedulableIds.length ? Math.min(...schedulableIds.map((id) => es.get(id))) : 0
  const projectEnd = schedulableIds.length ? Math.max(...schedulableIds.map((id) => ef.get(id))) : 0
  const horizon = Math.max(projectEnd, options.constraintEnd ?? projectEnd)

  // Backward pass
  const ls = new Map()
  const lf = new Map()
  const metrics = {}

  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i]
    const task = taskById.get(id)
    let lateFinish = horizon
    let lateStart = startFromFinish(id, lateFinish)

    for (const dep of outgoing.get(id)) {
      const succLS = ls.get(dep.successorId)
      const succLF = lf.get(dep.successorId)
      const lag = dep.lag ?? 0
      let candLF = lateFinish
      if (dep.type === 'FS') {
        const raw = succLS - lag
        candLF = calendar && calendar.diffWorkingDays(ef.get(id), raw) === 0 && ef.get(id) <= raw
          ? ef.get(id)
          : raw
      } else if (dep.type === 'SS') {
        const rawLS = succLS - lag
        candLF = finishFromStart(id, calendar && calendar.diffWorkingDays(es.get(id), rawLS) === 0 && es.get(id) <= rawLS ? es.get(id) : rawLS)
      } else if (dep.type === 'FF') {
        candLF = succLF - lag
      } else if (dep.type === 'SF') {
        candLF = finishFromStart(id, succLF - lag)
      }
      if (candLF < lateFinish) {
        lateFinish = candLF
        lateStart = startFromFinish(id, lateFinish)
      }
    }

    if (task.kind === 'milestone') lateStart = lateFinish
    ls.set(id, lateStart)
    lf.set(id, lateFinish)
  }

  for (const id of order) {
    const earlyStart = es.get(id)
    const earlyFinish = ef.get(id)
    const lateStart = ls.get(id)
    const lateFinish = lf.get(id)
    const totalFloat = calendar
      ? Math.max(0, calendar.diffWorkingDays(earlyFinish, lateFinish) * SCHEDULE_DAY_MS)
      : Math.max(0, lateFinish - earlyFinish)

    let freeFloat = totalFloat
    const outs = outgoing.get(id)
    if (outs.length) {
      freeFloat = Infinity
      for (const dep of outs) {
        const lag = dep.lag ?? 0
        let gap = 0
        if (dep.type === 'FS') gap = es.get(dep.successorId) - (earlyFinish + lag)
        else if (dep.type === 'SS') gap = es.get(dep.successorId) - (earlyStart + lag)
        else if (dep.type === 'FF') gap = ef.get(dep.successorId) - (earlyFinish + lag)
        else if (dep.type === 'SF') gap = ef.get(dep.successorId) - (earlyStart + lag)
        if (calendar && gap > 0) {
          const base = dep.type === 'FS' || dep.type === 'FF' ? earlyFinish + lag : earlyStart + lag
          const target = dep.type === 'FS' || dep.type === 'SS' ? es.get(dep.successorId) : ef.get(dep.successorId)
          gap = calendar.diffWorkingDays(base, target) * SCHEDULE_DAY_MS
        }
        if (gap < freeFloat) freeFloat = gap
      }
      freeFloat = Math.max(0, freeFloat)
    }

    metrics[id] = {
      earlyStart,
      earlyFinish,
      lateStart,
      lateFinish,
      totalFloat,
      freeFloat,
      duration: earlyFinish - earlyStart,
      isCritical: totalFloat <= floatTolerance,
    }
  }

  // Apply computed dates to cloned document leaf tasks and track shifts
  const changes = []
  for (const id of order) {
    const task = taskById.get(id)
    const orig = origById.get(id)
    const nextStart = es.get(id)
    const nextEnd = ef.get(id)
    task.start = nextStart
    task.end = nextEnd
    if (orig.start !== nextStart || orig.end !== nextEnd) {
      changes.push({
        taskId: id,
        fromStart: orig.start,
        fromEnd: orig.end,
        toStart: nextStart,
        toEnd: nextEnd,
      })
    }
  }

  // Roll up summary tasks bottom-up
  const visitedSummary = new Set()
  const rollupSummary = (task) => {
    if (visitedSummary.has(task.id)) return
    const children = childrenById.get(task.id) || []
    if (!children.length) return
    for (const child of children) {
      if (child.kind === 'summary') rollupSummary(child)
    }
    const childMetrics = children.map((c) => metrics[c.id]).filter(Boolean)
    if (childMetrics.length) {
      const start = Math.min(...childMetrics.map((m) => m.earlyStart))
      const end = Math.max(...childMetrics.map((m) => m.earlyFinish))
      const lateStart = Math.min(...childMetrics.map((m) => m.lateStart))
      const lateFinish = Math.max(...childMetrics.map((m) => m.lateFinish))
      const totalFloat = Math.min(...childMetrics.map((m) => m.totalFloat))
      const freeFloat = Math.min(...childMetrics.map((m) => m.freeFloat))
      const isCritical = childMetrics.some((m) => m.isCritical)
      task.start = start
      task.end = end
      metrics[task.id] = {
        earlyStart: start,
        earlyFinish: end,
        lateStart,
        lateFinish,
        totalFloat,
        freeFloat,
        duration: end - start,
        isCritical,
      }
      let totalWeight = 0
      let weightedProgress = 0
      for (const child of children) {
        const w = Math.max(0, (child.end ?? 0) - (child.start ?? 0))
        totalWeight += w
        weightedProgress += w * (child.progress ?? 0)
      }
      task.progress =
        totalWeight > 0
          ? weightedProgress / totalWeight
          : children.reduce((sum, c) => sum + (c.progress ?? 0), 0) / children.length
    }
    visitedSummary.add(task.id)
  }

  for (const task of document.tasks) {
    if (task.kind === 'summary') rollupSummary(task)
  }

  const criticalPath = order
    .filter((id) => metrics[id]?.isCritical)
    .sort((a, b) => metrics[a].earlyStart - metrics[b].earlyStart || metrics[a].earlyFinish - metrics[b].earlyFinish)

  const criticalDependencyIds = []
  for (const dep of activeDeps) {
    const pm = metrics[dep.predecessorId]
    const sm = metrics[dep.successorId]
    if (!pm?.isCritical || !sm?.isCritical) continue
    const lag = dep.lag ?? 0
    let tight = false
    if (dep.type === 'FS') {
      tight = calendar
        ? calendar.diffWorkingDays(pm.earlyFinish + lag, sm.earlyStart) === 0
        : Math.abs(sm.earlyStart - (pm.earlyFinish + lag)) <= floatTolerance
    } else if (dep.type === 'SS') {
      tight = calendar
        ? calendar.diffWorkingDays(pm.earlyStart + lag, sm.earlyStart) === 0
        : Math.abs(sm.earlyStart - (pm.earlyStart + lag)) <= floatTolerance
    } else if (dep.type === 'FF') {
      tight = calendar
        ? calendar.diffWorkingDays(pm.earlyFinish + lag, sm.earlyFinish) === 0
        : Math.abs(sm.earlyFinish - (pm.earlyFinish + lag)) <= floatTolerance
    } else if (dep.type === 'SF') {
      tight = calendar
        ? calendar.diffWorkingDays(pm.earlyStart + lag, sm.earlyFinish) === 0
        : Math.abs(sm.earlyFinish - (pm.earlyStart + lag)) <= floatTolerance
    }
    if (tight) criticalDependencyIds.push(dep.id)
  }

  return {
    document,
    changes,
    criticalPath,
    criticalDependencyIds,
    metrics,
    projectStart,
    projectEnd,
    diagnostics: [],
  }
}

export {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  isTaskId,
  createTimelineScale,
  distanceInPixels,
  timeAtPixels,
  generateTimelineTicks,
  flattenVisibleTasks,
  datedTaskRange,
  layoutGantt,
  createWorkingCalendar,
  scheduleDocument,
}
