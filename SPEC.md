# Zelyro Gantt — Specifications

**Status:** Accepted (v0.5.0)
**Package:** `@zelyro/gantt`
**Demo:** https://zelyro-gantt.pages.dev
**Methodology:** Spec-driven development

Implementation starts from an accepted specification. Product and implementation decisions are recorded in `specs/`.

## Specification Index

| ID | Title | Status | Summary |
| :--- | :--- | :--- | :--- |
| [012](./specs/012-gantt-foundation.md) | Gantt Foundation | `Accepted` | Framework-agnostic document model, validation, command store and package contract |
| [013](./specs/013-timeline-layout.md) | Timeline Scale & Layout | `Accepted` | Timezone-aware scale math, virtualized rows, summary rollup, ticks and dependency paths |
| [014](./specs/014-scheduling-critical-path.md) | Auto-Scheduling, Working Calendar & Critical Path | `Accepted` | `FS`/`SS`/`FF`/`SF` constraints, working calendars, CPM forward/backward pass, float & `batch` |
| [015](./specs/015-live-demo.md) | Interactive Live Demo | `Accepted` | Zero-dependency interactive demo hosted on Cloudflare Pages exercising the full core |
| [016](./specs/016-constraints-lag-baseline-history.md) | Constraints, Working-Day Lag, Baselines & Store History | `Accepted` | `ASAP`/`SNET`/`FNLT`/`MSO`/`MFO` constraints, `lagUnit: 'workingDays'`, baseline capture/variance/layout, `canUndo`/`canRedo` |
| [017](./specs/017-complete-scheduling-wbs.md) | Complete Scheduling Constraints, Lead Time, Deadlines & WBS | `Accepted` | `ALAP`/`SNLT`/`FNET`, `manuallyScheduled`, soft `deadline`, negative lag (lead), `task.move`, `computeWbsCodes` & `summarizeSchedule` |
| [018](./specs/018-calendars-resources-baselines.md) | Multi-Baselines, Multi-Calendars & Resource Utilization | `Accepted` | Named multi-baselines, per-task calendars with exceptions, resources/assignments & `computeResourceLoad` |
| [019](./specs/019-scales-segments-interop.md) | Extended Scales, Header Tiers, Segments, Filtering & Interop | `Accepted` | `hour`/`quarter`/`year` scales, `generateHeaderTiers`, markers (Today), split tasks, ancestor-preserving filter, `@zelyro/gantt/interop` CSV/MSPDI XML |

## Decisions

1. The package is independent from `@zelyro/icons` and does not modify the icons repository.
2. Runtime core has no React, DOM, SVG, Canvas or date-library dependency.
3. Dependency types support `FS`, `SS`, `FF`, and `SF` with optional finite `lag` (positive for lag, negative for lead; `lagUnit: 'ms' | 'workingDays'`, defaulting to `'ms'`).
4. Dates are epoch milliseconds at the runtime boundary; `createTimelineScale` and `createWorkingCalendar` own timezone-aware calendar alignment and formatting using `Intl.DateTimeFormat`.
5. State changes happen through validated commands (`batch` for atomic multi-task edits) and immutable snapshots.
6. Timeline layout outputs share a single coordinate origin (`range.start`) across `bars`, `ticks`, `dependencyPaths` and `totalWidth`.
7. React bindings and gesture controllers remain future packages built on this core.
