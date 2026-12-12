<script setup lang="ts">
import { NumberInput, Selector, TextInput } from '#components'
import type { TableExpose } from '#layers/ui/app/components/Table/functions/table-get-exposed'
import type { ITableRowDetailConfig } from '#layers/ui/app/components/Table/types/table-row-detail.type'
import type { ITableRowEdit } from '#layers/ui/app/components/Table/types/table-row-edit.type'

type EditableEmployee = {
  id: number
  name: string
  department: string
  role: string
  salary: number
  active: boolean
  restricted?: boolean
}

type EmployeeDetailPayload = {
  office: string
  manager: string
  projects: Array<{ code: string, name: string, allocation: number }>
  loadedCount: number
}

const DEPARTMENT_OPTIONS = [
  { id: 'Engineering', label: 'Engineering' },
  { id: 'Product', label: 'Product' },
  { id: 'Design', label: 'Design' },
  { id: 'Operations', label: 'Operations' },
]

function createInitialRows(): EditableEmployee[] {
  return [
    {
      id: 1,
      name: 'Amina Lindqvist',
      department: 'Engineering',
      role: 'Staff Engineer',
      salary: 148000,
      active: true,
    },
    {
      id: 2,
      name: 'Jonas Novak',
      department: 'Engineering',
      role: 'Frontend Lead',
      salary: 132000,
      active: true,
    },
    {
      id: 3,
      name: 'Mateo Silva',
      department: 'Product',
      role: 'Product Manager',
      salary: 126000,
      active: true,
    },
    {
      id: 4,
      name: 'Sofia Rossi',
      department: 'Design',
      role: 'Design Systems Lead',
      salary: 124000,
      active: true,
    },
    {
      id: 5,
      name: 'Henrik Solberg',
      department: 'Product',
      role: 'Technical PM',
      salary: 129000,
      active: false,
      restricted: true,
    },
    {
      id: 6,
      name: 'David Okafor',
      department: 'Operations',
      role: 'Platform Ops',
      salary: 115000,
      active: true,
    },
    {
      id: 7,
      name: 'Clara Weber',
      department: 'Product',
      role: 'Analytics Lead',
      salary: 118000,
      active: true,
    },
    {
      id: 8,
      name: 'Kenji Takahashi',
      department: 'Design',
      role: 'Product Designer',
      salary: 112000,
      active: true,
    },
  ]
}

const rows = ref<EditableEmployee[]>(createInitialRows())
const editMode = ref<'row' | 'cell'>('row')
const simulateError = ref(false)
const multiDetail = ref(true)
const expandedKeys = ref<Array<string | number>>([1])
const tableRef = useTemplateRef<TableExpose>('tableRef')
const saving = computed(() => {
  const store = tableRef.value?.store()

  return store?.isSavingRow.value || store?.hasPendingSaves.value
})
const editing = computed(() => saving.value || tableRef.value?.store().isEditingCell.value)

const saveCount = ref(0)
const cancelCount = ref(0)
const lastEvent = ref('In Cell mode, double-click or press F2 to edit. Click another cell or press Enter to save. Esc cancels.')

const detailAttempts = new Map<number, number>()

async function saveCell(row: EditableEmployee) {
  await new Promise(resolve => setTimeout(resolve, 150))
  if (simulateError.value) {
    throw new Error('Simulated validation error: server rejected cell save')
  }

  return row
}

function recordCellSave(row: IItem, column: TableColumn) {
  saveCount.value += 1
  lastEvent.value = `Saved ${column.field} on #${row.id} (${row.name})`
}

const columns = computed<TableColumn<EditableEmployee>[]>(() => [
  new TableColumn<EditableEmployee>({
    field: 'id',
    label: 'ID',
    dataType: 'number',
    width: '68px',
    noEdit: true,
  }),
  new TableColumn<EditableEmployee>({
    field: 'name',
    label: 'Name',
    dataType: 'string',
    width: '185px',
    alwaysVisible: true,
    editComponent: {
      component: markRaw(TextInput),
      props: { size: 'sm' },
      onSave: saveCell,
      onSaved: recordCellSave,
    },
  }),
  new TableColumn<EditableEmployee>({
    field: 'department',
    label: 'Department',
    dataType: 'string',
    width: '155px',
    editComponent: {
      component: markRaw(Selector),
      props: {
        options: DEPARTMENT_OPTIONS,
        optionKey: 'id',
        optionLabel: 'label',
        emitKey: true,
        noSearch: true,
        size: 'sm',
      },
      onSave: saveCell,
      onSaved: recordCellSave,
    },
  }),
  new TableColumn<EditableEmployee>({
    field: 'role',
    label: 'Role',
    dataType: 'string',
    width: '175px',
    editComponent: {
      component: markRaw(TextInput),
      props: { size: 'sm' },
      onSave: saveCell,
      onSaved: recordCellSave,
    },
  }),
  new TableColumn<EditableEmployee>({
    field: 'salary',
    label: 'Salary',
    dataType: 'currency',
    width: '135px',
    editComponent: {
      component: markRaw(NumberInput),
      props: { size: 'sm', step: 1000 },
      onSave: saveCell,
      onSaved: recordCellSave,
    },
  }),
  new TableColumn<EditableEmployee>({
    field: 'active',
    label: 'Active',
    dataType: 'boolean',
    width: '95px',
    editComponent: {
      onSave: saveCell,
      onSaved: recordCellSave,
    },
  }),
])

const editableConfig = computed(() => ({
  mode: editMode.value,
}))

const rowEdit: ITableRowEdit = {
  onSave: async ({ row }) => {
    await new Promise(resolve => setTimeout(resolve, 250))

    if (simulateError.value) {
      throw new Error('Simulated validation error: server rejected row save')
    }

    const employee = row as EditableEmployee
    const updated: EditableEmployee = {
      ...employee,
      name: String(employee.name ?? '').trim() || 'Unnamed',
    }

    return updated
  },
  onSaved: row => {
    saveCount.value += 1
    lastEvent.value = `Saved row #${row.id} (${row.name})`
  },
  onCancel: row => {
    cancelCount.value += 1
    lastEvent.value = `Cancelled edit on row #${String(row.id)}`
  },
}

const OFFICES = ['Stockholm Hub', 'Prague HQ', 'Lisbon Studio', 'Berlin Lab']
const MANAGERS = ['Ingrid Holm', 'Lukas Dvorak', 'Hannah Brooks', 'Kenzo Sato']

const rowDetailConfig = computed<ITableRowDetailConfig>(() => ({
  multi: multiDetail.value,
  expandable: rawRow => !(rawRow as EditableEmployee).restricted,
  load: (rawRow, { signal }) => {
    const row = rawRow as EditableEmployee
    const attempt = (detailAttempts.get(row.id) ?? 0) + 1
    detailAttempts.set(row.id, attempt)

    return new Promise<EmployeeDetailPayload>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (row.id === 4 && attempt === 1) {
          reject(new Error('Detail service timed out on first load — click Retry'))

          return
        }

        resolve({
          office: OFFICES[row.id % OFFICES.length]!,
          manager: MANAGERS[row.id % MANAGERS.length]!,
          projects: [
            { code: `PRJ-${100 + row.id}`, name: `${row.department} Core Initiative`, allocation: 60 },
            { code: `PRJ-${200 + row.id}`, name: 'Platform Reliability Q3', allocation: 40 },
          ],
          loadedCount: attempt,
        })
      }, 220)

      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })
  },
}))

function handleResetData() {
  if (tableRef.value?.cancelEdit() === false) {
    return
  }
  const store = tableRef.value?.store()
  store?.failedCellSaves.value.forEach(store.discardCellDraft)
  rows.value = createInitialRows()
  saveCount.value = 0
  cancelCount.value = 0
  detailAttempts.clear()
  expandedKeys.value = [1]
  lastEvent.value = 'Reset rows to initial dataset'
}
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Full-row edit mode"
          :outlined="editMode !== 'row'"
          :disabled="editing"
          @click="editMode = 'row'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Single-cell edit mode"
          :outlined="editMode !== 'cell'"
          :disabled="editing"
          @click="editMode = 'cell'"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          label="Expand all details"
          @click="tableRef?.expandAllRows()"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          label="Collapse all"
          @click="tableRef?.collapseAllRows()"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          icon="i-lucide:rotate-ccw"
          label="Reset rows"
          :disabled="saving"
          @click="handleResetData"
        />
      </div>

      <div class="section-toggles">
        <Toggle
          v-model="simulateError"
          label="Simulate save error"
          size="sm"
        />
        <Toggle
          v-model="multiDetail"
          label="Multi-expand details"
          size="sm"
        />
      </div>
    </div>

    <div class="table-frame">
      <Table
        ref="tableRef"
        v-model:rows="rows"
        v-model:expanded-keys="expandedKeys"
        :columns
        :editable="editableConfig"
        :row-edit
        :row-detail-config
        :modifiers="{ useUrl: false }"
        no-state
        :storage-key="null"
        bordered
      >
        <template #row-detail="{ row, data, reload, close }">
          <div class="detail-card">
            <div class="detail-header">
              <div>
                <div class="detail-title">
                  {{ row.name }} — {{ row.role }}
                </div>
                <div class="detail-sub">
                  Office: {{ (data as EmployeeDetailPayload).office }} ·
                  Manager: {{ (data as EmployeeDetailPayload).manager }} ·
                  Loads: {{ (data as EmployeeDetailPayload).loadedCount }}
                </div>
              </div>
              <div class="detail-actions">
                <Btn
                  size="xs"
                  outlined
                  no-uppercase
                  icon="i-lucide:refresh-cw"
                  label="Reload"
                  @click="reload()"
                />
                <Btn
                  size="xs"
                  outlined
                  no-uppercase
                  label="Close"
                  @click="close()"
                />
              </div>
            </div>

            <div class="detail-projects">
              <div
                v-for="project in (data as EmployeeDetailPayload).projects"
                :key="project.code"
                class="detail-project-pill"
              >
                <span class="detail-project-code">{{ project.code }}</span>
                <span>{{ project.name }}</span>
                <span class="detail-project-alloc">{{ project.allocation }}%</span>
              </div>
            </div>
          </div>
        </template>
      </Table>
    </div>

    <div class="section-readout">
      <span>saved: {{ saveCount }}</span>
      <span>cancelled: {{ cancelCount }}</span>
      <span>expanded: {{ JSON.stringify(expandedKeys) }}</span>
      <span>last: {{ lastEvent }}</span>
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
  gap: 0.75rem;
}

.section-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.section-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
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

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.5rem 0.25rem;
}

.detail-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.detail-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.detail-sub {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.detail-actions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.detail-projects {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.detail-project-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  color: var(--color-ink);
}

.detail-project-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 600;
  color: var(--color-primary-ink);
}

.detail-project-alloc {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--color-subtle);
}

.section-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
