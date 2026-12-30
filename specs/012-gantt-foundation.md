# Spec 012: Gantt Foundation

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.1.0 foundation

## 1. Objective

Create the first independently publishable Zelyro Gantt package with a framework-agnostic core contract. This phase establishes data integrity and predictable state transitions before UI rendering or automatic scheduling is added.

## 2. Scope

The foundation MUST provide:

- A versioned `GanttDocument` containing project metadata, tasks and dependencies.
- Task kinds: `task`, `summary`, and `milestone`.
- Task hierarchy through `parentId`.
- Progress values constrained to `0..1`.
- Finish-to-Start (`FS`) dependencies with optional elapsed lag.
- Validation for duplicate IDs, missing references, hierarchy/dependency cycles and invalid date ranges.
- A normalized command store with immutable snapshots, subscriptions, preview, undo and redo.
- ESM, CJS and TypeScript declaration outputs.
- Zero runtime dependencies.

## 3. Non-goals

This phase does not implement:

- React or other framework adapters.
- DOM, SVG, Canvas or CSS rendering.
- Timeline layout, zoom or virtualization.
- Automatic scheduling or working calendars.
- Drag/resize gesture handling.
- Critical path, resources or import/export formats beyond the canonical document object.

## 4. Invariants

- Task and dependency IDs are unique and non-empty.
- Every task reference resolves.
- A task cannot be its own parent or dependency endpoint.
- Parent hierarchy and dependency graph are acyclic.
- A task with both dates uses the half-open interval `[start, end)` and `end >= start`.
- A milestone has equal start/end when both are supplied.
- Invalid commands are rejected atomically and never notify subscribers.
- Accepted commands create one undoable transaction.

## 5. Definition of Done

- `npm run validate` passes.
- `npm test` passes.
- ESM and CJS package entrypoints expose the same public functions.
- Type declarations describe the public core API.
- Tests cover document validation, command rejection, immutable updates, subscriptions and undo/redo.
