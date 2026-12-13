<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'
import PivotConfigurationSection from '~/components/playground/pivot/PivotConfigurationSection.vue'
import PivotDatesTimezoneSection from '~/components/playground/pivot/PivotDatesTimezoneSection.vue'
import PivotExportEventsSection from '~/components/playground/pivot/PivotExportEventsSection.vue'
import PivotFiltersSortingSection from '~/components/playground/pivot/PivotFiltersSortingSection.vue'

type PivotState = {
  title: string
  valuesOnRows: boolean
  useEmptyRow: boolean
  rowClickable: boolean
  cellClickable: boolean
  loading: boolean
  expandedLevelOnInit: number
}

type SaleRow = {
  id: number
  region: string
  category: string
  quarter: string
  revenue: number
  units: number
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'pivot')!

useHead({ title: meta.name })

const salesData: SaleRow[] = [
  { id: 1, region: 'EMEA', category: 'Cloud', quarter: 'Q1', revenue: 48000, units: 16 },
  { id: 2, region: 'EMEA', category: 'Cloud', quarter: 'Q2', revenue: 54000, units: 18 },
  { id: 3, region: 'EMEA', category: 'Support', quarter: 'Q1', revenue: 21000, units: 14 },
  { id: 4, region: 'EMEA', category: 'Support', quarter: 'Q2', revenue: 24500, units: 16 },
  { id: 5, region: 'AMER', category: 'Cloud', quarter: 'Q1', revenue: 62000, units: 22 },
  { id: 6, region: 'AMER', category: 'Cloud', quarter: 'Q2', revenue: 71000, units: 25 },
  { id: 7, region: 'AMER', category: 'Support', quarter: 'Q1', revenue: 29000, units: 19 },
  { id: 8, region: 'AMER', category: 'Support', quarter: 'Q2', revenue: 31500, units: 21 },
  { id: 9, region: 'APAC', category: 'Cloud', quarter: 'Q1', revenue: 36000, units: 12 },
  { id: 10, region: 'APAC', category: 'Cloud', quarter: 'Q2', revenue: 43000, units: 15 },
  { id: 11, region: 'APAC', category: 'Support', quarter: 'Q1', revenue: 15500, units: 10 },
  { id: 12, region: 'APAC', category: 'Support', quarter: 'Q2', revenue: 18000, units: 12 },
]

function createInitialPivotItems(): PivotItem<SaleRow>[] {
  return [
    new PivotItem<SaleRow>({
      field: 'region',
      label: 'Region',
      dataType: 'string',
      width: '140px',
      usage: { row: { index: 0 } },
    }),
    new PivotItem<SaleRow>({
      field: 'category',
      label: 'Category',
      dataType: 'string',
      width: '140px',
      usage: { row: { index: 1 } },
    }),
    new PivotItem<SaleRow>({
      field: 'quarter',
      label: 'Quarter',
      dataType: 'string',
      width: '120px',
      usage: { column: { index: 0 } },
    }),
    new PivotItem<SaleRow>({
      field: 'revenue',
      label: 'Revenue',
      dataType: 'currency',
      width: '130px',
      usage: {
        value: [{ id: 'val-revenue', index: 0, summaryType: SummaryEnum.SUM }],
      },
    }),
    new PivotItem<SaleRow>({
      field: 'units',
      label: 'Units',
      dataType: 'number',
      width: '110px',
      usage: {
        value: [{ id: 'val-units', index: 1, summaryType: SummaryEnum.SUM }],
      },
    }),
  ]
}

const defaults: PivotState = {
  title: 'Quarterly Revenue',
  valuesOnRows: false,
  useEmptyRow: false,
  rowClickable: true,
  cellClickable: true,
  loading: false,
  expandedLevelOnInit: 1,
}

const presets: PlaygroundPreset<PivotState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      title: 'Quarterly Revenue',
      valuesOnRows: false,
      useEmptyRow: false,
      expandedLevelOnInit: 1,
      loading: false,
    },
  },
  {
    id: 'values-on-rows',
    label: 'Values on rows',
    props: {
      title: 'Measures on Rows',
      valuesOnRows: true,
      useEmptyRow: false,
      expandedLevelOnInit: 1,
      loading: false,
    },
  },
  {
    id: 'spaced',
    label: 'Spaced rows',
    props: {
      title: 'Spaced Groups',
      valuesOnRows: false,
      useEmptyRow: true,
      expandedLevelOnInit: 1,
      loading: false,
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      title: 'Quarterly Revenue',
      loading: true,
    },
  },
]

const controls: PlaygroundControl<PivotState>[] = [
  { key: 'title', type: 'text', placeholder: 'Pivot title' },
  { key: 'valuesOnRows', type: 'boolean' },
  { key: 'useEmptyRow', type: 'boolean' },
  { key: 'rowClickable', type: 'boolean' },
  { key: 'cellClickable', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'expandedLevelOnInit', type: 'number', min: 0, step: 1 },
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
  tag: 'Pivot',
  defaults,
  presets,
  controls,
})

const pivotItems = ref<PivotItem<SaleRow>[]>(createInitialPivotItems())
const pivotConfig = ref<IPivotProps<SaleRow>['config']>({
  valuesOnRows: state.valuesOnRows,
  useEmptyRow: state.useEmptyRow,
})
const lastInteraction = ref('none')

watch(
  () => [state.valuesOnRows, state.useEmptyRow] as const,
  ([valuesOnRows, useEmptyRow]) => {
    pivotConfig.value = {
      ...pivotConfig.value,
      valuesOnRows,
      useEmptyRow,
    }
  },
)

const sectionLinks = [
  { id: 'configuration', title: 'Configuration & aggregators' },
  { id: 'filters-sorting', title: 'Filters, ordering & formatting' },
  { id: 'dates-timezone', title: 'Date grouping & time zone' },
  { id: 'export-and-events', title: 'Export & click inspection' },
]

function handleRowClick(payload: { row?: { label?: string, groupPath?: string[] } }) {
  const label = payload.row?.groupPath?.join(' › ') || payload.row?.label || 'row'
  lastInteraction.value = `row: ${label}`
  logEvent('click:row', label)
}

function handleCellClick(payload: {
  row?: { label?: string, groupPath?: string[] }
  cell?: { aggregated?: number, hasValue?: boolean }
}) {
  const rowLabel = payload.row?.groupPath?.join(' › ') || payload.row?.label || 'row'
  const val = payload.cell?.hasValue ? String(payload.cell.aggregated ?? '-') : '-'
  const summary = `${rowLabel} = ${val}`
  lastInteraction.value = `cell: ${summary}`
  logEvent('click:cell', summary)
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
    @update-prop="setProp($event.key as keyof PivotState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="pivot-stage">
      <div class="pivot-frame">
        <Pivot
          v-model:items="pivotItems"
          v-model:config="pivotConfig"
          data-testid="demo-pivot"
          :data="salesData"
          :title="state.title"
          :collapse-config="{ expandedLevelOnInit: state.expandedLevelOnInit }"
          :row-clickable="state.rowClickable"
          :cell-clickable="state.cellClickable"
          :loading="state.loading"
          @click:row="handleRowClick"
          @click:cell="handleCellClick"
        />
      </div>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        lastClick: {{ lastInteraction }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="configuration"
        title="Configuration & aggregators"
        description="Switch row, column, and measure layouts, change SummaryEnum aggregators (SUM, AVERAGE, MEDIAN, COUNT), add derived summaryFormat measures, or open the built-in drag-and-drop configuration menu."
        defer-height="36rem"
      >
        <PivotConfigurationSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="filters-sorting"
        title="Filters, ordering & formatting"
        description="Active row, column, and filter-only field conditions with distinct value pickers, numeric vs locale key ordering, and custom PivotItem value formatting."
        defer-height="36rem"
      >
        <PivotFiltersSortingSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="dates-timezone"
        title="Date grouping & time zone"
        description="SSR-safe static ISO dates grouped as wall-clock calendar days, UTC instants in the active display time zone, or year-month buckets."
        defer-height="36rem"
      >
        <PivotDatesTimezoneSection />
      </PlaygroundSection>

      <PlaygroundSection
        id="export-and-events"
        title="Export & click inspection"
        description="Built-in XLSX, CSV, and JSON export (current collapsed view or raw source rows), live exposed-store view snapshot, and detailed @click:row / @click:cell payload inspection."
        defer-height="36rem"
      >
        <PivotExportEventsSection />
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.pivot-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.pivot-frame {
  display: flex;
  height: 26rem;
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
