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
  'src/core.mjs',
  'src/time.mjs',
  'src/layout.mjs',
  'src/index.d.ts',
  'scripts/build.mjs',
  'test/core.test.mjs',
  'test/timeline.test.mjs',
]

for (const relative of required) {
  await access(resolve(root, relative))
}

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
if (pkg.name !== '@zelyro/gantt') throw new Error('Unexpected package name')
if (pkg.version !== '0.1.0') throw new Error('Package version must be 0.1.0')
if (pkg.dependencies || pkg.devDependencies) throw new Error('Core package must have zero dependencies')

const dts = await readFile(resolve(root, 'src/index.d.ts'), 'utf8')
const expectedExports = [
  'createGanttStore',
  'validateDocument',
  'normalizeDocument',
  'isTaskId',
  'createTimelineScale',
  'distanceInPixels',
  'timeAtPixels',
  'generateTimelineTicks',
  'flattenVisibleTasks',
  'datedTaskRange',
  'layoutGantt',
]
for (const name of expectedExports) {
  if (!dts.includes(`export function ${name}(`)) {
    throw new Error(`Missing TypeScript declaration for export: ${name}`)
  }
}

console.log(`Validated ${pkg.name}@${pkg.version} (${expectedExports.length} declared exports)`)
