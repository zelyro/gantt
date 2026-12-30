import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorkingCalendar, scheduleDocument, summarizeSchedule, computeResourceLoad } from '../src/schedule.mjs'
import { validateDocument } from '../src/core.mjs'
import { createTimelineScale } from '../src/time.mjs'
import { layoutGantt, computeWbsCodes } from '../src/layout.mjs'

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

test('scheduleDocument supports workingDays lagUnit across weekends and holidays', () => {
  const cal = createWorkingCalendar({
    workingDays: [1, 2, 3, 4, 5],
    holidays: ['2025-01-20'], // Monday holiday
    timeZone: 'UTC',
  })
  const input = {
    schemaVersion: 1,
    project: { id: 'wd-lag', name: 'Working Day Lag' },
    tasks: [
      { id: 'fri', kind: 'task', name: 'Friday task', start: utc('2025-01-17'), end: utc('2025-01-18') }, // 1 wd (Fri)
      { id: 'after', kind: 'task', name: 'After lag', start: utc('2025-01-17'), end: utc('2025-01-19') }, // 1 wd
    ],
    dependencies: [
      // 1 working day lag after Friday skips Sat/Sun + Mon holiday + Tue => starts Wed Jan 22
      { id: 'd-wd', predecessorId: 'fri', successorId: 'after', type: 'FS', lag: 1, lagUnit: 'workingDays' },
    ],
  }

  const res = scheduleDocument(input, { calendar: cal })
  assert.deepEqual(res.diagnostics, [])
  assert.equal(res.metrics.after.earlyStart, utc('2025-01-22'))
  assert.equal(res.metrics.after.earlyFinish, utc('2025-01-23'))
  assert.equal(res.metrics.fri.isCritical, true)
  assert.equal(res.metrics.after.isCritical, true)
  assert.equal(res.metrics.fri.freeFloat, 0)
  assert.deepEqual(res.criticalDependencyIds, ['d-wd'])

  // Without calendar, workingDays lag falls back to elapsed 24h days
  const noCal = scheduleDocument(input)
  assert.equal(noCal.metrics.after.earlyStart, utc('2025-01-19'))
})

test('scheduleDocument applies SNET, FNLT, MSO, and MFO constraints with conflict warnings', () => {
  const input = {
    schemaVersion: 1,
    project: { id: 'constraints', name: 'Constraints' },
    tasks: [
      { id: 'snet', kind: 'task', name: 'SNET task', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'SNET', constraintDate: utc('2025-01-10') },
      { id: 'mso', kind: 'task', name: 'MSO task', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'MSO', constraintDate: utc('2025-01-12') },
      { id: 'mfo', kind: 'task', name: 'MFO task', start: utc('2025-01-06'), end: utc('2025-01-09'), constraintType: 'MFO', constraintDate: utc('2025-01-15') },
      { id: 'fnlt', kind: 'task', name: 'FNLT task', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'FNLT', constraintDate: utc('2025-01-10') },
      { id: 'long', kind: 'task', name: 'Project driver', start: utc('2025-01-06'), end: utc('2025-01-25') },
    ],
    dependencies: [],
  }

  const res = scheduleDocument(input)
  assert.deepEqual(res.diagnostics, [])
  assert.equal(res.metrics.snet.earlyStart, utc('2025-01-10'))
  assert.equal(res.metrics.snet.earlyFinish, utc('2025-01-12'))
  assert.equal(res.metrics.mso.earlyStart, utc('2025-01-12'))
  assert.equal(res.metrics.mso.earlyFinish, utc('2025-01-14'))
  assert.equal(res.metrics.mso.isCritical, true)
  assert.equal(res.metrics.mfo.earlyStart, utc('2025-01-12'))
  assert.equal(res.metrics.mfo.earlyFinish, utc('2025-01-15'))
  assert.equal(res.metrics.mfo.isCritical, true)
  // FNLT clamps lateFinish to Jan 10 even though project ends Jan 25
  assert.equal(res.metrics.fnlt.lateFinish, utc('2025-01-10'))
  assert.equal(res.metrics.fnlt.totalFloat, 2 * DAY)

  // Conflict warnings when dependencies violate MSO/MFO or FNLT
  const conflict = {
    schemaVersion: 1,
    project: { id: 'conflict', name: 'Conflicts' },
    tasks: [
      { id: 'pred', kind: 'task', name: 'Pred', start: utc('2025-01-06'), end: utc('2025-01-12') },
      { id: 'late-mso', kind: 'task', name: 'Late MSO', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'MSO', constraintDate: utc('2025-01-10') },
      { id: 'late-mfo', kind: 'task', name: 'Late MFO', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'MFO', constraintDate: utc('2025-01-12') },
      { id: 'late-fnlt', kind: 'task', name: 'Late FNLT', start: utc('2025-01-06'), end: utc('2025-01-15'), constraintType: 'FNLT', constraintDate: utc('2025-01-10') },
    ],
    dependencies: [
      { id: 'p-mso', predecessorId: 'pred', successorId: 'late-mso', type: 'FS' },
      { id: 'p-mfo', predecessorId: 'pred', successorId: 'late-mfo', type: 'FS' },
    ],
  }
  const cres = scheduleDocument(conflict)
  assert.equal(cres.diagnostics.length, 3)
  assert.ok(cres.diagnostics.every((d) => d.severity === 'warning' && d.code === 'schedule.constraint-conflict'))
  assert.equal(cres.metrics['late-mso'].earlyStart, utc('2025-01-12'))
  assert.equal(cres.metrics['late-mso'].constraintViolated, true)
  assert.equal(cres.metrics['late-mfo'].earlyStart, utc('2025-01-12'))
  assert.equal(cres.metrics['late-mfo'].constraintViolated, true)
  assert.equal(cres.metrics['late-fnlt'].constraintViolated, true)
  assert.equal(cres.metrics['late-fnlt'].isCritical, true)
  assert.deepEqual(validateDocument(cres.document), [])
})

test('scheduleDocument and layoutGantt compute baseline variance and baseline bar geometry', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'base', name: 'Baseline' },
    tasks: [
      { id: 'root', kind: 'summary', name: 'Root' },
      { id: 'phase', kind: 'summary', name: 'Phase', parentId: 'root' },
      {
        id: 't1',
        kind: 'task',
        name: 'Slipped Task',
        parentId: 'phase',
        start: utc('2025-01-08'),
        end: utc('2025-01-13'),
        baselineStart: utc('2025-01-06'),
        baselineEnd: utc('2025-01-10'),
      },
      {
        id: 't2',
        kind: 'task',
        name: 'No Baseline Task',
        start: utc('2025-01-06'),
        end: utc('2025-01-08'),
      },
    ],
    dependencies: [],
  }

  const res = scheduleDocument(doc)
  assert.equal(res.metrics.t1.startVariance, 2 * DAY)
  assert.equal(res.metrics.t1.endVariance, 3 * DAY)
  assert.equal(res.metrics.phase.startVariance, 2 * DAY)
  assert.equal(res.metrics.phase.endVariance, 3 * DAY)
  // Nested root summary inherits rolled-up baseline variance from phase
  assert.equal(res.metrics.root.startVariance, 2 * DAY)
  assert.equal(res.metrics.root.endVariance, 3 * DAY)
  assert.equal(res.metrics.t2.startVariance, undefined)

  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const layout = layoutGantt(doc, { scale, range: { start: utc('2025-01-06'), end: utc('2025-01-16') } })
  const t1Bar = layout.bars.find((b) => b.taskId === 't1')
  const t2Bar = layout.bars.find((b) => b.taskId === 't2')
  const rootBar = layout.bars.find((b) => b.taskId === 'root')
  assert.deepEqual(t1Bar.baseline, { x: 0, width: 160 })
  assert.deepEqual(rootBar.baseline, { x: 0, width: 160 })
  assert.equal(t2Bar.baseline, undefined)
})

test('scheduleDocument supports ALAP, SNLT, FNET, and manuallyScheduled tasks', () => {
  const input = {
    schemaVersion: 1,
    project: { id: 'adv-c', name: 'Advanced Constraints' },
    tasks: [
      { id: 'driver', kind: 'task', name: 'Driver', start: utc('2025-01-06'), end: utc('2025-01-20') }, // 14d
      { id: 'alap', kind: 'task', name: 'ALAP Task', start: utc('2025-01-06'), end: utc('2025-01-09'), constraintType: 'ALAP' }, // 3d -> shifts to Jan 17..20
      { id: 'fnet', kind: 'task', name: 'FNET Task', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'FNET', constraintDate: utc('2025-01-12') }, // 2d -> Jan 10..12
      { id: 'snlt', kind: 'task', name: 'SNLT Task', start: utc('2025-01-06'), end: utc('2025-01-08'), constraintType: 'SNLT', constraintDate: utc('2025-01-09') },
      { id: 'snlt-bad', kind: 'task', name: 'Late SNLT', start: utc('2025-01-10'), end: utc('2025-01-12'), constraintType: 'SNLT', constraintDate: utc('2025-01-08') },
      { id: 'manual', kind: 'task', name: 'Manual', start: utc('2025-01-07'), end: utc('2025-01-09'), manuallyScheduled: true },
    ],
    dependencies: [
      // Predecessor pushes past manual task start -> warns, does NOT move manual task
      { id: 'd-fnet-manual', predecessorId: 'fnet', successorId: 'manual', type: 'FS' },
    ],
  }

  const res = scheduleDocument(input)
  assert.equal(res.metrics.alap.earlyStart, utc('2025-01-17'))
  assert.equal(res.metrics.alap.earlyFinish, utc('2025-01-20'))
  assert.equal(res.metrics.alap.totalFloat, 0)
  assert.equal(res.metrics.fnet.earlyStart, utc('2025-01-10'))
  assert.equal(res.metrics.fnet.earlyFinish, utc('2025-01-12'))
  assert.equal(res.metrics.snlt.lateStart, utc('2025-01-09'))
  assert.equal(res.metrics.snlt.totalFloat, 3 * DAY)
  assert.equal(res.metrics['snlt-bad'].constraintViolated, true)
  assert.equal(res.metrics.manual.earlyStart, utc('2025-01-07'))
  assert.equal(res.metrics.manual.earlyFinish, utc('2025-01-09'))
  assert.equal(res.metrics.manual.constraintViolated, true)
  assert.equal(res.diagnostics.filter((d) => d.code === 'schedule.constraint-conflict').length, 2)
  assert.deepEqual(validateDocument(res.document), [])
})

test('scheduleDocument supports negative lag (lead) and clamps at projectStart with warning', () => {
  const cal = createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' })
  const input = {
    schemaVersion: 1,
    project: { id: 'lead', name: 'Lead Time' },
    tasks: [
      { id: 'a', kind: 'task', name: 'A', start: utc('2025-01-06'), end: utc('2025-01-10') }, // Mon..Fri (4 wd)
      { id: 'b', kind: 'task', name: 'B', start: utc('2025-01-06'), end: utc('2025-01-08') }, // 2 wd, FS -2wd => starts Wed Jan 8
      { id: 'c', kind: 'task', name: 'C', start: utc('2025-01-06'), end: utc('2025-01-08') }, // FS -10wd => clamped to projectStart Jan 6
    ],
    dependencies: [
      { id: 'lead-ok', predecessorId: 'a', successorId: 'b', type: 'FS', lag: -2, lagUnit: 'workingDays' },
      { id: 'lead-clamp', predecessorId: 'a', successorId: 'c', type: 'FS', lag: -10, lagUnit: 'workingDays' },
    ],
  }

  const res = scheduleDocument(input, { calendar: cal, projectStart: utc('2025-01-06') })
  assert.equal(res.metrics.b.earlyStart, utc('2025-01-08'))
  assert.equal(res.metrics.b.earlyFinish, utc('2025-01-10'))
  assert.equal(res.metrics.c.earlyStart, utc('2025-01-06'))
  assert.ok(res.diagnostics.some((d) => d.code === 'schedule.lead-clamped' && d.dependencyIds?.includes('lead-clamp')))
  assert.equal(res.diagnostics.some((d) => d.dependencyIds?.includes('lead-ok')), false)
  assert.deepEqual(validateDocument(res.document), [])
})

test('scheduleDocument, layoutGantt, computeWbsCodes, and summarizeSchedule handle deadlines and WBS', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'wbs', name: 'WBS & Deadlines' },
    tasks: [
      { id: 'p1', kind: 'summary', name: 'Phase 1' },
      { id: 't1', kind: 'task', name: 'T1', parentId: 'p1', start: utc('2025-01-06'), end: utc('2025-01-12'), progress: 0.5, deadline: utc('2025-01-10'), baselineStart: utc('2025-01-06'), baselineEnd: utc('2025-01-10') },
      { id: 't2', kind: 'task', name: 'T2', parentId: 'p1', start: utc('2025-01-06'), end: utc('2025-01-08'), progress: 1, deadline: utc('2025-01-10') },
      { id: 'm1', kind: 'milestone', name: 'Release', start: utc('2025-01-12'), end: utc('2025-01-12') },
    ],
    dependencies: [],
  }

  const res = scheduleDocument(doc)
  assert.equal(res.metrics.t1.deadlineMissed, true)
  assert.equal(res.metrics.t1.deadlineVariance, 2 * DAY)
  assert.equal(res.metrics.t2.deadlineMissed, false)
  assert.equal(res.metrics.t2.deadlineVariance, -2 * DAY)
  assert.ok(res.diagnostics.some((d) => d.code === 'schedule.deadline-missed' && d.severity === 'warning' && d.taskIds?.includes('t1')))

  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const layout = layoutGantt(doc, { scale, range: { start: utc('2025-01-06'), end: utc('2025-01-15') } })
  assert.equal(layout.bars.find((b) => b.taskId === 't1').deadlineX, 160)
  assert.equal(layout.bars.find((b) => b.taskId === 'm1').deadlineX, undefined)

  assert.deepEqual(computeWbsCodes(doc.tasks), {
    p1: '1',
    t1: '1.1',
    t2: '1.2',
    m1: '2',
  })

  const summary = summarizeSchedule(doc, res)
  assert.equal(summary.totalTasks, 4)
  assert.equal(summary.taskCount, 2)
  assert.equal(summary.summaryCount, 1)
  assert.equal(summary.milestoneCount, 1)
  assert.equal(summary.deadlineMissedCount, 1)
  assert.equal(summary.slippedCount, 1)
  assert.ok(Math.abs(summary.overallProgress - (6 * 0.5 + 2 * 1) / 8) < 1e-9)
})

test('createWorkingCalendar supports date-range exceptions and per-task calendars', () => {
  const cal = createWorkingCalendar({
    workingDays: [1, 2, 3, 4, 5],
    exceptions: [
      { start: '2025-01-08', end: '2025-01-09', isWorking: false, label: 'Shutdown' },
      { start: '2025-01-11', end: '2025-01-11', isWorking: true, label: 'Saturday crunch' },
    ],
    timeZone: 'UTC',
  })
  assert.equal(cal.isWorkingDay(utc('2025-01-07')), true)
  assert.equal(cal.isWorkingDay(utc('2025-01-08')), false)
  assert.equal(cal.isWorkingDay(utc('2025-01-09')), false)
  assert.equal(cal.isWorkingDay(utc('2025-01-11')), true)

  const doc = {
    schemaVersion: 1,
    project: { id: 'multi-cal', name: 'Multi Calendar', calendarId: 'std' },
    calendars: [
      { id: 'std', workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' },
      { id: 'all-week', workingDays: [0, 1, 2, 3, 4, 5, 6], timeZone: 'UTC' },
    ],
    tasks: [
      { id: 'std-task', kind: 'task', name: 'Std', start: utc('2025-01-17'), end: utc('2025-01-18') }, // Fri 1wd
      { id: 'std-next', kind: 'task', name: 'Std Next', start: utc('2025-01-17'), end: utc('2025-01-19') }, // skips Sat/Sun -> Mon Jan 20
      { id: 'ops-task', kind: 'task', name: 'Ops 24/7', calendarId: 'all-week', start: utc('2025-01-18'), end: utc('2025-01-19') }, // stays Sat Jan 18
    ],
    dependencies: [
      { id: 'd1', predecessorId: 'std-task', successorId: 'std-next', type: 'FS' },
    ],
  }

  const res = scheduleDocument(doc)
  assert.equal(res.metrics['std-next'].earlyStart, utc('2025-01-20'))
  assert.equal(res.metrics['ops-task'].earlyStart, utc('2025-01-18'))
  assert.equal(res.metrics['ops-task'].earlyFinish, utc('2025-01-19'))
})

test('scheduleDocument baselineId and layoutGantt multi-baselines work together', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'multi-bl', name: 'Multi BL' },
    tasks: [
      {
        id: 't1',
        kind: 'task',
        name: 'T1',
        start: utc('2025-01-10'),
        end: utc('2025-01-15'),
        baselines: [
          { id: 'b1', label: 'Original', start: utc('2025-01-06'), end: utc('2025-01-10') },
          { id: 'b2', label: 'Re-plan', start: utc('2025-01-09'), end: utc('2025-01-14') },
        ],
      },
    ],
    dependencies: [],
  }

  const r1 = scheduleDocument(doc, { baselineId: 'b1' })
  const r2 = scheduleDocument(doc, { baselineId: 'b2' })
  assert.equal(r1.metrics.t1.endVariance, 5 * DAY)
  assert.equal(r2.metrics.t1.endVariance, 1 * DAY)

  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const layout = layoutGantt(doc, { scale, range: { start: utc('2025-01-06'), end: utc('2025-01-16') } })
  const bar = layout.bars[0]
  assert.equal(bar.baselines.length, 2)
  assert.deepEqual(bar.baselines[0], { id: 'b1', x: 0, width: 160 })
  assert.deepEqual(bar.baselines[1], { id: 'b2', x: 120, width: 200 })
})

test('computeResourceLoad calculates utilization and overallocation per working day', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'res', name: 'Resources' },
    resources: [
      { id: 'alice', name: 'Alice', maxUnits: 1 },
    ],
    tasks: [
      { id: 't1', kind: 'task', name: 'Task 1', start: utc('2025-01-06'), end: utc('2025-01-09') }, // Mon-Wed
      { id: 't2', kind: 'task', name: 'Task 2', start: utc('2025-01-07'), end: utc('2025-01-10') }, // Tue-Thu (overlaps Tue & Wed)
    ],
    dependencies: [],
    assignments: [
      { id: 'a1', taskId: 't1', resourceId: 'alice', units: 0.75 },
      { id: 'a2', taskId: 't2', resourceId: 'alice', units: 0.5 },
    ],
  }

  const load = computeResourceLoad(doc)
  const alice = load.resources.alice
  assert.equal(alice.peakUnits, 1.25)
  assert.equal(alice.overallocatedDays, 2)
  assert.equal(alice.days.find((d) => d.date === '2025-01-06').isOverallocated, false)
  assert.equal(alice.days.find((d) => d.date === '2025-01-07').isOverallocated, true)
  assert.equal(alice.days.find((d) => d.date === '2025-01-08').assignedUnits, 1.25)
  assert.equal(alice.days.find((d) => d.date === '2025-01-09').assignedUnits, 0.5)
})
