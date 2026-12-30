# Spec 021: Styling Class Contract, Theme Tokens & Shared AST Filter Subpath

- **Status:** Accepted
- **Applies to:** `@zelyro/gantt` v0.7.0 (`@zelyro/gantt/classes`, `@zelyro/gantt/styles.css`, `@zelyro/gantt/filter`)

## 1. Objective

Make `@zelyro/gantt` effortless to style and theme in any framework or CSS stack (plain CSS, CSS Modules, Tailwind, dark/light design systems), and adopt the shared typed AST filter engine (`@zelyro/filter` API) across both Gantt and future Table packages while keeping zero runtime dependencies.

## 2. Scope

### 2.1 `@zelyro/gantt/classes` (`src/classes.mjs`, `src/classes.d.ts`)
- Stable, semantic, BEM-inspired **`zg-*`** class map (`GANTT_CLASSES`).
- `createGanttClasses(overrides?)` — returns a merged class map so consumers can override or append custom/Tailwind/CSS Module classes for any slot without touching core code.
- Pure state-aware class builders:
  - `getRowClassName(task, state, classes?)`
  - `getBarClassName(bar, state, classes?)`
  - `getDependencyClassName(dep, classes?)`
  - `getDeadlineClassName(missed, classes?)`
  - `getConstraintClassName(violated, classes?)`
  - `getFilterButtonClassName(active, classes?)`
- `cx(...parts)` utility filtering falsy values cleanly.

### 2.2 `@zelyro/gantt/styles.css` (`src/styles.css` → `dist/styles.css`)
- Optional drop-in stylesheet styled purely via `zg-*` classes and CSS custom properties (`--zg-bg`, `--zg-surface`, `--zg-border`, `--zg-text`, `--zg-primary`, `--zg-secondary`, `--zg-tertiary`, `--zg-critical`, `--zg-warning`, `--zg-success`, `--zg-baseline`, `--zg-row-height`, `--zg-header-height`, `--zg-radius`, ...).
- Includes built-in dark (default) and `[data-theme="light"]` token presets.
- Never imported implicitly by JS modules (`sideEffects: false` stays intact).

### 2.3 `@zelyro/gantt/filter` (re-export of `@zelyro/filter`)
- Depends on `@zelyro/filter@^0.1.0` (single source of truth shared with `@zelyro/table`, zero third-party dependencies).
- `dist/filter.{mjs,cjs,d.ts}` directly re-export `@zelyro/filter` — no duplicated filter source inside `zelyro/gantt`.
- Provides `text`, `number`, `date`, `boolean`, `enum` operators, nested `and`/`or`/`not` AST groups, `filterTree`, `formatFilterSummary`, `serializeFilter`/`deserializeFilter`, `createTanStackFilterFn`, and `FILTER_CLASSES` (`zf-*`).

## 3. Invariants

- Zero runtime dependencies.
- All v0.1.0–v0.6.0 exports remain 100% backward compatible.
- `dist/styles.css` is opt-in and never injects styles automatically.
- `demo/` consumes `@zelyro/gantt/classes`, `@zelyro/gantt/styles.css`, and `@zelyro/gantt/filter` directly as the live reference implementation.

## 4. Definition of Done

- `npm run check` validates all subpaths (`.`, `./interop`, `./controller`, `./filter`, `./classes`, `./styles.css`) and passes every unit test.
- `@zelyro/filter` passes its standalone test suite in `d:\Workspace\zelyro\filter`.
- Live Demo renders with semantic `zg-*` classes, `styles.css` tokens, and multi-rule `AND`/`OR` typed column filtering (including `Number` operators on `Progress %`).
