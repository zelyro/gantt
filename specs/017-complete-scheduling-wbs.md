# Spec 017: Complete Scheduling Constraints, Lead Time, Deadlines & WBS

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.3.0
- **Benchmark:** Bryntum Gantt, DHTMLX Gantt PRO, SVAR Gantt PRO, Microsoft Project

## 1. Objective

Close the highest-impact core scheduling and task-tree gaps compared to enterprise Gantt engines while keeping zero runtime dependencies and full backward compatibility with v0.2.0 documents.

## 2. Scope

### 2.1 Remaining Constraints & Manual Scheduling
- Extend `ConstraintType` from `ASAP | SNET | FNLT | MSO | MFO` to include:
  - `ALAP` (As Late As Possible): schedules the task as late as its successors (or project finish) allow without delaying the project.
  - `SNLT` (Start No Later Than): backward pass clamps `lateStart <= constraintDate`; emits `schedule.constraint-conflict` warning and sets `constraintViolated = true` if `earlyStart > constraintDate`.
  - `FNET` (Finish No Earlier Than): forward pass enforces `earlyFinish >= constraintDate` (shifting `earlyStart` forward when needed).
- Add `manuallyScheduled?: boolean` on `GanttTask`:
  - Auto-scheduler preserves the task's explicit `start`/`end` dates without shifting them, while still treating them as anchor dates for outgoing dependencies and flagging conflicts when incoming dependencies are violated.

### 2.2 Soft Deadlines
- Add `deadline?: number` (finite epoch ms `>= 0`) on `GanttTask`.
- Unlike hard constraints, a deadline **never moves** the task's scheduled dates.
- `TaskScheduleMetrics` adds:
  - `deadlineVariance?: number` (`earlyFinish - deadline`; positive = missed).
  - `deadlineMissed?: boolean` (`earlyFinish > deadline`).
- `layoutGantt` adds optional `deadlineX?: number` on `GanttBarLayout` when `deadline` is defined, aligned to `range.start` and `scale`.

### 2.3 Lead Time (Negative Lag)
- Allow negative finite `lag` values on `GanttDependency` (integers when `lagUnit === 'workingDays'`), representing dependency **lead** (overlap).
- Example: `FS` with `lag: -2, lagUnit: 'workingDays'` allows the successor to start 2 working days before the predecessor finishes.
- Forward pass, backward pass, `freeFloat`, and `criticalDependencyIds` handle negative lag symmetrically without violating non-negative task durations.
- Reject `dependency.lag` only when non-finite (or non-integer for `workingDays`).

### 2.4 Task Ordering & WBS (`src/core.mjs`, `src/layout.mjs`)
- Add `task.move` command:
  ```ts
  {
    type: 'task.move'
    taskId: string
    parentId?: string | null
    beforeTaskId?: string | null
    afterTaskId?: string | null
  }
  ```
  - Supports reorder among siblings, reparenting, indent, and outdent inside one undoable transaction.
  - Rejects moves into self or descendants (`task.parent-cycle`).
- Add `order?: number` optional field or canonical array-order preservation in `document.tasks` (exact ordering semantics locked during acceptance).
- Export pure helper `computeWbsCodes(tasks: GanttTask[]): Record<string, string>` producing deterministic hierarchical labels (`'1'`, `'1.1'`, `'1.2'`, `'2'`, `'2.1'`).

### 2.5 Project Rollup Summary Helper
- Export pure helper `summarizeSchedule(document, scheduleResult)` returning aggregate metrics: task/milestone/summary counts, weighted `overallProgress`, `criticalRatio`, `slippedCount`, `deadlineMissedCount`, and `constraintConflictCount`.

## 3. Non-goals

- Multi-calendar hierarchies, resource leveling, or split tasks (see Specs 018 & 019).
- UI drag-and-drop row reordering (belongs in gesture controller / adapter packages).

## 4. Invariants

- All v0.1.0 and v0.2.0 documents remain valid without modification.
- `deadline` never alters `earlyStart` or `earlyFinish`.
- `manuallyScheduled` tasks are never shifted by `scheduleDocument`.
- `task.move` preserves acyclic hierarchy and creates exactly one undo frame.
- Zero runtime dependencies.

## 5. Decisions

1. **Negative lag (lead) boundary:** When an explicit `options.projectStart` is supplied, lead cannot push a task earlier than `options.projectStart` (clamped with a `warning` diagnostic `schedule.lead-clamped`). When omitted, lead may pull earlier as long as `start >= 0` (clamped at `0` with `schedule.lead-clamped` warning to preserve `validateDocument` invariants).
2. **Task ordering for `task.move`:** Uses canonical array order in `document.tasks` as the single source of truth (no mandatory `sortOrder` field). Backends needing persistent row ordering may store custom metadata via `task.custom`.
3. **Deadline diagnostics:** When `earlyFinish > deadline`, `scheduleDocument` both sets `metrics[id].deadlineMissed = true` / `metrics[id].deadlineVariance` **and** emits a `severity: 'warning'` diagnostic (`schedule.deadline-missed`), consistent with `schedule.constraint-conflict`.
