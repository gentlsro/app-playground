<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ListState = {
  dense: boolean
  searchable: boolean
  highlight: boolean
  grouped: boolean
  multi: boolean
  useCheckbox: boolean
  loading: boolean
}

type DemoRow = {
  id: string
  name: string
  group: string
}

type ProduceItem = {
  id: string
  label: string
  kind: 'Fruit' | 'Vegetable' | 'Legume'
  origin: string
}

type PipelineStage = {
  id: string
  label: string
  owner: string
}

type DirectoryMember = {
  id: string
  name: string
  email: string
  team: string
  status: 'online' | 'away' | 'offline'
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'list')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'selection-and-groups', title: 'Grouped multi-select & disabled items' },
  { id: 'drag-and-drop', title: 'Drag-and-drop reordering' },
  { id: 'large-drag-and-drop', title: 'Large scrollable list with drag-and-drop (60 items)' },
  { id: 'custom-rows-and-search', title: 'Custom rows, external search & states' },
  { id: 'remote-loading', title: 'Remote loading & failed loads' },
  { id: 'adding-and-empty-value', title: 'Adding without selection & emptyValue' },
]

const demoItems: DemoRow[] = [
  { id: '1', name: 'Btn', group: 'Actions' },
  { id: '2', name: 'ButtonGroup', group: 'Actions' },
  { id: '3', name: 'CrudBtns', group: 'Actions' },
  { id: '4', name: 'TextInput', group: 'Inputs' },
  { id: '5', name: 'NumberInput', group: 'Inputs' },
  { id: '6', name: 'Selector', group: 'Inputs' },
  { id: '7', name: 'Table', group: 'Data' },
  { id: '8', name: 'Pivot', group: 'Data' },
]

const selection = ref<string | string[] | undefined>('1')

const defaults: ListState = {
  dense: false,
  searchable: true,
  highlight: true,
  grouped: false,
  multi: false,
  useCheckbox: false,
  loading: false,
}

const presets: PlaygroundPreset<ListState>[] = [
  { id: 'default', label: 'Default', props: { dense: false, searchable: true, grouped: false, multi: false, useCheckbox: false, loading: false } },
  { id: 'grouped', label: 'Grouped', props: { dense: true, searchable: true, grouped: true, multi: false, useCheckbox: false, loading: false } },
  { id: 'multi', label: 'Multi-select', props: { dense: false, searchable: true, grouped: false, multi: true, useCheckbox: true, loading: false } },
  { id: 'loading', label: 'Loading', props: { dense: false, searchable: false, grouped: false, loading: true } },
]

const controls: PlaygroundControl<ListState>[] = [
  { key: 'dense', type: 'boolean' },
  { key: 'searchable', type: 'boolean' },
  { key: 'highlight', type: 'boolean' },
  { key: 'grouped', type: 'boolean' },
  { key: 'multi', type: 'boolean' },
  { key: 'useCheckbox', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'List',
  defaults,
  presets,
  controls,
})

const codeSnippet = computed(() => [
  '<List',
  '  :items="demoItems"',
  '  item-key="id"',
  '  item-label="name"',
  `  :search-config="{ enabled: ${state.searchable}, highlight: ${state.highlight} }"`,
  `  :selection-config="{ enabled: true, emitKey: true, multi: ${state.multi}, useCheckbox: ${state.useCheckbox} }"`,
  state.grouped && '  :group-by="groupBy"',
  state.dense && '  dense',
  state.loading && '  loading',
  '/>',
].filter(Boolean).join('\n'))

const groupBy = computed(() =>
  state.grouped
    ? [new GroupItem<DemoRow>({ field: 'group', name: 'group' })]
    : undefined,
)

watch(() => state.multi, isMulti => {
  if (isMulti && !Array.isArray(selection.value)) {
    selection.value = selection.value ? [selection.value] : ['1', '4']
  } else if (!isMulti && Array.isArray(selection.value)) {
    selection.value = selection.value[0]
  }
})

function handleSelect(val: string | string[] | undefined) {
  selection.value = val
  logEvent('update:selection', val)
}

// Section 1: Selection, groups & disabled items
const produceItems: ProduceItem[] = [
  { id: 'apple', label: 'Apple', kind: 'Fruit', origin: 'Bohemia' },
  { id: 'apricot', label: 'Apricot', kind: 'Fruit', origin: 'Moravia' },
  { id: 'cherry', label: 'Cherry', kind: 'Fruit', origin: 'Local orchard' },
  { id: 'pear', label: 'Pear', kind: 'Fruit', origin: 'Bohemia' },
  { id: 'carrot', label: 'Carrot', kind: 'Vegetable', origin: 'Farm #3' },
  { id: 'cucumber', label: 'Courgette', kind: 'Vegetable', origin: 'Greenhouse' },
  { id: 'beetroot', label: 'Beetroot', kind: 'Vegetable', origin: 'Farm #3' },
  { id: 'lentil', label: 'Lentil (out of stock)', kind: 'Legume', origin: 'Warehouse' },
  { id: 'chickpea', label: 'Chickpea (out of stock)', kind: 'Legume', origin: 'Warehouse' },
]

const produceGroupBy = [new GroupItem<ProduceItem>({ field: 'kind', name: 'kind' })]
const produceSelection = ref<string[]>(['apple', 'carrot'])

function isLegumeDisabled(listItem: IListItem): boolean {
  return (listItem.ref as ProduceItem | undefined)?.kind === 'Legume'
}

function getProduceGroupCount(kind: unknown): number {
  return produceItems.filter(item => item.kind === kind).length
}

const selectedProduceLabels = computed(() =>
  produceSelection.value
    .map(id => produceItems.find(item => item.id === id))
    .filter((item): item is ProduceItem => Boolean(item)),
)

function removeProduceSelection(id: string) {
  produceSelection.value = produceSelection.value.filter(entry => entry !== id)
}

// Section 2: Drag-and-drop reordering
function createInitialStages(): PipelineStage[] {
  return [
    { id: 'lint', label: '1. Static analysis & lint', owner: 'CI Bot' },
    { id: 'typecheck', label: '2. TypeScript verification', owner: 'Core' },
    { id: 'unit', label: '3. Vitest unit suite', owner: 'Core' },
    { id: 'build', label: '4. Nuxt production build', owner: 'Release' },
    { id: 'e2e', label: '5. Playwright visual suite', owner: 'QA' },
    { id: 'deploy', label: '6. Canary rollout', owner: 'Infra' },
  ]
}

const reorderItems = ref<PipelineStage[]>(createInitialStages())
const lastMoveSummary = ref('Drag any handle to reorder stages.')

function handleStageMove(payload: { item: IListItem, items: IItem[] }) {
  const newIdx = payload.items.findIndex(entry => entry.id === payload.item.id)
  lastMoveSummary.value = `Moved "${payload.item.label}" to position ${newIdx + 1}`
}

function resetStageOrder() {
  reorderItems.value = createInitialStages()
  lastMoveSummary.value = 'Order reset to default.'
}

// Section 2B: Large scrollable/virtualized list with drag-and-drop (60 items)
type BacklogTask = {
  id: string
  label: string
  team: string
  priority: 'P1' | 'P2' | 'P3'
}

const backlogTeams = ['Core', 'UI', 'Data', 'Mobile', 'Infra', 'QA']
const backlogPriorities: Array<'P1' | 'P2' | 'P3'> = ['P1', 'P2', 'P3']

function createInitialBacklog(): BacklogTask[] {
  return Array.from({ length: 60 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0')

    return {
      id: `task-${num}`,
      label: `Backlog item #${num} — ${backlogTeams[idx % backlogTeams.length]} milestone`,
      team: backlogTeams[idx % backlogTeams.length]!,
      priority: backlogPriorities[idx % backlogPriorities.length]!,
    }
  })
}

const largeBacklogItems = ref<BacklogTask[]>(createInitialBacklog())
const largeBacklogSelection = ref<string[]>(['task-01', 'task-05'])
const largeMoveSummary = ref('Drag any item near the top or bottom edge to auto-scroll through 60 rows.')

const topBacklogPreview = computed(() => largeBacklogItems.value.slice(0, 5))
const bottomBacklogPreview = computed(() => largeBacklogItems.value.slice(-5))

function handleLargeMove(payload: { item: IListItem, items: IItem[] }) {
  const newIdx = payload.items.findIndex(entry => entry.id === payload.item.id)
  largeMoveSummary.value = `Moved "${payload.item.label}" to position #${newIdx + 1} of ${payload.items.length}`
}

function resetLargeBacklog() {
  largeBacklogItems.value = createInitialBacklog()
  largeMoveSummary.value = '60-item backlog reset to default order.'
}

// Section 3: Custom rows, external search & loading/empty states
const memberItems: DirectoryMember[] = [
  { id: 'eva', name: 'Eva Dvorakova', email: 'eva@gentl.dev', team: 'Design', status: 'online' },
  { id: 'jan', name: 'Jan Novak', email: 'jan@gentl.dev', team: 'Backend', status: 'online' },
  { id: 'petra', name: 'Petra Svobodova', email: 'petra@gentl.dev', team: 'Product', status: 'away' },
  { id: 'tomas', name: 'Tomas Cerny', email: 'tomas@gentl.dev', team: 'Frontend', status: 'online' },
  { id: 'lucie', name: 'Lucie Kralova', email: 'lucie@gentl.dev', team: 'Support', status: 'offline' },
  { id: 'martin', name: 'Martin Prochazka', email: 'martin@gentl.dev', team: 'Backend', status: 'away' },
]

const customSearch = ref('')
const customSelected = ref<string | undefined>('eva')
const customLoading = ref(false)
const customEmpty = ref(false)

const visibleMembers = computed(() => (customEmpty.value ? [] : memberItems))

// Section 4: Remote loading & failed loads (`?listFail=1` makes the first page fail)
const REMOTE_PAGE_SIZE = 15
const remoteCities = Array.from({ length: 45 }, (_, idx) => ({
  id: `city-${idx + 1}`,
  label: `City #${String(idx + 1).padStart(2, '0')}`,
}))

const route = useRoute()
const remoteFails = ref(route.query.listFail === '1')
const remoteLastError = ref<string>()

async function loadRemoteCities(payload: IListFetchPayload) {
  await new Promise(resolve => setTimeout(resolve, 250))

  if (remoteFails.value) {
    throw new Error('The demo server is unavailable')
  }

  const from = payload.options?.fetchMore ? payload.options.items?.length ?? 0 : 0

  return { data: remoteCities.slice(from, from + REMOTE_PAGE_SIZE), count: remoteCities.length }
}

function handleRemoteError(error: unknown) {
  remoteLastError.value = error instanceof Error ? error.message : String(error)
}

// Section 5: Adding without selection & emptyValue
const tagItems = [
  { id: 'urgent', label: 'Urgent' },
  { id: 'billing', label: 'Billing' },
  { id: 'feedback', label: 'Feedback' },
]
const addedTags = ref<IListItemToAdd[]>([])
const emptyValueSelection = ref<string | null>('billing')

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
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
    @update-prop="setProp($event.key as keyof ListState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="list-stage">
      <div class="list-frame">
        <List
          data-testid="demo-list"
          list-id="playground-demo-list"
          :items="demoItems"
          :group-by
          :dense="state.dense"
          :loading="state.loading"
          :selection
          :selection-config="{
            enabled: true,
            emitKey: true,
            multi: state.multi,
            useCheckbox: state.useCheckbox,
          }"
          :search-config="{
            enabled: state.searchable,
            highlight: state.highlight,
            inputProps: { placeholder: 'Search items...' },
          }"
          item-key="id"
          item-label="name"
          @update:selection="handleSelect"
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
        id="selection-and-groups"
        title="Grouped multi-select & disabled items"
        description="Combine groupBy, #item-group headers, multi-select checkboxes, and disabledFnc (Legumes are disabled)."
        defer-height="26rem"
      >
        <div class="split-layout">
          <div class="list-frame list-frame--tall">
            <List
              v-model:selection="produceSelection"
              list-id="playground-produce-list"
              :items="produceItems"
              :group-by="produceGroupBy"
              :disabled-fnc="isLegumeDisabled"
              :selection-config="{
                enabled: true,
                emitKey: true,
                multi: true,
                useCheckbox: true,
              }"
              :search-config="{
                enabled: true,
                inputProps: {
                  autofocus: false,
                  placeholder: 'Filter produce...',
                },
              }"
              item-key="id"
              item-label="label"
            >
              <template #item-group="{ row }">
                <div class="group-header">
                  <span>{{ row.label }}</span>
                  <span class="group-count">{{ getProduceGroupCount(row.value) }}</span>
                </div>
              </template>
            </List>
          </div>

          <div class="side-panel">
            <div class="side-panel-head">
              <span class="side-panel-title">
                Selected ({{ selectedProduceLabels.length }})
              </span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Clear"
                :disabled="!produceSelection.length"
                @click="produceSelection = []"
              />
            </div>

            <div
              v-if="selectedProduceLabels.length"
              class="chip-wrap"
            >
              <Chip
                v-for="item in selectedProduceLabels"
                :key="item.id"
                :label="`${item.label} (${item.kind})`"
                has-remove
                @remove="removeProduceSelection(item.id)"
              />
            </div>
            <p
              v-else
              class="empty-note"
            >
              No items selected. Check any Fruit or Vegetable row; Legumes are locked via <code>disabledFnc</code>.
            </p>

            <span class="model-readout">
              keys: {{ JSON.stringify(produceSelection) }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="drag-and-drop"
        title="Drag-and-drop reordering"
        description="Enable reorderable with sortingConfig.enabled set to false so dragged rows keep their updated order."
        defer-height="26rem"
      >
        <div class="split-layout">
          <div class="list-frame list-frame--tall">
            <List
              v-model:items="reorderItems"
              list-id="playground-reorder-list"
              reorderable
              :sorting-config="{ enabled: false }"
              :search-config="{
                enabled: false,
                inputProps: { autofocus: false },
              }"
              item-key="id"
              item-label="label"
              @move:item="handleStageMove"
            >
              <template #item="{ row }">
                <div class="stage-row">
                  <span class="stage-name">{{ row.ref.label }}</span>
                  <span class="stage-owner">{{ row.ref.owner }}</span>
                </div>
              </template>
            </List>
          </div>

          <div class="side-panel">
            <div class="side-panel-head">
              <span class="side-panel-title">Live execution order</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset order"
                @click="resetStageOrder"
              />
            </div>

            <ol class="order-list">
              <li
                v-for="(stage, idx) in reorderItems"
                :key="stage.id"
                class="order-list-item"
              >
                <span class="order-index">{{ idx + 1 }}</span>
                <span>{{ stage.label }}</span>
              </li>
            </ol>

            <span class="model-readout">
              {{ lastMoveSummary }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="large-drag-and-drop"
        title="Large scrollable list with drag-and-drop (60 items)"
        description="Test dragging and edge auto-scrolling across a 60-item virtualized/scrollable List with search and multi-select enabled."
        defer-height="26rem"
      >
        <div class="split-layout">
          <div class="list-frame list-frame--large">
            <List
              v-model:items="largeBacklogItems"
              v-model:selection="largeBacklogSelection"
              list-id="playground-large-reorder-list"
              reorderable
              :sorting-config="{ enabled: false }"
              :selection-config="{
                enabled: true,
                emitKey: true,
                multi: true,
              }"
              :search-config="{
                enabled: true,
                inputProps: {
                  autofocus: false,
                  placeholder: 'Filter 60 backlog items...',
                },
              }"
              item-key="id"
              item-label="label"
              @move:item="handleLargeMove"
            >
              <template #item="{ row }">
                <div class="stage-row">
                  <span class="stage-name">{{ row.ref.label }}</span>
                  <span class="stage-owner">{{ row.ref.priority }} · {{ row.ref.team }}</span>
                </div>
              </template>
            </List>
          </div>

          <div class="side-panel">
            <div class="side-panel-head">
              <span class="side-panel-title">Live order ({{ largeBacklogItems.length }} items)</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset 60 items"
                @click="resetLargeBacklog"
              />
            </div>

            <div class="backlog-preview-group">
              <span class="backlog-preview-label">First 5</span>
              <ol class="order-list">
                <li
                  v-for="(task, idx) in topBacklogPreview"
                  :key="task.id"
                  class="order-list-item"
                >
                  <span class="order-index">{{ idx + 1 }}</span>
                  <span class="backlog-preview-text">{{ task.label }}</span>
                </li>
              </ol>
            </div>

            <div class="backlog-preview-group">
              <span class="backlog-preview-label">Last 5</span>
              <ol class="order-list">
                <li
                  v-for="(task, idx) in bottomBacklogPreview"
                  :key="task.id"
                  class="order-list-item"
                >
                  <span class="order-index">{{ largeBacklogItems.length - 4 + idx }}</span>
                  <span class="backlog-preview-text">{{ task.label }}</span>
                </li>
              </ol>
            </div>

            <span class="model-readout">
              {{ largeMoveSummary }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="custom-rows-and-search"
        title="Custom rows, external search & states"
        description="Drive a List from an external search input (searchConfig.hidden), render rich #item rows with #above/#below chrome, and toggle loading or empty data."
        defer-height="26rem"
      >
        <div class="custom-list-wrap">
          <div class="external-toolbar">
            <div class="external-search-box">
              <TextInput
                v-model="customSearch"
                size="sm"
                placeholder="External v-model:search (try 'Backend' or 'Eva')..."
                clearable
              />
            </div>
            <div class="external-toggles">
              <Toggle
                v-model="customLoading"
                size="sm"
                label="Loading"
              />
              <Toggle
                v-model="customEmpty"
                size="sm"
                label="Empty data"
              />
            </div>
          </div>

          <div class="list-frame list-frame--tall">
            <List
              v-model:search="customSearch"
              v-model:selection="customSelected"
              list-id="playground-custom-list"
              :items="visibleMembers"
              :loading="customLoading"
              :selection-config="{ enabled: true, emitKey: true }"
              :search-config="{
                enabled: true,
                hidden: true,
                fuseOptions: { keys: ['name', 'email', 'team'] },
                inputProps: { autofocus: false },
              }"
              item-key="id"
              item-label="name"
            >
              <template #above="{ listItems }">
                <div class="list-slot-bar list-slot-bar--top">
                  <span>#above slot — Team directory</span>
                  <span>{{ listItems.length }} visible</span>
                </div>
              </template>

              <template #item="{ row, isSelected }">
                <div class="member-row">
                  <span
                    class="member-avatar"
                    aria-hidden="true"
                  >
                    {{ getInitials(row.ref.name) }}
                  </span>
                  <div class="member-meta">
                    <span class="member-name">
                      {{ row.ref.name }}
                      <span
                        v-if="isSelected"
                        class="selected-pill"
                      >
                        selected
                      </span>
                    </span>
                    <span class="member-email">{{ row.ref.email }}</span>
                  </div>
                  <span class="member-team">{{ row.ref.team }}</span>
                  <span
                    class="status-dot"
                    :class="`status-dot--${row.ref.status}`"
                    :title="row.ref.status"
                  />
                </div>
              </template>

              <template #below>
                <div class="list-slot-bar list-slot-bar--bottom">
                  <span>#below slot — Selected ID: {{ customSelected ?? 'none' }}</span>
                  <Btn
                    v-if="customSearch"
                    size="xs"
                    outlined
                    no-uppercase
                    label="Clear filter"
                    @click="customSearch = ''"
                  />
                </div>
              </template>
            </List>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="remote-loading"
        title="Remote loading & failed loads"
        description="Load pages with loadData.fnc (15 of 45 per page). Turn on failures to see the error state with Retry; a failed next page keeps the loaded rows. Open the page with ?listFail=1 to fail the first page."
        defer-height="26rem"
      >
        <div class="split-layout">
          <div class="list-frame list-frame--tall">
            <List
              data-testid="remote-list"
              list-id="playground-remote-list"
              :load-data="{ fnc: loadRemoteCities }"
              :search-config="{ enabled: false, inputProps: { autofocus: false } }"
              :sorting-config="{ enabled: false }"
              @error:load="handleRemoteError"
            />
          </div>

          <div class="side-panel">
            <Toggle
              v-model="remoteFails"
              size="sm"
              label="Fail requests"
            />
            <span
              class="model-readout"
              data-testid="remote-error"
            >
              error:load: {{ remoteLastError ?? 'none' }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="adding-and-empty-value"
        title="Adding without selection & emptyValue"
        description="With addConfig enabled and the selection off, choosing the new-item row adds the tag and clears the search. The second List clears to selectionConfig.emptyValue (null) instead of undefined."
        defer-height="26rem"
      >
        <div class="split-layout">
          <div class="list-frame">
            <List
              v-model:added-items="addedTags"
              data-testid="add-list"
              list-id="playground-add-list"
              :items="tagItems"
              :add-config="{ enabled: true }"
              :search-config="{ enabled: true, inputProps: { autofocus: false, placeholder: 'Type a new tag...' } }"
              @add:item="logEvent('add:item', $event.ref)"
            />
          </div>

          <div class="list-frame">
            <List
              v-model:selection="emptyValueSelection"
              data-testid="empty-value-list"
              list-id="playground-empty-value-list"
              :items="tagItems"
              :selection-config="{ enabled: true, emitKey: true, emptyValue: null }"
              :search-config="{ enabled: false, inputProps: { autofocus: false } }"
            />
          </div>

          <div class="side-panel">
            <span
              class="model-readout"
              data-testid="added-tags"
            >
              added: {{ JSON.stringify(addedTags.map(tag => tag.label)) }}
            </span>
            <span
              class="model-readout"
              data-testid="empty-value-selection"
            >
              selection: {{ JSON.stringify(emptyValueSelection) }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.list-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.list-frame {
  height: 18rem;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.list-frame--tall {
  height: 22rem;
}

.split-layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 1rem;
}

.side-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.side-panel-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.empty-note {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-subtle);
}

.group-header {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-subtle);
}

.group-count {
  font-variant-numeric: tabular-nums;
}

.stage-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.stage-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.stage-owner {
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.order-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0;
  list-style: none;
}

.order-list-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  color: var(--color-ink);
}

.order-index {
  display: inline-flex;
  width: 1.25rem;
  height: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-line-soft);
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-subtle);
}

.custom-list-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.external-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.external-search-box {
  min-width: 14rem;
  flex: 1;
}

.external-toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.list-slot-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  font-size: 0.75rem;
  color: var(--color-subtle);
  background-color: var(--color-surface-muted);
}

.list-slot-bar--top {
  border-bottom: 1px solid var(--color-line-soft);
}

.list-slot-bar--bottom {
  border-top: 1px solid var(--color-line-soft);
}

.member-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.625rem;
}

.member-avatar {
  display: inline-flex;
  width: 1.75rem;
  height: 1.75rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.member-meta {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.member-name {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.selected-pill {
  border-radius: 9999px;
  background-color: var(--color-primary);
  padding: 0.0625rem 0.4375rem;
  font-size: 0.625rem;
  font-weight: 600;
  color: #fff;
}

.member-email {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.member-team {
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.status-dot {
  width: 0.5rem;
  height: 0.5rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

.status-dot--online {
  background-color: var(--color-positive);
}

.status-dot--away {
  background-color: var(--color-warning);
}

.status-dot--offline {
  background-color: var(--color-subtle);
}

.list-frame--large {
  height: 22rem;
}

.backlog-preview-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.backlog-preview-label {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-subtle);
}

.backlog-preview-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
