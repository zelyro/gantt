import { validateDocument, normalizeDocument } from './core.mjs'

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
  createWorkingCalendar,
  scheduleDocument,
}
