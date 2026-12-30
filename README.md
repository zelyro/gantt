# @zelyro/gantt

Framework-agnostic Gantt scheduling core for modern web applications.

> Foundation + timeline core: includes the validated document model, command store, timezone-aware timeline scale, and virtualized layout. Rendering and React bindings are planned follow-up phases.

## Install

```bash
npm install @zelyro/gantt
```

## Current API

```js
import {
  createGanttStore,
  validateDocument,
} from '@zelyro/gantt'

const store = createGanttStore({
  schemaVersion: 1,
  project: { id: 'website', name: 'Website launch' },
  tasks: [
    {
      id: 'design',
      kind: 'task',
      name: 'Design',
      start: Date.parse('2025-01-06T00:00:00Z'),
      end: Date.parse('2025-01-10T00:00:00Z'),
      progress: 0.4,
    },
    {
      id: 'build',
      kind: 'task',
      name: 'Build',
      start: Date.parse('2025-01-13T00:00:00Z'),
      end: Date.parse('2025-01-24T00:00:00Z'),
      progress: 0,
    },
  ],
  dependencies: [
    { id: 'design-build', predecessorId: 'design', successorId: 'build', type: 'FS' },
  ],
})

const result = store.dispatch({
  type: 'task.update',
  taskId: 'build',
  patch: { progress: 0.25 },
})

if (!result.accepted) console.error(result.diagnostics)
```

## Scripts

```bash
npm run validate
npm test
npm run check
```

See [`SPEC.md`](./SPEC.md), [`specs/012-gantt-foundation.md`](./specs/012-gantt-foundation.md), and [`specs/013-timeline-layout.md`](./specs/013-timeline-layout.md) for the current contract.
