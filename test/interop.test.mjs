import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateDocument,
  createTimelineScale,
  generateHeaderTiers,
  filterTasks,
  layoutGantt,
} from '../dist/index.mjs'
import {
  exportToCsv,
  parseCsvTasks,
  exportToMspXml,
  parseMspXml,
  migrateDocument,
} from '../dist/interop.mjs'

const utc = (iso) => Date.parse(`${iso}T00:00:00Z`)

test('supports hour, quarter, and year scales and generateHeaderTiers', () => {
  const hourScale = createTimelineScale({ unit: 'hour', pixelsPerStep: 32, timeZone: 'UTC' })
  const t0 = Date.parse('2025-01-06T09:30:00Z')
  assert.equal(hourScale.startOf(t0), Date.parse('2025-01-06T09:00:00Z'))
  assert.equal(hourScale.add(hourScale.startOf(t0), 2), Date.parse('2025-01-06T11:00:00Z'))

  const qScale = createTimelineScale({ unit: 'quarter', pixelsPerStep: 120, timeZone: 'UTC' })
  assert.equal(qScale.startOf(utc('2025-05-15')), utc('2025-04-01'))
  assert.equal(qScale.format(utc('2025-05-15')), 'Q2 2025')
  assert.equal(qScale.add(utc('2025-04-01'), 3), utc('2026-01-01'))

  const tiers = generateHeaderTiers(utc('2025-01-01'), utc('2025-07-01'), qScale)
  assert.equal(tiers.top.length, 1)
  assert.equal(tiers.top[0].label, '2025')
  assert.equal(tiers.bottom.length, 2)
  assert.equal(tiers.bottom[0].label, 'Q1 2025')
  assert.equal(tiers.bottom[1].label, 'Q2 2025')

  const yScale = createTimelineScale({ unit: 'year', pixelsPerStep: 200, timeZone: 'UTC' })
  assert.equal(yScale.startOf(utc('2025-08-19')), utc('2025-01-01'))
  assert.equal(yScale.add(utc('2024-02-29'), 1), utc('2025-02-28'))
})

test('validates segments and lays out segments, markers, and filterTasks', () => {
  const doc = {
    schemaVersion: 1,
    project: { id: 'seg', name: 'Segments' },
    tasks: [
      { id: 'p1', kind: 'summary', name: 'Engineering' },
      {
        id: 't1',
        kind: 'task',
        name: 'Split API Work',
        parentId: 'p1',
        start: utc('2025-01-06'),
        end: utc('2025-01-12'),
        segments: [
          { start: utc('2025-01-06'), end: utc('2025-01-08'), label: 'Part A' },
          { start: utc('2025-01-10'), end: utc('2025-01-12'), label: 'Part B' },
        ],
      },
      { id: 'p2', kind: 'summary', name: 'Marketing' },
      { id: 't2', kind: 'task', name: 'Launch Blog', parentId: 'p2', start: utc('2025-01-09'), end: utc('2025-01-11') },
    ],
    dependencies: [],
  }
  assert.deepEqual(validateDocument(doc), [])

  const badDoc = structuredClone(doc)
  badDoc.tasks[1].segments.push({ start: utc('2025-01-11'), end: utc('2025-01-15') })
  const codes = validateDocument(badDoc).map((d) => d.code)
  assert.ok(codes.includes('task.segment-overlap'))
  assert.ok(codes.includes('task.segment-bounds'))

  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const layout = layoutGantt(doc, {
    scale,
    range: { start: utc('2025-01-06'), end: utc('2025-01-14') },
    markers: [{ id: 'today', time: utc('2025-01-09'), label: 'Today', kind: 'today' }],
  })
  const t1Bar = layout.bars.find((b) => b.taskId === 't1')
  assert.equal(t1Bar.segments.length, 2)
  assert.deepEqual(t1Bar.segments[0], { x: 0, width: 80, label: 'Part A' })
  assert.deepEqual(t1Bar.segments[1], { x: 160, width: 80, label: 'Part B' })
  assert.deepEqual(layout.markers, [{ id: 'today', time: utc('2025-01-09'), x: 120, label: 'Today', kind: 'today' }])

  // filterTasks preserves ancestor summary p1 and excludes p2/t2
  const filtered = filterTasks(doc.tasks, (t) => t.name.toLowerCase().includes('api'))
  assert.deepEqual(filtered.map((t) => t.id), ['p1', 't1'])
})

test('interop exports and parses CSV and MSPDI XML cleanly and matches CJS', async () => {
  const cjsInterop = await import('../dist/interop.cjs')
  for (const fn of ['exportToCsv', 'parseCsvTasks', 'exportToMspXml', 'parseMspXml', 'migrateDocument']) {
    assert.equal(typeof cjsInterop[fn], 'function')
  }

  const doc = {
    schemaVersion: 1,
    project: { id: 'demo', name: 'Demo, "Alpha"' },
    tasks: [
      { id: 'phase-1', kind: 'summary', name: 'Phase 1' },
      {
        id: 'design',
        kind: 'task',
        name: 'Design, UI',
        parentId: 'phase-1',
        start: utc('2025-01-06'),
        end: utc('2025-01-10'),
        progress: 0.5,
        constraintType: 'SNET',
        constraintDate: utc('2025-01-06'),
        deadline: utc('2025-01-12'),
        baselineStart: utc('2025-01-06'),
        baselineEnd: utc('2025-01-09'),
      },
      { id: 'done', kind: 'milestone', name: 'Sign-off', parentId: 'phase-1', start: utc('2025-01-10'), end: utc('2025-01-10') },
    ],
    dependencies: [
      { id: 'd1', predecessorId: 'design', successorId: 'done', type: 'FS', lag: -1, lagUnit: 'workingDays' },
    ],
  }

  const csv = exportToCsv(doc)
  const fromCsv = parseCsvTasks(csv, { projectId: 'demo' })
  assert.deepEqual(validateDocument(fromCsv), [])
  assert.equal(fromCsv.tasks.find((t) => t.id === 'design').name, 'Design, UI')
  assert.equal(fromCsv.tasks.find((t) => t.id === 'design').constraintType, 'SNET')

  const xml = exportToMspXml(doc)
  const fromXml = parseMspXml(xml, { projectId: 'demo' })
  assert.deepEqual(validateDocument(fromXml), [])
  assert.equal(fromXml.tasks.length, 3)
  assert.equal(fromXml.tasks.find((t) => t.id === 'design').parentId, 'phase-1')
  assert.equal(fromXml.tasks.find((t) => t.id === 'design').deadline, utc('2025-01-12'))
  assert.equal(fromXml.dependencies.length, 1)
  assert.equal(fromXml.dependencies[0].type, 'FS')
  assert.equal(fromXml.dependencies[0].lag, -1)

  const migrated = migrateDocument({ project: { id: 'legacy' }, tasks: [], dependencies: [] })
  assert.equal(migrated.schemaVersion, 1)
  assert.throws(() => migrateDocument({ schemaVersion: 99 }))
})
