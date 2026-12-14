<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'
import TableDialogSection from '~/components/playground/table/TableDialogSection.vue'
import TableEditingSection from '~/components/playground/table/TableEditingSection.vue'
import TableFilteringSection from '~/components/playground/table/TableFilteringSection.vue'
import TableGroupingSection from '~/components/playground/table/TableGroupingSection.vue'
import TableLayoutsLoadingSection from '~/components/playground/table/TableLayoutsLoadingSection.vue'
import TableSelectionSection from '~/components/playground/table/TableSelectionSection.vue'

type TableState = {
  bordered: boolean
  separator: 'horizontal' | 'vertical' | 'cell'
  paginated: boolean
  selectable: boolean
  grouped: boolean
  rowClickable: boolean
  showCopyBtn: boolean
  noHeader: boolean
}

type EmployeeRow = {
  id: number
  name: string
  department: string
  role: string
  salary: number
  joinedAt: string
  active: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'table')!

useHead({ title: meta.name })

const allRows: EmployeeRow[] = [
  {
    id: 1,
    name: 'Amina Lindqvist',
    department: 'Engineering',
    role: 'Staff Engineer',
    salary: 148000,
    joinedAt: '2021-04-12',
    active: true,
  },
  {
    id: 2,
    name: 'Jonas Novak',
    department: 'Engineering',
    role: 'Frontend Lead',
    salary: 132000,
    joinedAt: '2022-01-18',
    active: true,
  },
  {
    id: 3,
    name: 'Priya Sharma',
    department: 'Engineering',
    role: 'Systems Architect',
    salary: 156000,
    joinedAt: '2020-09-03',
    active: true,
  },
  {
    id: 4,
    name: 'Mateo Silva',
    department: 'Product',
    role: 'Product Manager',
    salary: 126000,
    joinedAt: '2022-06-21',
    active: true,
  },
  {
    id: 5,
    name: 'Clara Weber',
    department: 'Product',
    role: 'Analytics Lead',
    salary: 118000,
    joinedAt: '2023-02-14',
    active: true,
  },
  {
    id: 6,
    name: 'Henrik Solberg',
    department: 'Product',
    role: 'Technical PM',
    salary: 129000,
    joinedAt: '2021-11-08',
    active: false,
  },
  {
    id: 7,
    name: 'Sofia Rossi',
    department: 'Design',
    role: 'Design Systems Lead',
    salary: 124000,
    joinedAt: '2021-07-19',
    active: true,
  },
  {
    id: 8,
    name: 'Kenji Takahashi',
    department: 'Design',
    role: 'Product Designer',
    salary: 112000,
    joinedAt: '2023-05-02',
    active: true,
  },
  {
    id: 9,
    name: 'Elena Popescu',
    department: 'Design',
    role: 'UX Researcher',
    salary: 108000,
    joinedAt: '2022-10-10',
    active: false,
  },
  {
    id: 10,
    name: 'David Okafor',
    department: 'Operations',
    role: 'Platform Ops',
    salary: 115000,
    joinedAt: '2022-03-28',
    active: true,
  },
  {
    id: 11,
    name: 'Maja Kowalska',
    department: 'Operations',
    role: 'Release Manager',
    salary: 110000,
    joinedAt: '2023-08-15',
    active: true,
  },
  {
    id: 12,
    name: 'Lucas Bernard',
    department: 'Operations',
    role: 'QA Lead',
    salary: 106000,
    joinedAt: '2024-01-09',
    active: true,
  },
]

const columns: TableColumn<EmployeeRow>[] = [
  new TableColumn<EmployeeRow>({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '180px',
    searchable: true,
    alwaysVisible: true,
  }),
  new TableColumn<EmployeeRow>({
    field: 'department',
    label: 'Department',
    dataType: 'string',
    width: '140px',
    searchable: true,
  }),
  new TableColumn<EmployeeRow>({
    field: 'role',
    label: 'Role',
    dataType: 'string',
    width: '170px',
    searchable: true,
  }),
  new TableColumn<EmployeeRow>({
    field: 'salary',
    label: 'Salary',
    dataType: 'currency',
    width: '130px',
    aggregate: 'AVERAGE',
  }),
  new TableColumn<EmployeeRow>({
    field: 'joinedAt',
    label: 'Joined',
    dataType: 'date',
    width: '130px',
  }),
  new TableColumn<EmployeeRow>({
    field: 'active',
    label: 'Active',
    dataType: 'boolean',
    width: '100px',
  }),
]

const features: TableFeature[] = [
  'search',
  'queryBuilder',
  'queryBuilderDialog',
  'filterChips',
  'sorting',
  'grouping',
  'columnSelection',
  'autofit',
  'export',
]

const defaults: TableState = {
  bordered: false,
  separator: 'horizontal',
  paginated: false,
  selectable: false,
  grouped: false,
  rowClickable: true,
  showCopyBtn: false,
  noHeader: false,
}

const presets: PlaygroundPreset<TableState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      bordered: false,
      separator: 'horizontal',
      paginated: false,
      selectable: false,
      grouped: false,
      rowClickable: true,
      showCopyBtn: false,
      noHeader: false,
    },
  },
  {
    id: 'paginated',
    label: 'Paginated',
    props: {
      bordered: true,
      separator: 'cell',
      paginated: true,
      selectable: true,
      grouped: false,
    },
  },
  {
    id: 'grouped',
    label: 'Grouped',
    props: {
      bordered: true,
      separator: 'horizontal',
      paginated: false,
      selectable: false,
      grouped: true,
    },
  },
  {
    id: 'selectable',
    label: 'Multi-select',
    props: {
      bordered: false,
      separator: 'horizontal',
      paginated: true,
      selectable: true,
      showCopyBtn: true,
    },
  },
]

const controls: PlaygroundControl<TableState>[] = [
  {
    key: 'separator',
    type: 'select',
    options: [
      { label: 'Horizontal', value: 'horizontal' },
      { label: 'Vertical', value: 'vertical' },
      { label: 'Cell', value: 'cell' },
    ],
  },
  { key: 'bordered', type: 'boolean' },
  { key: 'paginated', type: 'boolean' },
  { key: 'selectable', type: 'boolean' },
  { key: 'grouped', type: 'boolean' },
  { key: 'rowClickable', type: 'boolean' },
  { key: 'showCopyBtn', type: 'boolean' },
  { key: 'noHeader', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  codeSnippet,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'Table',
  defaults,
  presets,
  controls,
})

type TableGroupLevel = {
  field: string
  by?: 'value'
  direction?: 'asc' | 'desc'
}

const selection = ref<Array<string | number>>([])
const groupBy = ref<TableGroupLevel[]>([])

watch(
  () => state.grouped,
  isGrouped => {
    groupBy.value = isGrouped
      ? [{ field: 'department', by: 'value', direction: 'asc' }]
      : []
  },
  { immediate: true },
)

const paginationConfig = computed(() => ({
  enabled: state.paginated,
  pageSize: state.paginated ? 5 : 25,
  options: [5, 10, 20],
}))

const selectionConfig = computed(() => ({
  enabled: state.selectable,
  emitKey: true,
  multi: true,
}))

const { handleLocalFetch } = useTableDataClient()

function loadTableData(payload: ITableFetchPayload) {
  const query = payload.tableData.search?.trim().toLowerCase()
  const matched = query
    ? allRows.filter(row =>
        [row.name, row.department, row.role].some(val =>
          val.toLowerCase().includes(query),
        ),
      )
    : allRows

  return handleLocalFetch(matched, payload)
}

const sectionLinks = [
  { id: 'filtering', title: 'Filtering & QueryBuilder' },
  { id: 'grouping', title: 'Grouping & aggregates' },
  { id: 'editing', title: 'Editing & row detail' },
  { id: 'selection', title: 'Selection & bulk actions' },
  { id: 'layouts-loading', title: 'Layouts, pinning & loading' },
  { id: 'dialog', title: 'Table in a dialog' },
]

function handleRowClick(payload: { row?: EmployeeRow }) {
  logEvent('click:row', payload.row?.name ?? 'row')
}
</script>

<template>
  <ComponentPlayground
    :meta
    :state
    :controls="controls as any"
    :presets="presets as any"
    :active-preset-id
    :is-isolated
    :code-snippet
    :synced-url
    :events
    :sections="sectionLinks"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof TableState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="table-stage">
      <div class="table-frame">
        <Table
          v-model:selection="selection"
          v-model:group-by="groupBy"
          data-testid="demo-table"
          :columns
          :load-data="{ fnc: loadTableData, immediate: true }"
          :modifiers="{ useUrl: false }"
          no-state
          :storage-key="null"
          :features
          :bordered="state.bordered"
          :separator="state.separator"
          :no-header="state.noHeader"
          :row-clickable="state.rowClickable"
          :show-copy-btn="state.showCopyBtn"
          :pagination-config
          :selection-config
          @click:row="handleRowClick"
        />
      </div>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        selection: {{ JSON.stringify(selection) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="filtering"
        title="Filtering & QueryBuilder"
        description="Pin a column filter to keep it here. Try a salary band or a start date, then show filter details to edit the conditions."
        defer-height="40rem"
      >
        <TableFilteringSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="grouping"
        title="Grouping & aggregates"
        description="Multi-level groupBy with date and band granularities, custom column groupings, sticky group rows, summary aggregates, and a totals footer."
        defer-height="40rem"
      >
        <TableGroupingSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="editing"
        title="Editing & row detail"
        description="Inline single-cell and transactional full-row editing with custom editors and error rollback, paired with async expandable #row-detail panels."
        defer-height="40rem"
      >
        <TableEditingSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="selection"
        title="Selection & bulk actions"
        description="Multi-row and single-row selection with conditional disabled rows, drag and Shift-click ranges over the checkboxes, header select-all, toolbar selection menu, and a live bulk action bar."
        defer-height="40rem"
      >
        <TableSelectionSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="layouts-loading"
        title="Layouts, pinning & loading"
        description="Column chooser, frozen columns and pinned row actions, in-memory saved layouts, responsive card view, infinite scroll fetch-more, loading, and empty states."
        defer-height="40rem"
      >
        <TableLayoutsLoadingSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="dialog"
        title="Table in a dialog"
        description="A table inside a form in a dialog: its column drawer opens in the dialog, Escape closes only the drawer, and Ctrl+Enter applies the columns without submitting the form."
        defer-height="7rem"
      >
        <TableDialogSection />
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.table-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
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

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
