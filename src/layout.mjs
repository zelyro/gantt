import {
  createTimelineScale,
  distanceInPixels,
  timeAtPixels,
  generateTimelineTicks,
} from './time.mjs'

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

function routeFinishToStart(fromBar, toBar, stub = 12, rowHeight = 36) {
  const startX = fromBar.x + fromBar.width
  const startY = fromBar.y + fromBar.height / 2
  const endX = toBar.x
  const endY = toBar.y + toBar.height / 2

  let points
  if (endX >= startX + stub * 2) {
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
  const barById = new Map()
  const bars = []

  for (const row of rows) {
    const task = allRows[row.index].task
    const schedule = schedules.get(task.id)
    if (!schedule) continue
    if (!isScheduleVisible(schedule, task, visibleStart, visibleEnd)) continue
    const bar = buildBar(task, schedule, row.top, rowHeight, range.start, scale)
    barById.set(task.id, bar)
    bars.push(bar)
  }

  const dependencyPaths = []
  for (const dependency of document.dependencies || []) {
    if (dependency.type !== 'FS') continue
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
    const routed = routeFinishToStart(fromBar, toBar, 12, rowHeight)
    dependencyPaths.push({
      dependencyId: dependency.id,
      predecessorId: dependency.predecessorId,
      successorId: dependency.successorId,
      type: dependency.type,
      points: routed.points,
      d: routed.d,
    })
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

export {
  flattenVisibleTasks,
  datedTaskRange,
  layoutGantt,
}
