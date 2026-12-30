# Spec 013: Timeline Scale & Layout

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.1.0

## 1. Objective

Add pure, framework-agnostic timeline scaling and virtualized layout computation on top of the Spec 012 document model so future renderers (React, SVG, Canvas) consume one consistent geometry contract.

## 2. Scope

- `createTimelineScale(options)` supporting `day`, `week`, and `month` units, positive integer `step`, `pixelsPerStep`, `weekStartsOn`, `locale`, and `timeZone`.
- Calendar alignment (`startOf`), arithmetic (`add`), span duration (`durationAt`), nearest-boundary snapping (`snap`), and localized formatting (`format`) executed consistently in the configured `timeZone` via built-in `Intl.DateTimeFormat`.
- Bucket-anchored `distanceInPixels(start, end, scale)` and `timeAtPixels(start, pixels, scale)` that are additive across variable-length months and DST transitions, and invertible to floating-point precision.
- `generateTimelineTicks(start, end, scale, origin)` returning `{ time, label, x }` measured from `origin` (default `start`).
- `flattenVisibleTasks(tasks, expanded)` respecting summary expand/collapse state.
- `datedTaskRange(document)` including rolled-up summary schedules when explicit dates are omitted.
- `layoutGantt(document, options)` returning:
  - Virtualized `rows` with `overscanRows`.
  - `bars` positioned in the `range.start` coordinate frame, using half-open `[start, end)` visibility checks (point checks for milestones / zero-duration bars) and rolled-up `start`/`end`/`progress` (`rolledUp: true`) for summary tasks without explicit dates.
  - `ticks` positioned in the same `range.start` coordinate frame as `bars` and `totalWidth`.
  - Orthogonal Finish-to-Start (`FS`) `dependencyPaths` with both `points` and SVG path data `d`.

## 3. Non-goals

- DOM/SVG/Canvas rendering or React components.
- Drag/resize gesture handling or hit testing.
- Automatic rescheduling, lag calendars, or critical path calculation.

## 4. Invariants

- `distanceInPixels(a, b, s) + distanceInPixels(b, c, s) === distanceInPixels(a, c, s)` (up to floating-point rounding).
- `distanceInPixels(a, timeAtPixels(a, px, s), s) === px` (up to floating-point rounding).
- `ticks[].x`, `bars[].x`, `dependencyPaths[].points[].x`, and `totalWidth` all share `range.start` as `x = 0`.
- `src/time.mjs` and `src/layout.mjs` are valid standalone ES modules with zero runtime dependencies.

## 5. Definition of Done

- `npm run validate` passes.
- `npm test` passes (covering both source modules and built ESM/CJS bundles).
- `src/index.d.ts` declares all exported functions and option/result types.
