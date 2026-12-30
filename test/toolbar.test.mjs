import test from 'node:test'
import assert from 'node:assert/strict'
import { createGanttStore, scheduleDocument, captureBaseline } from '../dist/index.mjs'
import {
  TOOLBAR_ZOOM_ORDER,
  createDefaultToolbarItems,
  getToolbarState,
  getToolbarItemAriaProps,
  executeToolbarAction,
} from '../dist/toolbar.mjs'
import { getToolbarButtonClassName } from '../dist/classes.mjs'

const utc = (iso) => Date.parse(`${iso}T00:00:00Z`)

const makeStore = () => createGanttStore({
  schemaVersion: 1,
  project: { id: 'tb', name: 'Toolbar Test' },
  tasks: [
    { id: 'p1', kind: 'summary', name: 'Phase 1' },
    { id: 't1', kind: 'task', name: 'Design', parentId: 'p1', start: utc('2025-01-06'), end: utc('2025-01-10') },
    { id: 't2', kind: 'task', name: 'Build', parentId: 'p1', start: utc('2025-01-06'), end: utc('2025-01-12') },
    { id: 't3', kind: 'task', name: 'Release Prep', start: utc('2025-01-12'), end: utc('2025-01-14') },
  ],
  dependencies: [
    { id: 'd1', predecessorId: 't1', successorId: 't2', type: 'FS' },
  ],
})

test('toolbar subpath exports identical API from ESM and CJS', async () => {
  const cjs = await import('../dist/toolbar.cjs')
  for (const name of ['createDefaultToolbarItems', 'getToolbarState', 'getToolbarItemAriaProps', 'executeToolbarAction']) {
    assert.equal(typeof cjs[name], 'function')
  }
  assert.deepEqual(cjs.TOOLBAR_ZOOM_ORDER, TOOLBAR_ZOOM_ORDER)
  assert.equal(getToolbarButtonClassName({ primary: true, active: true, disabled: true }), 'zg-toolbar-btn zg-toolbar-btn--primary zg-toolbar-btn--active zg-toolbar-btn--disabled')
})

test('getToolbarState computes disabled, active, zoom, and override flags accurately', () => {
  const store = makeStore()
  const items = createDefaultToolbarItems({ 'auto-schedule': { label: 'Reschedule' } })
  assert.equal(items.find((i) => i.id === 'auto-schedule').label, 'Reschedule')

  const s1 = getToolbarState(store, {
    selectedTaskId: 't1',
    zoom: 'day',
    zoomLevels: ['day', 'week', 'month', 'quarter'],
    showCritical: true,
    skipWeekends: false,
    showBaseline: true,
    filterActive: true,
  })
  assert.equal(s1.disabled.undo, true)
  assert.equal(s1.disabled.redo, true)
  assert.equal(s1.disabled['move-up'], true)
  assert.equal(s1.disabled['move-down'], false)
  assert.equal(s1.disabled.outdent, false)
  assert.equal(s1.disabled.indent, true)
  assert.equal(s1.canZoomIn, false)
  assert.equal(s1.canZoomOut, true)
  assert.equal(s1.active['critical-path'], true)
  assert.equal(s1.active['skip-weekends'], false)
  assert.equal(s1.active.filter, true)

  const aria = getToolbarItemAriaProps(items.find((i) => i.id === 'critical-path'), s1)
  assert.equal(aria['aria-pressed'], true)

  const s2 = getToolbarState(store, { selectedTaskId: 't3', zoom: 'quarter', zoomLevels: ['day', 'week', 'month', 'quarter'] })
  assert.equal(s2.disabled.indent, false) // prev sibling is summary p1
  assert.equal(s2.canZoomOut, false)
})

test('executeToolbarAction executes WBS, zoom, expand/collapse, schedule, baseline, and undo/redo', () => {
  const store = makeStore()
  const levels = ['day', 'week', 'month', 'quarter']

  assert.equal(executeToolbarAction('zoom-out', { store, currentZoom: 'day', zoomLevels: levels }).zoom, 'week')
  assert.equal(executeToolbarAction('zoom-in', { store, currentZoom: 'week', zoomLevels: levels }).zoom, 'day')
  assert.equal(executeToolbarAction('collapse-all', { store }).expanded.size, 0)
  assert.equal(executeToolbarAction('expand-all', { store }).expanded.has('p1'), true)

  assert.equal(executeToolbarAction('move-down', { store, selectedTaskId: 't1' }).accepted, true)
  assert.deepEqual(store.getSnapshot().document.tasks.filter((t) => t.parentId === 'p1').map((t) => t.id), ['t2', 't1'])
  assert.equal(executeToolbarAction('undo', { store }).accepted, true)
  assert.equal(executeToolbarAction('redo', { store }).accepted, true)
  assert.equal(executeToolbarAction('undo', { store }).accepted, true)

  const sched = executeToolbarAction('auto-schedule', { store, scheduleDocument })
  assert.equal(sched.accepted, true)
  assert.ok(sched.changed >= 1)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't2').start, utc('2025-01-10'))

  const base = executeToolbarAction('baseline-capture', { store, captureBaseline })
  assert.equal(base.accepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't2').baselineStart, utc('2025-01-10'))

  const ind = executeToolbarAction('indent', { store, selectedTaskId: 't3' })
  assert.equal(ind.accepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't3').parentId, 'p1')

  const out = executeToolbarAction('outdent', { store, selectedTaskId: 't3' })
  assert.equal(out.accepted, true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 't3').parentId, undefined)

  const del = executeToolbarAction('delete-task', { store, selectedTaskId: 't3' })
  assert.equal(del.accepted, true)
  assert.equal(store.getSnapshot().document.tasks.some((t) => t.id === 't3'), false)
})
