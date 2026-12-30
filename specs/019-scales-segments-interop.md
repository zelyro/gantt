# Spec 019: Extended Timeline Scales, Header Tiers, Segments, Filtering & Interop

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.5.0
- **Benchmark:** Bryntum Gantt, DHTMLX Gantt, SVAR Gantt, Frappe Gantt, Microsoft Project

## 1. Objective

Complete the layout, filtering, and interoperability ergonomics needed by real-world web apps and future adapter packages (`@zelyro/gantt-react`, headless gesture controller) while preserving the strict zero-dependency core contract.

## 2. Scope

### 2.1 Extended Timeline Scales & Multi-Tier Header Helper (`src/time.mjs`)
- Extend `TimelineUnit` from `'day' | 'week' | 'month'` to `'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year'`.
- Export pure helper `generateHeaderTiers(range, scale, options?)` returning aligned `{ top: TimelineTick[], bottom: TimelineTick[] }` (with `width` per span) so UI layers no longer hand-roll month/quarter grouping headers (as `demo/app.js` currently does).

### 2.2 Timeline Markers (Today Line & Custom Vertical Lines)
- Add optional `markers?: Array<{ id: string; time: number; label?: string; kind?: string }>` to `GanttLayoutOptions`.
- `layoutGantt` outputs `markers: Array<{ id: string; time: number; x: number; label?: string; kind?: string }>` aligned to `range.start` and `scale`, filtered to the visible range.

### 2.3 Split Tasks (Segments)
- Add optional `segments?: Array<{ start: number; end: number; label?: string }>` on `GanttTask` for paused/resumed work intervals (validated sorted, non-overlapping, inside `[task.start, task.end]`).
- `layoutGantt` emits `segments?: Array<{ x: number; width: number; label?: string }>` on `GanttBarLayout` when present.

### 2.4 Ancestor-Preserving Filtering & Search
- Export pure helper `filterTasks(tasks, predicate)`:
  - Matches tasks where `predicate(task)` is truthy while automatically retaining ancestor summary rows (like SVAR / Bryntum) so the filtered tree remains structurally valid.

### 2.5 Interoperability Boundary (JSON / CSV / MSPDI XML)
- Define pure, zero-dependency serializers/parsers (or optional subpath exports `@zelyro/gantt/interop` to keep core bundle tiny):
  - **CSV** export/import for task lists.
  - **MS Project XML (MSPDI)** import/export mapping tasks, summaries, milestones, dependencies (`FS`/`SS`/`FF`/`SF` + lag), constraints, deadlines, and baselines.
  - **Schema migrations** (`migrateDocument(raw)`) ready for future `schemaVersion > 1`.

### 2.6 Follow-up Packages (Out of Core, Tracked Here for Alignment)
- **Headless Gesture Controller** (`@zelyro/gantt-controller` or future spec):
  - Left-edge resize (`start`), right-edge resize (`end`), horizontal move with working-day snap, drag-to-link with live cycle rejection, keyboard navigation (arrow keys, Enter, indent/outdent) and ARIA attribute generators.
- **React Bindings** (`@zelyro/gantt-react`):
  - `useGanttStore` (with `useSyncExternalStore`), `useGanttLayout`, accessible virtualized table + timeline primitives.

## 3. Non-goals

- Adding React, DOM, SVG, Canvas, or XML parser runtime dependencies to `@zelyro/gantt`.
- Changing core `GanttDocument` `schemaVersion` until a breaking change actually requires it.

## 4. Invariants

- All header tiers, ticks, bars, baselines, segments, deadlines, dependency paths, and markers share a single coordinate origin (`range.start`).
- Subpath exports (if used for interop) preserve zero runtime dependencies.

## 5. Decisions

1. **Interop packaging:** CSV, MSPDI XML, and `migrateDocument` ship as a zero-dependency subpath export (`@zelyro/gantt/interop` → `dist/interop.{mjs,cjs,d.ts}`) so the core entry bundle stays compact.
2. **Segments semantics:** `segments` are validated non-overlapping intervals inside `[task.start, task.end]` and emitted visually on `bar.segments[]`; CPM continues scheduling against the task's `[start, end]` envelope in v0.5.0.
3. **Roadmap sequence:** Complete Spec 019 (`v0.5.0`) across core + interop + demo first; follow up with `@zelyro/gantt-react` and the headless gesture controller as separate packages per `SPEC.md` Decision #7.
