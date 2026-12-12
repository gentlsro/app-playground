<script setup lang="ts">
import { tableSerializeFilters } from '#layers/ui/app/components/Table/functions/table-serialize-filters'
import { ComparatorEnum } from '$comparatorEnum'

type DirectoryRow = {
  id: number
  name: string
  department: string
  city: string
  role: string
  salary: number
  started: string
  active: boolean
}

const FIRST_NAMES = ['Amina', 'Jonas', 'Priya', 'Mateo', 'Clara', 'Henrik', 'Sofia', 'Kenji', 'Elena', 'David', 'Maja', 'Lucas']
const LAST_NAMES = ['Lindqvist', 'Novak', 'Sharma', 'Silva', 'Weber', 'Solberg', 'Rossi', 'Takahashi']
const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Operations', 'Finance']
const CITIES = ['Prague', 'Berlin', 'Lisbon', 'Stockholm', 'Tokyo', 'Zurich']
const ROLES: Record<string, string[]> = {
  Engineering: ['Staff Engineer', 'Frontend Lead', 'Systems Architect', 'Backend Engineer'],
  Product: ['Product Manager', 'Analytics Lead', 'Technical PM', 'Growth PM'],
  Design: ['Design Systems Lead', 'Product Designer', 'UX Researcher', 'Brand Designer'],
  Operations: ['Platform Ops', 'Release Manager', 'QA Lead', 'Site Reliability'],
  Finance: ['Controller', 'FP&A Lead', 'Payroll Specialist', 'Revenue Ops'],
}

const directoryRows: DirectoryRow[] = Array.from({ length: 48 }, (_, index) => {
  const department = DEPARTMENTS[index % DEPARTMENTS.length]!
  const roleList = ROLES[department]!
  const month = String((index % 12) + 1).padStart(2, '0')
  const day = String(((index * 3) % 26) + 2).padStart(2, '0')
  const year = 2021 + (index % 5)

  return {
    id: index + 1,
    name: `${FIRST_NAMES[index % FIRST_NAMES.length]} ${LAST_NAMES[Math.floor(index / 6) % LAST_NAMES.length]}`,
    department,
    city: CITIES[(index * 5) % CITIES.length]!,
    role: roleList[index % roleList.length]!,
    salary: 94000 + ((index * 7350) % 72000),
    started: `${year}-${month}-${day}`,
    active: index % 4 !== 0,
  }
})

// Simulate different API responses against the same directory and filter context.
const route = useRoute()
const rangeMode = computed(() => route.query.range ?? 'values')
const rangeModes = { values: 'Values', histogram: 'Histogram', bounds: 'Bounds', presets: 'Presets', manual: 'Manual' }

const salaryRange: TableColumn<DirectoryRow>['getRangeValues'] = ({ search, queryBuilder, columnFilters }) => {
  const rows = matchingRows(search, queryBuilder)
  const values = filterData(rows, columnFilters).map(row => row.salary)
  if (!values.length || (rangeMode.value !== 'bounds' && rangeMode.value !== 'histogram')) {
    return values
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  if (rangeMode.value === 'bounds' || min === max) {
    return { min, max }
  }

  const width = (max - min) / 16
  const histogram = Array.from({ length: 16 }, (_, index) => ({
    from: min + index * width,
    to: min + (index + 1) * width,
    count: 0,
  }))
  for (const value of values) {
    histogram[Math.min(15, Math.floor((value - min) / width))]!.count++
  }

  return { min, max, count: values.length, histogram }
}

const columns = computed<TableColumn<DirectoryRow>[]>(() => [
  new TableColumn<DirectoryRow>({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '185px',
    searchable: true,
    alwaysVisible: true,
  }),
  new TableColumn<DirectoryRow>({
    field: 'department',
    label: 'Department',
    dataType: 'string',
    width: '145px',
    searchable: true,
    comparator: ComparatorEnum.IN,
    getDistinctData: () => DEPARTMENTS.map(dep => ({ id: dep, label: dep })),
  }),
  new TableColumn<DirectoryRow>({
    field: 'city',
    label: 'City',
    dataType: 'string',
    width: '125px',
    searchable: true,
    comparator: ComparatorEnum.IN,
    getDistinctData: () => CITIES.map(city => ({ id: city, label: city })),
  }),
  new TableColumn<DirectoryRow>({
    field: 'role',
    label: 'Role',
    dataType: 'string',
    width: '175px',
    searchable: true,
  }),
  new TableColumn<DirectoryRow>({
    field: 'salary',
    label: 'Salary',
    dataType: 'currency',
    filterComponentProps: { currency: '$', currencyPosition: 'prepend' },
    quickFilterRanges: rangeMode.value === 'manual' || rangeMode.value === 'bounds'
      ? undefined
      : [
          { label: '≤ $110k', to: 110000 },
          { label: '$110k – $140k', from: 110000, to: 140000 },
          { label: '≥ $140k', from: 140000 },
        ],
    getRangeValues: rangeMode.value === 'manual' || rangeMode.value === 'presets' ? undefined : salaryRange,
    width: '130px',
  }),
  new TableColumn<DirectoryRow>({
    field: 'started',
    label: 'Started',
    dataType: 'date',
    quickFilterRanges: [2023, 2024, 2025].map(year => ({
      label: String(year),
      from: `${year}-01-01`,
      to: `${year}-12-31`,
    })),
    width: '125px',
  }),
  new TableColumn<DirectoryRow>({
    field: 'active',
    label: 'Active',
    dataType: 'boolean',
    width: '95px',
  }),
])

const showDetails = ref(false)
const features = computed<TableFeature[]>(() => [
  'search',
  'queryBuilderDialog',
  'quickFilters',
  'layouts',
  'sorting',
  ...showDetails.value ? ['queryBuilder', 'filterChips'] as const : [],
])

const quickFilters = ref<readonly string[]>(['department', 'city', 'salary', 'started', 'active'])
const search = ref('')
const presets = ['high-active', 'eng-design', 'recent-non-ops', 'all'] as const
type Preset = typeof presets[number]
const queryBuilder = ref<IQueryBuilderRow[]>(presetConditions('high-active'))
const matchedCount = ref(directoryRows.length)
const activePreset = computed(() => {
  const conditions = tableSerializeFilters(queryBuilder.value)

  return presets.find(preset => tableSerializeFilters(presetConditions(preset)) === conditions)
})

const { handleLocalFetch } = useTableDataClient()
const { handleFilter, filterData } = useFiltering()

function isQueryGroup(row: IQueryBuilderRow): row is IQueryBuilderGroup {
  return 'isGroup' in row && row.isGroup === true
}

function isConditionComplete(item: IQueryBuilderItem) {
  if (!item.field || !item.comparator) {
    return false
  }

  if (
    item.comparator === ComparatorEnum.IS_EMPTY
    || item.comparator === ComparatorEnum.NOT_IS_EMPTY
  ) {
    return true
  }

  if (Array.isArray(item.value)) {
    return item.value.length > 0
  }

  return !isNil(item.value) && item.value !== ''
}

function matchesQueryRow(row: DirectoryRow, node: IQueryBuilderRow): boolean {
  if (isQueryGroup(node)) {
    const validChildren = node.children.filter(child =>
      isQueryGroup(child) ? child.children.length > 0 : isConditionComplete(child),
    )

    if (!validChildren.length) {
      return true
    }

    const isOr = node.condition === 'OR' || node.condition === 'NOT_OR'
    const isNegated = node.condition === 'NOT_AND' || node.condition === 'NOT_OR'
    const matched = isOr
      ? validChildren.some(child => matchesQueryRow(row, child))
      : validChildren.every(child => matchesQueryRow(row, child))

    return isNegated ? !matched : matched
  }

  if (!isConditionComplete(node)) {
    return true
  }

  const fieldName = String(node.filterField || node.field)
  const rowValue = get(row, fieldName)

  return handleFilter(node.comparator, rowValue, node.value, node.dataType)
}

function matchesQueryBuilder(row: DirectoryRow, nodes: IQueryBuilderRow[]) {
  if (!nodes.length) {
    return true
  }

  return nodes.every(node => matchesQueryRow(row, node))
}

function matchingRows(search: string, qbNodes: IQueryBuilderRow[]) {
  const query = search?.trim().toLowerCase()

  return directoryRows.filter(row => {
    const matchesSearch = !query || [row.name, row.department, row.city, row.role]
      .some(value => value.toLowerCase().includes(query))

    return matchesSearch && matchesQueryBuilder(row, qbNodes)
  })
}

async function loadFilteredData(payload: ITableFetchPayload) {
  const { search, queryBuilder } = payload.tableData
  const narrowed = matchingRows(search, queryBuilder ?? [])
  const result = await handleLocalFetch(narrowed, payload)
  matchedCount.value = result.count ?? result.data.length

  return result
}

function applyQuickFilter(preset: Preset) {
  search.value = ''
  queryBuilder.value = presetConditions(preset)
}

function presetConditions(preset: Preset): IQueryBuilderRow[] {
  if (preset === 'all') {
    return [
      {
        id: 'filter-root-all',
        path: '0',
        isGroup: true,
        condition: 'AND',
        children: [],
      },
    ]
  }

  if (preset === 'high-active') {
    return [
      {
        id: 'filter-root-high',
        path: '0',
        isGroup: true,
        condition: 'AND',
        children: [
          {
            id: 'filter-high-active',
            path: '0.children.0',
            field: 'active',
            filterField: 'active',
            comparator: ComparatorEnum.IS,
            value: true,
            dataType: 'boolean',
          },
          {
            id: 'filter-high-salary',
            path: '0.children.1',
            field: 'salary',
            filterField: 'salary',
            comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
            value: 115000,
            dataType: 'currency',
          },
        ],
      },
    ]
  }

  if (preset === 'eng-design') {
    return [
      {
        id: 'filter-root-ed',
        path: '0',
        isGroup: true,
        condition: 'OR',
        children: [
          {
            id: 'filter-ed-eng',
            path: '0.children.0',
            field: 'department',
            filterField: 'department',
            comparator: ComparatorEnum.EQUAL,
            value: 'Engineering',
            dataType: 'string',
          },
          {
            id: 'filter-ed-des',
            path: '0.children.1',
            field: 'department',
            filterField: 'department',
            comparator: ComparatorEnum.EQUAL,
            value: 'Design',
            dataType: 'string',
          },
        ],
      },
    ]
  }

  return [
    {
      id: 'filter-root-recent',
      path: '0',
      isGroup: true,
      condition: 'AND',
      children: [
        {
          id: 'filter-recent-date',
          path: '0.children.0',
          field: 'started',
          filterField: 'started',
          comparator: ComparatorEnum.GREATER_THAN_OR_EQUAL,
          value: '2024-01-01',
          dataType: 'date',
        },
        {
          id: 'filter-recent-not-ops',
          path: '0.children.1',
          field: 'department',
          filterField: 'department',
          comparator: ComparatorEnum.NOT_EQUAL,
          value: 'Operations',
          dataType: 'string',
        },
      ],
    },
  ]
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Active & Salary ≥ 115k"
          :outlined="activePreset !== 'high-active'"
          @click="applyQuickFilter('high-active')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Engineering OR Design"
          :outlined="activePreset !== 'eng-design'"
          @click="applyQuickFilter('eng-design')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Joined ≥ 2024 & Not Ops"
          :outlined="activePreset !== 'recent-non-ops'"
          @click="applyQuickFilter('recent-non-ops')"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Clear presets"
          :outlined="activePreset !== 'all'"
          @click="applyQuickFilter('all')"
        />
        <Btn
          size="xs"
          no-uppercase
          :aria-pressed="showDetails"
          :label="showDetails ? 'Hide filter details' : 'Show filter details'"
          @click="showDetails = !showDetails"
        />
      </div>

      <span class="section-meta">
        Showing {{ matchedCount }} of {{ directoryRows.length }} rows
      </span>
    </div>

    <nav
      class="flex flex-wrap items-center gap-3 text-xs text-subtle"
      aria-label="Salary range data"
    >
      Salary range
      <NuxtLink
        v-for="(label, mode) in rangeModes"
        :key="mode"
        :to="{ path: route.path, query: { ...route.query, range: mode }, hash: '#filtering' }"
        :aria-current="mode === rangeMode ? 'page' : undefined"
        :class="{ 'font-semibold underline underline-offset-4': mode === rangeMode }"
        class="hover:underline"
      >
        {{ label }}
      </NuxtLink>
    </nav>

    <div class="table-frame">
      <Table
        v-model:quick-filters="quickFilters"
        v-model:search="search"
        v-model:query-builder="queryBuilder"
        :columns
        :features
        :load-data="{ fnc: loadFilteredData, immediate: true }"
        :modifiers="{ useUrl: false }"
        :query-builder-props="{ allowNegation: true }"
        :pagination-config="{ enabled: true, pageSize: 12, options: [12, 24, 48] }"
        storage-key="playground.directory"
        bordered
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.section-stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.section-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.section-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.section-meta {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.table-frame {
  display: flex;
  height: 28rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}
</style>
