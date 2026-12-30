# Zelyro Gantt — Specifications

**Status:** Accepted (v0.1.0)
**Package:** `@zelyro/gantt`
**Methodology:** Spec-driven development

Implementation starts from an accepted specification. Product and implementation decisions are recorded in `specs/`.

## Specification Index

| ID | Title | Status | Summary |
| :--- | :--- | :--- | :--- |
| [012](./specs/012-gantt-foundation.md) | Gantt Foundation | `Accepted` | Framework-agnostic document model, validation, command store and package contract |
| [013](./specs/013-timeline-layout.md) | Timeline Scale & Layout | `Accepted` | Timezone-aware scale math, virtualized rows, summary rollup, ticks and FS dependency paths |

## Decisions

1. The first package is independent from `@zelyro/icons` and does not modify the icons repository.
2. Runtime core has no React, DOM, SVG, Canvas or date-library dependency.
3. MVP dependency support starts with Finish-to-Start (`FS`); the model remains extensible.
4. Dates are epoch milliseconds at the runtime boundary; `createTimelineScale` owns timezone-aware calendar alignment and formatting using `Intl.DateTimeFormat`.
5. State changes happen through validated commands and immutable snapshots.
6. Timeline layout outputs share a single coordinate origin (`range.start`) across `bars`, `ticks`, `dependencyPaths` and `totalWidth`.
7. React rendering, drag/resize gestures and automatic scheduling are subsequent phases.
