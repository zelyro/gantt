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
  '.github/workflows/ci.yml',
  '.github/workflows/publish.yml',
  'src/core.mjs',
  'src/time.mjs',
  'src/layout.mjs',
  'src/schedule.mjs',
  'src/interop.mjs',
  'src/controller.mjs',
  'src/filter.mjs',
  'src/classes.mjs',
  'src/styles.css',
  'src/index.d.ts',
  'src/interop.d.ts',
  'src/controller.d.ts',
  'src/filter.d.ts',
  'src/classes.d.ts',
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
if (pkg.version !== '0.7.0') throw new Error('Package version must be 0.7.0')
if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
  throw new Error('Core package must have zero runtime dependencies')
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

const filterDts = await readFile(resolve(root, 'src/filter.d.ts'), 'utf8')
const expectedFilterExports = [
  'createFilterClasses',
  'getOperatorsForType',
  'operatorNeedsValue',
  'operatorNeedsSecondValue',
  'isFilterGroup',
  'validateFilterNode',
  'hasActiveFilter',
  'evaluateFilter',
  'filterCollection',
  'filterTree',
  'formatFilterSummary',
  'serializeFilter',
  'deserializeFilter',
  'createTanStackFilterFn',
]
for (const name of expectedFilterExports) {
  if (!filterDts.includes(`export function ${name}(`) && !filterDts.includes(`export function ${name}<`)) {
    throw new Error(`Missing TypeScript declaration for filter export: ${name}`)
  }
}
console.log(`Validated ${pkg.name}/filter (${expectedFilterExports.length} declared fn exports)`)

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
