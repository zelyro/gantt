import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGanttStore,
  validateDocument,
  normalizeDocument,
  captureBaseline,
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

test('supports undo and redo with canUndo and canRedo queries', () => {
  const store = createGanttStore(baseDocument())
  assert.equal(store.canUndo(), false)
  assert.equal(store.canRedo(), false)

  store.preview({ type: 'task.update', taskId: 'design', patch: { progress: 0.75 } })
  assert.equal(store.canUndo(), false)
  assert.equal(store.canRedo(), false)

  store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: 0.75 } })
  assert.equal(store.canUndo(), true)
  assert.equal(store.canRedo(), false)

  assert.equal(store.undo(), true)
  assert.equal(store.canUndo(), false)
  assert.equal(store.canRedo(), true)
  assert.equal(store.getSnapshot().document.tasks.find((task) => task.id === 'design').progress, 0.5)

  assert.equal(store.redo(), true)
  assert.equal(store.canUndo(), true)
  assert.equal(store.canRedo(), false)
  assert.equal(store.getSnapshot().document.tasks.find((task) => task.id === 'design').progress, 0.75)

  store.dispatch({ type: 'task.update', taskId: 'design', patch: { progress: 0.9 } })
  assert.equal(store.canRedo(), false)
})

test('validates constraints, workingDays lagUnit, and baseline fields', () => {
  const bad = baseDocument()
  bad.tasks[1].constraintType = 'INVALID'
  bad.tasks[1].baselineStart = 30
  bad.tasks[1].baselineEnd = 20
  bad.tasks[2].baselineStart = 20
  bad.tasks[2].baselineEnd = 25
  bad.tasks.push({ id: 'missing-date', kind: 'task', name: 'No date', constraintType: 'SNET' })
  bad.dependencies[0].lagUnit = 'days'
  bad.dependencies.push({
    id: 'bad-wd-lag',
    predecessorId: 'design',
    successorId: 'milestone',
    type: 'SS',
    lag: 1.5,
    lagUnit: 'workingDays',
  })

  const codes = validateDocument(bad).map((d) => d.code)
  assert.ok(codes.includes('task.constraint-type'))
  assert.ok(codes.includes('task.constraint-date'))
  assert.ok(codes.includes('task.baseline-range'))
  assert.ok(codes.includes('milestone.baseline-duration'))
  assert.ok(codes.includes('dependency.lag-unit'))
  assert.ok(codes.includes('dependency.lag'))

  const good = baseDocument()
  good.tasks[1].constraintType = 'SNET'
  good.tasks[1].constraintDate = 12
  good.tasks[1].baselineStart = 10
  good.tasks[1].baselineEnd = 20
  good.dependencies[0].lag = 2
  good.dependencies[0].lagUnit = 'workingDays'
  assert.deepEqual(validateDocument(good), [])
})

test('captureBaseline snapshots resolved task and summary baseline dates without mutation', () => {
  const input = baseDocument()
  const snapped = captureBaseline(input)

  assert.equal(input.tasks[1].baselineStart, undefined)
  const parent = snapped.tasks.find((t) => t.id === 'parent')
  const design = snapped.tasks.find((t) => t.id === 'design')
  const milestone = snapped.tasks.find((t) => t.id === 'milestone')
  assert.equal(design.baselineStart, 10)
  assert.equal(design.baselineEnd, 20)
  assert.equal(parent.baselineStart, 10)
  assert.equal(parent.baselineEnd, 20)
  assert.equal(milestone.baselineStart, 20)
  assert.equal(milestone.baselineEnd, 20)
  assert.deepEqual(validateDocument(snapped), [])
})

test('batch command applies multiple edits as one undoable atomic transaction', () => {
  const store = createGanttStore(baseDocument())
  let notifications = 0
  store.subscribe(() => { notifications += 1 })

  // Failing batch rejects atomically without notifying
  const bad = store.dispatch({
    type: 'batch',
    commands: [
      { type: 'task.update', taskId: 'design', patch: { progress: 0.9 } },
      { type: 'task.update', taskId: 'missing', patch: { progress: 0.2 } },
    ],
  })
  assert.equal(bad.accepted, false)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 'design').progress, 0.5)
  assert.equal(notifications, 0)

  // Valid batch creates exactly one undo frame
  const ok = store.dispatch({
    type: 'batch',
    commands: [
      { type: 'task.update', taskId: 'design', patch: { progress: 0.8 } },
      { type: 'task.create', task: { id: 'qa', kind: 'task', name: 'QA', start: 20, end: 25 } },
      { type: 'dependency.create', dependency: { id: 'launch-qa', predecessorId: 'milestone', successorId: 'qa', type: 'SS' } },
    ],
  })
  assert.equal(ok.accepted, true)
  assert.equal(notifications, 1)
  assert.equal(store.getSnapshot().document.tasks.length, 4)
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().document.tasks.length, 3)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 'design').progress, 0.5)
})

test('task.move reorders siblings, reparents, outdents to root, and rejects cycles atomically', () => {
  const doc = baseDocument()
  doc.tasks.push({ id: 'qa', kind: 'task', name: 'QA', parentId: 'parent', start: 20, end: 25 })
  const store = createGanttStore(doc)

  // Reorder qa before design
  const moved = store.dispatch({ type: 'task.move', taskId: 'qa', beforeTaskId: 'design' })
  assert.equal(moved.accepted, true)
  assert.deepEqual(
    moved.state.document.tasks.filter((t) => t.parentId === 'parent').map((t) => t.id),
    ['qa', 'design'],
  )

  // Outdent qa to root after milestone
  const outdented = store.dispatch({ type: 'task.move', taskId: 'qa', parentId: null, afterTaskId: 'milestone' })
  assert.equal(outdented.accepted, true)
  assert.equal(outdented.state.document.tasks.find((t) => t.id === 'qa').parentId, undefined)
  assert.deepEqual(outdented.state.document.tasks.map((t) => t.id), ['parent', 'design', 'milestone', 'qa'])

  // Reject moving parent under its own child (cycle)
  const bad = store.dispatch({ type: 'task.move', taskId: 'parent', parentId: 'design' })
  assert.equal(bad.accepted, false)
  assert.ok(bad.diagnostics.some((d) => d.code === 'task.parent-cycle'))

  // Undo restores previous move in one step
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().document.tasks.find((t) => t.id === 'qa').parentId, 'parent')
})

test('validates ALAP/SNLT/FNET constraints, negative lag (lead), deadlines, and manuallyScheduled', () => {
  const doc = baseDocument()
  doc.tasks[1].constraintType = 'ALAP'
  doc.tasks[1].deadline = 22
  doc.tasks[1].manuallyScheduled = true
  doc.dependencies[0].lag = -2
  doc.dependencies[0].lagUnit = 'workingDays'
  assert.deepEqual(validateDocument(doc), [])

  doc.tasks[1].deadline = -5
  doc.tasks[1].manuallyScheduled = 'yes'
  doc.dependencies[0].lag = -1.5
  const codes = validateDocument(doc).map((d) => d.code)
  assert.ok(codes.includes('task.deadline'))
  assert.ok(codes.includes('task.manually-scheduled'))
  assert.ok(codes.includes('dependency.lag'))
})

test('captureBaseline supports named multi-baselines without mutating input', () => {
  const input = baseDocument()
  const v1 = captureBaseline(input, { id: 'orig', label: 'Original Plan', capturedAt: 1000 })
  assert.equal(input.tasks[1].baselines, undefined)
  assert.equal(v1.tasks.find((t) => t.id === 'design').baselines[0].id, 'orig')

  v1.tasks.find((t) => t.id === 'design').end = 25
  const v2 = captureBaseline(v1, { id: 'rev1', label: 'Revision 1', capturedAt: 2000 })
  assert.equal(v2.tasks.find((t) => t.id === 'design').baselines.length, 2)
  assert.equal(v2.tasks.find((t) => t.id === 'design').baselines[1].end, 25)
  assert.deepEqual(validateDocument(v2), [])
})

test('resource and assignment commands validate references and cascade on delete', () => {
  const store = createGanttStore(baseDocument())
  assert.equal(store.dispatch({ type: 'resource.create', resource: { id: 'dev-1', name: 'Alice', maxUnits: 1 } }).accepted, true)
  assert.equal(store.dispatch({ type: 'assignment.create', assignment: { id: 'a1', taskId: 'design', resourceId: 'dev-1', units: 1 } }).accepted, true)

  const badAssign = store.dispatch({ type: 'assignment.create', assignment: { id: 'a2', taskId: 'design', resourceId: 'missing', units: 1 } })
  assert.equal(badAssign.accepted, false)
  assert.ok(badAssign.diagnostics.some((d) => d.code === 'assignment.resource-missing'))

  // Update units
  assert.equal(store.dispatch({ type: 'assignment.update', assignmentId: 'a1', patch: { units: 0.5 } }).accepted, true)
  assert.equal(store.getSnapshot().document.assignments[0].units, 0.5)

  // Deleting resource cascades its assignments
  assert.equal(store.dispatch({ type: 'resource.delete', resourceId: 'dev-1' }).accepted, true)
  assert.equal(store.getSnapshot().document.assignments.length, 0)
  assert.equal(store.undo(), true)
  assert.equal(store.getSnapshot().document.assignments.length, 1)

  // Deleting task cascades its assignments
  assert.equal(store.dispatch({ type: 'task.delete', taskId: 'design' }).accepted, true)
  assert.equal(store.getSnapshot().document.assignments.length, 0)
})

test('accepts FS, SS, FF, and SF dependency types', () => {
  const doc = baseDocument()
  doc.tasks.push(
    { id: 'qa', kind: 'task', name: 'QA', start: 12, end: 22 },
    { id: 'docs', kind: 'task', name: 'Docs', start: 10, end: 20 },
  )
  doc.dependencies.push(
    { id: 'd-ss', predecessorId: 'design', successorId: 'qa', type: 'SS' },
    { id: 'd-ff', predecessorId: 'design', successorId: 'docs', type: 'FF' },
    { id: 'd-sf', predecessorId: 'docs', successorId: 'milestone', type: 'SF' },
  )
  assert.deepEqual(validateDocument(doc), [])
})

test('exports the exact same public API from ESM and CommonJS', async () => {
  const esm = await import('../dist/index.mjs')
  const cjs = await import('../dist/index.cjs')
  const expected = [
    'createGanttStore',
    'validateDocument',
    'normalizeDocument',
    'captureBaseline',
    'isTaskId',
    'createTimelineScale',
    'distanceInPixels',
    'timeAtPixels',
    'generateTimelineTicks',
    'generateHeaderTiers',
    'flattenVisibleTasks',
    'filterTasks',
    'computeWbsCodes',
    'datedTaskRange',
    'layoutGantt',
    'createWorkingCalendar',
    'scheduleDocument',
    'summarizeSchedule',
    'computeResourceLoad',
  ]
  for (const name of expected) {
    assert.equal(typeof esm[name], 'function', `ESM missing ${name}`)
    assert.equal(typeof cjs[name], 'function', `CJS missing ${name}`)
  }
})
