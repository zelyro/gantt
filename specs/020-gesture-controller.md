# Spec 020: Headless Gesture & Keyboard Controller

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt/controller` (`@zelyro/gantt` v0.6.0)

## 1. Objective

Provide a pure, zero-dependency, DOM-free interaction controller (`createGanttController`) built on `@zelyro/gantt` store/time/layout primitives so Vanilla JS, React, Vue, and Svelte UIs share consistent drag/resize/link gestures, live cycle validation, keyboard WBS navigation, and ARIA attributes.

## 2. Scope

### 2.1 Subpath Packaging
- Ship as `@zelyro/gantt/controller` (`dist/controller.{mjs,cjs,d.ts}`) to keep the core bundle lean.
- Zero runtime, DOM, React, or event-listener dependencies.

### 2.2 Pointer Gesture State Machine
- `startGesture({ mode, taskId, clientX, clientY?, linkType? })`:
  - `mode`: `'move' | 'resize-start' | 'resize-end' | 'link'`.
  - Rejects dragging/resizing `summary` tasks and resizing `milestone` tasks cleanly (returns `false`).
- `updateGesture({ clientX, clientY?, targetTaskId? })`:
  - Computes snapped dates using `scale.snap` / `timeAtPixels` (and optional `calendar.nextWorkingDay`).
  - Clamps `resize-start` / `resize-end` to respect `minDurationMs` (default 1 day `86_400_000`).
  - In `'link'` mode, previews `dependency.create` (default `FS`) against `targetTaskId` so callers immediately see `previewAccepted` and `previewDiagnostics` (live cycle/self-link rejection).
  - Never mutates store state or undo history during drag (uses `store.preview`).
- `commitGesture()`:
  - Dispatches the accepted preview command as **one atomic undoable transaction** via `store.dispatch`.
  - Clears active gesture & preview state.
- `cancelGesture()`:
  - Aborts active gesture without mutating store or history.

### 2.3 Selection, Focus & Keyboard Handling
- `selectTask(taskId | null)` and `focusTask(taskId | null)`.
- `handleKeyDown(event, context?)` accepts plain keyboard-like objects (`{ key, ctrlKey?, metaKey?, shiftKey?, altKey? }`):
  - `Escape`: cancels active gesture.
  - `ArrowDown` / `ArrowUp`: moves focus & selection across visible rows (`flattenVisibleTasks`).
  - `ArrowRight` / `ArrowLeft` (on summary): invokes `onToggleExpand(taskId, expanded)`.
  - `Alt+ArrowUp` / `Alt+ArrowDown`: reorders sibling up/down via `task.move`.
  - `Alt+ArrowRight` / `Alt+ArrowLeft`: indents / outdents via `task.move`.
  - `Ctrl/Cmd+Z` (with `Shift` for redo): delegates to `store.undo()` / `store.redo()`.
  - `Delete` / `Backspace` (only when `allowDelete: true`): deletes focused task (with `cascade` for summaries).

### 2.4 ARIA Helpers
- `getRowAriaProps(task, meta)` and `getBarAriaProps(task, meta)` return framework-agnostic plain attribute objects.

## 3. Invariants

- Never reads `window`, `document`, `HTMLElement`, or DOM events directly.
- Every accepted drag/resize/link produces exactly one undoable store transaction.
- Previewing invalid links (cycles, self-links, duplicates) never mutates the store or throws.
- Zero runtime dependencies.

## 4. Definition of Done

- `npm run check` validates `@zelyro/gantt/controller` exports & TypeScript declarations and passes all unit tests (including ESM/CJS parity).
- Live Demo uses `createGanttController` for move, left-edge resize, right-edge resize, drag-to-link with live cycle warning, and keyboard WBS shortcuts.
