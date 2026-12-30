# Spec 015: Interactive Live Demo

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` demo (`demo/` & `https://zelyro-gantt.pages.dev`)

## 1. Objective

Build a zero-dependency interactive web demo powered directly by `@zelyro/gantt` (`dist/index.mjs`) to visually test `layoutGantt`, `createTimelineScale`, `scheduleDocument`, `createWorkingCalendar`, `createGanttStore`, undo/redo, and direct manipulation, hosted on Cloudflare Pages alongside `@zelyro/icons`.

## 2. Scope

- `scripts/build-demo.mjs` generates `demo/`:
  - `gantt.mjs` (built directly from `dist/index.mjs`)
  - `index.html`, `app.js`, `styles.css`
  - `favicon.svg`, `logo.svg`
  - `_headers`, `_redirects`
- Interactive features:
  - Synchronized scrollable Task Tree table + Timeline Grid + Sticky Time Header.
  - Zoom levels: `Day`, `Week`, `Month` using `createTimelineScale`.
  - Expand/collapse summary rows with live rolled-up summary bars and progress fills.
  - Orthogonal SVG dependency arrows (`FS`, `SS`, `FF`, `SF`) with arrowheads and critical-path highlight.
  - Direct manipulation on task bars: horizontal drag to move and right-edge drag to resize (`scale.snap` + `store.preview` ghost + atomic `store.dispatch`).
  - Auto-Schedule button (uses `scheduleDocument` + optional working calendar skipping weekends + applies shifted tasks in a single `batch` undoable transaction).
  - Critical Path toggle displaying `isCritical` highlight + CPM metrics in the Inspector (`Early Start/Finish`, `Late Start/Finish`, `Total Float`, `Free Float`).
  - Right Inspector panel to edit task name, dates, kind, progress, manage dependencies, and delete tasks (with cascade for summaries).
  - Add Task dialog, Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`), Reset Demo, Export JSON, Dark/Light theme toggle (persisted in `localStorage`).
- Uses `@zelyro/icons` (installed as a `devDependency` strictly for `scripts/build-demo.mjs` — core `@zelyro/gantt` keeps zero runtime dependencies) to load official `24×24` outlined SVGs (`zap`, `plus`, `history`, `sun`, `moon`, `chevron-down`, `chevron-right`, `download`, `repeat`, `trash`, `x`).
- Excluded from npm package tarball (`package.json` `files` remains `["dist", "README.md", "LICENSE"]`).

## 3. Definition of Done

- `npm run build:demo` produces valid static files (`node --check` passes on `demo/gantt.mjs` and `demo/app.js`).
- Visually inspected in a headless browser with zero console errors, covering zoom, theme switch, expand/collapse, auto-schedule, critical path toggle, inspector edit, and undo/redo.
- Deployed to Cloudflare Pages (`zelyro-gantt`) and verified HTTP 200 on production URL.
