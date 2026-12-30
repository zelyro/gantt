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
  'getToolbarButtonClassName',
]

const TOOLBAR_EXPORTS = [
  'TOOLBAR_ZOOM_ORDER',
  'DEFAULT_TOOLBAR_ITEMS',
  'createDefaultToolbarItems',
  'getToolbarState',
  'getToolbarItemAriaProps',
  'executeToolbarAction',
]

const [core, time, layout, schedule, types, interop, interopTypes, controller, controllerTypes, classes, classesTypes, toolbar, toolbarTypes, stylesCss] = await Promise.all([
  fs.readFile(path.resolve(root, 'src/core.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/time.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/layout.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/schedule.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/index.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/interop.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/controller.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/controller.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/classes.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/classes.d.ts'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/toolbar.mjs'), 'utf8'),
  fs.readFile(path.resolve(root, 'src/toolbar.d.ts'), 'utf8'),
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

const filterEsmSource = `export * from '@zelyro/filter'\n`
const filterCjsSource = `'use strict'\n\nmodule.exports = require('@zelyro/filter')\n`
const filterTypes = `export * from '@zelyro/filter'\n`

const classesBody = stripModuleSyntax(classes, 'src/classes.mjs')
const classesExportList = CLASS_EXPORTS.map((name) => `  ${name},`).join('\n')
const classesEsmSource = `${classesBody}\n\nexport {\n${classesExportList}\n}\n`
const classesCjsSource = `'use strict'\n\n${classesBody}\n\nmodule.exports = {\n${classesExportList}\n}\n`

const toolbarBody = stripModuleSyntax(toolbar, 'src/toolbar.mjs')
const toolbarExportList = TOOLBAR_EXPORTS.map((name) => `  ${name},`).join('\n')
const toolbarEsmSource = `${toolbarBody}\n\nexport {\n${toolbarExportList}\n}\n`
const toolbarCjsSource = `'use strict'\n\n${toolbarBody}\n\nmodule.exports = {\n${toolbarExportList}\n}\n`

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
  fs.writeFile(path.resolve(dist, 'filter.d.ts'), filterTypes, 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.mjs'), classesEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.cjs'), classesCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'classes.d.ts'), classesTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'toolbar.mjs'), toolbarEsmSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'toolbar.cjs'), toolbarCjsSource, 'utf8'),
  fs.writeFile(path.resolve(dist, 'toolbar.d.ts'), toolbarTypes.replace(/\r\n/g, '\n'), 'utf8'),
  fs.writeFile(path.resolve(dist, 'styles.css'), stylesCss.replace(/\r\n/g, '\n'), 'utf8'),
])
console.log(`Built @zelyro/gantt (${EXPORTS.length} core + ${INTEROP_EXPORTS.length} interop + ${CONTROLLER_EXPORTS.length} controller + filter re-export + ${CLASS_EXPORTS.length} classes + ${TOOLBAR_EXPORTS.length} toolbar + styles.css) to ${dist}`)
