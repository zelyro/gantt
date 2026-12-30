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

export {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  captureBaseline,
  isTaskId,
}
