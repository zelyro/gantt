const FILTER_FIELD_TYPES = ['text', 'number', 'date', 'boolean', 'enum']

const FILTER_OPERATORS_BY_TYPE = {
  text: [
    { value: 'contains', label: 'Contains', needsValue: true },
    { value: 'notContains', label: 'Does not contain', needsValue: true },
    { value: 'equals', label: 'Equals', needsValue: true },
    { value: 'notEquals', label: 'Does not equal', needsValue: true },
    { value: 'startsWith', label: 'Starts with', needsValue: true },
    { value: 'endsWith', label: 'Ends with', needsValue: true },
    { value: 'isEmpty', label: 'Is empty', needsValue: false },
    { value: 'isNotEmpty', label: 'Is not empty', needsValue: false },
  ],
  number: [
    { value: 'eq', label: '=', needsValue: true },
    { value: 'neq', label: '!=', needsValue: true },
    { value: 'gt', label: '>', needsValue: true },
    { value: 'gte', label: '>=', needsValue: true },
    { value: 'lt', label: '<', needsValue: true },
    { value: 'lte', label: '<=', needsValue: true },
    { value: 'between', label: 'Between', needsValue: true, needsSecondValue: true },
    { value: 'isEmpty', label: 'Is empty', needsValue: false },
    { value: 'isNotEmpty', label: 'Is not empty', needsValue: false },
  ],
  date: [
    { value: 'on', label: 'On', needsValue: true },
    { value: 'before', label: 'Before', needsValue: true },
    { value: 'after', label: 'After', needsValue: true },
    { value: 'between', label: 'Between', needsValue: true, needsSecondValue: true },
    { value: 'isEmpty', label: 'Is empty', needsValue: false },
    { value: 'isNotEmpty', label: 'Is not empty', needsValue: false },
  ],
  boolean: [
    { value: 'isTrue', label: 'Is true', needsValue: false },
    { value: 'isFalse', label: 'Is false', needsValue: false },
    { value: 'isEmpty', label: 'Is empty', needsValue: false },
    { value: 'isNotEmpty', label: 'Is not empty', needsValue: false },
  ],
  enum: [
    { value: 'equals', label: 'Equals', needsValue: true },
    { value: 'notEquals', label: 'Does not equal', needsValue: true },
    { value: 'in', label: 'In list', needsValue: true },
    { value: 'notIn', label: 'Not in list', needsValue: true },
    { value: 'isEmpty', label: 'Is empty', needsValue: false },
    { value: 'isNotEmpty', label: 'Is not empty', needsValue: false },
  ],
}

const FILTER_NO_VALUE_OPS = new Set(['isEmpty', 'isNotEmpty', 'isTrue', 'isFalse'])
const FILTER_TWO_VALUE_OPS = new Set(['between'])

const FILTER_CLASSES = Object.freeze({
  root: 'zf-root',
  trigger: 'zf-trigger',
  triggerActive: 'zf-trigger--active',
  popover: 'zf-popover',
  popoverOpen: 'zf-popover--open',
  group: 'zf-group',
  combinator: 'zf-combinator',
  rule: 'zf-rule',
  field: 'zf-field',
  operator: 'zf-operator',
  value: 'zf-value',
  valueTo: 'zf-value-to',
  caseToggle: 'zf-case-toggle',
  addRule: 'zf-add-rule',
  removeRule: 'zf-remove-rule',
  actions: 'zf-actions',
  applyBtn: 'zf-apply',
  clearBtn: 'zf-clear',
  chip: 'zf-chip',
  chipActive: 'zf-chip--active',
  chipText: 'zf-chip-text',
  chipClear: 'zf-chip-clear',
})

function createFilterClasses(overrides = {}) {
  return { ...FILTER_CLASSES, ...overrides }
}

function getOperatorsForType(type = 'text') {
  return (FILTER_OPERATORS_BY_TYPE[type] ?? FILTER_OPERATORS_BY_TYPE.text).map((op) => ({ ...op }))
}

function operatorNeedsValue(operator) {
  return !FILTER_NO_VALUE_OPS.has(operator)
}

function operatorNeedsSecondValue(operator) {
  return FILTER_TWO_VALUE_OPS.has(operator)
}

function isFilterGroup(node) {
  return Boolean(node && typeof node === 'object' && Array.isArray(node.rules) && (node.combinator === 'and' || node.combinator === 'or'))
}

function isValueEmpty(value) {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'number') return Number.isNaN(value)
  return false
}

function toDayEpoch(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    const d = new Date(value)
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  }
  const str = String(value).trim()
  if (!str) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const t = Date.parse(`${str}T00:00:00Z`)
    return Number.isFinite(t) ? t : null
  }
  const t = Date.parse(str)
  if (!Number.isFinite(t)) return null
  const d = new Date(t)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

function toList(value, caseSensitive = false) {
  const arr = Array.isArray(value)
    ? value
    : String(value ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return arr.map((item) => {
    const s = String(item)
    return caseSensitive ? s : s.toLowerCase()
  })
}

function validateFilterNode(node, path = 'root') {
  const errors = []
  if (!node || typeof node !== 'object') {
    errors.push({ path, code: 'filter.invalid', message: 'Filter node must be an object' })
    return errors
  }
  if (Array.isArray(node.rules)) {
    if (node.combinator !== 'and' && node.combinator !== 'or') {
      errors.push({ path, code: 'filter.combinator', message: 'combinator must be "and" or "or"' })
    }
    node.rules.forEach((child, i) => {
      errors.push(...validateFilterNode(child, `${path}.rules[${i}]`))
    })
    return errors
  }
  if (typeof node.field !== 'string' || !node.field.trim()) {
    errors.push({ path, code: 'filter.field', message: 'Condition field must be a non-empty string' })
  }
  const type = node.type ?? 'text'
  if (!FILTER_FIELD_TYPES.includes(type)) {
    errors.push({ path, code: 'filter.type', message: `Unsupported field type: ${type}` })
  } else {
    const allowed = FILTER_OPERATORS_BY_TYPE[type].map((op) => op.value)
    if (!allowed.includes(node.operator)) {
      errors.push({ path, code: 'filter.operator', message: `Operator "${node.operator}" is not valid for type "${type}"` })
    }
  }
  return errors
}

function isConditionActive(cond) {
  if (!cond || typeof cond !== 'object' || Array.isArray(cond.rules)) return false
  if (!cond.field || !cond.operator) return false
  if (!operatorNeedsValue(cond.operator)) return true
  if (operatorNeedsSecondValue(cond.operator)) {
    return !isValueEmpty(cond.value) || !isValueEmpty(cond.valueTo)
  }
  return !isValueEmpty(cond.value)
}

function hasActiveFilter(node) {
  if (!node) return false
  if (isFilterGroup(node)) return node.rules.some((child) => hasActiveFilter(child))
  return isConditionActive(node)
}

function evaluateCondition(rawValue, cond) {
  if (!isConditionActive(cond)) return true
  const type = cond.type ?? 'text'
  const op = cond.operator

  if (op === 'isEmpty') return isValueEmpty(rawValue)
  if (op === 'isNotEmpty') return !isValueEmpty(rawValue)

  if (type === 'boolean') {
    const boolVal = rawValue === true || rawValue === 'true' || rawValue === 1
    if (op === 'isTrue') return !isValueEmpty(rawValue) && boolVal
    if (op === 'isFalse') return !isValueEmpty(rawValue) && !boolVal
    return true
  }

  if (type === 'number') {
    if (isValueEmpty(rawValue)) return false
    const num = Number(rawValue)
    if (!Number.isFinite(num)) return false
    const a = isValueEmpty(cond.value) ? null : Number(cond.value)
    const b = isValueEmpty(cond.valueTo) ? null : Number(cond.valueTo)
    if (op === 'eq') return a !== null && num === a
    if (op === 'neq') return a !== null && num !== a
    if (op === 'gt') return a !== null && num > a
    if (op === 'gte') return a !== null && num >= a
    if (op === 'lt') return a !== null && num < a
    if (op === 'lte') return a !== null && num <= a
    if (op === 'between') {
      if (a !== null && b !== null) return num >= Math.min(a, b) && num <= Math.max(a, b)
      if (a !== null) return num >= a
      if (b !== null) return num <= b
      return true
    }
    return true
  }

  if (type === 'date') {
    const day = toDayEpoch(rawValue)
    if (day === null) return false
    const a = toDayEpoch(cond.value)
    const b = toDayEpoch(cond.valueTo)
    if (op === 'on') return a !== null && day === a
    if (op === 'before') return a !== null && day < a
    if (op === 'after') return a !== null && day > a
    if (op === 'between') {
      if (a !== null && b !== null) return day >= Math.min(a, b) && day <= Math.max(a, b)
      if (a !== null) return day >= a
      if (b !== null) return day <= b
      return true
    }
    return true
  }

  if (type === 'enum') {
    const str = rawValue === undefined || rawValue === null ? '' : String(rawValue)
    const hay = cond.caseSensitive ? str : str.toLowerCase()
    const target = cond.caseSensitive ? String(cond.value ?? '') : String(cond.value ?? '').toLowerCase()
    if (op === 'equals') return hay === target
    if (op === 'notEquals') return hay !== target
    if (op === 'in') return toList(cond.value, cond.caseSensitive).includes(hay)
    if (op === 'notIn') return !toList(cond.value, cond.caseSensitive).includes(hay)
    return true
  }

  // Default: text
  const rawStr = rawValue === undefined || rawValue === null ? '' : String(rawValue)
  const hay = cond.caseSensitive ? rawStr : rawStr.toLowerCase()
  const needle = cond.caseSensitive ? String(cond.value ?? '').trim() : String(cond.value ?? '').trim().toLowerCase()
  switch (op) {
    case 'contains': return hay.includes(needle)
    case 'notContains': return !hay.includes(needle)
    case 'equals': return hay === needle
    case 'notEquals': return hay !== needle
    case 'startsWith': return hay.startsWith(needle)
    case 'endsWith': return hay.endsWith(needle)
    default: return true
  }
}

function defaultGetField(item, field) {
  return item && typeof item === 'object' ? item[field] : undefined
}

function evaluateFilter(item, ast, getField = defaultGetField) {
  if (!ast) return true
  if (isFilterGroup(ast)) {
    const activeRules = ast.rules.filter((rule) => hasActiveFilter(rule))
    if (!activeRules.length) return true
    const matched = ast.combinator === 'or'
      ? activeRules.some((rule) => evaluateFilter(item, rule, getField))
      : activeRules.every((rule) => evaluateFilter(item, rule, getField))
    return ast.not ? !matched : matched
  }
  return evaluateCondition(getField(item, ast.field), ast)
}

function filterCollection(items, ast, getField = defaultGetField) {
  if (!Array.isArray(items)) return []
  if (!hasActiveFilter(ast)) return items.slice()
  return items.filter((item) => evaluateFilter(item, ast, getField))
}

function filterTree(items, ast, options = {}) {
  if (!Array.isArray(items)) return []
  if (!hasActiveFilter(ast)) return items.slice()
  const getId = options.getId ?? ((item) => item.id)
  const getParentId = options.getParentId ?? ((item) => item.parentId)
  const getField = options.getField ?? defaultGetField
  const keepParents = options.keepParents !== false

  const matched = items.filter((item) => evaluateFilter(item, ast, getField))
  if (!keepParents) {
    const matchedIds = new Set(matched.map((item) => getId(item)))
    if (options.stripOrphanParentId === false) return matched
    return matched.map((item) => {
      const pid = getParentId(item)
      if (pid && !matchedIds.has(pid)) {
        const clone = { ...item }
        delete clone.parentId
        return clone
      }
      return item
    })
  }

  const byId = new Map(items.map((item) => [getId(item), item]))
  const keepIds = new Set()
  for (const item of matched) {
    let curr = item
    while (curr && !keepIds.has(getId(curr))) {
      keepIds.add(getId(curr))
      const pid = getParentId(curr)
      curr = pid ? byId.get(pid) : null
    }
  }
  return items.filter((item) => keepIds.has(getId(item)))
}

function formatFilterSummary(ast, fieldLabels = {}) {
  if (!hasActiveFilter(ast)) return ''
  if (isFilterGroup(ast)) {
    const parts = ast.rules
      .map((rule) => formatFilterSummary(rule, fieldLabels))
      .filter(Boolean)
    if (!parts.length) return ''
    const joined = parts.join(` ${ast.combinator.toUpperCase()} `)
    return ast.not ? `NOT (${joined})` : parts.length > 1 ? `(${joined})` : joined
  }
  const field = fieldLabels[ast.field] ?? ast.field
  const defs = FILTER_OPERATORS_BY_TYPE[ast.type ?? 'text'] ?? FILTER_OPERATORS_BY_TYPE.text
  const opLabel = defs.find((d) => d.value === ast.operator)?.label ?? ast.operator
  if (!operatorNeedsValue(ast.operator)) return `${field} ${opLabel.toLowerCase()}`
  if (operatorNeedsSecondValue(ast.operator)) {
    return `${field} ${opLabel.toLowerCase()} ${ast.value ?? '…'}–${ast.valueTo ?? '…'}`
  }
  return `${field} ${opLabel.toLowerCase()} "${String(ast.value ?? '').trim()}"`
}

function serializeFilter(ast) {
  return JSON.stringify(ast ?? null)
}

function deserializeFilter(raw) {
  if (!raw || typeof raw !== 'string') return null
  const parsed = JSON.parse(raw)
  if (parsed === null) return null
  const errors = validateFilterNode(parsed)
  if (errors.length) {
    const err = new Error(errors[0].message)
    err.diagnostics = errors
    throw err
  }
  return parsed
}

function createTanStackFilterFn(defaultType = 'text', options = {}) {
  const getValue = options.getValue
  return (row, columnId, filterValue) => {
    if (!filterValue) return true
    const rawValue = typeof getValue === 'function' ? getValue(row, columnId) : row.getValue(columnId)
    if (isFilterGroup(filterValue)) {
      return evaluateFilter(row.original ?? row, filterValue, (_, f) =>
        f === columnId ? rawValue : row.getValue(f),
      )
    }
    const cond = typeof filterValue === 'object' && filterValue.operator
      ? { field: columnId, type: filterValue.type ?? defaultType, ...filterValue }
      : { field: columnId, type: defaultType, operator: defaultType === 'number' ? 'eq' : 'contains', value: filterValue }
    return evaluateCondition(rawValue, cond)
  }
}

export {
  FILTER_FIELD_TYPES,
  FILTER_OPERATORS_BY_TYPE,
  FILTER_CLASSES,
  createFilterClasses,
  getOperatorsForType,
  operatorNeedsValue,
  operatorNeedsSecondValue,
  isFilterGroup,
  validateFilterNode,
  hasActiveFilter,
  evaluateFilter,
  filterCollection,
  filterTree,
  formatFilterSummary,
  serializeFilter,
  deserializeFilter,
  createTanStackFilterFn,
}
