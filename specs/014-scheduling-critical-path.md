# Spec 014: Auto-Scheduling, Working Calendar & Critical Path

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.1.0+

## 1. Objective

Add pure, deterministic, zero-dependency project scheduling on top of the validated document model: support all four classic dependency types (`FS`, `SS`, `FF`, `SF`), working-day calendars (weekends & holidays), forward/backward CPM passes, float/slack computation, critical path identification, and atomic multi-command transactions (`batch`).

## 2. Scope

### 2.1 Dependency types & atomic batch command (`src/core.mjs`)
- Extend `DEPENDENCY_TYPES` from `['FS']` to `['FS', 'SS', 'FF', 'SF']`.
- Add `batch` command (`{ type: 'batch', commands: GanttCommand[] }`) to `createGanttStore`:
  - Applies every inner command sequentially on a cloned document.
  - Validates the final document once (allowing interdependent edits inside one atomic transaction).
  - If any step fails or final validation fails, the entire batch is rejected atomically and subscribers are not notified.
  - An accepted batch creates exactly **one** undo/redo transaction.

### 2.2 Working calendar (`src/schedule.mjs`)
- `createWorkingCalendar(options)` with:
  - `workingDays`: weekdays `0..6` (default `[1, 2, 3, 4, 5]` Mon–Fri).
  - `holidays`: array/Set of `'YYYY-MM-DD'` strings or epoch ms timestamps.
  - `timeZone`: IANA timezone string (default `'UTC'`).
  - Methods: `isWorkingDay(epoch)`, `nextWorkingDay(epoch)`, `previousWorkingDay(epoch)`, `addWorkingDays(epoch, days)`, `diffWorkingDays(start, end)`.
  - Half-open day semantics: a 1-working-day task starting Friday `00:00` ends Saturday `00:00`; a succeeding `FS` task starting Saturday `00:00` advances to Monday `00:00`.

### 2.3 Auto-scheduler & Critical Path (`src/schedule.mjs`)
- `scheduleDocument(document, options)` is pure (never mutates input) and returns:
  - `document`: scheduled clone with updated leaf task dates and rolled-up summary dates/progress.
  - `changes`: list of `{ taskId, fromStart, fromEnd, toStart, toEnd }` for shifted tasks.
  - `criticalPath`: array of task IDs on the critical path (ordered by `earlyStart`, then `earlyFinish`).
  - `criticalDependencyIds`: array of dependency IDs forming tight edges between critical tasks.
  - `metrics`: `Record<string, TaskScheduleMetrics>` containing `earlyStart`, `earlyFinish`, `lateStart`, `lateFinish`, `totalFloat`, `freeFloat`, `duration`, and `isCritical`.
  - `projectStart`, `projectEnd`.
  - `diagnostics`: empty array when valid; error diagnostics when document is invalid.
- Forward pass enforces:
  - `FS`: `ES(succ) >= EF(pred) + lag`
  - `SS`: `ES(succ) >= ES(pred) + lag`
  - `FF`: `EF(succ) >= EF(pred) + lag`
  - `SF`: `EF(succ) >= ES(pred) + lag`
- Backward pass computes `lateFinish` / `lateStart` bounded by `options.constraintEnd ?? projectEnd`.
- `isCritical` is `totalFloat <= floatTolerance` (default `0`).

### 2.4 Dependency path routing (`src/layout.mjs`)
- Extend `layoutGantt` `dependencyPaths` to route `FS`, `SS`, `FF`, and `SF` links accurately using predecessor/successor start or end anchors.
- Add optional `criticalTaskIds` and `criticalDependencyIds` options to `layoutGantt` so bars and dependency paths can carry `isCritical: true`.

## 3. Non-goals

- Resource leveling or effort-based scheduling.
- Multiple calendars per task/resource.
- Must-start-on / must-finish-on / deadline hard constraints (future spec).

## 4. Invariants

- `scheduleDocument` never mutates its input document.
- Scheduled documents always pass `validateDocument` with zero errors.
- Every task on `criticalPath` has `totalFloat <= floatTolerance`.
- `batch` is all-or-nothing and yields a single undo entry.
- Zero runtime dependencies.

## 5. Definition of Done

- `npm run check` passes on Node 20 and 24.
- Unit tests cover `FS`/`SS`/`FF`/`SF`, working calendars with weekends & holidays, CPM floats, summary rollups, `batch` atomicity & undo/redo, and ESM/CJS parity.
- `src/index.d.ts` declares all new types and functions.
