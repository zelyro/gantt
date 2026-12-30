import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorkingCalendar, scheduleDocument } from '../src/schedule.mjs'
import { validateDocument } from '../src/core.mjs'
import { createTimelineScale } from '../src/time.mjs'
import { layoutGantt } from '../src/layout.mjs'

const DAY = 86_400_000
const utc = (iso) => Date.parse(`${iso}T00:00:00Z`)

test('createWorkingCalendar skips weekends and holidays with half-open arithmetic', () => {
  const cal = createWorkingCalendar({
    workingDays: [1, 2, 3, 4, 5],
    holidays: ['2025-01-20'], // Monday
    timeZone: 'UTC',
  })

  // Fri Jan 17 is working; Sat Jan 18, Sun Jan 19, Mon Jan 20 (holiday) are not
  assert.equal(cal.isWorkingDay(utc('2025-01-17')), true)
  assert.equal(cal.isWorkingDay(utc('2025-01-18')), false)
  assert.equal(cal.isWorkingDay(utc('2025-01-19')), false)
  assert.equal(cal.isWorkingDay(utc('2025-01-20')), false)
  assert.equal(cal.isWorkingDay(utc('2025-01-21')), true)

  assert.equal(cal.nextWorkingDay(utc('2025-01-18')), utc('2025-01-21'))
  assert.equal(cal.previousWorkingDay(utc('2025-01-20')), utc('2025-01-17'))

  // 1 working day starting Friday ends Saturday 00:00
  assert.equal(cal.addWorkingDays(utc('2025-01-17'), 1), utc('2025-01-18'))
  // 2 working days starting Friday skips Sat/Sun + Mon holiday -> ends Wed 00:00
  assert.equal(cal.addWorkingDays(utc('2025-01-17'), 2), utc('2025-01-22'))
  // Reverse arithmetic matches
  assert.equal(cal.addWorkingDays(utc('2025-01-22'), -2), utc('2025-01-17'))
  assert.equal(cal.diffWorkingDays(utc('2025-01-17'), utc('2025-01-22')), 2)
})

test('scheduleDocument enforces FS/SS/FF/SF constraints and computes critical path', () => {
  const input = {
    schemaVersion: 1,
    project: { id: 'cpm', name: 'CPM Test' },
    tasks: [
      { id: 'phase', kind: 'summary', name: 'Phase' },
      { id: 'a', kind: 'task', name: 'Design', parentId: 'phase', start: utc('2025-01-06'), end: utc('2025-01-10'), progress: 1 }, // 4d
      { id: 'b', kind: 'task', name: 'Build', parentId: 'phase', start: utc('2025-01-06'), end: utc('2025-01-12'), progress: 0.5 }, // 6d (will shift after A)
      { id: 'c', kind: 'task', name: 'Docs', parentId: 'phase', start: utc('2025-01-06'), end: utc('2025-01-08'), progress: 0.2 }, // 2d parallel (has float!)
      { id: 'm', kind: 'milestone', name: 'Launch', start: utc('2025-01-06'), end: utc('2025-01-06') },
    ],
    dependencies: [
      { id: 'a-b', predecessorId: 'a', successorId: 'b', type: 'FS' },
      { id: 'b-m', predecessorId: 'b', successorId: 'm', type: 'FS' },
      { id: 'c-m', predecessorId: 'c', successorId: 'm', type: 'FS' },
    ],
  }

  const origBStart = input.tasks.find((t) => t.id === 'b').start
  const result = scheduleDocument(input)

  assert.deepEqual(result.diagnostics, [])
  assert.deepEqual(validateDocument(result.document), [])
  // Input is never mutated
  assert.equal(input.tasks.find((t) => t.id === 'b').start, origBStart)

  // Forward pass shifted b to Jan 10..16 and m to Jan 16
  assert.equal(result.metrics.a.earlyStart, utc('2025-01-06'))
  assert.equal(result.metrics.b.earlyStart, utc('2025-01-10'))
  assert.equal(result.metrics.b.earlyFinish, utc('2025-01-16'))
  assert.equal(result.metrics.m.earlyStart, utc('2025-01-16'))

  // Critical path is a -> b -> m; c has 8 days of float
  assert.deepEqual(result.criticalPath, ['a', 'b', 'm'])
  assert.deepEqual(result.criticalDependencyIds.sort(), ['a-b', 'b-m'])
  assert.equal(result.metrics.c.isCritical, false)
  assert.equal(result.metrics.c.totalFloat, 8 * DAY)
  assert.equal(result.metrics.c.freeFloat, 8 * DAY)

  // Summary rolls up Jan 6..16 with weighted progress: (4*1 + 6*0.5 + 2*0.2) / 12 = 7.4 / 12
  const phase = result.document.tasks.find((t) => t.id === 'phase')
  assert.equal(phase.start, utc('2025-01-06'))
  assert.equal(phase.end, utc('2025-01-16'))
  assert.ok(Math.abs(phase.progress - 7.4 / 12) < 1e-9)
  assert.ok(result.changes.length >= 2)
})

test('scheduleDocument supports SS, FF, SF, and lag', () => {
  const input = {
    schemaVersion: 1,
    project: { id: 'deps', name: 'All Dep Types' },
    tasks: [
      { id: 't1', kind: 'task', name: 'T1', start: utc('2025-01-06'), end: utc('2025-01-10') }, // 4d
      { id: 't2', kind: 'task', name: 'T2', start: utc('2025-01-06'), end: utc('2025-01-09') }, // 3d, SS +1d -> Jan 7..10
      { id: 't3', kind: 'task', name: 'T3', start: utc('2025-01-06'), end: utc('2025-01-08') }, // 2d, FF +2d -> end Jan 12 => Jan 10..12
      { id: 't4', kind: 'task', name: 'T4', start: utc('2025-01-06'), end: utc('2025-01-07') }, // 1d, SF +8d -> end Jan 14 => Jan 13..14
    ],
    dependencies: [
      { id: 'ss', predecessorId: 't1', successorId: 't2', type: 'SS', lag: 1 * DAY },
      { id: 'ff', predecessorId: 't1', successorId: 't3', type: 'FF', lag: 2 * DAY },
      { id: 'sf', predecessorId: 't1', successorId: 't4', type: 'SF', lag: 8 * DAY },
    ],
  }

  const res = scheduleDocument(input)
  assert.deepEqual(res.diagnostics, [])
  assert.equal(res.metrics.t2.earlyStart, utc('2025-01-07'))
  assert.equal(res.metrics.t2.earlyFinish, utc('2025-01-10'))
  assert.equal(res.metrics.t3.earlyStart, utc('2025-01-10'))
  assert.equal(res.metrics.t3.earlyFinish, utc('2025-01-12'))
  assert.equal(res.metrics.t4.earlyStart, utc('2025-01-13'))
  assert.equal(res.metrics.t4.earlyFinish, utc('2025-01-14'))
})

test('scheduleDocument with working calendar keeps weekend-spanning FS edges critical', () => {
  const cal = createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' })
  const input = {
    schemaVersion: 1,
    project: { id: 'cal', name: 'Calendar CPM' },
    tasks: [
      { id: 'fri', kind: 'task', name: 'Friday work', start: utc('2025-01-17'), end: utc('2025-01-18') }, // 1 wd (Fri)
      { id: 'mon', kind: 'task', name: 'Monday work', start: utc('2025-01-17'), end: utc('2025-01-19') }, // 1 wd -> shifted to Mon Jan 20..21
    ],
    dependencies: [
      { id: 'f-m', predecessorId: 'fri', successorId: 'mon', type: 'FS' },
    ],
  }

  const res = scheduleDocument(input, { calendar: cal })
  assert.equal(res.metrics.mon.earlyStart, utc('2025-01-20'))
  assert.equal(res.metrics.mon.earlyFinish, utc('2025-01-21'))
  assert.equal(res.metrics.fri.isCritical, true)
  assert.equal(res.metrics.mon.isCritical, true)
  assert.deepEqual(res.criticalPath, ['fri', 'mon'])
  assert.deepEqual(res.criticalDependencyIds, ['f-m'])
})

test('layoutGantt routes SS/FF/SF links and tags critical bars and paths', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'viz', name: 'Viz' },
    tasks: [
      { id: 'a', kind: 'task', name: 'A', start: utc('2025-01-06'), end: utc('2025-01-10') },
      { id: 'b', kind: 'task', name: 'B', start: utc('2025-01-07'), end: utc('2025-01-11') },
    ],
    dependencies: [
      { id: 'dep-ss', predecessorId: 'a', successorId: 'b', type: 'SS' },
      { id: 'dep-ff', predecessorId: 'a', successorId: 'b', type: 'FF' },
      { id: 'dep-sf', predecessorId: 'a', successorId: 'b', type: 'SF' },
    ],
  }
  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const layout = layoutGantt(doc, {
    scale,
    criticalTaskIds: ['a', 'b'],
    criticalDependencyIds: ['dep-ss'],
  })

  assert.equal(layout.bars.every((b) => b.isCritical), true)
  const ss = layout.dependencyPaths.find((p) => p.dependencyId === 'dep-ss')
  const ff = layout.dependencyPaths.find((p) => p.dependencyId === 'dep-ff')
  const sf = layout.dependencyPaths.find((p) => p.dependencyId === 'dep-sf')
  assert.equal(ss.isCritical, true)
  assert.equal(ff.isCritical, undefined)
  assert.equal(ss.points[0].x, 0) // starts at A.start
  assert.equal(ss.points.at(-1).x, 40) // ends at B.start
  assert.equal(ff.points[0].x, 160) // starts at A.end
  assert.equal(ff.points.at(-1).x, 200) // ends at B.end
  assert.equal(sf.points[0].x, 0) // starts at A.start
  assert.equal(sf.points.at(-1).x, 200) // ends at B.end
})

test('scheduleDocument returns diagnostics for invalid documents without throwing', () => {
  const res = scheduleDocument({ schemaVersion: 2, project: { id: '' }, tasks: [], dependencies: [] })
  assert.ok(res.diagnostics.length > 0)
  assert.deepEqual(res.criticalPath, [])
})
