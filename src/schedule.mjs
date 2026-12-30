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
    const p = schedZonedParts(epoch, timeZone)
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
  createWorkingCalendar,
  scheduleDocument,
  summarizeSchedule,
  computeResourceLoad,
}
