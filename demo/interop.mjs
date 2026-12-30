const INTEROP_DAY_MS = 86_400_000
const INTEROP_DEP_TO_MSP = { FF: 0, FS: 1, SF: 2, SS: 3 }
const INTEROP_MSP_TO_DEP = ['FF', 'FS', 'SF', 'SS']
const INTEROP_CONSTRAINT_TO_MSP = {
  ASAP: 0,
  ALAP: 1,
  MSO: 2,
  MFO: 3,
  SNET: 4,
  SNLT: 5,
  FNET: 6,
  FNLT: 7,
}
const INTEROP_MSP_TO_CONSTRAINT = ['ASAP', 'ALAP', 'MSO', 'MFO', 'SNET', 'SNLT', 'FNET', 'FNLT']

function csvEscape(value) {
  if (value === undefined || value === null) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

function parseCsvLine(line) {
  const fields = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      fields.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current)
  return fields
}

function isoDate(epoch) {
  return Number.isFinite(epoch) ? new Date(epoch).toISOString().slice(0, 10) : ''
}

function isoDateTime(epoch) {
  return Number.isFinite(epoch) ? new Date(epoch).toISOString().slice(0, 19) : ''
}

function parseIsoEpoch(raw) {
  if (!raw) return undefined
  const trimmed = String(raw).trim()
  if (!trimmed) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const val = Date.parse(`${trimmed}T00:00:00Z`)
    return Number.isFinite(val) ? val : undefined
  }
  const hasTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(trimmed)
  const val = Date.parse(hasTz ? trimmed : `${trimmed}Z`)
  return Number.isFinite(val) ? val : undefined
}

function xmlEscape(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&apos;',
    '"': '&quot;',
  }[ch]))
}

function xmlUnescape(value) {
  return String(value ?? '').replace(/&(amp|lt|gt|apos|quot);/g, (_, name) => ({
    amp: '&',
    lt: '<',
    gt: '>',
    apos: "'",
    quot: '"',
  }[name]))
}

function extractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i')
  const match = block.match(re)
  return match ? xmlUnescape(match[1].trim()) : undefined
}

function exportToCsv(document) {
  const headers = [
    'id',
    'kind',
    'name',
    'parentId',
    'start',
    'end',
    'progress',
    'constraintType',
    'constraintDate',
    'deadline',
    'baselineStart',
    'baselineEnd',
    'manuallyScheduled',
  ]
  const rows = [headers.join(',')]
  for (const task of document?.tasks ?? []) {
    rows.push(
      [
        task.id,
        task.kind,
        task.name,
        task.parentId ?? '',
        isoDate(task.start),
        isoDate(task.end),
        task.progress ?? 0,
        task.constraintType ?? '',
        isoDate(task.constraintDate),
        isoDate(task.deadline),
        isoDate(task.baselineStart),
        isoDate(task.baselineEnd),
        task.manuallyScheduled ? 'true' : '',
      ].map(csvEscape).join(','),
    )
  }
  return rows.join('\n')
}

function parseCsvTasks(csv, options = {}) {
  const lines = String(csv ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0)
  if (!lines.length) {
    return {
      schemaVersion: 1,
      project: { id: options.projectId ?? 'imported-csv', name: options.projectName ?? 'Imported Project' },
      tasks: [],
      dependencies: [],
    }
  }
  const header = parseCsvLine(lines[0]).map((h) => h.trim())
  const idx = (name) => header.indexOf(name)
  const get = (cols, name) => {
    const i = idx(name)
    return i >= 0 ? (cols[i] ?? '').trim() : ''
  }

  const tasks = []
  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r])
    const id = get(cols, 'id')
    if (!id) continue
    const rawKind = get(cols, 'kind')
    const kind = ['task', 'summary', 'milestone'].includes(rawKind) ? rawKind : 'task'
    const task = { id, kind, name: get(cols, 'name') || id }
    const parentId = get(cols, 'parentId')
    if (parentId) task.parentId = parentId
    const start = parseIsoEpoch(get(cols, 'start'))
    const end = parseIsoEpoch(get(cols, 'end'))
    if (start !== undefined) task.start = start
    if (end !== undefined) task.end = end
    const rawProg = get(cols, 'progress')
    if (rawProg !== '' && Number.isFinite(Number(rawProg))) task.progress = Math.max(0, Math.min(1, Number(rawProg)))
    const cType = get(cols, 'constraintType')
    if (cType) task.constraintType = cType
    const cDate = parseIsoEpoch(get(cols, 'constraintDate'))
    if (cDate !== undefined) task.constraintDate = cDate
    const deadline = parseIsoEpoch(get(cols, 'deadline'))
    if (deadline !== undefined) task.deadline = deadline
    const bStart = parseIsoEpoch(get(cols, 'baselineStart'))
    const bEnd = parseIsoEpoch(get(cols, 'baselineEnd'))
    if (bStart !== undefined) task.baselineStart = bStart
    if (bEnd !== undefined) task.baselineEnd = bEnd
    if (get(cols, 'manuallyScheduled') === 'true') task.manuallyScheduled = true
    tasks.push(task)
  }

  return {
    schemaVersion: 1,
    project: { id: options.projectId ?? 'imported-csv', name: options.projectName ?? 'Imported Project' },
    tasks,
    dependencies: [],
  }
}

function exportToMspXml(document) {
  const tasks = document?.tasks ?? []
  const deps = document?.dependencies ?? []
  const uidById = new Map()
  tasks.forEach((t, i) => uidById.set(t.id, i + 1))

  const depthOf = (task) => {
    let depth = 1
    let curr = task
    const seen = new Set()
    while (curr?.parentId && !seen.has(curr.id)) {
      seen.add(curr.id)
      const parent = tasks.find((item) => item.id === curr.parentId)
      if (!parent) break
      depth += 1
      curr = parent
    }
    return depth
  }

  const incomingByTask = new Map()
  for (const dep of deps) {
    if (!incomingByTask.has(dep.successorId)) incomingByTask.set(dep.successorId, [])
    incomingByTask.get(dep.successorId).push(dep)
  }

  const taskXml = tasks.map((task) => {
    const uid = uidById.get(task.id)
    const pct = Math.round((task.progress ?? 0) * 100)
    const lines = [
      '    <Task>',
      `      <UID>${uid}</UID>`,
      `      <ID>${uid}</ID>`,
      `      <Name>${xmlEscape(task.name)}</Name>`,
      `      <Notes>${xmlEscape(`zelyro-id:${task.id}`)}</Notes>`,
      `      <OutlineLevel>${depthOf(task)}</OutlineLevel>`,
      `      <Summary>${task.kind === 'summary' ? 1 : 0}</Summary>`,
      `      <Milestone>${task.kind === 'milestone' ? 1 : 0}</Milestone>`,
      `      <PercentComplete>${pct}</PercentComplete>`,
      `      <Manual>${task.manuallyScheduled ? 1 : 0}</Manual>`,
    ]
    if (Number.isFinite(task.start)) lines.push(`      <Start>${isoDateTime(task.start)}</Start>`)
    if (Number.isFinite(task.end)) lines.push(`      <Finish>${isoDateTime(task.end)}</Finish>`)
    if (task.constraintType && Object.hasOwn(INTEROP_CONSTRAINT_TO_MSP, task.constraintType)) {
      lines.push(`      <ConstraintType>${INTEROP_CONSTRAINT_TO_MSP[task.constraintType]}</ConstraintType>`)
    }
    if (Number.isFinite(task.constraintDate)) {
      lines.push(`      <ConstraintDate>${isoDateTime(task.constraintDate)}</ConstraintDate>`)
    }
    if (Number.isFinite(task.deadline)) {
      lines.push(`      <Deadline>${isoDateTime(task.deadline)}</Deadline>`)
    }
    if (Number.isFinite(task.baselineStart) || Number.isFinite(task.baselineEnd)) {
      lines.push('      <Baseline>')
      lines.push('        <Number>0</Number>')
      if (Number.isFinite(task.baselineStart)) lines.push(`        <Start>${isoDateTime(task.baselineStart)}</Start>`)
      if (Number.isFinite(task.baselineEnd)) lines.push(`        <Finish>${isoDateTime(task.baselineEnd)}</Finish>`)
      lines.push('      </Baseline>')
    }
    for (const dep of incomingByTask.get(task.id) || []) {
      const predUid = uidById.get(dep.predecessorId)
      if (!predUid) continue
      const linkType = INTEROP_DEP_TO_MSP[dep.type] ?? 1
      const lagTenthsMin = dep.lag
        ? dep.lagUnit === 'workingDays'
          ? Math.round(dep.lag * 8 * 60 * 10)
          : Math.round((dep.lag / INTEROP_DAY_MS) * 8 * 60 * 10)
        : 0
      lines.push('      <PredecessorLink>')
      lines.push(`        <PredecessorUID>${predUid}</PredecessorUID>`)
      lines.push(`        <Type>${linkType}</Type>`)
      lines.push(`        <LinkLag>${lagTenthsMin}</LinkLag>`)
      lines.push(`        <LagFormat>7</LagFormat>`)
      lines.push('      </PredecessorLink>')
    }
    lines.push('    </Task>')
    return lines.join('\n')
  })

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Project xmlns="http://schemas.microsoft.com/project">',
    `  <Name>${xmlEscape(document?.project?.name ?? document?.project?.id ?? 'Project')}</Name>`,
    '  <Tasks>',
    ...taskXml,
    '  </Tasks>',
    '</Project>',
  ].join('\n')
}

function parseMspXml(xml, options = {}) {
  const source = String(xml ?? '')
  const projectName = extractXmlTag(source, 'Name') ?? options.projectName ?? 'Imported MSP Project'
  const taskBlocks = source.match(/<Task(?:\s[^>]*)?>[\s\S]*?<\/Task>/gi) ?? []

  const tasks = []
  const uidToId = new Map()
  const parentStack = []
  const rawLinks = []

  for (const block of taskBlocks) {
    const uid = extractXmlTag(block, 'UID') ?? String(tasks.length + 1)
    if (uid === '0') continue // MS Project root project summary task
    const notes = extractXmlTag(block, 'Notes') ?? ''
    const idMatch = notes.match(/zelyro-id:([^\s]+)/)
    const id = idMatch ? idMatch[1] : `task-${uid}`
    const name = extractXmlTag(block, 'Name') ?? id
    const isSummary = extractXmlTag(block, 'Summary') === '1'
    const isMilestone = extractXmlTag(block, 'Milestone') === '1'
    const kind = isSummary ? 'summary' : isMilestone ? 'milestone' : 'task'
    const outlineLevel = Math.max(1, Number(extractXmlTag(block, 'OutlineLevel') ?? 1) || 1)

    while (parentStack.length >= outlineLevel) parentStack.pop()
    const parentId = parentStack.length ? parentStack[parentStack.length - 1] : undefined

    const task = { id, kind, name, ...(parentId ? { parentId } : {}) }
    const start = parseIsoEpoch(extractXmlTag(block, 'Start'))
    const end = parseIsoEpoch(extractXmlTag(block, 'Finish'))
    if (start !== undefined) task.start = start
    if (end !== undefined) task.end = kind === 'milestone' && start !== undefined ? start : end
    const pct = Number(extractXmlTag(block, 'PercentComplete'))
    if (Number.isFinite(pct)) task.progress = Math.max(0, Math.min(1, pct / 100))
    if (extractXmlTag(block, 'Manual') === '1') task.manuallyScheduled = true

    const cTypeCode = extractXmlTag(block, 'ConstraintType')
    if (cTypeCode !== undefined && Number.isInteger(Number(cTypeCode))) {
      const mapped = INTEROP_MSP_TO_CONSTRAINT[Number(cTypeCode)]
      if (mapped) task.constraintType = mapped
    }
    const cDate = parseIsoEpoch(extractXmlTag(block, 'ConstraintDate'))
    if (cDate !== undefined && task.constraintType && !['ASAP', 'ALAP'].includes(task.constraintType)) {
      task.constraintDate = cDate
    }
    const deadline = parseIsoEpoch(extractXmlTag(block, 'Deadline'))
    if (deadline !== undefined) task.deadline = deadline

    const baselineMatch = block.match(/<Baseline(?:\s[^>]*)?>[\s\S]*?<\/Baseline>/i)
    if (baselineMatch) {
      const bStart = parseIsoEpoch(extractXmlTag(baselineMatch[0], 'Start'))
      const bEnd = parseIsoEpoch(extractXmlTag(baselineMatch[0], 'Finish'))
      if (bStart !== undefined) task.baselineStart = bStart
      if (bEnd !== undefined) task.baselineEnd = kind === 'milestone' && bStart !== undefined ? bStart : bEnd
    }

    const linkBlocks = block.match(/<PredecessorLink(?:\s[^>]*)?>[\s\S]*?<\/PredecessorLink>/gi) ?? []
    for (const lb of linkBlocks) {
      const predUid = extractXmlTag(lb, 'PredecessorUID')
      const typeCode = Number(extractXmlTag(lb, 'Type') ?? 1)
      const lagTenths = Number(extractXmlTag(lb, 'LinkLag') ?? 0)
      if (predUid) {
        rawLinks.push({
          predUid,
          succId: id,
          type: INTEROP_MSP_TO_DEP[typeCode] ?? 'FS',
          lagTenths: Number.isFinite(lagTenths) ? lagTenths : 0,
        })
      }
    }

    uidToId.set(uid, id)
    tasks.push(task)
    if (kind === 'summary') parentStack.push(id)
  }

  const dependencies = []
  rawLinks.forEach((link, i) => {
    const predId = uidToId.get(link.predUid)
    if (!predId || predId === link.succId) return
    const dep = {
      id: `dep-${predId}-${link.succId}-${i + 1}`,
      predecessorId: predId,
      successorId: link.succId,
      type: link.type,
    }
    if (link.lagTenths !== 0) {
      dep.lagUnit = 'workingDays'
      dep.lag = Math.round(link.lagTenths / (8 * 60 * 10))
    }
    dependencies.push(dep)
  })

  return {
    schemaVersion: 1,
    project: { id: options.projectId ?? 'imported-msp', name: projectName },
    tasks,
    dependencies,
  }
}

function migrateDocument(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Cannot migrate non-object Gantt document')
  }
  if (raw.schemaVersion === 1) {
    return structuredClone(raw)
  }
  if (raw.schemaVersion === undefined) {
    return {
      ...structuredClone(raw),
      schemaVersion: 1,
      project: raw.project && typeof raw.project === 'object' ? structuredClone(raw.project) : { id: 'migrated' },
      tasks: Array.isArray(raw.tasks) ? structuredClone(raw.tasks) : [],
      dependencies: Array.isArray(raw.dependencies) ? structuredClone(raw.dependencies) : [],
    }
  }
  throw new Error(`Unsupported Gantt document schemaVersion: ${raw.schemaVersion}`)
}

export {
  exportToCsv,
  parseCsvTasks,
  exportToMspXml,
  parseMspXml,
  migrateDocument,
}
