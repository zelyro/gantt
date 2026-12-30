# Spec 018: Multi-Baselines, Multi-Calendars & Resource Utilization

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.4.0
- **Benchmark:** Bryntum Gantt, DHTMLX Gantt PRO, Microsoft Project

## 1. Objective

Support enterprise planning workflows found in Bryntum, DHTMLX, and MS Project—multiple named baselines, task/resource-level working calendars with exceptions, and pure resource allocation/overallocation math—without adding any DOM, framework, or runtime dependency.

## 2. Scope

### 2.1 Named Multi-Baselines
- Extend `GanttTask` with optional `baselines?: GanttBaseline[]`:
  ```ts
  export interface GanttBaseline {
    id: string
    label?: string
    start: number
    end: number
    capturedAt?: number
  }
  ```
- Keep `baselineStart` / `baselineEnd` supported for full backward compatibility (mapped as primary baseline when `baselines` is omitted).
- Extend `captureBaseline(document, options?: { id?: string; label?: string; replaceId?: string })` to append or update named baselines.
- `layoutGantt` exposes `baselines?: Array<{ id: string; x: number; width: number }>` alongside legacy `baseline` when present.
- `scheduleDocument` accepts `options.baselineId?: string` to compute `startVariance` / `endVariance` against any selected baseline.

### 2.2 Multi-Level Calendars & Exceptions
- Add optional `calendars?: GanttCalendarDefinition[]` on `GanttDocument` and `calendarId?: string` on `GanttTask` / `GanttResource`.
- Each calendar supports:
  - `id`, `name?`, `timeZone?`, `workingDays`
  - `exceptions?: Array<{ start: string | number; end: string | number; isWorking: boolean; label?: string }>` (supports shutdown weeks and special working weekends).
- Resolution hierarchy: `task.calendarId` → `project.calendarId` → `options.calendar` → default Mon–Fri calendar.
- Optional future extension: working-hour intervals per day (`09:00–12:00`, `13:00–17:00`) for sub-day scheduling.

### 2.3 Resources & Utilization Analysis (Pure Core)
- Extend `GanttDocument` with optional `resources?: GanttResource[]` and `assignments?: GanttAssignment[]`:
  ```ts
  export interface GanttResource {
    id: string
    name: string
    calendarId?: string
    maxUnits?: number // default 1.0 (100%)
    costPerDay?: number
    [key: string]: unknown
  }

  export interface GanttAssignment {
    id: string
    taskId: string
    resourceId: string
    units: number // e.g. 0.5 = 50%, 1 = 100%
    [key: string]: unknown
  }
  ```
- Store validation checks duplicate IDs, missing `taskId` / `resourceId` references, and non-negative finite `units` / `maxUnits`; cascading `task.delete` removes orphaned assignments.
- Export pure helper `computeResourceLoad(document, options?: { range?: TimeRange; calendars?: Map<string, WorkingCalendar> })`:
  - Returns daily (or bucketed) assigned units, capacity (`maxUnits`), `isOverallocated`, and contributing `taskIds` per resource.
  - Designed to feed React/Canvas resource histogram views without coupling to rendering.

## 3. Non-goals

- Automatic resource leveling (heuristics to delay tasks until capacity frees up — deferred to a later spec).
- Rendering resource histogram charts in core (UI/adapter responsibility).
- Cost accounting / Earned Value Management (EVM) beyond optional `costPerDay` data pass-through.

## 4. Invariants

- Documents without `calendars`, `resources`, `assignments`, or `baselines` continue to behave identically to v0.2.0.
- Cascading deletes never leave dangling assignments.
- `computeResourceLoad` is pure and deterministic across timezones.
- Zero runtime dependencies.

## 5. Decisions

1. **Calendar precision:** v0.4.0 keeps half-open working-day integer duration semantics and adds date-range `exceptions` (shutdown periods & special working days). Sub-day working-hour intervals remain deferred to a future spec.
2. **Baseline emission:** `layoutGantt` emits every named baseline in `bar.baselines[]` without an arbitrary cap (UI layers decide display filtering); `bar.baseline` stays populated from `baselineStart`/`baselineEnd` or the first named baseline for backward compatibility.
3. **Resource & assignment commands:** Ship `resource.create`/`resource.update`/`resource.delete` and `assignment.create`/`assignment.update`/`assignment.delete` alongside `computeResourceLoad` in v0.4.0 so the store manages resources and assignments atomically with full undo/redo.
