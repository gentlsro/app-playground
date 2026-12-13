<script setup lang="ts">
import { type } from 'arktype'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SelectorState = {
  label: string
  placeholder: string
  size: 'sm' | 'md' | 'lg'
  variant: 'outlined' | 'filled' | 'cell' | 'bare'
  multi: boolean
  clearable: boolean
  noSearch: boolean
  disabled: boolean
}

type IssueLabel = {
  id: string
  label: string
  color: string
  description: string
}

type DirectoryPerson = {
  id: number
  name: string
  role: string
}

type TeamMember = {
  id: string
  name: string
  email: string
  team: string
}

type WorkflowStatus = {
  id: string
  label: string
  phase: 'Active' | 'Closed'
  color: string
  description: string
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'selector')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'multi-and-chips', title: 'Multi-select & custom chips' },
  { id: 'async-and-create', title: 'Async search & creatable options' },
  { id: 'add-config', title: 'addConfig (validate, transform & noLocalAdd)' },
  { id: 'custom-rendering', title: 'Custom options, groups & footer' },
  { id: 'forms-and-late-options', title: 'Native forms & late options' },
]

const options = [
  { id: 'vue', label: 'Vue 3' },
  { id: 'nuxt', label: 'Nuxt 4' },
  { id: 'unocss', label: 'UnoCSS' },
  { id: 'pinia', label: 'Pinia' },
  { id: 'vitest', label: 'Vitest' },
  { id: 'playwright', label: 'Playwright' },
]

const selected = ref<string | string[] | undefined>('nuxt')

const defaults: SelectorState = {
  label: 'Framework',
  placeholder: 'Choose option...',
  size: 'md',
  variant: 'outlined',
  multi: false,
  clearable: true,
  noSearch: false,
  disabled: false,
}

const presets: PlaygroundPreset<SelectorState>[] = [
  {
    id: 'single',
    label: 'Single select',
    props: { label: 'Framework', multi: false, clearable: true, noSearch: false, disabled: false },
  },
  {
    id: 'multi',
    label: 'Multi select',
    props: { label: 'Stack', multi: true, clearable: true, noSearch: false, disabled: false },
  },
  {
    id: 'no-search',
    label: 'No search',
    props: { label: 'Framework', multi: false, clearable: false, noSearch: true, disabled: false },
  },
  {
    id: 'disabled',
    label: 'Disabled',
    props: { label: 'Framework', multi: false, disabled: true },
  },
]

const controls: PlaygroundControl<SelectorState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outlined', value: 'outlined' },
      { label: 'filled', value: 'filled' },
      { label: 'cell', value: 'cell' },
      { label: 'bare', value: 'bare' },
    ],
  },
  { key: 'multi', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'noSearch', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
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
  tag: 'Selector',
  defaults,
  presets,
  controls,
})

watch(() => state.multi, isMulti => {
  if (isMulti && !Array.isArray(selected.value)) {
    selected.value = selected.value ? [selected.value] : ['vue', 'nuxt']
  } else if (!isMulti && Array.isArray(selected.value)) {
    selected.value = selected.value[0]
  }
})

function handleUpdate(val: string | string[] | undefined) {
  selected.value = val
  logEvent('update:modelValue', val)
}

// Section 1: Multi-select & custom chips
const issueLabels: IssueLabel[] = [
  { id: 'bug', label: 'Bug', color: 'var(--color-danger)', description: 'Regression or broken behavior' },
  { id: 'feature', label: 'Feature', color: 'var(--color-primary)', description: 'New user capability' },
  { id: 'design', label: 'Design', color: '#9333ea', description: 'Visual or UX refinement' },
  { id: 'docs', label: 'Docs', color: 'var(--color-positive)', description: 'Guides & API references' },
  { id: 'blocked', label: 'Blocked', color: 'var(--color-warning)', description: 'Waiting on dependency' },
  { id: 'perf', label: 'Performance', color: '#0284c7', description: 'Latency or bundle tuning' },
  { id: 'chore', label: 'Chore', color: 'var(--color-subtle)', description: 'Maintenance & tooling' },
]

const selectedLabels = ref<string[]>(['bug', 'feature', 'design', 'perf'])
const chipRowsLimit = ref<number>(2)

const scrollerTags = [
  { id: 'typescript', label: 'TypeScript' },
  { id: 'vue', label: 'Vue Vapor' },
  { id: 'nuxt', label: 'Nuxt 4' },
  { id: 'unocss', label: 'UnoCSS' },
  { id: 'pinia', label: 'Pinia' },
  { id: 'vitest', label: 'Vitest' },
  { id: 'playwright', label: 'Playwright' },
  { id: 'arktype', label: 'ArkType' },
]

const selectedScrollerTags = ref<string[]>([
  'typescript',
  'vue',
  'nuxt',
  'unocss',
  'pinia',
  'vitest',
])

// Section 2: Async search & creatable options
const directoryRoles = ['Staff Engineer', 'Product Designer', 'QA Lead', 'Engineering Manager', 'Solutions Architect']
const directoryPeople: DirectoryPerson[] = Array.from({ length: 120 }, (_, idx) => ({
  id: idx + 1,
  name: `Person ${idx + 1}`,
  role: directoryRoles[idx % directoryRoles.length]!,
}))

const asyncSelected = ref<number | undefined>(42)
const asyncFetchCount = ref(0)
const asyncLastQuery = ref('(initial)')

const initialPersonMap: Record<number, DirectoryPerson> = {
  42: directoryPeople[41]!,
}

async function loadPeople(payload: {
  search?: string
  options?: { fetchMore?: boolean, items?: DirectoryPerson[] }
}) {
  const query = (payload.search ?? '').trim()
  asyncFetchCount.value += 1
  asyncLastQuery.value = query || '(all)'

  await new Promise(resolve => setTimeout(resolve, 220))

  const matches = query
    ? directoryPeople.filter(person =>
        `${person.name} ${person.role}`.toLowerCase().includes(query.toLowerCase()),
      )
    : directoryPeople

  const offset = payload.options?.fetchMore ? (payload.options.items?.length ?? 0) : 0

  return {
    data: matches.slice(offset, offset + 25),
    count: matches.length,
  }
}

const baseSkills = [
  { id: 'ts', label: 'TypeScript' },
  { id: 'vue', label: 'Vue 3' },
  { id: 'sql', label: 'PostgreSQL' },
  { id: 'k8s', label: 'Kubernetes' },
  { id: 'a11y', label: 'Accessibility' },
]

const selectedSkills = ref<string[]>(['ts', 'vue'])
const addedSkills = ref<IListItemToAdd[]>([])
const createdLog = ref<string[]>([])

function handleSkillAdded(item: IListItemToAdd) {
  createdLog.value = [item.label, ...createdLog.value].slice(0, 6)
}

// Section 2B: Full addConfig showcase (validationSchema, transformAddedItem, keepAddedItems, noLocalAdd)
type CustomTagOption = {
  id: string
  label: string
  source: 'preset' | 'transformed' | 'server'
}

const tagValidationSchema = type('string >= 3 & /^[A-Za-z0-9 -]+$/').describe('at least 3 letters, digits, spaces, or hyphens')

const baseValidatedTags: CustomTagOption[] = [
  { id: 'release', label: 'Release', source: 'preset' },
  { id: 'security', label: 'Security', source: 'preset' },
  { id: 'accessibility', label: 'Accessibility', source: 'preset' },
  { id: 'performance', label: 'Performance', source: 'preset' },
]

const keepAddedItems = ref(true)
const validatedSelected = ref<string[]>(['release'])
const validatedAdded = ref<IListItemToAdd[]>([])
const validatedEvents = ref<string[]>([])

function formatTitleCase(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map(word => (word[0]?.toUpperCase() ?? '') + word.slice(1).toLowerCase())
    .join(' ')
}

function transformNewTag(item: IItem): CustomTagOption {
  const formatted = formatTitleCase(String(item.label ?? ''))
  const slug = formatted.toLowerCase().replace(/\s+/g, '-')

  return {
    id: `custom-${slug}`,
    label: formatted,
    source: 'transformed',
  }
}

function handleValidatedAdd(item: IListItemToAdd) {
  validatedEvents.value = [`+ added "${item.label}" (${item.id})`, ...validatedEvents.value].slice(0, 6)
}

function handleValidatedRemove(item: IListItemToAdd) {
  validatedEvents.value = [`- removed "${item.label}" (${item.id})`, ...validatedEvents.value].slice(0, 6)
}

function resetValidatedAddConfig() {
  validatedSelected.value = ['release']
  validatedAdded.value = []
  validatedEvents.value = []
}

function createInitialServerTags(): CustomTagOption[] {
  return [
    { id: 'tag-1', label: 'Frontend', source: 'preset' },
    { id: 'tag-2', label: 'Backend', source: 'preset' },
    { id: 'tag-3', label: 'Mobile', source: 'preset' },
  ]
}

const serverTags = ref<CustomTagOption[]>(createInitialServerTags())
const serverSelected = ref<string[]>(['tag-1'])
const serverAddedLog = ref<string[]>([])
let nextServerTagId = 100

function handleNoLocalAdd(item: IListItemToAdd) {
  const label = formatTitleCase(String(item.label ?? ''))
  if (!label) {
    return
  }

  const existing = serverTags.value.find(tag => tag.label.toLowerCase() === label.toLowerCase())
  if (existing) {
    if (!serverSelected.value.includes(existing.id)) {
      serverSelected.value = [...serverSelected.value, existing.id]
    }

    return
  }

  nextServerTagId += 1
  const created: CustomTagOption = {
    id: `tag-${nextServerTagId}`,
    label,
    source: 'server',
  }
  serverTags.value = [...serverTags.value, created]
  serverSelected.value = [...serverSelected.value, created.id]
  serverAddedLog.value = [`Created ${created.id}: "${created.label}"`, ...serverAddedLog.value].slice(0, 6)
}

function resetServerTags() {
  serverTags.value = createInitialServerTags()
  serverSelected.value = ['tag-1']
  serverAddedLog.value = []
  nextServerTagId = 100
}

// Section 3: Custom options, groups & footer
const teamMembers: TeamMember[] = [
  { id: 'eva', name: 'Eva Dvorakova', email: 'eva@gentl.dev', team: 'Design' },
  { id: 'jan', name: 'Jan Novak', email: 'jan@gentl.dev', team: 'Backend' },
  { id: 'petra', name: 'Petra Svobodova', email: 'petra@gentl.dev', team: 'Product' },
  { id: 'tomas', name: 'Tomas Cerny', email: 'tomas@gentl.dev', team: 'Frontend' },
  { id: 'lucie', name: 'Lucie Kralova', email: 'lucie@gentl.dev', team: 'Support' },
  { id: 'martin', name: 'Martin Prochazka', email: 'martin@gentl.dev', team: 'Backend' },
]

const selectedAssignee = ref<string | undefined>('eva')

const workflowStatuses = ref<WorkflowStatus[]>([
  { id: 'todo', label: 'To do', phase: 'Active', color: 'var(--color-subtle)', description: 'Queued in backlog' },
  { id: 'progress', label: 'In progress', phase: 'Active', color: 'var(--color-primary)', description: 'Actively being built' },
  { id: 'review', label: 'In review', phase: 'Active', color: 'var(--color-warning)', description: 'Waiting for code review' },
  { id: 'done', label: 'Done', phase: 'Closed', color: 'var(--color-positive)', description: 'Merged and deployed' },
  { id: 'cancelled', label: 'Cancelled', phase: 'Closed', color: 'var(--color-danger)', description: 'Dropped from scope' },
])

const selectedStatus = ref<string | undefined>('progress')
const manageStatusClicks = ref(0)
const statusGroupBy = [new GroupItem<WorkflowStatus>({ field: 'phase', name: 'phase' })]

function getInitials(name: string): string {
  return name
    .split(' ')
    .map(part => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function getPhaseCount(phase: unknown): number {
  return workflowStatuses.value.filter(status => status.phase === phase).length
}

function handleAddCustomStatus() {
  manageStatusClicks.value += 1
  const id = `qa-${manageStatusClicks.value}`

  workflowStatuses.value = [
    ...workflowStatuses.value,
    {
      id,
      label: `QA Pass #${manageStatusClicks.value}`,
      phase: 'Active',
      color: '#0ea5e9',
      description: 'Added from the #menu-below footer',
    },
  ]
  selectedStatus.value = id
}

// Section 4: Native forms & late options
const selectedOwners = ref<number[]>([])
const ownersFormData = ref('(not submitted)')

async function loadOwners(payload: { search?: string }) {
  const query = (payload.search ?? '').trim().toLowerCase()

  await new Promise(resolve => setTimeout(resolve, 120))

  const matches = directoryPeople.filter(person => person.name.toLowerCase().includes(query))

  return { data: matches.slice(0, 25), count: matches.length }
}

function handleOwnersSubmit(ev: Event) {
  const formData = new FormData(ev.target as HTMLFormElement)

  ownersFormData.value = [...formData.entries()].map(([key, value]) => `${key}=${value}`).join('&') || '(empty)'
}

const regionOptions = [
  { id: 'eu', label: 'Europe' },
  { id: 'us', label: 'United States' },
  { id: 'apac', label: 'Asia Pacific' },
]

const lateRegions = ref<typeof regionOptions>([])
const selectedRegion = ref<string>()

// The same options added in place: `push` keeps the array the Selector got
const pushedRegions = ref<typeof regionOptions>([])
const selectedPushedRegion = ref<string>()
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
    @update-prop="setProp($event.key as keyof SelectorState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <Selector
        data-testid="demo-selector"
        :model-value="selected"
        :options
        option-key="id"
        option-label="label"
        emit-key
        :label="state.label"
        :placeholder="state.placeholder"
        :size="state.size"
        :variant="state.variant"
        :multi="state.multi"
        :clearable="state.clearable"
        :no-search="state.noSearch"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
      />
      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(selected) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="multi-and-chips"
        title="Multi-select & custom chips"
        description="Customize selected chips with #selection-item, control wrapped chip rows with maxChipsRows, or switch to a horizontal scroller with useScroller."
        defer-height="15rem"
      >
        <div class="section-grid">
          <div class="demo-block">
            <div class="demo-header">
              <span class="demo-label">Custom #selection-item chips</span>
              <div class="row-limit-btns">
                <Btn
                  v-for="rows in [1, 2, 4]"
                  :key="rows"
                  size="xs"
                  :outlined="chipRowsLimit !== rows"
                  no-uppercase
                  :label="`${rows} ${rows === 1 ? 'row' : 'rows'}`"
                  @click="chipRowsLimit = rows"
                />
              </div>
            </div>

            <Selector
              v-model="selectedLabels"
              label="Issue labels"
              placeholder="Pick labels..."
              :options="issueLabels"
              option-key="id"
              option-label="label"
              emit-key
              multi
              clearable
              no-sort
              :max-chips-rows="chipRowsLimit"
            >
              <template #option="{ item }">
                <div class="label-option">
                  <span
                    class="color-dot"
                    :style="{ backgroundColor: item.ref.color }"
                  />
                  <span class="label-option-name">{{ item.ref.label }}</span>
                  <span class="label-option-desc">{{ item.ref.description }}</span>
                </div>
              </template>

              <template #selection-item="{ item, handleRemove }">
                <Chip
                  v-if="typeof item === 'object' && item"
                  :label="item.label"
                  has-remove
                  :ui="{ base: 'border border-line-soft bg-surface-muted' }"
                  @remove="handleRemove"
                >
                  <span class="chip-inner">
                    <span
                      class="color-dot"
                      :style="{ backgroundColor: item.color }"
                    />
                    <span>{{ item.label }}</span>
                  </span>
                </Chip>
              </template>
            </Selector>

            <span class="model-readout">
              selected ({{ selectedLabels.length }}): {{ JSON.stringify(selectedLabels) }}
            </span>
          </div>

          <div class="demo-block">
            <span class="demo-label">Horizontal chip scroller (useScroller)</span>

            <Selector
              v-model="selectedScrollerTags"
              label="Stack tags"
              placeholder="Choose tags..."
              :options="scrollerTags"
              option-key="id"
              option-label="label"
              emit-key
              multi
              clearable
              use-scroller
            />

            <span class="model-readout">
              tags ({{ selectedScrollerTags.length }}): {{ JSON.stringify(selectedScrollerTags) }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="async-and-create"
        title="Async search & creatable options"
        description="Load paginated remote options with debounced search via loadData + noFilter, or allow creating missing options inline via listProps.addConfig."
        defer-height="15rem"
      >
        <div class="section-grid">
          <div class="demo-block">
            <span class="demo-label">Remote search & paging (120 people, 250ms debounce)</span>

            <Selector
              v-model="asyncSelected"
              label="Directory owner"
              placeholder="Search by name or role..."
              option-key="id"
              option-label="name"
              emit-key
              clearable
              no-filter
              :initial-map="initialPersonMap"
              :load-data="{ fnc: loadPeople, onSearch: 250, immediate: true }"
            >
              <template #option="{ item }">
                <div class="person-option">
                  <span class="person-name">{{ item.ref.name }}</span>
                  <span class="person-role">{{ item.ref.role }}</span>
                </div>
              </template>
            </Selector>

            <span class="model-readout">
              selected: {{ JSON.stringify(asyncSelected) }} · requests: {{ asyncFetchCount }} · query: {{ asyncLastQuery }}
            </span>
          </div>

          <div class="demo-block">
            <span class="demo-label">Creatable options (type a new skill and pick it)</span>

            <Selector
              v-model="selectedSkills"
              v-model:added-items="addedSkills"
              label="Skills"
              placeholder="Search or type a new skill..."
              :options="baseSkills"
              option-key="id"
              option-label="label"
              emit-key
              multi
              clearable
              :list-props="{
                addConfig: {
                  enabled: true,
                  keepAddedItems: true,
                },
              }"
              @add:item="handleSkillAdded"
            />

            <span class="model-readout">
              selected: {{ JSON.stringify(selectedSkills) }}
            </span>
            <span class="model-readout">
              created ({{ createdLog.length }}): {{ createdLog.length ? createdLog.join(', ') : 'none yet' }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="add-config"
        title="addConfig (validate, transform & noLocalAdd)"
        description="Exercise every List addConfig option through Selector: ArkType validationSchema (try typing 'a' or '$$'), transformAddedItem (auto Title-Case + custom-* ID), keepAddedItems toggle, and noLocalAdd parent-managed creation."
        defer-height="17rem"
      >
        <div class="section-grid">
          <div class="demo-block">
            <div class="demo-header">
              <span class="demo-label">Validated + transformed + keepAddedItems</span>
              <div class="row-pills">
                <Toggle
                  v-model="keepAddedItems"
                  size="sm"
                  label="keepAddedItems"
                />
                <Btn
                  size="xs"
                  outlined
                  no-uppercase
                  label="Reset"
                  @click="resetValidatedAddConfig"
                />
              </div>
            </div>

            <Selector
              v-model="validatedSelected"
              v-model:added-items="validatedAdded"
              label="Validated tags"
              placeholder="Type >= 3 letters (e.g. 'dark mode')..."
              :options="baseValidatedTags"
              option-key="id"
              option-label="label"
              emit-key
              multi
              clearable
              :list-props="{
                addConfig: {
                  enabled: true,
                  keepAddedItems,
                  transformAddedItem: transformNewTag,
                  validationSchema: tagValidationSchema,
                },
              }"
              @add:item="handleValidatedAdd"
              @remove:item="handleValidatedRemove"
            />

            <span class="model-readout">
              selected: {{ JSON.stringify(validatedSelected) }}
            </span>
            <span class="model-readout">
              addedItems ({{ validatedAdded.length }}): {{ validatedAdded.map(item => `${item.label} [${item.id}]`).join(', ') || 'none' }}
            </span>
            <span class="model-readout">
              events: {{ validatedEvents.length ? validatedEvents.join(' · ') : 'type a new tag or invalid input (< 3 chars / symbols)' }}
            </span>
          </div>

          <div class="demo-block">
            <div class="demo-header">
              <span class="demo-label">noLocalAdd (parent creates server record on @add:item)</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset"
                @click="resetServerTags"
              />
            </div>

            <Selector
              v-model="serverSelected"
              label="Server-backed tags"
              placeholder="Type a new tag to create on parent..."
              :options="serverTags"
              option-key="id"
              option-label="label"
              emit-key
              multi
              clearable
              :list-props="{
                addConfig: {
                  enabled: true,
                  noLocalAdd: true,
                },
              }"
              @add:item="handleNoLocalAdd"
            >
              <template #option="{ item, isNew }">
                <div class="person-option">
                  <span class="person-name">{{ item.label }}</span>
                  <span class="person-role">
                    {{ isNew ? 'create on server' : (item.ref?.source === 'server' ? item.ref.id : 'preset') }}
                  </span>
                </div>
              </template>
            </Selector>

            <span class="model-readout">
              selected: {{ JSON.stringify(serverSelected) }} · total options: {{ serverTags.length }}
            </span>
            <span class="model-readout">
              parent created: {{ serverAddedLog.length ? serverAddedLog.join(' · ') : 'none yet' }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="custom-rendering"
        title="Custom options, groups & footer"
        description="Compose rich option rows with #option, group headers with listProps.groupBy and #option-group, and menu chrome with #menu-above and #menu-below."
        defer-height="15rem"
      >
        <div class="section-grid">
          <div class="demo-block">
            <span class="demo-label">Rich member cards (#option & #selection-item)</span>

            <Selector
              v-model="selectedAssignee"
              label="Assignee"
              placeholder="Assign to teammate..."
              :options="teamMembers"
              option-key="id"
              option-label="name"
              emit-key
              clearable
            >
              <template #option="{ item }">
                <div class="member-option">
                  <span
                    class="member-avatar"
                    aria-hidden="true"
                  >
                    {{ getInitials(item.ref.name) }}
                  </span>
                  <div class="member-meta">
                    <span class="member-name">{{ item.ref.name }}</span>
                    <span class="member-email">{{ item.ref.email }}</span>
                  </div>
                  <span class="member-team">{{ item.ref.team }}</span>
                </div>
              </template>

              <template #selection-item="{ item }">
                <div
                  v-if="typeof item === 'object' && item"
                  class="member-selected"
                >
                  <span
                    class="member-avatar member-avatar--sm"
                    aria-hidden="true"
                  >
                    {{ getInitials(item.name) }}
                  </span>
                  <span>{{ item.name }}</span>
                  <span class="member-team">{{ item.team }}</span>
                </div>
              </template>
            </Selector>

            <span class="model-readout">
              assignee: {{ JSON.stringify(selectedAssignee) }}
            </span>
          </div>

          <div class="demo-block">
            <span class="demo-label">Grouped options + #menu-above & #menu-below</span>

            <Selector
              v-model="selectedStatus"
              label="Workflow status"
              placeholder="Choose status..."
              :options="workflowStatuses"
              option-key="id"
              option-label="label"
              emit-key
              clearable
              no-sort
              :list-props="{ groupBy: statusGroupBy }"
            >
              <template #menu-above>
                <div class="menu-banner">
                  Workflow stages ({{ workflowStatuses.length }})
                </div>
              </template>

              <template #option-group="{ item }">
                <div class="status-group-head">
                  <span>{{ item.label }}</span>
                  <span class="status-group-count">{{ getPhaseCount(item.value) }}</span>
                </div>
              </template>

              <template #option="{ item }">
                <div class="status-option">
                  <span
                    class="color-dot"
                    :style="{ backgroundColor: item.ref.color }"
                  />
                  <div class="status-meta">
                    <span class="status-name">{{ item.ref.label }}</span>
                    <span class="status-desc">{{ item.ref.description }}</span>
                  </div>
                </div>
              </template>

              <template #selection-item="{ item }">
                <div
                  v-if="typeof item === 'object' && item"
                  class="status-selected"
                >
                  <span
                    class="color-dot"
                    :style="{ backgroundColor: item.color }"
                  />
                  <span>{{ item.label }}</span>
                </div>
              </template>

              <template #menu-below>
                <div class="menu-footer">
                  <Btn
                    size="xs"
                    outlined
                    no-uppercase
                    icon="i-lucide:plus"
                    label="Add custom QA stage"
                    @click="handleAddCustomStatus"
                  />
                </div>
              </template>
            </Selector>

            <span class="model-readout">
              status: {{ JSON.stringify(selectedStatus) }} · custom stages added: {{ manageStatusClicks }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="forms-and-late-options"
        title="Native forms & late options"
        description="With name, a native form submits one hidden input per selected key. Picked labels stay after a remote search replaces the options. preselectFirst picks once, also when the options come later."
        defer-height="17rem"
      >
        <div class="section-grid">
          <form
            class="demo-block"
            data-testid="selector-form"
            @submit.prevent="handleOwnersSubmit"
          >
            <span class="demo-label">Remote multi-select with name="owners"</span>

            <Selector
              v-model="selectedOwners"
              name="owners"
              label="Owners"
              placeholder="Search people..."
              option-key="id"
              option-label="name"
              emit-key
              multi
              clearable
              no-filter
              :load-data="{ fnc: loadOwners, onSearch: 150 }"
            />

            <div class="demo-header">
              <span class="model-readout">
                selected: {{ JSON.stringify(selectedOwners) }}
              </span>
              <Btn
                type="submit"
                size="xs"
                outlined
                no-uppercase
                label="Submit form"
              />
            </div>

            <span
              class="model-readout"
              data-testid="selector-form-data"
            >
              form data: {{ ownersFormData }}
            </span>
          </form>

          <div class="demo-block">
            <div class="demo-header">
              <span class="demo-label">preselectFirst with options passed later</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Load regions"
                :disabled="lateRegions.length > 0"
                @click="lateRegions = regionOptions"
              />
            </div>

            <Selector
              v-model="selectedRegion"
              data-testid="late-options-selector"
              name="region"
              label="Region"
              placeholder="Waiting for regions..."
              :options="lateRegions"
              option-key="id"
              option-label="label"
              emit-key
              clearable
              preselect-first
            />

            <span
              class="model-readout"
              data-testid="late-options-value"
            >
              region: {{ JSON.stringify(selectedRegion) }}
            </span>
          </div>

          <div class="demo-block">
            <div class="demo-header">
              <span class="demo-label">preselectFirst with options pushed in place</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Push regions"
                :disabled="pushedRegions.length > 0"
                @click="pushedRegions.push(...regionOptions)"
              />
            </div>

            <Selector
              v-model="selectedPushedRegion"
              data-testid="pushed-options-selector"
              label="Region"
              placeholder="Waiting for regions..."
              :options="pushedRegions"
              option-key="id"
              option-label="label"
              emit-key
              clearable
              preselect-first
            />

            <span
              class="model-readout"
              data-testid="pushed-options-value"
            >
              region: {{ JSON.stringify(selectedPushedRegion) }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
}

.demo-block {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.demo-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.demo-label {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.row-limit-btns {
  display: flex;
  gap: 0.25rem;
}

.color-dot {
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

.chip-inner {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding-inline: 0.25rem;
}

.label-option {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
}

.label-option-name {
  font-weight: 500;
  color: var(--color-ink);
}

.label-option-desc {
  margin-left: auto;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.person-option {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.person-name {
  font-weight: 500;
  color: var(--color-ink);
}

.person-role {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.member-option {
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

.member-avatar--sm {
  width: 1.25rem;
  height: 1.25rem;
  font-size: 0.625rem;
}

.member-meta {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.member-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.member-email {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.member-team {
  flex-shrink: 0;
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--color-subtle);
}

.member-selected {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.menu-banner {
  border-bottom: 1px solid var(--color-line-soft);
  padding: 0.375rem 0.75rem;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-subtle);
}

.status-group-head {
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

.status-group-count {
  font-variant-numeric: tabular-nums;
}

.status-option {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.status-meta {
  display: flex;
  flex-direction: column;
}

.status-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-ink);
}

.status-desc {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.status-selected {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.menu-footer {
  border-top: 1px solid var(--color-line-soft);
  padding: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
