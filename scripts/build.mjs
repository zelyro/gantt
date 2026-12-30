import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(root, 'dist')

const EXPORTS = [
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

function stripModuleSyntax(source, label) {
  const normalized = source.replace(/\r\n/g, '\n')
  const withoutImports = normalized.replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
  const withoutExports = withoutImports.replace(/\nexport\s*\{[\s\S]*?\}\s*;?\s*$/, '\n')
  if (/^\s*(import|export)\b/m.test(withoutExports)) {
    throw new Error(`Unexpected remaining import/export statement in ${label}`)
  }
  return withoutExports.trim()
}

const INTEROP_EXPORTS = [
  'exportToCsv',
  'parseCsvTasks',
  'exportToMspXml',
  'parseMspXml',
  'migrateDocument',
]

const [core, time, layout, schedule, types, interop, interopTypes] = await Promise.all([
  fs.readFile(path.resolve(root, 'src/core.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/time.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/layout.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/schedule.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/index.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.d.ts'), 'utf8'),
])

const body = [
  stripModuleSyntax(core, 'src/core.mjs'),
  stripModuleSyntax(time, 'src/time.mjs'),
  stripModuleSyntax(layout, 'src/layout.mjs'),
  stripModuleSyntax(schedule, 'src/schedule.mjs'),
].join('\n\n')

const exportList = EXPORTS.map((name) => `  ${name},`).join('\n')
const esmSource = `${body}\n\nexport {\n${exportList}\n}\n`
const cjsSource = `'use strict'\n\n${body}\n\nmodule.exports = {\n${exportList}\n}\n`

const interopBody = stripModuleSyntax(interop, 'src/interop.mjs')
const interopExportList = INTEROP_EXPORTS.map((name) => `  ${name},`).join('\n')
const interopEsmSource = `${interopBody}\n\nexport {\n${interopExportList}\n}\n`
const interopCjsSource = `'use strict'\n\n${interopBody}\n\nmodule.exports = {\n${interopExportList}\n}\n`

await fs.mkdir(dist, { recursive: true })
await Promise.all([
  fs.writeFile(path.resolve(dist, 'index.mjs'), esmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'index.cjs'), cjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'index.d.ts'), types.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.mjs'), interopEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.cjs'), interopCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.d.ts'), interopTypes.replace(/\r\n/g, '\n'), 'utf8'),
])
console.log(`Built @zelyro/gantt (${EXPORTS.length} core + ${INTEROP_EXPORTS.length} interop exports) to ${dist}`)
