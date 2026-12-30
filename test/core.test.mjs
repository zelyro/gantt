import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  isTaskId,
} from '../dist/index.mjs'

const baseDocument = () => ({
  schemaVersion: 1,
  project: { id: 'project', name: 'Test project' },
  tasks: [
    { id: 'parent', kind: 'summary', name: 'Parent' },
    { id: 'design', kind: 'task', name: 'Design', parentId: 'parent', start: 10, end: 20, progress: 0.5 },
    { id: 'milestone', kind: 'milestone', name: 'Launch', start: 20, end: 20 },
  ],
  dependencies: [
    { id: 'design-launch', predecessorId: 'design', successorId: 'milestone', type: 'FS' },
  ],
})

test('validates a canonical document', () => {
  assert.deepEqual(validateDocument(baseDocument()), [])
})

test('isTaskId rejects empty, whitespace, and non-string values', () => {
  assert.equal(isTaskId('design'), true)
  assert.equal(isTaskId(''), false)
  assert.equal(isTaskId('   '), false)
  assert.equal(isTaskId(123), false)
})

test('rejects invalid whitespace project id', () => {
  const document = baseDocument()
  document.project.id = '   '
  const codes = validateDocument(document).map((item) => item.code)
  assert.deepEqual(codes, ['project.invalid'])
})

test('rejects duplicate ids, whitespace ids, and dependency cycles', () => {
  const document = baseDocument()
  document.tasks.push({ id: 'design', kind: 'task', name: 'Duplicate' })
  document.dependencies.push({ id: '   ', predecessorId: 'design', successorId: 'milestone', type: 'FS' })
  document.dependencies.push({ id: 'launch-design', predecessorId: 'milestone', successorId: 'design', type: 'FS' })
  const codes = validateDocument(document).map((item) => item.code)
  assert.ok(codes.includes('task.duplicate-id'))
  assert.ok(codes.includes('dependency.id'))
  assert.ok(codes.includes('dependency.cycle'))
})

test('reports self-parent without duplicating parent-cycle diagnostic', () => {
  const document = baseDocument()
  document.tasks.push({ id: 'loop', kind: 'summary', name: 'Loop', parentId: 'loop' })
  const codes = validateDocument(document).map((item) => item.code)
  assert.deepEqual(codes, ['task.parent-self'])
})

test('detects multi-node parent hierarchy cycles', () => {
  const document = baseDocument()
  document.tasks.push(
    { id: 'a', kind: 'summary', name: 'A', parentId: 'b' },
    { id: 'b', kind: 'summary', name: 'B', parentId: 'a' },
  )
  const codes = validateDocument(document).map((item) => item.code)
  assert.ok(codes.includes('task.parent-cycle'))
})

test('normalizeDocument defaults missing progress to 0 without mutating input', () => {
  const input = baseDocument()
  const normalized = normalizeDocument(input)
  assert.equal(normalized.tasks.find((t) => t.id === 'parent').progress, 0)
  assert.equal(input.tasks.find((t) => t.id === 'parent').progress, undefined)
})

test('dispatches immutable updates and notifies subscribers', () => {
  const store = createGanttStore(baseDocument())
  const snapshots = []
  store.subscribe((state) => snapshots.push(state))
  const before = store.getSnapshot()
  const result = store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: 0.75 } })
  assert.equal(result.accepted, true)
  assert.equal(result.state.document.tasks.find((task) => task.id === 'design').progress, 0.75)
  assert.equal(before.document.tasks.find((task) => task.id === 'design').progress, 0.5)
  assert.equal(snapshots.length, 1)
})

test('preview evaluates command without mutating state or notifying subscribers', () => {
  const store = createGanttStore(baseDocument())
  let notified = 0
  store.subscribe(() => { notified += 1 })
  const preview = store.preview({ type: 'task.create', task: { id: 'qa', kind: 'task', name: 'QA' } })
  assert.equal(preview.accepted, true)
  assert.equal(preview.state.document.tasks.find((t) => t.id === 'qa').progress, 0)
  assert.equal(store.getSnapshot().document.tasks.some((t) => t.id === 'qa'), false)
  assert.equal(notified, 0)
})

test('task.update rejects changing task id and normalizes undefined progress', () => {
  const store = createGanttStore(baseDocument())
  const rename = store.dispatch({ type: 'task.update', taskId: 'design', patch: { id: 'other' } })
  assert.equal(rename.accepted, false)
  assert.equal(rename.diagnostics[0].code, 'task.id-immutable')

  const cleared = store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: undefined } })
  assert.equal(cleared.accepted, true)
  assert.equal(cleared.state.document.tasks.find((t) => t.id === 'design').progress, 0)
})

test('task.delete enforces cascade for parents and removes related dependencies', () => {
  const store = createGanttStore(baseDocument())
  const nonCascade = store.dispatch({ type: 'task.delete', taskId: 'parent' })
  assert.equal(nonCascade.accepted, false)

  const cascade = store.dispatch({ type: 'task.delete', taskId: 'parent', cascade: true })
  assert.equal(cascade.accepted, true)
  assert.deepEqual(cascade.state.document.tasks.map((t) => t.id), ['milestone'])
  assert.equal(cascade.state.document.dependencies.length, 0)
})

test('dependency.create and dependency.delete update graph atomically', () => {
  const store = createGanttStore(baseDocument())
  assert.equal(store.dispatch({ type: 'task.create', task: { id: 'qa', kind: 'task', name: 'QA' } }).accepted, true)
  const created = store.dispatch({
    type: 'dependency.create',
    dependency: { id: 'launch-qa', predecessorId: 'milestone', successorId: 'qa', type: 'FS' },
  })
  assert.equal(created.accepted, true)
  assert.equal(created.state.document.dependencies.length, 2)

  const deleted = store.dispatch({ type: 'dependency.delete', dependencyId: 'launch-qa' })
  assert.equal(deleted.accepted, true)
  assert.equal(deleted.state.document.dependencies.length, 1)
})

test('rejects invalid commands atomically', () => {
  const store = createGanttStore(baseDocument())
  const before = store.getSnapshot()
  const result = store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: 2 } })
  assert.equal(result.accepted, false)
  assert.equal(store.getSnapshot().revision, before.revision)
  assert.equal(store.getSnapshot().document.tasks.find((task) => task.id === 'design').progress, 0.5)
})

test('supports undo and redo', () => {
  const store = createGanttStore(baseDocument())
  store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: 0.75 } })
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().document.tasks.find((task) => task.id === 'design').progress, 0.5)
  assert.equal(store.redo(), true)
  assert.equal(store.getSnapshot().document.tasks.find((task) => task.id === 'design').progress, 0.75)
})

test('exports the exact same public API from ESM and CommonJS', async () => {
  const esm = await import('../dist/index.mjs')
  const cjs = await import('../dist/index.cjs')
  const expected = [
    'createGanttStore',
    'validateDocument',
    'normalizeDocument',
    'isTaskId',
    'createTimelineScale',
    'distanceInPixels',
    'timeAtPixels',
    'generateTimelineTicks',
    'flattenVisibleTasks',
    'datedTaskRange',
    'layoutGantt',
  ]
  for (const name of expected) {
    assert.equal(typeof esm[name], 'function', `ESM missing ${name}`)
    assert.equal(typeof cjs[name], 'function', `CJS missing ${name}`)
  }
})
