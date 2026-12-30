import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createTimelineScale,
  distanceInPixels,
  timeAtPixels,
  generateTimelineTicks,
} from '../src/time.mjs'
import {
  flattenVisibleTasks,
  datedTaskRange,
  layoutGantt,
} from '../src/layout.mjs'

const dayMs = 86_400_000

const sampleDoc = () => ({
  schemaVersion: 1,
  project: { id: 'launch', name: 'Launch' },
  tasks: [
    { id: 'phase', kind: 'summary', name: 'Phase 1' },
    {
      id: 'design',
      kind: 'task',
      name: 'Design',
      parentId: 'phase',
      start: Date.parse('2025-01-06T00:00:00Z'),
      end: Date.parse('2025-01-10T00:00:00Z'),
      progress: 0.5,
    },
    {
      id: 'build',
      kind: 'task',
      name: 'Build',
      parentId: 'phase',
      start: Date.parse('2025-01-12T00:00:00Z'),
      end: Date.parse('2025-01-20T00:00:00Z'),
      progress: 0.25,
    },
    {
      id: 'go-live',
      kind: 'milestone',
      name: 'Go Live',
      start: Date.parse('2025-01-20T00:00:00Z'),
      end: Date.parse('2025-01-20T00:00:00Z'),
    },
  ],
  dependencies: [
    { id: 'd-b', predecessorId: 'design', successorId: 'build', type: 'FS' },
    { id: 'b-g', predecessorId: 'build', successorId: 'go-live', type: 'FS' },
  ],
})

test('distanceInPixels and timeAtPixels are additive and invertible across variable-length months', () => {
  const scale = createTimelineScale({ unit: 'month', pixelsPerStep: 120 })
  const a = Date.parse('2024-01-15T12:00:00Z') // leap year Feb = 29 days
  const b = Date.parse('2024-02-20T06:00:00Z')
  const c = Date.parse('2024-04-03T18:00:00Z')

  const ab = distanceInPixels(a, b, scale)
  const bc = distanceInPixels(b, c, scale)
  const ac = distanceInPixels(a, c, scale)
  assert.ok(Math.abs(ab + bc - ac) < 1e-9, `Expected additivity: ${ab} + ${bc} vs ${ac}`)

  for (const px of [-250, -45, 0, 33.5, 120, 310.75]) {
    const t = timeAtPixels(a, px, scale)
    const back = distanceInPixels(a, t, scale)
    assert.ok(Math.abs(back - px) < 1e-7, `Expected invertibility for ${px}px, got ${back}px`)
  }
})

test('snap keeps month boundaries exact across leap-year February', () => {
  const scale = createTimelineScale({ unit: 'month', pixelsPerStep: 100 })
  const lateFeb = Date.parse('2024-02-28T12:00:00Z')
  assert.equal(scale.snap(lateFeb), Date.parse('2024-03-01T00:00:00Z'))
  const earlyFeb = Date.parse('2024-02-05T00:00:00Z')
  assert.equal(scale.snap(earlyFeb), Date.parse('2024-02-01T00:00:00Z'))
})

test('createTimelineScale aligns startOf/add/format in configured timeZone', () => {
  const scale = createTimelineScale({ unit: 'day', timeZone: 'Asia/Ho_Chi_Minh', locale: 'en-US' })
  // 2025-01-05T18:00:00Z is 2025-01-06 01:00+07:00
  const epoch = Date.parse('2025-01-05T18:00:00Z')
  const start = scale.startOf(epoch)
  assert.equal(start, Date.parse('2025-01-05T17:00:00Z'))
  assert.equal(scale.add(start, 1), Date.parse('2025-01-06T17:00:00Z'))
  assert.match(scale.format(start), /Jan 6/)
})

test('calendar month add clamps end-of-month dates', () => {
  const scale = createTimelineScale({ unit: 'month', timeZone: 'UTC' })
  const jan31 = Date.parse('2025-01-31T00:00:00Z')
  assert.equal(scale.add(jan31, 1), Date.parse('2025-02-28T00:00:00Z'))
})

test('layoutGantt aligns ticks, bars, and dependencyPaths to range.start', () => {
  const doc = sampleDoc()
  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40 })
  const range = datedTaskRange(doc)
  // Scroll viewport 2 days right
  const layout = layoutGantt(doc, {
    scale,
    range,
    rowHeight: 40,
    overscanRows: 0,
    viewport: { left: 80, top: 0, width: 480, height: 200 },
  })

  // Summary bar rolls up design (4d @ 0.5) + build (8d @ 0.25) => 4/12 = 1/3
  const phaseBar = layout.bars.find((b) => b.taskId === 'phase')
  assert.ok(phaseBar)
  assert.equal(phaseBar.rolledUp, true)
  assert.equal(phaseBar.x, 0)
  assert.ok(Math.abs(phaseBar.progress - 1 / 3) < 1e-9)

  // Tick at 2025-01-08 (2 days after range.start 2025-01-06) must be at x = 80, same origin as bars
  const jan8Tick = layout.ticks.find((t) => t.time === Date.parse('2025-01-08T00:00:00Z'))
  assert.ok(jan8Tick)
  assert.equal(jan8Tick.x, 80)

  // Total width matches full range (14 days * 40px)
  assert.equal(layout.totalWidth, 14 * 40)

  // Dependency paths routed for FS links
  assert.equal(layout.dependencyPaths.length, 2)
  const designToBuild = layout.dependencyPaths.find((p) => p.dependencyId === 'd-b')
  assert.ok(designToBuild.d.startsWith('M'))
  assert.equal(designToBuild.points[0].x, 4 * 40) // design ends after 4 days
  assert.equal(designToBuild.points.at(-1).x, 6 * 40) // build starts at day 6
})

test('layoutGantt uses half-open visibility and collapses summary descendants', () => {
  const doc = sampleDoc()
  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 100 })
  const range = {
    start: Date.parse('2025-01-06T00:00:00Z'),
    end: Date.parse('2025-01-20T00:00:00Z'),
  }

  // Collapsed summary hides children
  const collapsed = layoutGantt(doc, {
    scale,
    range,
    expanded: new Set(),
    viewport: { left: 0, top: 0, width: 1400, height: 200 },
  })
  assert.deepEqual(collapsed.rows.map((r) => r.taskId), ['phase', 'go-live'])
  assert.equal(flattenVisibleTasks(doc.tasks, new Set()).length, 2)

  // Half-open [start, end): viewport starts exactly at design.end (Jan 10) -> design bar is excluded
  const shifted = layoutGantt(doc, {
    scale,
    range,
    viewport: { left: 4 * 100, top: 0, width: 10 * 100, height: 200 },
  })
  assert.equal(shifted.bars.some((b) => b.taskId === 'design'), false)
  assert.equal(shifted.bars.some((b) => b.taskId === 'build'), true)
  // Milestone sitting right at visibleEnd (Jan 20) IS included
  assert.equal(shifted.bars.some((b) => b.taskId === 'go-live'), true)
})

test('generateTimelineTicks defaults origin to start and handles empty ranges', () => {
  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 50 })
  const start = Date.parse('2025-01-10T00:00:00Z')
  assert.deepEqual(generateTimelineTicks(start, start - dayMs, scale), [])
  const ticks = generateTimelineTicks(start, start + dayMs, scale)
  assert.equal(ticks.length, 2)
  assert.equal(ticks[0].x, 0)
  assert.equal(ticks[1].x, 50)
})
