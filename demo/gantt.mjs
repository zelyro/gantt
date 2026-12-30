const TASK_KINDS = new Set(['task', 'summary', 'milestone'])
const DEPENDENCY_TYPES = new Set(['FS', 'SS', 'FF', 'SF'])
const CONSTRAINT_TYPES = new Set(['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'])
const HARD_CONSTRAINT_TYPES = new Set(['SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'])
const LAG_UNITS = new Set(['ms', 'workingDays'])
const COMMAND_TYPES = new Set([
  'task.create',
  'task.update',
  'task.move',
  'task.delete',
  'dependency.create',
  'dependency.delete',
  'resource.create',
  'resource.update',
  'resource.delete',
  'assignment.create',
  'assignment.update',
  'assignment.delete',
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
    if (task.constraintType !== undefined && !CONSTRAINT_TYPES.has(task.constraintType)) {
      errors.push(diagnostic('task.constraint-type', `Invalid constraint type: ${task.constraintType}`, { taskIds: [task.id] }))
    }
    if (task.constraintDate !== undefined && (!Number.isFinite(task.constraintDate) || task.constraintDate < 0)) {
      errors.push(diagnostic('task.constraint-date', 'Task constraintDate must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (HARD_CONSTRAINT_TYPES.has(task.constraintType) && task.constraintDate === undefined) {
      errors.push(diagnostic('task.constraint-date', `Constraint ${task.constraintType} requires a constraintDate`, { taskIds: [task.id] }))
    }
    if (task.baselineStart !== undefined && (!Number.isFinite(task.baselineStart) || task.baselineStart < 0)) {
      errors.push(diagnostic('task.baseline-start', 'Task baselineStart must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (task.baselineEnd !== undefined && (!Number.isFinite(task.baselineEnd) || task.baselineEnd < 0)) {
      errors.push(diagnostic('task.baseline-end', 'Task baselineEnd must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (task.baselineStart !== undefined && task.baselineEnd !== undefined && task.baselineEnd < task.baselineStart) {
      errors.push(diagnostic('task.baseline-range', 'Task baselineEnd must be greater than or equal to baselineStart', { taskIds: [task.id] }))
    }
    if (task.kind === 'milestone' && task.baselineStart !== undefined && task.baselineEnd !== undefined && task.baselineStart !== task.baselineEnd) {
      errors.push(diagnostic('milestone.baseline-duration', 'A milestone baseline must have zero duration', { taskIds: [task.id] }))
    }
    if (task.deadline !== undefined && (!Number.isFinite(task.deadline) || task.deadline < 0)) {
      errors.push(diagnostic('task.deadline', 'Task deadline must be a finite epoch millisecond value', { taskIds: [task.id] }))
    }
    if (task.manuallyScheduled !== undefined && typeof task.manuallyScheduled !== 'boolean') {
      errors.push(diagnostic('task.manually-scheduled', 'Task manuallyScheduled must be a boolean', { taskIds: [task.id] }))
    }
    if (task.baselines !== undefined) {
      if (!Array.isArray(task.baselines)) {
        errors.push(diagnostic('task.baselines', 'Task baselines must be an array', { taskIds: [task.id] }))
      } else {
        const bIds = new Set()
        for (const b of task.baselines) {
          if (!b || typeof b !== 'object' || !isTaskId(b.id)) {
            errors.push(diagnostic('task.baseline-id', 'Every baseline must have a non-empty id', { taskIds: [task.id] }))
            continue
          }
          if (bIds.has(b.id)) {
            errors.push(diagnostic('task.baseline-duplicate-id', `Duplicate baseline id: ${b.id}`, { taskIds: [task.id] }))
          } else {
            bIds.add(b.id)
          }
          if (!Number.isFinite(b.start) || b.start < 0 || !Number.isFinite(b.end) || b.end < 0) {
            errors.push(diagnostic('task.baseline-range', 'Baseline start and end must be finite epoch ms values', { taskIds: [task.id] }))
          } else if (b.end < b.start) {
            errors.push(diagnostic('task.baseline-range', 'Baseline end must be greater than or equal to start', { taskIds: [task.id] }))
          } else if (task.kind === 'milestone' && b.start !== b.end) {
            errors.push(diagnostic('milestone.baseline-duration', 'A milestone baseline must have zero duration', { taskIds: [task.id] }))
          }
        }
      }
    }
    if (task.segments !== undefined) {
      if (!Array.isArray(task.segments)) {
        errors.push(diagnostic('task.segments', 'Task segments must be an array', { taskIds: [task.id] }))
      } else {
        let prevEnd = -Infinity
        for (const seg of task.segments) {
          if (!seg || typeof seg !== 'object' || !Number.isFinite(seg.start) || seg.start < 0 || !Number.isFinite(seg.end) || seg.end < seg.start) {
            errors.push(diagnostic('task.segment-range', 'Each segment must have finite non-negative start <= end', { taskIds: [task.id] }))
            continue
          }
          if (seg.start < prevEnd) {
            errors.push(diagnostic('task.segment-overlap', 'Task segments must be sorted and non-overlapping', { taskIds: [task.id] }))
          }
          if ((Number.isFinite(task.start) && seg.start < task.start) || (Number.isFinite(task.end) && seg.end > task.end)) {
            errors.push(diagnostic('task.segment-bounds', 'Task segments must lie within [task.start, task.end]', { taskIds: [task.id] }))
          }
          prevEnd = seg.end
        }
      }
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
    if (dependency.lagUnit !== undefined && !LAG_UNITS.has(dependency.lagUnit)) {
      errors.push(diagnostic('dependency.lag-unit', `Unsupported dependency lagUnit: ${dependency.lagUnit}`, { dependencyIds: [dependency.id] }))
    }
    if (dependency.lag !== undefined && !Number.isFinite(dependency.lag)) {
      errors.push(diagnostic('dependency.lag', 'Dependency lag must be a finite number', { dependencyIds: [dependency.id] }))
    } else if (dependency.lag !== undefined && dependency.lagUnit === 'workingDays' && !Number.isInteger(dependency.lag)) {
      errors.push(diagnostic('dependency.lag', 'Dependency lag must be an integer when lagUnit is workingDays', { dependencyIds: [dependency.id] }))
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

function validateCalendarsAndResources(document, taskById) {
  const errors = []
  const calendarIds = new Set()
  if (document.calendars !== undefined) {
    if (!Array.isArray(document.calendars)) {
      errors.push(diagnostic('calendars.invalid', 'calendars must be an array'))
    } else {
      for (const cal of document.calendars) {
        if (!cal || typeof cal !== 'object' || !isTaskId(cal.id)) {
          errors.push(diagnostic('calendar.id', 'Every calendar must have a non-empty id'))
          continue
        }
        if (calendarIds.has(cal.id)) {
          errors.push(diagnostic('calendar.duplicate-id', `Duplicate calendar id: ${cal.id}`))
        } else {
          calendarIds.add(cal.id)
        }
      }
    }
  }

  if (calendarIds.size > 0) {
    if (document.project?.calendarId !== undefined && !calendarIds.has(document.project.calendarId)) {
      errors.push(diagnostic('project.calendar-missing', `Project calendar not found: ${document.project.calendarId}`))
    }
    for (const task of taskById.values()) {
      if (task.calendarId !== undefined && !calendarIds.has(task.calendarId)) {
        errors.push(diagnostic('task.calendar-missing', `Task calendar not found: ${task.calendarId}`, { taskIds: [task.id] }))
      }
    }
  }

  const resourceIds = new Set()
  if (document.resources !== undefined) {
    if (!Array.isArray(document.resources)) {
      errors.push(diagnostic('resources.invalid', 'resources must be an array'))
    } else {
      for (const res of document.resources) {
        if (!res || typeof res !== 'object') {
          errors.push(diagnostic('resource.invalid', 'Every resource must be an object'))
          continue
        }
        if (!isTaskId(res.id)) {
          errors.push(diagnostic('resource.id', 'Resource id must be a non-empty string'))
        } else if (resourceIds.has(res.id)) {
          errors.push(diagnostic('resource.duplicate-id', `Duplicate resource id: ${res.id}`))
        } else {
          resourceIds.add(res.id)
        }
        if (typeof res.name !== 'string') {
          errors.push(diagnostic('resource.name', 'Resource name must be a string'))
        }
        if (res.maxUnits !== undefined && (!Number.isFinite(res.maxUnits) || res.maxUnits < 0)) {
          errors.push(diagnostic('resource.max-units', 'Resource maxUnits must be a non-negative finite number'))
        }
        if (res.costPerDay !== undefined && (!Number.isFinite(res.costPerDay) || res.costPerDay < 0)) {
          errors.push(diagnostic('resource.cost', 'Resource costPerDay must be a non-negative finite number'))
        }
        if (calendarIds.size > 0 && res.calendarId !== undefined && !calendarIds.has(res.calendarId)) {
          errors.push(diagnostic('resource.calendar-missing', `Resource calendar not found: ${res.calendarId}`))
        }
      }
    }
  }

  if (document.assignments !== undefined) {
    if (!Array.isArray(document.assignments)) {
      errors.push(diagnostic('assignments.invalid', 'assignments must be an array'))
    } else {
      const aIds = new Set()
      for (const a of document.assignments) {
        if (!a || typeof a !== 'object') {
          errors.push(diagnostic('assignment.invalid', 'Every assignment must be an object'))
          continue
        }
        if (!isTaskId(a.id)) {
          errors.push(diagnostic('assignment.id', 'Assignment id must be a non-empty string'))
        } else if (aIds.has(a.id)) {
          errors.push(diagnostic('assignment.duplicate-id', `Duplicate assignment id: ${a.id}`))
        } else {
          aIds.add(a.id)
        }
        if (!taskById.has(a.taskId)) {
          errors.push(diagnostic('assignment.task-missing', `Assignment task not found: ${a.taskId}`, { taskIds: [a.taskId] }))
        }
        if (!resourceIds.has(a.resourceId)) {
          errors.push(diagnostic('assignment.resource-missing', `Assignment resource not found: ${a.resourceId}`))
        }
        if (!Number.isFinite(a.units) || a.units < 0) {
          errors.push(diagnostic('assignment.units', 'Assignment units must be a non-negative finite number'))
        }
      }
    }
  }

  return errors
}

function validateDocument(document) {
  const shapeErrors = assertDocumentShape(document)
  if (shapeErrors.length) return shapeErrors
  const taskResult = validateTasks(document.tasks)
  return [
    ...taskResult.errors,
    ...validateDependencies(document.dependencies, taskResult.byId),
    ...validateCalendarsAndResources(document, taskResult.byId),
  ]
}

function normalizeDocument(document) {
  const errors = validateDocument(document)
  if (errors.length) {
    const error = new Error('Cannot normalize an invalid Gantt document')
    error.diagnostics = errors
    throw error
  }
  const normalized = {
    schemaVersion: 1,
    project: clone(document.project),
    tasks: document.tasks.map((task) => ({ ...clone(task), progress: task.progress ?? 0 })),
    dependencies: document.dependencies.map((dependency) => clone(dependency)),
  }
  if (document.calendars !== undefined) normalized.calendars = document.calendars.map((c) => clone(c))
  if (document.resources !== undefined) normalized.resources = document.resources.map((r) => clone(r))
  if (document.assignments !== undefined) normalized.assignments = document.assignments.map((a) => clone(a))
  return clone(normalized)
}

function captureBaseline(document, options = {}) {
  const normalized = normalizeDocument(document)
  const children = new Map()
  for (const task of normalized.tasks) {
    const key = task.parentId ?? null
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(task)
  }
  const cache = new Map()
  const resolveDates = (task) => {
    if (cache.has(task.id)) return cache.get(task.id)
    const hasStart = Number.isFinite(task.start)
    const hasEnd = Number.isFinite(task.end)
    if (hasStart || hasEnd) {
      const start = task.start ?? task.end
      const end = task.end ?? task.start
      const entry = { start, end }
      cache.set(task.id, entry)
      return entry
    }
    if (task.kind !== 'summary') {
      cache.set(task.id, null)
      return null
    }
    const descendants = []
    for (const child of children.get(task.id) || []) {
      const resolved = resolveDates(child)
      if (resolved) descendants.push(resolved)
    }
    if (!descendants.length) {
      cache.set(task.id, null)
      return null
    }
    const entry = {
      start: Math.min(...descendants.map((item) => item.start)),
      end: Math.max(...descendants.map((item) => item.end)),
    }
    cache.set(task.id, entry)
    return entry
  }

  const namedId = isTaskId(options.id) ? options.id : null
  const capturedAt = Number.isFinite(options.capturedAt) ? options.capturedAt : Date.now()

  for (const task of normalized.tasks) {
    const resolved = resolveDates(task)
    if (!resolved) continue
    if (namedId) {
      const list = Array.isArray(task.baselines) ? [...task.baselines] : []
      const entry = { id: namedId, start: resolved.start, end: resolved.end, capturedAt }
      if (typeof options.label === 'string') entry.label = options.label
      const targetId = isTaskId(options.replaceId) ? options.replaceId : namedId
      const idx = list.findIndex((b) => b.id === targetId)
      if (idx >= 0) list[idx] = entry
      else list.push(entry)
      task.baselines = list
      if (options.setPrimary === true) {
        task.baselineStart = resolved.start
        task.baselineEnd = resolved.end
      }
    } else {
      task.baselineStart = resolved.start
      task.baselineEnd = resolved.end
    }
  }
  return normalized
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
    case 'task.move': {
      const fromIndex = document.tasks.findIndex((item) => item.id === command.taskId)
      if (fromIndex === -1) return [diagnostic('task.not-found', `Task not found: ${command.taskId}`)]
      const task = document.tasks[fromIndex]
      const hasBefore = command.beforeTaskId !== undefined && command.beforeTaskId !== null
      const hasAfter = command.afterTaskId !== undefined && command.afterTaskId !== null
      if (hasBefore && hasAfter) {
        return [diagnostic('command.invalid', 'task.move cannot specify both beforeTaskId and afterTaskId', { taskIds: [command.taskId] })]
      }
      if (Object.hasOwn(command, 'parentId') && command.parentId !== undefined) {
        if (command.parentId === null) {
          delete task.parentId
        } else {
          task.parentId = command.parentId
        }
      }
      if (hasBefore || hasAfter) {
        const anchorId = hasBefore ? command.beforeTaskId : command.afterTaskId
        if (anchorId === command.taskId) {
          return [diagnostic('command.invalid', 'task.move anchor cannot be the task itself', { taskIds: [command.taskId] })]
        }
        const [moved] = document.tasks.splice(fromIndex, 1)
        const anchorIndex = document.tasks.findIndex((item) => item.id === anchorId)
        if (anchorIndex === -1) {
          return [diagnostic('task.not-found', `Anchor task not found: ${anchorId}`)]
        }
        document.tasks.splice(hasBefore ? anchorIndex : anchorIndex + 1, 0, moved)
      }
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
      if (Array.isArray(document.assignments)) {
        document.assignments = document.assignments.filter((a) => !ids.has(a.taskId))
      }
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
    case 'resource.create': {
      if (!command.resource || typeof command.resource !== 'object') {
        return [diagnostic('resource.invalid', 'Every resource must be an object')]
      }
      if (!Array.isArray(document.resources)) document.resources = []
      document.resources.push(clone(command.resource))
      break
    }
    case 'resource.update': {
      const list = Array.isArray(document.resources) ? document.resources : []
      const res = list.find((r) => r.id === command.resourceId)
      if (!res) return [diagnostic('resource.not-found', `Resource not found: ${command.resourceId}`)]
      if (!command.patch || typeof command.patch !== 'object') {
        return [diagnostic('resource.invalid', 'Resource patch must be an object')]
      }
      const patch = clone(command.patch)
      if (Object.hasOwn(patch, 'id') && patch.id !== command.resourceId) {
        return [diagnostic('resource.id-immutable', 'Resource id cannot be changed via resource.update')]
      }
      Object.assign(res, patch)
      break
    }
    case 'resource.delete': {
      if (!Array.isArray(document.resources)) {
        return [diagnostic('resource.not-found', `Resource not found: ${command.resourceId}`)]
      }
      const before = document.resources.length
      document.resources = document.resources.filter((r) => r.id !== command.resourceId)
      if (before === document.resources.length) {
        return [diagnostic('resource.not-found', `Resource not found: ${command.resourceId}`)]
      }
      if (Array.isArray(document.assignments)) {
        document.assignments = document.assignments.filter((a) => a.resourceId !== command.resourceId)
      }
      break
    }
    case 'assignment.create': {
      if (!command.assignment || typeof command.assignment !== 'object') {
        return [diagnostic('assignment.invalid', 'Every assignment must be an object')]
      }
      if (!Array.isArray(document.assignments)) document.assignments = []
      document.assignments.push(clone(command.assignment))
      break
    }
    case 'assignment.update': {
      const list = Array.isArray(document.assignments) ? document.assignments : []
      const item = list.find((a) => a.id === command.assignmentId)
      if (!item) return [diagnostic('assignment.not-found', `Assignment not found: ${command.assignmentId}`)]
      if (!command.patch || typeof command.patch !== 'object') {
        return [diagnostic('assignment.invalid', 'Assignment patch must be an object')]
      }
      const patch = clone(command.patch)
      if (Object.hasOwn(patch, 'id') && patch.id !== command.assignmentId) {
        return [diagnostic('assignment.id-immutable', 'Assignment id cannot be changed via assignment.update')]
      }
      Object.assign(item, patch)
      break
    }
    case 'assignment.delete': {
      if (!Array.isArray(document.assignments)) {
        return [diagnostic('assignment.not-found', `Assignment not found: ${command.assignmentId}`)]
      }
      const before = document.assignments.length
      document.assignments = document.assignments.filter((a) => a.id !== command.assignmentId)
      if (before === document.assignments.length) {
        return [diagnostic('assignment.not-found', `Assignment not found: ${command.assignmentId}`)]
      }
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

  const canUndo = () => undoStack.length > 0
  const canRedo = () => redoStack.length > 0

  return { getSnapshot, subscribe, preview, dispatch, undo, redo, canUndo, canRedo }
}

const TIME_UNITS = new Set(['hour', 'day', 'week', 'month', 'quarter', 'year'])
const MAX_GUARD = 100000
const HOUR_MS = 3_600_000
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
      hour: { hour: '2-digit', minute: '2-digit', hour12: false },
      day: { weekday: 'short', month: 'short', day: 'numeric' },
      week: { month: 'short', day: 'numeric' },
      month: { month: 'long', year: 'numeric' },
      quarter: { year: 'numeric' },
      year: { year: 'numeric' },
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
  if (unit === 'hour') {
    const floored = Math.floor(epoch / HOUR_MS) * HOUR_MS
    return floored
  }
  const parts = getZonedParts(epoch, timeZone)
  if (unit === 'year') {
    return zonedMidnightUtc(parts.year, 1, 1, timeZone)
  }
  if (unit === 'quarter') {
    const qMonth = Math.floor((parts.month - 1) / 3) * 3 + 1
    return zonedMidnightUtc(parts.year, qMonth, 1, timeZone)
  }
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
  if (unit === 'hour') {
    return epoch + amount * HOUR_MS
  }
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
  const monthDelta = unit === 'year' ? amount * 12 : unit === 'quarter' ? amount * 3 : amount
  const totalMonths = parts.year * 12 + (parts.month - 1) + monthDelta
  const nextYear = Math.floor(totalMonths / 12)
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1
  const nextDay = Math.min(parts.day, daysInMonth(nextYear, nextMonth))
  return zonedMidnightUtc(nextYear, nextMonth, nextDay, timeZone) + timeOfDayMs
}

function scaleDuration(epoch, unit, step, timeZone = 'UTC') {
  return calendarAdd(epoch, unit, step, timeZone) - epoch
}

function scaleLabel(epoch, unit, locale, timeZone) {
  if (unit === 'quarter') {
    const p = getZonedParts(epoch, timeZone)
    return `Q${Math.floor((p.month - 1) / 3) + 1} ${p.year}`
  }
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

const PARENT_HEADER_UNIT = {
  hour: 'day',
  day: 'month',
  week: 'month',
  month: 'year',
  quarter: 'year',
  year: null,
}

function generateHeaderTiers(start, end, scale, origin = start) {
  assertFiniteTime(start, 'start')
  assertFiniteTime(end, 'end')
  assertFiniteTime(origin, 'origin')
  if (end <= start) return { top: [], bottom: [] }

  const bottom = []
  let cursor = scale.startOf(start)
  let guard = 0
  while (cursor < end) {
    const next = scale.add(cursor, scale.step)
    const segStart = Math.max(start, cursor)
    const segEnd = Math.min(end, next)
    if (segEnd > segStart) {
      bottom.push({
        time: cursor,
        label: scale.format(cursor),
        x: distanceInPixels(origin, segStart, scale),
        width: distanceInPixels(segStart, segEnd, scale),
      })
    }
    cursor = next
    if (++guard > MAX_GUARD) throw new Error('Timeline range is too large to generate headers')
  }

  const parentUnit = PARENT_HEADER_UNIT[scale.unit] ?? null
  const top = []
  if (parentUnit) {
    let pCursor = calendarStart(start, parentUnit, scale.weekStartsOn, scale.timeZone)
    let pGuard = 0
    while (pCursor < end) {
      const pNext = calendarAdd(pCursor, parentUnit, 1, scale.timeZone)
      const segStart = Math.max(start, pCursor)
      const segEnd = Math.min(end, pNext)
      if (segEnd > segStart) {
        top.push({
          time: pCursor,
          label: scaleLabel(pCursor, parentUnit, scale.locale, scale.timeZone),
          x: distanceInPixels(origin, segStart, scale),
          width: distanceInPixels(segStart, segEnd, scale),
        })
      }
      pCursor = pNext
      if (++pGuard > MAX_GUARD) throw new Error('Timeline range is too large to generate header tiers')
    }
  }

  return { top, bottom }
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

function resolveTaskBaseline(tasks) {
  const children = new Map()
  for (const task of tasks) {
    const key = task.parentId ?? null
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(task)
  }
  const cache = new Map()

  const compute = (task) => {
    if (cache.has(task.id)) return cache.get(task.id)
    const hasStart = Number.isFinite(task.baselineStart)
    const hasEnd = Number.isFinite(task.baselineEnd)
    if (hasStart || hasEnd) {
      const entry = {
        start: task.baselineStart ?? task.baselineEnd,
        end: task.baselineEnd ?? task.baselineStart,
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
    const entry = {
      start: Math.min(...descendants.map((d) => d.start)),
      end: Math.max(...descendants.map((d) => d.end)),
    }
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

function buildBar(task, schedule, rowTop, rowHeight, rangeStart, scale, baseline) {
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
  if (baseline) {
    bar.baseline = {
      x: distanceInPixels(rangeStart, baseline.start, scale),
      width:
        task.kind === 'milestone' ? 0 : Math.max(0, distanceInPixels(baseline.start, baseline.end, scale)),
    }
  }
  if (Array.isArray(task.baselines) && task.baselines.length) {
    bar.baselines = task.baselines.map((b) => ({
      id: b.id,
      x: distanceInPixels(rangeStart, b.start, scale),
      width:
        task.kind === 'milestone' ? 0 : Math.max(0, distanceInPixels(b.start, b.end, scale)),
    }))
    if (!bar.baseline) {
      bar.baseline = { x: bar.baselines[0].x, width: bar.baselines[0].width }
    }
  }
  if (Number.isFinite(task.deadline)) {
    bar.deadlineX = distanceInPixels(rangeStart, task.deadline, scale)
  }
  if (Array.isArray(task.segments) && task.segments.length) {
    bar.segments = task.segments.map((seg) => {
      const s = {
        x: distanceInPixels(rangeStart, seg.start, scale),
        width: Math.max(0, distanceInPixels(seg.start, seg.end, scale)),
      }
      if (typeof seg.label === 'string') s.label = seg.label
      return s
    })
  }
  return bar
}

function filterTasks(tasks, predicate) {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const keep = new Set()
  for (const task of tasks) {
    if (!predicate(task)) continue
    let curr = task
    while (curr && !keep.has(curr.id)) {
      keep.add(curr.id)
      curr = curr.parentId ? byId.get(curr.parentId) : null
    }
  }
  return tasks.filter((t) => keep.has(t.id))
}

function computeWbsCodes(tasks) {
  const children = new Map()
  for (const task of tasks) {
    const key = task.parentId ?? null
    if (!children.has(key)) children.set(key, [])
    children.get(key).push(task)
  }
  const codes = {}
  const visit = (parentId, prefix) => {
    const list = children.get(parentId) || []
    for (let i = 0; i < list.length; i++) {
      const task = list[i]
      const code = prefix ? `${prefix}.${i + 1}` : `${i + 1}`
      codes[task.id] = code
      visit(task.id, code)
    }
  }
  visit(null, '')
  return codes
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
  const baselines = resolveTaskBaseline(document.tasks)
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
    const bar = buildBar(task, schedule, row.top, rowHeight, range.start, scale, baselines.get(task.id))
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

  const markers = []
  if (Array.isArray(options.markers)) {
    for (const marker of options.markers) {
      if (!marker || !Number.isFinite(marker.time)) continue
      if (marker.time < visibleStart || marker.time > visibleEnd) continue
      const entry = {
        id: marker.id,
        time: marker.time,
        x: distanceInPixels(range.start, marker.time, scale),
      }
      if (typeof marker.label === 'string') entry.label = marker.label
      if (typeof marker.kind === 'string') entry.kind = marker.kind
      markers.push(entry)
    }
  }

  return {
    rows,
    bars,
    dependencyPaths,
    ticks: generateTimelineTicks(visibleStart, visibleEnd, scale, range.start),
    markers,
    visibleTimeRange: { start: visibleStart, end: visibleEnd },
    totalWidth: distanceInPixels(range.start, range.end, scale),
    totalHeight: allRows.length * rowHeight,
  }
}

const SCHEDULE_DAY_MS = 86_400_000
const MAX_CALENDAR_GUARD = 50_000

function schedDayStart(epoch, timeZone) {
  const p = getZonedParts(epoch, timeZone)
  return zonedMidnightUtc(p.year, p.month, p.day, timeZone)
}

function schedAddCalendarDays(epoch, days, timeZone) {
  const p = getZonedParts(epoch, timeZone)
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + days))
  return zonedMidnightUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    timeZone,
  )
}

function schedDateKey(epoch, timeZone) {
  const p = getZonedParts(epoch, timeZone)
  const m = String(p.month).padStart(2, '0')
  const d = String(p.day).padStart(2, '0')
  return `${p.year}-${m}-${d}`
}

function createWorkingCalendar(options = {}) {
  const timeZone = options.timeZone ?? 'UTC'
  // Validate timeZone early
  getPartsFormatter(timeZone)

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

  const exceptions = []
  for (const ex of options.exceptions ?? []) {
    if (!ex || typeof ex !== 'object' || typeof ex.isWorking !== 'boolean') continue
    const startKey = typeof ex.start === 'string'
      ? ex.start.slice(0, 10)
      : Number.isFinite(ex.start)
        ? schedDateKey(ex.start, timeZone)
        : null
    const endKey = typeof ex.end === 'string'
      ? ex.end.slice(0, 10)
      : Number.isFinite(ex.end)
        ? schedDateKey(ex.end, timeZone)
        : startKey
    if (startKey && endKey) {
      exceptions.push({ startKey, endKey, isWorking: ex.isWorking })
    }
  }

  const isWorkingDay = (epoch) => {
    const p = getZonedParts(epoch, timeZone)
    const key = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
    // Later matching exceptions override earlier exceptions, holidays, and weekday defaults
    let overridden = null
    for (const ex of exceptions) {
      if (key >= ex.startKey && key <= ex.endKey) overridden = ex.isWorking
    }
    if (overridden !== null) return overridden
    if (!workingDays.has(p.weekday)) return false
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

function schedAddLag(epoch, dep, calendar, dir = 1) {
  const lag = dep.lag ?? 0
  if (lag === 0) return epoch
  if (dep.lagUnit === 'workingDays') {
    if (calendar) return calendar.addWorkingDays(epoch, dir * lag)
    return epoch + dir * lag * SCHEDULE_DAY_MS
  }
  return epoch + dir * lag
}

function schedLagGap(base, target, calendar) {
  if (calendar) {
    if (target <= base) return 0
    return calendar.diffWorkingDays(base, target) * SCHEDULE_DAY_MS
  }
  return target - base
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
  const calendarRegistry = new Map()
  if (Array.isArray(document.calendars)) {
    for (const def of document.calendars) {
      calendarRegistry.set(def.id, createWorkingCalendar(def))
    }
  }
  if (options.calendars instanceof Map) {
    for (const [cid, cal] of options.calendars.entries()) calendarRegistry.set(cid, cal)
  } else if (options.calendars && typeof options.calendars === 'object') {
    for (const [cid, cal] of Object.entries(options.calendars)) calendarRegistry.set(cid, cal)
  }
  const projectCalendar =
    document.project?.calendarId && calendarRegistry.has(document.project.calendarId)
      ? calendarRegistry.get(document.project.calendarId)
      : null
  const calendar = options.calendar ?? projectCalendar ?? null
  const defaultDurationMs = options.defaultDurationMs ?? SCHEDULE_DAY_MS
  const floatTolerance = options.floatTolerance ?? 0
  const selectedBaselineId = options.baselineId

  const taskById = new Map(document.tasks.map((t) => [t.id, t]))
  const taskCal = (id) => {
    const task = taskById.get(id)
    if (task?.calendarId && calendarRegistry.has(task.calendarId)) {
      return calendarRegistry.get(task.calendarId)
    }
    return calendar
  }
  const getTaskBaseline = (task) => {
    if (selectedBaselineId && Array.isArray(task.baselines)) {
      const match = task.baselines.find((b) => b.id === selectedBaselineId)
      if (match) return { start: match.start, end: match.end }
    }
    if (Number.isFinite(task.baselineStart) || Number.isFinite(task.baselineEnd)) {
      return {
        start: task.baselineStart ?? task.baselineEnd,
        end: task.baselineEnd ?? task.baselineStart,
      }
    }
    return null
  }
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
  const hasExplicitProjectStart = Number.isFinite(options.projectStart)
  const fallbackStart =
    hasExplicitProjectStart ? options.projectStart : (explicitStarts.length ? Math.min(...explicitStarts) : 0)
  const minStartBound = hasExplicitProjectStart
    ? (calendar ? calendar.nextWorkingDay(options.projectStart) : options.projectStart)
    : 0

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
      const cal = taskCal(id)
      if (cal) {
        const diff = cal.diffWorkingDays(task.start, task.end)
        wdDuration.set(id, diff > 0 ? diff : dur > 0 ? Math.max(1, Math.round(dur / SCHEDULE_DAY_MS)) : 0)
      }
    } else {
      elapsedDuration.set(id, defaultDurationMs)
      if (taskCal(id)) {
        wdDuration.set(id, Math.max(1, Math.round(defaultDurationMs / SCHEDULE_DAY_MS)))
      }
    }
  }

  const es = new Map()
  const ef = new Map()
  const violatedConstraints = new Set()
  const scheduleDiagnostics = []

  const finishFromStart = (id, start) => {
    const task = taskById.get(id)
    if (task.kind === 'milestone') return start
    const cal = taskCal(id)
    if (cal) return cal.addWorkingDays(start, wdDuration.get(id))
    return start + elapsedDuration.get(id)
  }

  const startFromFinish = (id, finish) => {
    const task = taskById.get(id)
    if (task.kind === 'milestone') return finish
    const cal = taskCal(id)
    if (cal) return cal.addWorkingDays(finish, -wdDuration.get(id))
    return finish - elapsedDuration.get(id)
  }

  // Forward pass
  for (const id of order) {
    const task = taskById.get(id)
    const cal = taskCal(id)
    const isManual = task.manuallyScheduled === true
    let start = Number.isFinite(task.start)
      ? task.start
      : Number.isFinite(task.end)
        ? startFromFinish(id, task.end)
        : fallbackStart

    if (cal && !isManual) start = cal.nextWorkingDay(start)

    const hasIncoming = incoming.get(id).length > 0
    let depRequiredStart = -Infinity

    for (const dep of incoming.get(id)) {
      const predES = es.get(dep.predecessorId)
      const predEF = ef.get(dep.predecessorId)
      let requiredStart = start
      if (dep.type === 'FS') requiredStart = schedAddLag(predEF, dep, cal, 1)
      else if (dep.type === 'SS') requiredStart = schedAddLag(predES, dep, cal, 1)
      else if (dep.type === 'FF') requiredStart = startFromFinish(id, schedAddLag(predEF, dep, cal, 1))
      else if (dep.type === 'SF') requiredStart = startFromFinish(id, schedAddLag(predES, dep, cal, 1))
      if ((dep.lag ?? 0) < 0 && requiredStart < minStartBound) {
        requiredStart = minStartBound
        scheduleDiagnostics.push({
          code: 'schedule.lead-clamped',
          message: `Lead time on dependency ${dep.id} pushed task ${id} before ${hasExplicitProjectStart ? 'projectStart' : 'epoch 0'}; clamped`,
          severity: 'warning',
          taskIds: [id],
          dependencyIds: [dep.id],
        })
      }
      if (cal) requiredStart = cal.nextWorkingDay(requiredStart)
      if (requiredStart > depRequiredStart) depRequiredStart = requiredStart
      if (!isManual && requiredStart > start) start = requiredStart
    }

    if (isManual) {
      if (hasIncoming && depRequiredStart > start) {
        violatedConstraints.add(id)
        scheduleDiagnostics.push({
          code: 'schedule.constraint-conflict',
          message: `Manually scheduled task ${id} starts earlier than required by predecessor dependencies`,
          severity: 'warning',
          taskIds: [id],
        })
      }
      const end = Number.isFinite(task.end) ? task.end : finishFromStart(id, start)
      es.set(id, start)
      ef.set(id, end)
      continue
    }

    const cType = task.constraintType ?? 'ASAP'
    if (cType === 'SNET' && Number.isFinite(task.constraintDate)) {
      const target = cal ? cal.nextWorkingDay(task.constraintDate) : task.constraintDate
      if (start < target) start = target
    } else if (cType === 'FNET' && Number.isFinite(task.constraintDate)) {
      const targetStart = startFromFinish(id, task.constraintDate)
      const adjusted = cal ? cal.nextWorkingDay(targetStart) : targetStart
      if (start < adjusted) start = adjusted
    } else if (cType === 'MSO' && Number.isFinite(task.constraintDate)) {
      const target = cal ? cal.nextWorkingDay(task.constraintDate) : task.constraintDate
      if (hasIncoming && depRequiredStart > target) {
        start = depRequiredStart
        violatedConstraints.add(id)
        scheduleDiagnostics.push({
          code: 'schedule.constraint-conflict',
          message: `Task ${id} cannot start on its MSO constraint date due to predecessor dependencies`,
          severity: 'warning',
          taskIds: [id],
        })
      } else {
        start = target
      }
    } else if (cType === 'MFO' && Number.isFinite(task.constraintDate)) {
      const targetFinish = task.constraintDate
      const targetStart = startFromFinish(id, targetFinish)
      if (hasIncoming && depRequiredStart > targetStart) {
        start = depRequiredStart
        violatedConstraints.add(id)
        scheduleDiagnostics.push({
          code: 'schedule.constraint-conflict',
          message: `Task ${id} cannot finish on its MFO constraint date due to predecessor dependencies`,
          severity: 'warning',
          taskIds: [id],
        })
      } else {
        start = targetStart
      }
    } else if (cType === 'SNLT' && Number.isFinite(task.constraintDate) && start > task.constraintDate) {
      violatedConstraints.add(id)
      scheduleDiagnostics.push({
        code: 'schedule.constraint-conflict',
        message: `Task ${id} starts after its SNLT constraint date`,
        severity: 'warning',
        taskIds: [id],
      })
    }

    const end = finishFromStart(id, start)
    if (cType === 'FNLT' && Number.isFinite(task.constraintDate) && end > task.constraintDate) {
      violatedConstraints.add(id)
      scheduleDiagnostics.push({
        code: 'schedule.constraint-conflict',
        message: `Task ${id} finishes after its FNLT constraint date`,
        severity: 'warning',
        taskIds: [id],
      })
    }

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
    const cal = taskCal(id)
    let lateFinish = horizon
    let lateStart = startFromFinish(id, lateFinish)

    for (const dep of outgoing.get(id)) {
      const succLS = ls.get(dep.successorId)
      const succLF = lf.get(dep.successorId)
      let candLF = lateFinish
      if (dep.type === 'FS') {
        const raw = schedAddLag(succLS, dep, cal, -1)
        candLF = cal && cal.diffWorkingDays(ef.get(id), raw) === 0 && ef.get(id) <= raw
          ? ef.get(id)
          : raw
      } else if (dep.type === 'SS') {
        const rawLS = schedAddLag(succLS, dep, cal, -1)
        candLF = finishFromStart(id, cal && cal.diffWorkingDays(es.get(id), rawLS) === 0 && es.get(id) <= rawLS ? es.get(id) : rawLS)
      } else if (dep.type === 'FF') {
        candLF = schedAddLag(succLF, dep, cal, -1)
      } else if (dep.type === 'SF') {
        candLF = finishFromStart(id, schedAddLag(succLF, dep, cal, -1))
      }
      if (candLF < lateFinish) {
        lateFinish = candLF
        lateStart = startFromFinish(id, lateFinish)
      }
    }

    const cType = task.manuallyScheduled === true ? 'ASAP' : (task.constraintType ?? 'ASAP')
    if (cType === 'MSO' && Number.isFinite(task.constraintDate)) {
      const target = cal ? cal.nextWorkingDay(task.constraintDate) : task.constraintDate
      const maxLF = finishFromStart(id, target)
      if (maxLF < lateFinish) {
        lateFinish = maxLF
        lateStart = startFromFinish(id, lateFinish)
      }
    } else if (cType === 'SNLT' && Number.isFinite(task.constraintDate)) {
      const maxLS = cal ? cal.previousWorkingDay(task.constraintDate) : task.constraintDate
      const maxLF = finishFromStart(id, maxLS)
      if (maxLF < lateFinish) {
        lateFinish = maxLF
        lateStart = startFromFinish(id, lateFinish)
      }
    } else if ((cType === 'FNLT' || cType === 'MFO') && Number.isFinite(task.constraintDate)) {
      if (task.constraintDate < lateFinish) {
        lateFinish = task.constraintDate
        lateStart = startFromFinish(id, lateFinish)
      }
    }

    if (task.kind === 'milestone') lateStart = lateFinish
    ls.set(id, lateStart)
    lf.set(id, lateFinish)
  }

  // Apply ALAP (As Late As Possible) shift within backward-pass bounds
  for (const id of order) {
    const task = taskById.get(id)
    if (task.manuallyScheduled !== true && task.constraintType === 'ALAP') {
      const lateStart = ls.get(id)
      const lateFinish = lf.get(id)
      if (lateStart > es.get(id)) {
        es.set(id, lateStart)
        ef.set(id, lateFinish)
      }
    }
  }

  for (const id of order) {
    const task = taskById.get(id)
    const cal = taskCal(id)
    const earlyStart = es.get(id)
    const earlyFinish = ef.get(id)
    const lateStart = ls.get(id)
    const lateFinish = lf.get(id)
    const totalFloat = cal
      ? Math.max(0, cal.diffWorkingDays(earlyFinish, lateFinish) * SCHEDULE_DAY_MS)
      : Math.max(0, lateFinish - earlyFinish)

    let freeFloat = totalFloat
    const outs = outgoing.get(id)
    if (outs.length) {
      freeFloat = Infinity
      for (const dep of outs) {
        const base = dep.type === 'FS' || dep.type === 'FF'
          ? schedAddLag(earlyFinish, dep, cal, 1)
          : schedAddLag(earlyStart, dep, cal, 1)
        const target = dep.type === 'FS' || dep.type === 'SS'
          ? es.get(dep.successorId)
          : ef.get(dep.successorId)
        const gap = schedLagGap(base, target, cal)
        if (gap < freeFloat) freeFloat = gap
      }
      freeFloat = Math.max(0, freeFloat)
    }

    const entry = {
      earlyStart,
      earlyFinish,
      lateStart,
      lateFinish,
      totalFloat,
      freeFloat,
      duration: earlyFinish - earlyStart,
      isCritical: totalFloat <= floatTolerance || violatedConstraints.has(id),
    }
    if (violatedConstraints.has(id)) entry.constraintViolated = true
    const taskBase = getTaskBaseline(task)
    if (taskBase) {
      entry.startVariance = earlyStart - taskBase.start
      entry.endVariance = earlyFinish - taskBase.end
    }
    if (Number.isFinite(task.deadline)) {
      entry.deadlineVariance = earlyFinish - task.deadline
      entry.deadlineMissed = earlyFinish > task.deadline
      if (entry.deadlineMissed) {
        scheduleDiagnostics.push({
          code: 'schedule.deadline-missed',
          message: `Task ${id} finishes after its deadline`,
          severity: 'warning',
          taskIds: [id],
        })
      }
    }
    metrics[id] = entry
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
  const resolvedBaseById = new Map()
  for (const task of document.tasks) {
    const base = getTaskBaseline(task)
    if (base) resolvedBaseById.set(task.id, base)
  }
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
      const summaryMetrics = {
        earlyStart: start,
        earlyFinish: end,
        lateStart,
        lateFinish,
        totalFloat,
        freeFloat,
        duration: end - start,
        isCritical,
      }
      if (childMetrics.some((m) => m.constraintViolated)) summaryMetrics.constraintViolated = true
      const ownBase = resolvedBaseById.get(task.id)
      const childBases = children.map((c) => resolvedBaseById.get(c.id)).filter(Boolean)
      const bStart = ownBase ? ownBase.start : childBases.length ? Math.min(...childBases.map((b) => b.start)) : undefined
      const bEnd = ownBase ? ownBase.end : childBases.length ? Math.max(...childBases.map((b) => b.end)) : undefined
      if (Number.isFinite(bStart) && Number.isFinite(bEnd)) {
        resolvedBaseById.set(task.id, { start: bStart, end: bEnd })
      }
      if (Number.isFinite(bStart)) summaryMetrics.startVariance = start - bStart
      if (Number.isFinite(bEnd)) summaryMetrics.endVariance = end - bEnd
      if (Number.isFinite(task.deadline)) {
        summaryMetrics.deadlineVariance = end - task.deadline
        summaryMetrics.deadlineMissed = end > task.deadline
        if (summaryMetrics.deadlineMissed) {
          scheduleDiagnostics.push({
            code: 'schedule.deadline-missed',
            message: `Task ${task.id} finishes after its deadline`,
            severity: 'warning',
            taskIds: [task.id],
          })
        }
      }
      metrics[task.id] = summaryMetrics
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
    const base = dep.type === 'FS' || dep.type === 'FF'
      ? schedAddLag(pm.earlyFinish, dep, calendar, 1)
      : schedAddLag(pm.earlyStart, dep, calendar, 1)
    const target = dep.type === 'FS' || dep.type === 'SS'
      ? sm.earlyStart
      : sm.earlyFinish
    const tight = calendar
      ? calendar.diffWorkingDays(base, target) === 0
      : Math.abs(target - base) <= floatTolerance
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
    diagnostics: scheduleDiagnostics,
  }
}

function summarizeSchedule(document, scheduleResult) {
  const tasks = document?.tasks ?? []
  const metrics = scheduleResult?.metrics ?? {}
  let taskCount = 0
  let summaryCount = 0
  let milestoneCount = 0
  let totalWeight = 0
  let weightedProgress = 0
  let leafProgressSum = 0
  let leafCount = 0
  let criticalCount = 0
  let slippedCount = 0
  let deadlineMissedCount = 0
  let constraintConflictCount = 0

  for (const task of tasks) {
    const m = metrics[task.id]
    if (task.kind === 'summary') {
      summaryCount += 1
    } else {
      leafCount += 1
      if (task.kind === 'milestone') milestoneCount += 1
      else taskCount += 1
      const dur = Math.max(0, (m?.earlyFinish ?? task.end ?? 0) - (m?.earlyStart ?? task.start ?? 0))
      const prog = task.progress ?? 0
      totalWeight += dur
      weightedProgress += dur * prog
      leafProgressSum += prog
      if (m?.isCritical) criticalCount += 1
      if (Number.isFinite(m?.endVariance) && m.endVariance > 0) slippedCount += 1
      if (m?.constraintViolated) constraintConflictCount += 1
    }
    if (m?.deadlineMissed) deadlineMissedCount += 1
  }

  return {
    totalTasks: tasks.length,
    taskCount,
    summaryCount,
    milestoneCount,
    dependencyCount: (document?.dependencies ?? []).length,
    overallProgress: totalWeight > 0 ? weightedProgress / totalWeight : leafCount > 0 ? leafProgressSum / leafCount : 0,
    criticalCount,
    criticalRatio: leafCount > 0 ? criticalCount / leafCount : 0,
    slippedCount,
    deadlineMissedCount,
    constraintConflictCount,
  }
}

function computeResourceLoad(document, options = {}) {
  const resources = Array.isArray(document?.resources) ? document.resources : []
  const assignments = Array.isArray(document?.assignments) ? document.assignments : []
  const tasksById = new Map((document?.tasks ?? []).map((t) => [t.id, t]))

  const calMap = new Map()
  if (Array.isArray(document?.calendars)) {
    for (const def of document.calendars) calMap.set(def.id, createWorkingCalendar(def))
  }
  if (options.calendars instanceof Map) {
    for (const [id, cal] of options.calendars.entries()) calMap.set(id, cal)
  } else if (options.calendars && typeof options.calendars === 'object') {
    for (const [id, cal] of Object.entries(options.calendars)) calMap.set(id, cal)
  }
  const defaultCal =
    options.calendar ??
    (document?.project?.calendarId && calMap.has(document.project.calendarId)
      ? calMap.get(document.project.calendarId)
      : createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: document?.project?.timeZone ?? 'UTC' }))

  let start = options.range?.start
  let end = options.range?.end
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    const dated = (document?.tasks ?? []).filter((t) => t.kind !== 'summary' && Number.isFinite(t.start) && Number.isFinite(t.end))
    if (dated.length) {
      start = Math.min(...dated.map((t) => t.start))
      end = Math.max(...dated.map((t) => t.end))
    } else {
      start = 0
      end = SCHEDULE_DAY_MS
    }
  }
  const tz = defaultCal.timeZone ?? 'UTC'
  const dayStart = schedDayStart(start, tz)
  const dayEnd = schedDayStart(end, tz) > dayStart ? schedDayStart(end, tz) : dayStart + SCHEDULE_DAY_MS

  const byResource = new Map()
  for (const res of resources) byResource.set(res.id, [])
  for (const a of assignments) {
    if (byResource.has(a.resourceId)) byResource.get(a.resourceId).push(a)
  }

  const out = {}
  for (const res of resources) {
    const cal = (res.calendarId && calMap.get(res.calendarId)) || defaultCal
    const maxUnits = Number.isFinite(res.maxUnits) ? res.maxUnits : 1
    const resAssignments = byResource.get(res.id) || []
    const days = []
    let peakUnits = 0
    let overallocatedDays = 0
    let cursor = dayStart
    let guard = 0
    while (cursor < dayEnd) {
      const nextCursor = schedAddCalendarDays(cursor, 1, tz)
      const working = cal.isWorkingDay(cursor)
      const taskIds = []
      let assignedUnits = 0
      if (working) {
        for (const a of resAssignments) {
          const task = tasksById.get(a.taskId)
          if (!task || !Number.isFinite(task.start) || !Number.isFinite(task.end)) continue
          const active = task.kind === 'milestone'
            ? task.start >= cursor && task.start < nextCursor
            : task.end > cursor && task.start < nextCursor
          if (active) {
            assignedUnits += a.units
            if (!taskIds.includes(task.id)) taskIds.push(task.id)
          }
        }
      }
      const capacity = working ? maxUnits : 0
      const isOverallocated = working && assignedUnits > maxUnits + 1e-9
      if (assignedUnits > peakUnits) peakUnits = assignedUnits
      if (isOverallocated) overallocatedDays += 1
      days.push({
        time: cursor,
        date: schedDateKey(cursor, tz),
        assignedUnits,
        capacity,
        isWorkingDay: working,
        isOverallocated,
        taskIds,
      })
      cursor = nextCursor
      if (++guard > MAX_CALENDAR_GUARD) break
    }
    out[res.id] = {
      resourceId: res.id,
      name: res.name,
      maxUnits,
      peakUnits,
      overallocatedDays,
      days,
    }
  }

  return { range: { start: dayStart, end: dayEnd }, resources: out }
}

export {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  captureBaseline,
  isTaskId,
  createTimelineScale,
  distanceInPixels,
  timeAtPixels,
  generateTimelineTicks,
  generateHeaderTiers,
  flattenVisibleTasks,
  filterTasks,
  computeWbsCodes,
  datedTaskRange,
  layoutGantt,
  createWorkingCalendar,
  scheduleDocument,
  summarizeSchedule,
  computeResourceLoad,
}
