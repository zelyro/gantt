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

const CONTROLLER_EXPORTS = [
  'createGanttController',
  'getRowAriaProps',
  'getBarAriaProps',
]

const FILTER_EXPORTS = [
  'FILTER_FIELD_TYPES',
  'FILTER_OPERATORS_BY_TYPE',
  'FILTER_CLASSES',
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

const CLASS_EXPORTS = [
  'GANTT_CLASSES',
  'cx',
  'createGanttClasses',
  'getRowClassName',
  'getBarClassName',
  'getDependencyClassName',
  'getDeadlineClassName',
  'getConstraintClassName',
  'getFilterButtonClassName',
]

const [core, time, layout, schedule, types, interop, interopTypes, controller, controllerTypes, filter, filterTypes, classes, classesTypes, stylesCss] = await Promise.all([
  fs.readFile(path.resolve(root, 'src/core.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/time.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/layout.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/schedule.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/index.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/controller.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/controller.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/filter.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/filter.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/classes.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/classes.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/styles.css'), 'utf8'),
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

const ctrlBody = stripModuleSyntax(controller, 'src/controller.mjs')
const ctrlExportList = CONTROLLER_EXPORTS.map((name) => `  ${name},`).join('\n')
const ctrlEsmSource = `import { createTimelineScale, timeAtPixels, flattenVisibleTasks } from './index.mjs'\n\n${ctrlBody}\n\nexport {\n${ctrlExportList}\n}\n`
const ctrlCjsSource = `'use strict'\n\nconst { createTimelineScale, timeAtPixels, flattenVisibleTasks } = require('./index.cjs')\n\n${ctrlBody}\n\nmodule.exports = {\n${ctrlExportList}\n}\n`

const filterBody = stripModuleSyntax(filter, 'src/filter.mjs')
const filterExportList = FILTER_EXPORTS.map((name) => `  ${name},`).join('\n')
const filterEsmSource = `${filterBody}\n\nexport {\n${filterExportList}\n}\n`
const filterCjsSource = `'use strict'\n\n${filterBody}\n\nmodule.exports = {\n${filterExportList}\n}\n`

const classesBody = stripModuleSyntax(classes, 'src/classes.mjs')
const classesExportList = CLASS_EXPORTS.map((name) => `  ${name},`).join('\n')
const classesEsmSource = `${classesBody}\n\nexport {\n${classesExportList}\n}\n`
const classesCjsSource = `'use strict'\n\n${classesBody}\n\nmodule.exports = {\n${classesExportList}\n}\n`

await fs.mkdir(dist, { recursive: true })
await Promise.all([
  fs.writeFile(path.resolve(dist, 'index.mjs'), esmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'index.cjs'), cjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'index.d.ts'), types.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.mjs'), interopEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.cjs'), interopCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'interop.d.ts'), interopTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'controller.mjs'), ctrlEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'controller.cjs'), ctrlCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'controller.d.ts'), controllerTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'filter.mjs'), filterEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'filter.cjs'), filterCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'filter.d.ts'), filterTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.mjs'), classesEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.cjs'), classesCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.d.ts'), classesTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'styles.css'), stylesCss.replace(/\r\n/g, '\n'), 'utf8'),
])
console.log(`Built @zelyro/gantt (${EXPORTS.length} core + ${INTEROP_EXPORTS.length} interop + ${CONTROLLER_EXPORTS.length} controller + ${FILTER_EXPORTS.length} filter + ${CLASS_EXPORTS.length} classes + styles.css) to ${dist}`)
