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

export {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  isTaskId,
}
