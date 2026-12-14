<script setup lang="ts">
type InvoiceRow = {
  id: number
  code: string
  customer: string
  amount: number
  status: 'pending' | 'approved' | 'archived'
  locked: boolean
  note: string
}

type InvoiceLine = {
  id: string
  item: string
  quantity: number
}

function createInitialInvoices(): InvoiceRow[] {
  return [
    { id: 101, code: 'INV-2025-101', customer: 'Nordic Cloud AB', amount: 18400, status: 'pending', locked: false, note: 'Quarterly cloud hosting, paid by transfer' },
    { id: 102, code: 'INV-2025-102', customer: 'Alpen Robotics GmbH', amount: 24900, status: 'pending', locked: false, note: 'Robot arm service visit and spare parts' },
    { id: 103, code: 'INV-2025-103', customer: 'Tagus Logistics Lda', amount: 9750, status: 'approved', locked: false, note: 'Freight Lisbon to Rotterdam, two pallets' },
    { id: 104, code: 'INV-2025-104', customer: 'Vltava Systems s.r.o.', amount: 31200, status: 'approved', locked: true, note: 'Annual support, locked after audit' },
    { id: 105, code: 'INV-2025-105', customer: 'Kanto Sensors Co.', amount: 14600, status: 'pending', locked: false, note: 'Sensor batch for the Osaka line' },
    { id: 106, code: 'INV-2025-106', customer: 'Baltic Maritime AS', amount: 22100, status: 'archived', locked: false, note: 'Archived: duplicate of a cancelled order' },
    { id: 107, code: 'INV-2025-107', customer: 'Helvetia Bio AG', amount: 42500, status: 'pending', locked: false, note: 'Lab equipment lease, second instalment' },
    { id: 108, code: 'INV-2025-108', customer: 'Solis Energy S.A.', amount: 16300, status: 'approved', locked: true, note: 'Solar panel maintenance, locked after audit' },
    { id: 109, code: 'INV-2025-109', customer: 'Danube Retail Kft.', amount: 11850, status: 'pending', locked: false, note: 'Retail displays for the spring campaign' },
    { id: 110, code: 'INV-2025-110', customer: 'Fjord Analytics AS', amount: 28900, status: 'pending', locked: false, note: 'Analytics workshop and reporting setup' },
  ]
}

const rows = ref<InvoiceRow[]>(createInitialInvoices())

// Each invoice's lines show in its row detail, in a table with its own selection
const LINE_ITEMS = ['Licence', 'Service', 'Shipping']
const lineSelection = ref<Record<number, string[] | undefined>>({})

function getInvoiceLines(invoice: InvoiceRow): InvoiceLine[] {
  return LINE_ITEMS.map((item, index) => ({ id: `${invoice.id}-${index + 1}`, item, quantity: index + 1 }))
}

const lineColumns: TableColumn<InvoiceLine>[] = [
  new TableColumn<InvoiceLine>({ field: 'item', label: 'Line', dataType: 'string', width: '160px' }),
  new TableColumn<InvoiceLine>({ field: 'quantity', label: 'Quantity', dataType: 'number', width: '100px' }),
]
const selection = ref<Array<string | number>>([101, 102])
const multiSelect = ref(true)
const lastBulkAction = ref('Drag over the checkboxes or Shift-click to select a range (locked rows stay disabled)')

const columns: TableColumn<InvoiceRow>[] = [
  new TableColumn<InvoiceRow>({
    field: 'code',
    label: 'Invoice',
    dataType: 'string',
    width: '140px',
    alwaysVisible: true,
    frozen: true,
  }),
  new TableColumn<InvoiceRow>({
    field: 'customer',
    label: 'Customer',
    dataType: 'string',
    width: '210px',
  }),
  new TableColumn<InvoiceRow>({
    field: 'amount',
    label: 'Amount',
    dataType: 'currency',
    width: '130px',
  }),
  new TableColumn<InvoiceRow>({
    field: 'status',
    label: 'Status',
    dataType: 'string',
    width: '125px',
  }),
  new TableColumn<InvoiceRow>({
    field: 'locked',
    label: 'Locked',
    dataType: 'boolean',
    width: '95px',
  }),
  new TableColumn<InvoiceRow>({
    field: 'note',
    label: 'Note',
    dataType: 'string',
    width: '640px',
    minWidth: 640,
  }),
]

const selectionConfig = computed(() => ({
  enabled: true,
  emitKey: true,
  multi: multiSelect.value,
  disabled: (row: InvoiceRow) => row.locked,
  onSelectAll: (selected: Array<string | number>) => {
    lastBulkAction.value = selected.length
      ? `Header select-all selected ${selected.length} unlocked rows`
      : 'Header select-all cleared selection'
  },
}))

const selectedIds = computed(() => {
  return Array.isArray(selection.value)
    ? selection.value.map(Number)
    : (isNil(selection.value) ? [] : [Number(selection.value)])
})

const selectedRows = computed(() => {
  const idSet = new Set(selectedIds.value)

  return rows.value.filter(row => idSet.has(row.id))
})

const selectedTotal = computed(() => {
  return selectedRows.value.reduce((sum, row) => sum + row.amount, 0)
})

function applyBulkStatus(status: InvoiceRow['status']) {
  if (!selectedIds.value.length) {
    return
  }

  const idSet = new Set(selectedIds.value)
  rows.value = rows.value.map(row => (idSet.has(row.id) ? { ...row, status } : row))
  lastBulkAction.value = `Marked ${idSet.size} invoice(s) as ${status}`
}

function selectPendingRows() {
  const pendingIds = rows.value
    .filter(row => row.status === 'pending' && !row.locked)
    .map(row => row.id)

  selection.value = multiSelect.value ? pendingIds : pendingIds.slice(0, 1)
  lastBulkAction.value = `Selected ${selection.value.length} pending unlocked row(s)`
}

function clearSelection() {
  selection.value = []
  lastBulkAction.value = 'Cleared selection'
}

function resetInvoices() {
  rows.value = createInitialInvoices()
  selection.value = [101, 102]
  lastBulkAction.value = 'Reset invoice dataset'
}

function getStatusColor(status: string) {
  if (status === 'approved') {
    return 'positive'
  }

  if (status === 'archived') {
    return 'secondary'
  }

  return 'warning'
}

function getRowClass(row: IItem) {
  return row.status === 'archived' ? 'opacity-65' : ''
}
</script>

<template>
  <div class="section-stack">
    <div
      class="bulk-bar"
      :class="{ 'bulk-bar--active': selectedRows.length > 0 }"
    >
      <div class="bulk-summary">
        <Badge
          :label="`${selectedRows.length} selected`"
          :color="selectedRows.length ? 'primary' : 'secondary'"
          size="xs"
        />
        <span class="bulk-amount">
          Total: ${{ selectedTotal.toLocaleString('en-US') }}
        </span>
      </div>

      <div class="bulk-actions">
        <Btn
          size="xs"
          no-uppercase
          icon="i-lucide:check-circle-2"
          label="Approve selected"
          :disabled="selectedRows.length === 0"
          @click="applyBulkStatus('approved')"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          icon="i-lucide:archive"
          label="Archive selected"
          :disabled="selectedRows.length === 0"
          @click="applyBulkStatus('archived')"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          label="Select pending"
          @click="selectPendingRows"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          label="Clear"
          :disabled="selectedRows.length === 0"
          @click="clearSelection"
        />
        <Btn
          size="xs"
          no-uppercase
          outlined
          icon="i-lucide:rotate-ccw"
          label="Reset"
          @click="resetInvoices"
        />
      </div>

      <Toggle
        v-model="multiSelect"
        label="Multi-select"
        size="sm"
      />
    </div>

    <div class="table-frame">
      <Table
        v-model:selection="selection"
        :rows
        :columns
        :features="['sorting']"
        :selection-config
        :row-class="getRowClass"
        :modifiers="{ useUrl: false }"
        no-state
        :storage-key="null"
        bordered
      >
        <template #selection-menu="{ target }">
          <Menu
            :target
            :reference-target="target"
            placement="bottom-start"
            :offset="4"
          >
            <Btn
              size="xs"
              align="left"
              no-uppercase
              label="Approve selected"
              :disabled="selectedRows.length === 0"
              @click="applyBulkStatus('approved')"
            />
            <Btn
              size="xs"
              align="left"
              no-uppercase
              label="Archive selected"
              :disabled="selectedRows.length === 0"
              @click="applyBulkStatus('archived')"
            />
            <Btn
              size="xs"
              align="left"
              no-uppercase
              label="Clear selection"
              :disabled="selectedRows.length === 0"
              @click="clearSelection"
            />
          </Menu>
        </template>

        <template #row-detail="{ row }">
          <div class="lines-frame">
            <Table
              v-model:selection="lineSelection[row.id]"
              :rows="getInvoiceLines(row)"
              :columns="lineColumns"
              :features="[]"
              :split-rows="[]"
              :selection-config="{ enabled: true, emitKey: true, multi: true }"
              :modifiers="{ useUrl: false }"
              no-state
              :storage-key="null"
            />
          </div>
        </template>

        <template #status="{ value }">
          <Badge
            :label="String(value)"
            :color="getStatusColor(String(value))"
            size="xs"
          />
        </template>
      </Table>
    </div>

    <div class="section-readout">
      <span>selected keys: {{ JSON.stringify(selectedIds) }}</span>
      <span>action: {{ lastBulkAction }}</span>
      <span>line keys: {{ JSON.stringify(Object.values(lineSelection).flat().filter(Boolean)) }}</span>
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

.bulk-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.625rem 0.875rem;
}

.bulk-bar--active {
  border-color: var(--color-primary);
}

.bulk-summary {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.bulk-amount {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
}

.bulk-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.table-frame {
  display: flex;
  height: 24rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.lines-frame {
  display: flex;
  height: 12rem;
  flex-direction: column;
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
