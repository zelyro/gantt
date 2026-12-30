export type FilterFieldType = 'text' | 'number' | 'date' | 'boolean' | 'enum'

export type FilterCombinator = 'and' | 'or'

export type TextFilterOperator =
  | 'contains'
  | 'notContains'
  | 'equals'
  | 'notEquals'
  | 'startsWith'
  | 'endsWith'
  | 'isEmpty'
  | 'isNotEmpty'

export type NumberFilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'isEmpty'
  | 'isNotEmpty'

export type DateFilterOperator =
  | 'on'
  | 'before'
  | 'after'
  | 'between'
  | 'isEmpty'
  | 'isNotEmpty'

export type BooleanFilterOperator = 'isTrue' | 'isFalse' | 'isEmpty' | 'isNotEmpty'

export type EnumFilterOperator = 'equals' | 'notEquals' | 'in' | 'notIn' | 'isEmpty' | 'isNotEmpty'

export type FilterOperator =
  | TextFilterOperator
  | NumberFilterOperator
  | DateFilterOperator
  | BooleanFilterOperator
  | EnumFilterOperator

export interface FilterOperatorMeta {
  value: FilterOperator
  label: string
  needsValue: boolean
  needsSecondValue?: boolean
}

export interface FilterCondition {
  id?: string
  field: string
  type?: FilterFieldType
  operator: FilterOperator
  value?: unknown
  valueTo?: unknown
  caseSensitive?: boolean
}

export interface FilterGroup {
  id?: string
  combinator: FilterCombinator
  not?: boolean
  rules: FilterNode[]
}

export type FilterNode = FilterCondition | FilterGroup

export interface FilterValidationError {
  path: string
  code: string
  message: string
}

export interface FilterTreeOptions<T> {
  getId?: (item: T) => string
  getParentId?: (item: T) => string | undefined | null
  getField?: (item: T, field: string) => unknown
  keepParents?: boolean
  stripOrphanParentId?: boolean
}

export type FilterClassMap = Record<string, string>

export const FILTER_FIELD_TYPES: FilterFieldType[]
export const FILTER_OPERATORS_BY_TYPE: Record<FilterFieldType, FilterOperatorMeta[]>
export const FILTER_CLASSES: Readonly<FilterClassMap>

export function createFilterClasses(overrides?: Partial<FilterClassMap>): FilterClassMap
export function getOperatorsForType(type?: FilterFieldType): FilterOperatorMeta[]
export function operatorNeedsValue(operator: string): boolean
export function operatorNeedsSecondValue(operator: string): boolean
export function isFilterGroup(node: unknown): node is FilterGroup
export function validateFilterNode(node: unknown, path?: string): FilterValidationError[]
export function hasActiveFilter(node: FilterNode | null | undefined): boolean
export function evaluateFilter<T>(
  item: T,
  ast: FilterNode | null | undefined,
  getField?: (item: T, field: string) => unknown,
): boolean
export function filterCollection<T>(
  items: T[],
  ast: FilterNode | null | undefined,
  getField?: (item: T, field: string) => unknown,
): T[]
export function filterTree<T>(
  items: T[],
  ast: FilterNode | null | undefined,
  options?: FilterTreeOptions<T>,
): T[]
export function formatFilterSummary(ast: FilterNode | null | undefined, fieldLabels?: Record<string, string>): string
export function serializeFilter(ast: FilterNode | null | undefined): string
export function deserializeFilter(raw: string): FilterNode | null
export function createTanStackFilterFn(
  defaultType?: FilterFieldType,
  options?: { getValue?: (row: unknown, columnId: string) => unknown },
): (row: { original?: unknown; getValue: (id: string) => unknown }, columnId: string, filterValue: unknown) => boolean
