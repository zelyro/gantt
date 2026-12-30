# @zelyro/gantt

Framework-agnostic Gantt scheduling core for modern web applications.

- **Zero runtime dependencies** — pure ESM, CJS, and TypeScript declarations.
- **Document & command store** — versioned document validation, atomic `batch` transactions, immutable snapshots, subscriptions, `preview`, `undo`/`redo`, `canUndo`/`canRedo`, `task.move`, resources/assignments commands, and named multi-baseline `captureBaseline`.
- **Timezone-aware timeline scale** — `hour`, `day`, `week`, `month`, `quarter`, and `year` scales with calendar-accurate math, `generateTimelineTicks`, and `generateHeaderTiers`.
- **Virtualized layout & dependency routing** — row virtualization with overscan, summary rollup bars, named baselines, deadline markers, split `segments`, vertical reference `markers` (Today), WBS codes (`computeWbsCodes`), ancestor-preserving `filterTasks`, and orthogonal SVG paths for `FS`, `SS`, `FF`, and `SF`.
- **Auto-scheduling, Resources & Ecosystem Subpaths** — multi-level calendars (weekends, holidays & date-range exceptions), `workingDays` lag & negative lead time, all 8 constraints, `manuallyScheduled`, `computeResourceLoad`, `summarizeSchedule`, **`@zelyro/gantt/interop`** (CSV & MS Project XML), **`@zelyro/gantt/controller`** (headless gestures & ARIA), **`@zelyro/gantt/filter`** (typed `AND`/`OR` AST filter engine matching `@zelyro/filter`), **`@zelyro/gantt/classes`** (semantic `zg-*` class contract & builders), and optional **`@zelyro/gantt/styles.css`**.

- **Live Demo:** https://zelyro-gantt.pages.dev
- **Repository:** https://github.com/zelyro/gantt
- **Specs:** [`SPEC.md`](./SPEC.md)

## Install

```bash
npm install @zelyro/gantt
```

## Quick Start

```js
import {
  createGanttStore,
  createTimelineScale,
  createWorkingCalendar,
  scheduleDocument,
  layoutGantt,
} from '@zelyro/gantt'

const store = createGanttStore({
  schemaVersion: 1,
  project: { id: 'website', name: 'Website launch' },
  tasks: [
    { id: 'design', kind: 'task', name: 'Design', start: Date.parse('2025-01-06T00:00:00Z'), end: Date.parse('2025-01-10T00:00:00Z'), progress: 0.4 },
    { id: 'build', kind: 'task', name: 'Build', start: Date.parse('2025-01-08T00:00:00Z'), end: Date.parse('2025-01-15T00:00:00Z'), progress: 0 },
  ],
  dependencies: [
    { id: 'design-build', predecessorId: 'design', successorId: 'build', type: 'FS' },
  ],
})

const calendar = createWorkingCalendar({ workingDays: [1, 2, 3, 4, 5], timeZone: 'UTC' })
const scheduled = scheduleDocument(store.getSnapshot().document, { calendar })

store.dispatch({
  type: 'batch',
  commands: scheduled.changes.map((c) => ({
    type: 'task.update',
    taskId: c.taskId,
    patch: { start: c.toStart, end: c.toEnd },
  })),
})

const layout = layoutGantt(store.getSnapshot().document, {
  scale: createTimelineScale({ unit: 'day', pixelsPerStep: 42 }),
  criticalTaskIds: scheduled.criticalPath,
  criticalDependencyIds: scheduled.criticalDependencyIds,
})
```

## Development & Demo

```bash
npm install         # Installs @zelyro/icons (devDependency used by the demo only)
npm run validate    # Check package contract, specs, workflows, and TypeScript declarations
npm test            # Build dist/ and run node:test suite
npm run check       # Run validate + test
npm run build:demo  # Build dist/ and static demo/ bundle with @zelyro/icons SVGs
```

## Specifications

| Spec | Title | Status |
| :--- | :--- | :--- |
| [012](./specs/012-gantt-foundation.md) | Gantt Foundation | `Accepted` |
| [013](./specs/013-timeline-layout.md) | Timeline Scale & Layout | `Accepted` |
| [014](./specs/014-scheduling-critical-path.md) | Auto-Scheduling, Working Calendar & Critical Path | `Accepted` |
| [015](./specs/015-live-demo.md) | Interactive Live Demo | `Accepted` |
| [016](./specs/016-constraints-lag-baseline-history.md) | Constraints, Working-Day Lag, Baselines & Store History | `Accepted` |
| [017](./specs/017-complete-scheduling-wbs.md) | Complete Scheduling Constraints, Lead Time, Deadlines & WBS | `Accepted` |
| [018](./specs/018-calendars-resources-baselines.md) | Multi-Baselines, Multi-Calendars & Resource Utilization | `Accepted` |
| [019](./specs/019-scales-segments-interop.md) | Extended Scales, Header Tiers, Segments, Filtering & Interop | `Accepted` |
| [020](./specs/020-gesture-controller.md) | Headless Gesture & Keyboard Controller | `Accepted` |
| [021](./specs/021-styling-classes-and-filter.md) | Styling Class Contract, Theme Tokens & Shared AST Filter | `Accepted` |
| [022](./specs/022-toolbar-contract.md) | Headless Gantt Toolbar Contract & `zg-toolbar-*` Classes | `Accepted` |

## Subpath Exports & Styling

| Import | Purpose |
| :--- | :--- |
| `@zelyro/gantt` | Core store, timeline scale, layout, CPM scheduler, resources, WBS |
| `@zelyro/gantt/controller` | Headless drag/resize/link state machine, keyboard WBS, ARIA helpers |
| `@zelyro/gantt/filter` | Re-exports `@zelyro/filter` (single source of truth for typed AST filtering shared with `@zelyro/table`) |
| `@zelyro/gantt/classes` | Semantic `zg-*` class map (`GANTT_CLASSES`), `createGanttClasses(overrides)`, state builders |
| `@zelyro/gantt/toolbar` | Headless toolbar items, `getToolbarState`, `executeToolbarAction`, ARIA props |
| `@zelyro/gantt/styles.css` | Optional drop-in theme stylesheet with `--zg-*` dark/light CSS variables |
| `@zelyro/gantt/interop` | CSV, MS Project XML (MSPDI), and `migrateDocument` |

```js
import '@zelyro/gantt/styles.css'
import { createGanttClasses, getBarClassName } from '@zelyro/gantt/classes'
import { filterTree, getOperatorsForType } from '@zelyro/gantt/filter'

const classes = createGanttClasses({ barCritical: 'zg-bar--critical ring-2 ring-rose-500' })
const cls = getBarClassName(bar, { isSelected: true }, classes)
```

## License

MIT © [Zelyro](https://github.com/zelyro)
