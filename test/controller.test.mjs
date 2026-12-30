import test from 'node:test'
import assert from 'node:assert/strict'
import { createGanttStore, createTimelineScale } from '../dist/index.mjs'
import {
  createGanttController,
  getRowAriaProps,
  getBarAriaProps,
} from '../dist/controller.mjs'

const DAY = 86_400_000
const utc = (iso) => Date.parse(`${iso}T00:00:00Z`)

const sampleDoc = () => ({
  schemaVersion: 1,
  project: { id: 'ctrl', name: 'Controller Test' },
  tasks: [
    { id: 'p1', kind: 'summary', name: 'Phase 1' },
    { id: 't1', kind: 'task', name: 'Design', parentId: 'p1', start: utc('2025-01-06'), end: utc('2025-01-10'), progress: 0.5 },
    { id: 't2', kind: 'task', name: 'Build', parentId: 'p1', start: utc('2025-01-10'), end: utc('2025-01-14'), progress: 0.2 },
    { id: 'm1', kind: 'milestone', name: 'Launch', start: utc('2025-01-14'), end: utc('2025-01-14') },
  ],
  dependencies: [
    { id: 'd1', predecessorId: 't1', successorId: 't2', type: 'FS' },
  ],
})

test('exports identical API from ESM and CJS controller entrypoints', async () => {
  const cjs = await import('../dist/controller.cjs')
  for (const name of ['createGanttController', 'getRowAriaProps', 'getBarAriaProps']) {
    assert.equal(typeof cjs[name], 'function', `CJS missing ${name}`)
  }
})

test('handles move, resize-start, resize-end, clamping, and cancel without mutating on preview', () => {
  const store = createGanttStore(sampleDoc())
  const scale = createTimelineScale({ unit: 'day', pixelsPerStep: 40, timeZone: 'UTC' })
  const ctrl = createGanttController(store, { scale })

  // Summary cannot move or resize; milestone cannot resize
  assert.equal(ctrl.startGesture({ mode: 'move', taskId: 'p1', clientX: 0 }), false)
  assert.equal(ctrl.startGesture({ mode: 'resize-start', taskId: 'm1', clientX: 0 }), false)
  assert.equal(ctrl.startGesture({ mode: 'resize-end', taskId: 'm1', clientX: 0 }), false)

  // Move t1 right by 2 days (80px)
  assert.equal(ctrl.startGesture({ mode: 'move', taskId: 't1', clientX: 100 }), true)
  const movePrev = ctrl.updateGesture({ clientX: 180 })
  assert.equal(movePrev.previewAccepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').start, utc('2025-01-06')) // unchanged during preview
  assert.equal(ctrl.commitGesture().accepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').start, utc('2025-01-08'))
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').end, utc('2025-01-12'))

  // Resize left edge (resize-start) clamped to minDurationMs (1 day)
  assert.equal(ctrl.startGesture({ mode: 'resize-start', taskId: 't1', clientX: 0 }), true)
  ctrl.updateGesture({ clientX: 400 }) // way past end
  assert.equal(ctrl.commitGesture().accepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').start, utc('2025-01-11'))
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').end, utc('2025-01-12'))

  // Resize right edge (resize-end) and cancel via cancelGesture
  assert.equal(ctrl.startGesture({ mode: 'resize-end', taskId: 't1', clientX: 0 }), true)
  ctrl.updateGesture({ clientX: 120 })
  assert.equal(ctrl.cancelGesture(), true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't1').end, utc('2025-01-12'))
})

test('link gesture validates cycles, self-links, and duplicates live before commit', () => {
  const store = createGanttStore(sampleDoc())
  const ctrl = createGanttController(store)

  // Cycle: t2 -> t1 (since t1 -> t2 already exists)
  assert.equal(ctrl.startGesture({ mode: 'link', taskId: 't2', clientX: 0 }), true)
  const cycleState = ctrl.updateGesture({ clientX: 100, targetTaskId: 't1' })
  assert.equal(cycleState.previewAccepted, false)
  assert.ok(cycleState.previewDiagnostics.some((d) => d.code === 'dependency.cycle'))
  assert.equal(ctrl.commitGesture(), null)
  assert.equal(store.getSnapshot().document.dependencies.length, 1)

  // Duplicate: t1 -> t2 FS already exists
  assert.equal(ctrl.startGesture({ mode: 'link', taskId: 't1', clientX: 0 }), true)
  const dupState = ctrl.updateGesture({ clientX: 100, targetTaskId: 't2' })
  assert.equal(dupState.previewAccepted, false)
  assert.ok(dupState.previewDiagnostics.some((d) => d.code === 'dependency.duplicate'))
  ctrl.cancelGesture()

  // Valid link: t2 -> m1
  assert.equal(ctrl.startGesture({ mode: 'link', taskId: 't2', clientX: 0 }), true)
  const okState = ctrl.updateGesture({ clientX: 100, targetTaskId: 'm1' })
  assert.equal(okState.previewAccepted, true)
  const committed = ctrl.commitGesture()
  assert.equal(committed.accepted, true)
  assert.equal(store.getSnapshot().document.dependencies.length, 2)
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().document.dependencies.length, 1)
})

test('handles keyboard navigation, expand/collapse, WBS moves, Escape, Undo/Redo, and ARIA helpers', () => {
  const store = createGanttStore(sampleDoc())
  const expanded = new Set(['p1'])
  const ctrl = createGanttController(store, {
    getExpanded: () => expanded,
    initialSelectedTaskId: 't1',
    allowDelete: true,
    onToggleExpand: (id, open) => {
      if (open) expanded.add(id)
      else expanded.delete(id)
    },
  })

  // ArrowDown moves t1 -> t2
  assert.equal(ctrl.handleKeyDown({ key: 'ArrowDown' }).taskId, 't2')
  // Alt+ArrowUp swaps t2 before t1
  assert.equal(ctrl.handleKeyDown({ key: 'ArrowUp', altKey: true }).action, 'move-up')
  assert.deepEqual(
    store.getSnapshot().document.tasks.filter((t) => t.parentId === 'p1').map((t) => t.id),
    ['t2', 't1'],
  )
  // Undo via Ctrl+Z
  assert.equal(ctrl.handleKeyDown({ key: 'z', ctrlKey: true }).action, 'undo')
  assert.deepEqual(
    store.getSnapshot().document.tasks.filter((t) => t.parentId === 'p1').map((t) => t.id),
    ['t1', 't2'],
  )
  // Redo via Ctrl+Shift+Z
  assert.equal(ctrl.handleKeyDown({ key: 'Z', ctrlKey: true, shiftKey: true }).action, 'redo')

  // Escape cancels active drag
  ctrl.startGesture({ mode: 'move', taskId: 't1', clientX: 0 })
  assert.equal(ctrl.handleKeyDown({ key: 'Escape' }).action, 'cancel-gesture')
  assert.equal(ctrl.getState().activeGesture, null)

  // Summary collapse via ArrowLeft
  ctrl.selectTask('p1')
  assert.equal(ctrl.handleKeyDown({ key: 'ArrowLeft' }).action, 'collapse')
  assert.equal(expanded.has('p1'), false)

  // Delete opt-in
  ctrl.selectTask('m1')
  assert.equal(ctrl.handleKeyDown({ key: 'Delete' }).accepted, true)
  assert.equal(store.getSnapshot().document.tasks.some((t) => t.id === 'm1'), false)

  // ARIA helpers
  const rowAria = getRowAriaProps(store.getSnapshot().document.tasks[0], { index: 0, depth: 0, isExpanded: false, isSelected: true, totalRows: 3 })
  assert.equal(rowAria.role, 'row')
  assert.equal(rowAria['aria-level'], 1)
  assert.equal(rowAria['aria-expanded'], false)
  assert.equal(rowAria['aria-selected'], true)

  const barAria = getBarAriaProps(store.getSnapshot().document.tasks[1], { isSelected: true, isCritical: true, startLabel: 'Jan 10', endLabel: 'Jan 14' })
  assert.equal(barAria.role, 'slider')
  assert.equal(barAria.tabindex, 0)
  assert.ok(barAria['aria-valuetext'].includes('critical path'))
  assert.equal(DAY, 86_400_000)
})
