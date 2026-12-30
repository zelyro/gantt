import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FILTER_CLASSES,
  createFilterClasses,
  getOperatorsForType,
  validateFilterNode,
  evaluateFilter,
  filterTree,
  formatFilterSummary,
  serializeFilter,
  deserializeFilter,
  createTanStackFilterFn,
} from '../dist/filter.mjs'
import {
  GANTT_CLASSES,
  cx,
  createGanttClasses,
  getRowClassName,
  getBarClassName,
  getDependencyClassName,
  getDeadlineClassName,
  getConstraintClassName,
  getFilterButtonClassName,
} from '../dist/classes.mjs'

const tasks = [
  { id: 'p1', kind: 'summary', name: 'Phase 1', progress: 0.9 },
  { id: 't1', kind: 'task', name: 'Spec Doc', parentId: 'p1', progress: 1, deadline: Date.parse('2025-01-10T00:00:00Z') },
  { id: 't2', kind: 'task', name: 'Build UI', parentId: 'p1', progress: 0.4, deadline: Date.parse('2025-01-20T00:00:00Z') },
  { id: 'm1', kind: 'milestone', name: 'Launch', progress: 0 },
]

test('gantt/filter subpath matches ESM and CJS and handles typed AND/OR AST rules', async () => {
  const cjs = await import('../dist/filter.cjs')
  assert.equal(typeof cjs.filterTree, 'function')
  assert.equal(typeof cjs.createTanStackFilterFn, 'function')
  assert.equal(cjs.FILTER_CLASSES.trigger, FILTER_CLASSES.trigger)
  assert.equal(createFilterClasses({ trigger: 'custom' }).trigger, 'custom')

  const ast = {
    combinator: 'or',
    rules: [
      { field: 'progress', type: 'number', operator: 'gte', value: 0.8 },
      { field: 'kind', type: 'enum', operator: 'equals', value: 'milestone' },
    ],
  }
  assert.deepEqual(validateFilterNode(ast), [])
  assert.deepEqual(filterTree(tasks, ast, { keepParents: true }).map((t) => t.id), ['p1', 't1', 'm1'])
  assert.equal(getOperatorsForType('date').some((o) => o.value === 'before'), true)
  assert.equal(evaluateFilter(tasks[1], { field: 'deadline', type: 'date', operator: 'between', value: '2025-01-09', valueTo: '2025-01-11' }), true)
  assert.deepEqual(deserializeFilter(serializeFilter(ast)), ast)
  assert.ok(formatFilterSummary(ast).includes('OR'))

  const tsFn = createTanStackFilterFn('text')
  const row = { original: tasks[2], getValue: (id) => tasks[2][id] }
  assert.equal(tsFn(row, 'name', { operator: 'notContains', value: 'spec' }), true)
})

test('gantt/classes subpath exports stable zg-* classes and builders in ESM and CJS', async () => {
  const cjs = await import('../dist/classes.cjs')
  assert.equal(cjs.GANTT_CLASSES.bar, GANTT_CLASSES.bar)
  assert.equal(typeof cjs.getBarClassName, 'function')

  assert.equal(cx('a', false, null, '  b ', ['c', '']), 'a b c')

  const custom = createGanttClasses({ barCritical: 'zg-bar--critical ring-rose-500' })
  assert.equal(
    getRowClassName({ kind: 'summary' }, { isSelected: true, isCritical: true }, custom),
    'zg-row zg-row--summary zg-row--selected zg-row--critical',
  )
  assert.equal(
    getBarClassName({ kind: 'task', isCritical: true, segments: [{ x: 0, width: 10 }] }, { isSelected: true }, custom),
    'zg-bar zg-bar--task zg-bar--critical ring-rose-500 zg-bar--selected zg-bar--segmented',
  )
  assert.equal(
    getBarClassName({ kind: 'milestone', isCritical: true }, { isViolated: true }),
    'zg-bar--milestone zg-bar--critical zg-bar--violated',
  )
  assert.equal(
    getDependencyClassName({ type: 'SS', isCritical: true }),
    'zg-dep-path zg-dep-path--ss zg-dep-path--critical',
  )
  assert.equal(getDeadlineClassName(true), 'zg-deadline zg-deadline--missed')
  assert.equal(getConstraintClassName(true), 'zg-constraint zg-constraint--violated')
  assert.equal(getFilterButtonClassName(true), 'zg-filter-btn zg-filter-btn--active')
})
