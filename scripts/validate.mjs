import { access, readFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const required = [
  'package.json',
  'README.md',
  'LICENSE',
  'SPEC.md',
  'specs/012-gantt-foundation.md',
  'specs/013-timeline-layout.md',
  'specs/014-scheduling-critical-path.md',
  'specs/015-live-demo.md',
  'specs/016-constraints-lag-baseline-history.md',
  'specs/017-complete-scheduling-wbs.md',
  'specs/018-calendars-resources-baselines.md',
  'specs/019-scales-segments-interop.md',
  'specs/020-gesture-controller.md',
  'specs/021-styling-classes-and-filter.md',
  'specs/022-toolbar-contract.md',
  '.github/workflows/ci.yml',
  '.github/workflows/publish.yml',
  'src/core.mjs',
  'src/time.mjs',
  'src/layout.mjs',
  'src/schedule.mjs',
  'src/interop.mjs',
  'src/controller.mjs',
  'src/classes.mjs',
  'src/toolbar.mjs',
  'src/styles.css',
  'src/index.d.ts',
  'src/interop.d.ts',
  'src/controller.d.ts',
  'src/classes.d.ts',
  'src/toolbar.d.ts',
  'scripts/build.mjs',
  'scripts/build-demo.mjs',
  'test/core.test.mjs',
  'test/timeline.test.mjs',
  'test/schedule.test.mjs',
]

for (const relative of required) {
  await access(resolve(root, relative))
}

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
if (pkg.name !== '@zelyro/gantt') throw new Error('Unexpected package name')
if (pkg.version !== '0.8.0') throw new Error('Package version must be 0.8.0')
const deps = Object.keys(pkg.dependencies ?? {})
const thirdPartyDeps = deps.filter((name) => !name.startsWith('@zelyro/'))
if (thirdPartyDeps.length > 0) {
  throw new Error(`Core package must have zero third-party runtime dependencies (found: ${thirdPartyDeps.join(', ')})`)
}

const dts = await readFile(resolve(root, 'src/index.d.ts'), 'utf8')
const expectedExports = [
  'createGanttStore',
  'validateDocument',
  'normalizeDocument',
  'captureBaseline',
  'isTaskId',
  'createTimelineScale',
  'distanceInPixels',
  'timeAtPixels',
  'generateTimelineTicks',
  'generateHeaderTiers',
  'flattenVisibleTasks',
  'filterTasks',
  'computeWbsCodes',
  'datedTaskRange',
  'layoutGantt',
  'createWorkingCalendar',
  'scheduleDocument',
  'summarizeSchedule',
  'computeResourceLoad',
]
for (const name of expectedExports) {
  if (!dts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for export: ${name}`)
  }
}

console.log(`Validated ${pkg.name}@${pkg.version} (${expectedExports.length} declared exports)`)

const interopDts = await readFile(resolve(root, 'src/interop.d.ts'), 'utf8')
const expectedInteropExports = [
  'exportToCsv',
  'parseCsvTasks',
  'exportToMspXml',
  'parseMspXml',
  'migrateDocument',
]
for (const name of expectedInteropExports) {
  if (!interopDts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for interop export: ${name}`)
  }
}
console.log(`Validated ${pkg.name}/interop (${expectedInteropExports.length} declared exports)`)

const ctrlDts = await readFile(resolve(root, 'src/controller.d.ts'), 'utf8')
const expectedCtrlExports = [
  'createGanttController',
  'getRowAriaProps',
  'getBarAriaProps',
]
for (const name of expectedCtrlExports) {
  if (!ctrlDts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for controller export: ${name}`)
  }
}
console.log(`Validated ${pkg.name}/controller (${expectedCtrlExports.length} declared exports)`)

if (!pkg.dependencies?.['@zelyro/filter']) {
  throw new Error('Expected @zelyro/filter dependency for @zelyro/gantt/filter re-export')
}
console.log(`Validated ${pkg.name}/filter (re-exports @zelyro/filter@${pkg.dependencies['@zelyro/filter']})`)

const classesDts = await readFile(resolve(root, 'src/classes.d.ts'), 'utf8')
const expectedClassExports = [
  'cx',
  'createGanttClasses',
  'getRowClassName',
  'getBarClassName',
  'getDependencyClassName',
  'getDeadlineClassName',
  'getConstraintClassName',
  'getFilterButtonClassName',
  'getToolbarButtonClassName',
]
for (const name of expectedClassExports) {
  if (!classesDts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for classes export: ${name}`)
  }
}
if (!classesDts.includes('export const GANTT_CLASSES')) {
  throw new Error('Missing GANTT_CLASSES declaration')
}
console.log(`Validated ${pkg.name}/classes (${expectedClassExports.length} declared fn exports + GANTT_CLASSES)`)

const toolbarDts = await readFile(resolve(root, 'src/toolbar.d.ts'), 'utf8')
const expectedToolbarExports = [
  'createDefaultToolbarItems',
  'getToolbarState',
  'getToolbarItemAriaProps',
  'executeToolbarAction',
]
for (const name of expectedToolbarExports) {
  if (!toolbarDts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for toolbar export: ${name}`)
  }
}
console.log(`Validated ${pkg.name}/toolbar (${expectedToolbarExports.length} declared fn exports)`)
