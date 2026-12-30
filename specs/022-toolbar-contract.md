# Spec 022: Headless Gantt Toolbar Contract & `zg-toolbar-*` Classes

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.8.0 (`@zelyro/gantt/toolbar`, `@zelyro/gantt/classes`, `@zelyro/gantt/styles.css`)

## 1. Objective

Provide a framework-agnostic, zero-DOM toolbar model (`@zelyro/gantt/toolbar`) and matching `zg-toolbar-*` CSS class tokens so any Gantt UI (Vanilla JS, React, Vue, Svelte) gets consistent, accessible, state-aware toolbar actions for History, WBS, View/Zoom, Scheduling, Baselines, Filtering, and Interop (JSON/CSV/MSPDI XML).

## 2. Scope

### 2.1 `@zelyro/gantt/toolbar` (`src/toolbar.mjs`, `src/toolbar.d.ts`)
- `TOOLBAR_ZOOM_ORDER`: `['hour', 'day', 'week', 'month', 'quarter', 'year']`.
- `createDefaultToolbarItems(overrides?)`: returns ordered, grouped `ToolbarItem[]` covering `edit`, `wbs`, `view`, `schedule`, and `data`.
- `getToolbarState(store, viewState)`: pure helper returning `{ items, disabled, active, canZoomIn, canZoomOut, selectedTaskId }` derived from `store.canUndo()`, `store.canRedo()`, selected task hierarchy position, current zoom, active filter, and view toggles.
- `executeToolbarAction(actionId, context)`: pure action runner dispatching atomic store commands or calling view callbacks (`zoom-in`, `zoom-out`, `expand-all`, `collapse-all`, `move-up`, `move-down`, `indent`, `outdent`, `delete-task`, `auto-schedule`, `baseline-capture`, `undo`, `redo`, etc.).
- `getToolbarItemAriaProps(item, state)`: framework-agnostic ARIA attribute object (`aria-label`, `aria-pressed`, `aria-disabled`, `title`).

### 2.2 Styling Classes (`src/classes.mjs`, `src/styles.css`)
- Add `toolbarGroup`, `toolbarDivider`, `toolbarBtn`, `toolbarBtnActive`, `toolbarBtnPrimary`, `toolbarBtnDisabled`, `toolbarSegmented`, `toolbarMenu`, `toolbarMenuItem`.
- Add `getToolbarButtonClassName(state, classes?)`.
- Add `.zg-toolbar*` default styling rules using `--zg-*` variables in `src/styles.css`.

### 2.3 Live Demo Toolbar (`scripts/build-demo.mjs`)
- Separate a slim brand topbar from a full dedicated `.zg-toolbar` strip containing:
  - Undo / Redo
  - Add Task / Delete / WBS `↑ ↓ ← →` / Expand All / Collapse All
  - Zoom Out (`−`) / `Day | Week | Month | Quarter` / Zoom In (`+`) / Fit / Scroll to Status
  - Auto-Schedule / Critical Path / Skip Weekends / Baseline Show + Set Baseline
  - Filter (opens column filter popover) / Import (`JSON`/`CSV`/`MSPDI XML`) / Export (`JSON`/`CSV`/`MSPDI XML`) / Reset

## 3. Invariants

- Zero DOM, React, or third-party dependencies.
- `getToolbarState` is pure and never mutates store state.
- All existing subpaths remain 100% backward compatible.

## 4. Definition of Done

- `npm run check` validates all 6 subpaths (`.`, `./interop`, `./controller`, `./filter`, `./classes`, `./toolbar`, `./styles.css`) and passes every unit test.
- Live Demo renders the dedicated `.zg-toolbar` cleanly across Desktop (`1280×800`), Tablet (`900×720`), and Mobile (`390×844`) with zero console errors.
