<script setup lang="ts">
type OrderEvent = {
  id: number
  region: string
  orderDate: string
  orderMonth: string
  recordedAt: string
  orders: number
  revenue: number
}

// Deterministic SSR-safe static ISO dates & UTC instants (never `new Date()`).
const orderEvents: OrderEvent[] = [
  {
    id: 1,
    region: 'EMEA',
    orderDate: '2025-01-15',
    orderMonth: '2025-01',
    recordedAt: '2025-01-15T09:15:00Z',
    orders: 14,
    revenue: 18400,
  },
  {
    id: 2,
    region: 'EMEA',
    orderDate: '2025-01-15',
    orderMonth: '2025-01',
    recordedAt: '2025-01-15T21:45:00Z',
    orders: 9,
    revenue: 12100,
  },
  {
    id: 3,
    region: 'EMEA',
    orderDate: '2025-01-16',
    orderMonth: '2025-01',
    recordedAt: '2025-01-16T11:30:00Z',
    orders: 17,
    revenue: 22900,
  },
  {
    id: 4,
    region: 'AMER',
    orderDate: '2025-01-15',
    orderMonth: '2025-01',
    recordedAt: '2025-01-15T14:20:00Z',
    orders: 21,
    revenue: 29500,
  },
  {
    id: 5,
    region: 'AMER',
    orderDate: '2025-01-16',
    orderMonth: '2025-01',
    recordedAt: '2025-01-16T22:10:00Z',
    orders: 11,
    revenue: 16200,
  },
  {
    id: 6,
    region: 'APAC',
    orderDate: '2025-01-15',
    orderMonth: '2025-01',
    recordedAt: '2025-01-15T06:00:00Z',
    orders: 13,
    revenue: 17800,
  },
  {
    id: 7,
    region: 'APAC',
    orderDate: '2025-01-16',
    orderMonth: '2025-01',
    recordedAt: '2025-01-16T18:30:00Z',
    orders: 16,
    revenue: 21400,
  },
  {
    id: 8,
    region: 'EMEA',
    orderDate: '2025-02-04',
    orderMonth: '2025-02',
    recordedAt: '2025-02-04T08:45:00Z',
    orders: 19,
    revenue: 26300,
  },
  {
    id: 9,
    region: 'AMER',
    orderDate: '2025-02-04',
    orderMonth: '2025-02',
    recordedAt: '2025-02-04T19:00:00Z',
    orders: 24,
    revenue: 33700,
  },
  {
    id: 10,
    region: 'APAC',
    orderDate: '2025-02-05',
    orderMonth: '2025-02',
    recordedAt: '2025-02-05T03:20:00Z',
    orders: 12,
    revenue: 15900,
  },
  {
    id: 11,
    region: 'EMEA',
    orderDate: '2025-03-11',
    orderMonth: '2025-03',
    recordedAt: '2025-03-11T10:00:00Z',
    orders: 22,
    revenue: 31200,
  },
  {
    id: 12,
    region: 'AMER',
    orderDate: '2025-03-11',
    orderMonth: '2025-03',
    recordedAt: '2025-03-11T23:15:00Z',
    orders: 15,
    revenue: 20800,
  },
]

type DateGroupingMode = 'plain-date' | 'utc-instant' | 'year-month'

const mode = ref<DateGroupingMode>('plain-date')
const displayTimeZone = useDisplayTimeZone()
// The server's zone in the server HTML and while hydrating it, then the browser's, so both render the same text first
const activeTimeZone = computed(() => displayTimeZone.value ?? new Intl.DateTimeFormat().resolvedOptions().timeZone)

function buildDateItems(): PivotItem<OrderEvent>[] {
  const isPlainDate = mode.value === 'plain-date'
  const isInstant = mode.value === 'utc-instant'
  const isMonth = mode.value === 'year-month'

  return [
    new PivotItem<OrderEvent>({
      field: 'orderDate',
      label: 'Calendar Day',
      dataType: 'date',
      width: '150px',
      usage: {
        ...(isPlainDate && { row: { index: 0 } }),
        filter: [],
      },
    }),
    new PivotItem<OrderEvent>({
      field: 'recordedAt',
      label: 'Instant Day',
      dataType: 'datetime',
      width: '150px',
      usage: {
        ...(isInstant && { row: { index: 0 } }),
      },
    }),
    new PivotItem<OrderEvent>({
      field: 'orderMonth',
      label: 'Month',
      dataType: 'yearMonth',
      width: '140px',
      usage: {
        ...(isMonth && { row: { index: 0 } }),
      },
    }),
    new PivotItem<OrderEvent>({
      field: 'region',
      label: 'Region',
      dataType: 'string',
      width: '120px',
      usage: {
        column: { index: 0 },
      },
    }),
    new PivotItem<OrderEvent>({
      field: 'revenue',
      label: 'Revenue',
      dataType: 'currency',
      width: '125px',
      usage: {
        value: [{ id: 'date-revenue', index: 0, summaryType: SummaryEnum.SUM }],
      },
    }),
    new PivotItem<OrderEvent>({
      field: 'orders',
      label: 'Orders',
      dataType: 'number',
      width: '100px',
      usage: {
        value: [{ id: 'date-orders', index: 1, summaryType: SummaryEnum.SUM }],
      },
    }),
  ]
}

const pivotItems = ref<PivotItem<OrderEvent>[]>(buildDateItems())

watch(mode, () => {
  pivotItems.value = buildDateItems()
})

const modeHint = computed(() => {
  if (mode.value === 'plain-date') {
    return 'Wall-clock ISO dates (YYYY-MM-DD) keep the same calendar day across every time zone.'
  }

  if (mode.value === 'utc-instant') {
    return 'Serialized UTC instants (...Z) group into day buckets using the active display time zone.'
  }

  return 'Year-month keys (YYYY-MM) roll orders into monthly buckets.'
})
</script>

<template>
  <div class="section-stack">
    <div class="section-toolbar">
      <div class="section-controls">
        <Btn
          size="xs"
          no-uppercase
          label="Calendar Date (YYYY-MM-DD)"
          :outlined="mode !== 'plain-date'"
          @click="mode = 'plain-date'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="UTC Instants (ISO datetime)"
          :outlined="mode !== 'utc-instant'"
          @click="mode = 'utc-instant'"
        />
        <Btn
          size="xs"
          no-uppercase
          label="Year-Month (YYYY-MM)"
          :outlined="mode !== 'year-month'"
          @click="mode = 'year-month'"
        />
      </div>

      <span class="tz-badge">
        Time zone: {{ activeTimeZone }}
      </span>
    </div>

    <div class="pivot-frame">
      <Pivot
        v-model:items="pivotItems"
        :data="orderEvents"
        title="Orders by Date"
        :collapse-config="{ expandedLevelOnInit: 1 }"
      />
    </div>

    <div class="section-readout">
      {{ modeHint }}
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

.tz-badge {
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.1875rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.pivot-frame {
  display: flex;
  height: 24rem;
  width: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.section-readout {
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
