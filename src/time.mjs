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

export {
  createTimelineScale,
  distanceInPixels,
  timeAtPixels,
  generateTimelineTicks,
  generateHeaderTiers,
  getPartsFormatter,
  getZonedParts,
  zonedMidnightUtc,
}
