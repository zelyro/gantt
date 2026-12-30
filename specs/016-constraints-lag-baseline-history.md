# Spec 016: Scheduling Constraints, Working-Day Lag, Baselines & Store History

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.2.0

## 1. Objective

Extend `@zelyro/gantt` with production scheduling essentials while preserving zero runtime dependencies and full backward compatibility with v0.1.0 documents:

1. Store history queries (`canUndo`, `canRedo`) on `GanttStore`.
2. Task scheduling constraints (`ASAP`, `SNET`, `FNLT`, `MSO`, `MFO`) with conflict warnings.
3. Dependency `lagUnit` (`'ms' | 'workingDays'`).
4. Task baselines (`baselineStart`, `baselineEnd`), `captureBaseline`, schedule variance metrics, and baseline geometry in `layoutGantt`.

## 2. Scope

### 2.1 Store History (`src/core.mjs`)
- Add `canUndo(): boolean` and `canRedo(): boolean` to the store returned by `createGanttStore`.
- Return values stay consistent across `dispatch`, `preview`, `undo`, and `redo` (`preview` never mutates history).

### 2.2 Document Validation & Baseline Capture (`src/core.mjs`)
- **Task constraints**:
  - `constraintType?: 'ASAP' | 'SNET' | 'FNLT' | 'MSO' | 'MFO'`
  - `constraintDate?: number` (finite epoch ms `>= 0`)
  - Validation errors:
    - `task.constraint-type`: unsupported `constraintType`.
    - `task.constraint-date`: invalid/non-finite/negative `constraintDate`, or missing `constraintDate` when `constraintType` is `SNET`, `FNLT`, `MSO`, or `MFO`.
- **Dependency lag unit**:
  - `lagUnit?: 'ms' | 'workingDays'` (default `'ms'`).
  - Validation errors:
    - `dependency.lag-unit`: unsupported `lagUnit`.
    - `dependency.lag`: when `lagUnit === 'workingDays'`, `lag` (if provided) must be a non-negative integer.
- **Task baseline**:
  - `baselineStart?: number`, `baselineEnd?: number` (finite epoch ms `>= 0`).
  - Validation errors:
    - `task.baseline-start`: invalid `baselineStart`.
    - `task.baseline-end`: invalid `baselineEnd`.
    - `task.baseline-range`: `baselineEnd < baselineStart`.
    - `milestone.baseline-duration`: milestone baseline has non-zero duration.
- **Helper**: `captureBaseline(document: GanttDocument): GanttDocument`
  - Pure function returning a normalized clone where tasks with resolved dates (including rolled-up summaries) have `baselineStart` / `baselineEnd` copied from `start` / `end`.

### 2.3 Constraints, Working-Day Lag & Variance (`src/schedule.mjs`)
- **Working-day lag**:
  - When `dep.lagUnit === 'workingDays'` and a `calendar` is supplied, lag advances/rewinds via `calendar.addWorkingDays(anchor, ±lag)` across forward pass, backward pass, `freeFloat`, and `criticalDependencyIds`.
  - When no `calendar` is supplied, `workingDays` lag falls back to `lag * 86_400_000` elapsed ms.
  - Default (`lagUnit` omitted or `'ms'`) preserves exact elapsed-ms behavior.
- **Constraints**:
  - `ASAP` (default): scheduled as early as dependencies allow.
  - `SNET`: forward pass enforces `start >= target`.
  - `FNLT`: backward pass clamps `lateFinish <= target`; emits a `warning` diagnostic (`schedule.constraint-conflict`) and sets `metrics[id].constraintViolated = true` if `earlyFinish > target`.
  - `MSO`: pins `start = target` when dependencies allow and clamps `lateStart <= target`; if dependencies push `start > target`, dependencies win, `constraintViolated = true`, and a `warning` diagnostic is emitted.
  - `MFO`: pins `finish = target` (`start = startFromFinish(target)`) when dependencies allow and clamps `lateFinish <= target`; if dependencies push `start > reqStart`, dependencies win, `constraintViolated = true`, and a `warning` diagnostic is emitted.
- **Baseline variance**:
  - On `TaskScheduleMetrics`, compute `startVariance = earlyStart - baselineStart` and `endVariance = earlyFinish - baselineEnd` when baseline dates are available (explicit on leaf tasks; rolled up from children with baselines on summary tasks when not explicitly set).

### 2.4 Baseline Layout (`src/layout.mjs`)
- When a task has baseline dates (explicit or rolled up from descendants for summary rows), `layoutGantt` attaches `baseline: { x, width }` to its `GanttBarLayout`, aligned to `range.start` and `scale` (`width = 0` for milestones).
- Tasks without baseline dates omit `baseline` (preserving v0.1.0 output shape).

## 3. Invariants

- All v0.1.0 documents remain valid without modification.
- `captureBaseline` and `scheduleDocument` never mutate input documents.
- `scheduleDocument` constraint conflicts produce `severity: 'warning'` diagnostics, never `error`, and always output a valid `GanttDocument`.
- Zero runtime dependencies.

## 4. Definition of Done

- `package.json` bumped to `0.2.0` and `scripts/validate.mjs` verifies all 14 declared exports.
- `src/index.d.ts` updated with all new types and `captureBaseline`.
- `npm run check` and `npm run build:demo` pass with full unit test coverage for history, constraints, working-day lag, baselines, variance, and ESM/CJS parity.
