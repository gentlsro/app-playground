<script setup lang="ts">
import type { AnchoredMenuBtnPlacement } from '#layers/ui/app/components/AnchoredMenuBtn/types/anchored-menu-btn-props.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type AnchoredMenuBtnState = {
  placement: AnchoredMenuBtnPlacement
  title: string
  size: 'xs' | 'xm' | 'sm' | 'md'
  labeled: boolean
  noClose: boolean
  noTransition: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'anchored-menu-btn')!

useHead({ title: meta.name })

const defaults: AnchoredMenuBtnState = {
  placement: 'bottom-start',
  title: 'View',
  size: 'xm',
  labeled: false,
  noClose: false,
  noTransition: false,
}

const presets: PlaygroundPreset<AnchoredMenuBtnState>[] = [
  { id: 'default', label: 'View switch', props: { ...defaults } },
  { id: 'labeled', label: 'Labeled', props: { ...defaults, labeled: true, size: 'sm' } },
  { id: 'upwards', label: 'Opens upwards', props: { ...defaults, placement: 'top-end' } },
  { id: 'instant', label: 'No transition', props: { ...defaults, noTransition: true, noClose: true } },
]

const controls: PlaygroundControl<AnchoredMenuBtnState>[] = [
  {
    key: 'placement',
    type: 'select',
    options: [
      { label: 'bottom-start', value: 'bottom-start' },
      { label: 'bottom-end', value: 'bottom-end' },
      { label: 'top-start', value: 'top-start' },
      { label: 'top-end', value: 'top-end' },
    ],
  },
  { key: 'title', type: 'text' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'xm', value: 'xm' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
    ],
  },
  { key: 'labeled', type: 'boolean', snippetAttribute: ':btn-props="{ icon, label }"' },
  { key: 'noClose', type: 'boolean' },
  { key: 'noTransition', type: 'boolean' },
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
  tag: 'AnchoredMenuBtn',
  defaults,
  presets,
  controls,
})

// View switch
type ViewMode = 'kanban' | 'table' | 'list'

const VIEWS: { value: ViewMode, label: string, icon: string }[] = [
  { value: 'kanban', label: 'Kanban', icon: 'i-lucide:square-kanban' },
  { value: 'table', label: 'Table', icon: 'i-lucide:table' },
  { value: 'list', label: 'List', icon: 'i-lucide:list' },
]

const view = ref<ViewMode>('kanban')
const isViewOpen = ref(false)
const activeView = computed(() => VIEWS.find(item => item.value === view.value)!)

function selectView(value: ViewMode) {
  view.value = value
  isViewOpen.value = false
  logEvent('view', value)
}

// Sort
const SORTS = ['Priority', 'Due date', 'Recently updated', 'Title'] as const
const sort = ref<typeof SORTS[number]>('Priority')

// Group ~ a label-only button: its copy gains the close icon without truncating the label
const GROUPS = ['Status', 'Assignee', 'Milestone'] as const
const group = ref<typeof GROUPS[number]>('Status')

// Filter
const FILTER_LABELS = ['Bug', 'Feature', 'Design', 'Docs', 'Infra'] as const
const filters = ref<string[]>(['Bug', 'Feature'])

function toggleFilter(label: string) {
  filters.value = filters.value.includes(label)
    ? filters.value.filter(item => item !== label)
    : [...filters.value, label]
}

// Sub-panel ~ the button gives way to a back button while the form is open
type Sprint = { id: number, name: string, weeks: number }

const sprints = ref<Sprint[]>([
  { id: 1, name: 'Sprint 14', weeks: 2 },
  { id: 2, name: 'Sprint 15', weeks: 2 },
])
const activeSprintId = ref(1)
const isSprintFormOpen = ref(false)
const newSprintName = ref('')
const activeSprint = computed(() => sprints.value.find(sprint => sprint.id === activeSprintId.value))

function openSprintForm() {
  newSprintName.value = `Sprint ${14 + sprints.value.length}`
  isSprintFormOpen.value = true
}

function createSprint() {
  const id = Math.max(...sprints.value.map(sprint => sprint.id)) + 1
  sprints.value.push({ id, name: newSprintName.value || `Sprint ${id}`, weeks: 2 })
  activeSprintId.value = id
  isSprintFormOpen.value = false
  logEvent('sprint-created', newSprintName.value)
}

// Edges ~ the same preference everywhere, the menu adapts to where it fits
const EDGE_CORNERS = [
  { id: 'top-left', class: 'top-3 left-3' },
  { id: 'top-right', class: 'top-3 right-3' },
  { id: 'bottom-left', class: 'bottom-3 left-3' },
  { id: 'bottom-right', class: 'bottom-3 right-3' },
] as const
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
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof AnchoredMenuBtnState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="flex w-full max-w-2xl flex-col gap-3">
      <!-- A board header: the view switch, then sort and filter on the right -->
      <div class="flex items-center gap-1 rounded-xl border border-line-soft bg-surface-alt p-1.5">
        <AnchoredMenuBtn
          v-model="isViewOpen"
          data-testid="demo-anchored-menu"
          :placement="state.placement"
          :title="state.title || undefined"
          :size="state.size"
          :no-close="state.noClose"
          :no-transition="state.noTransition"
          :btn-props="{
            'icon': activeView.icon,
            'label': state.labeled ? activeView.label : undefined,
            'noUppercase': true,
            'data-testid': 'demo-anchored-menu-btn',
          }"
          :menu-props="{ ui: { base: 'w-48' } }"
          @show="logEvent('show')"
          @hide="logEvent('hide')"
        >
          <Btn
            v-for="item in VIEWS"
            :key="item.value"
            :icon="item.icon"
            :label="item.label"
            size="xm"
            align="left"
            no-uppercase
            :aria-pressed="view === item.value"
            :class="{ 'text-primary-ink': view === item.value }"
            @click="selectView(item.value)"
          />
        </AnchoredMenuBtn>

        <span class="ms-1 text-sm font-semibold text-ink">
          Roadmap
        </span>

        <span class="ms-auto" />

        <AnchoredMenuBtn
          title="Sort"
          placement="bottom-end"
          :btn-props="{ icon: 'i-lucide:arrow-down-up', label: sort, noUppercase: true, size: 'xm' }"
          :menu-props="{ ui: { base: 'w-52' } }"
        >
          <template #default="{ hide }">
            <Btn
              v-for="option in SORTS"
              :key="option"
              :label="option"
              :icon="sort === option ? 'i-lucide:check' : 'i-lucide:dot'"
              size="xm"
              align="left"
              no-uppercase
              :class="{ 'text-primary-ink': sort === option }"
              @click="sort = option; hide()"
            />
          </template>
        </AnchoredMenuBtn>

        <AnchoredMenuBtn
          title="Group by"
          placement="bottom-end"
          :btn-props="{ 'label': `Group: ${group}`, 'noUppercase': true, 'size': 'xm', 'data-testid': 'group-menu-btn' }"
          :menu-props="{ ui: { base: 'w-56' } }"
        >
          <template #default="{ hide }">
            <Btn
              v-for="option in GROUPS"
              :key="option"
              :label="option"
              :icon="group === option ? 'i-lucide:check' : 'i-lucide:dot'"
              size="xm"
              align="left"
              no-uppercase
              :class="{ 'text-primary-ink': group === option }"
              @click="group = option; hide()"
            />
          </template>
        </AnchoredMenuBtn>

        <AnchoredMenuBtn
          title="Filter"
          placement="bottom-end"
          :btn-props="{ icon: 'i-lucide:list-filter', noUppercase: true, size: 'xm' }"
          :menu-props="{ ui: { base: 'w-60' } }"
        >
          <div class="flex flex-col gap-0.5 p-1">
            <Checkbox
              v-for="label in FILTER_LABELS"
              :key="label"
              :model-value="filters.includes(label)"
              :label
              @update:model-value="toggleFilter(label)"
            />
          </div>
        </AnchoredMenuBtn>
      </div>

      <span
        class="font-mono text-xs text-subtle"
        data-testid="model-value"
      >
        view: {{ view }} · sort: {{ sort }} · group: {{ group }} · filters: {{ filters.join(', ') || 'none' }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="sub-panel"
        title="Sub-panel with a back button"
        description="btnHidden swaps the button's copy for the header-start slot, so a form inside the menu can lead back to the list."
      >
        <div class="flex items-center gap-2">
          <AnchoredMenuBtn
            title="Sprints"
            :btn-hidden="isSprintFormOpen"
            :btn-props="{
              'icon': 'i-lucide:calendar-range',
              'label': activeSprint?.name,
              'noUppercase': true,
              'size': 'sm',
              'outlined': true,
              'data-testid': 'sprint-menu-btn',
            }"
            :menu-props="{ ui: { base: 'w-64' } }"
            @hide="isSprintFormOpen = false"
          >
            <template #header-start>
              <Btn
                icon="i-lucide:arrow-left"
                size="sm"
                aria-label="Back to sprints"
                data-testid="sprint-back"
                @click="isSprintFormOpen = false"
              />
            </template>

            <template #header>
              <span class="min-w-0 truncate px-1 text-[0.8125rem] font-semibold text-ink">
                {{ isSprintFormOpen ? 'New sprint' : 'Sprints' }}
              </span>
            </template>

            <div
              v-if="isSprintFormOpen"
              class="flex flex-col gap-2 p-1"
            >
              <TextInput
                v-model="newSprintName"
                label="Name"
                autofocus
              />
              <Btn
                label="Create sprint"
                preset="SAVE"
                size="sm"
                no-uppercase
                data-testid="sprint-create"
                @click="createSprint"
              />
            </div>

            <template v-else>
              <Btn
                v-for="sprint in sprints"
                :key="sprint.id"
                :label="sprint.name"
                :icon="sprint.id === activeSprintId ? 'i-lucide:check' : 'i-lucide:dot'"
                size="xm"
                align="left"
                no-uppercase
                :class="{ 'text-primary-ink': sprint.id === activeSprintId }"
                @click="activeSprintId = sprint.id"
              />
              <Separator />
              <Btn
                label="New sprint"
                icon="i-lucide:plus"
                size="xm"
                align="left"
                no-uppercase
                data-testid="sprint-new"
                @click="openSprintForm"
              />
            </template>
          </AnchoredMenuBtn>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="edges"
        title="Viewport edges"
        description="All four ask for bottom-start. Scroll this box towards a viewport edge: each menu flips side when there isn't room and opens from the button's other corner when it would run past the edge."
      >
        <div class="relative h-56 rounded-xl border border-dashed border-line">
          <div
            v-for="corner in EDGE_CORNERS"
            :key="corner.id"
            class="absolute flex flex-col items-start gap-1"
            :class="corner.class"
          >
            <AnchoredMenuBtn
              title="Columns"
              :btn-props="{ 'icon': 'i-lucide:columns-3', 'outlined': true, 'data-testid': `edge-${corner.id}` }"
              :menu-props="{ ui: { base: 'w-56' } }"
            >
              <Checkbox
                v-for="column in ['Name', 'Owner', 'Status', 'Due date', 'Estimate']"
                :key="column"
                :model-value="true"
                :label="column"
                class="px-1"
              />
            </AnchoredMenuBtn>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="containers"
        title="Inside sticky, clipped and transformed containers"
        description="The button stays in the page; a copy of it opens in the menu. Stacking contexts, overflow: hidden and transforms around the button can't cover or cut it."
      >
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="relative z-10 flex items-center gap-2 overflow-hidden rounded-lg border border-line-soft bg-surface-alt p-2">
            <AnchoredMenuBtn
              title="Overflow hidden"
              :btn-props="{ 'icon': 'i-lucide:scissors', 'data-testid': 'container-clipped' }"
            >
              <Btn
                label="Not clipped"
                size="xm"
                align="left"
                no-uppercase
              />
            </AnchoredMenuBtn>
            <span class="text-xs text-muted">overflow: hidden, z-10</span>
          </div>

          <div class="flex transform-gpu items-center gap-2 rounded-lg border border-line-soft bg-surface-alt p-2">
            <AnchoredMenuBtn
              title="Transformed"
              :btn-props="{ 'icon': 'i-lucide:rotate-cw', 'data-testid': 'container-transformed' }"
            >
              <Btn
                label="Still aligned"
                size="xm"
                align="left"
                no-uppercase
              />
            </AnchoredMenuBtn>
            <span class="text-xs text-muted">transform (own stacking context)</span>
          </div>

          <div class="sticky top-16 z-20 flex items-center gap-2 rounded-lg border border-line-soft bg-surface-alt p-2">
            <AnchoredMenuBtn
              title="Sticky"
              :btn-props="{ 'icon': 'i-lucide:pin', 'data-testid': 'container-sticky' }"
            >
              <Btn
                label="Not covered"
                size="xm"
                align="left"
                no-uppercase
              />
            </AnchoredMenuBtn>
            <span class="text-xs text-muted">sticky, z-20</span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>
