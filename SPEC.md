# Zelyro Gantt — Specifications

**Status:** Accepted (v0.1.0)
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

## Decisions

1. The package is independent from `@zelyro/icons` and does not modify the icons repository.
2. Runtime core has no React, DOM, SVG, Canvas or date-library dependency.
3. Dependency types support `FS`, `SS`, `FF`, and `SF` with optional non-negative elapsed `lag`.
4. Dates are epoch milliseconds at the runtime boundary; `createTimelineScale` and `createWorkingCalendar` own timezone-aware calendar alignment and formatting using `Intl.DateTimeFormat`.
5. State changes happen through validated commands (`batch` for atomic multi-task edits) and immutable snapshots.
6. Timeline layout outputs share a single coordinate origin (`range.start`) across `bars`, `ticks`, `dependencyPaths` and `totalWidth`.
7. React bindings and gesture controllers remain future packages built on this core.
