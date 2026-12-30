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
  '.github/workflows/ci.yml',
  '.github/workflows/publish.yml',
  'src/core.mjs',
  'src/time.mjs',
  'src/layout.mjs',
  'src/schedule.mjs',
  'src/interop.mjs',
  'src/index.d.ts',
  'src/interop.d.ts',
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
if (pkg.version !== '0.5.0') throw new Error('Package version must be 0.5.0')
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
