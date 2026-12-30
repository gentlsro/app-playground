<script setup lang="ts">
import type { ITreeDmsError } from '#layers/ui/app/components/TreeDms/types/tree-dms-props.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TreeDmsState = {
  label: string
  searchable: boolean
  actionsEnabled: boolean
  contextMenuEnabled: boolean
  dndEnabled: boolean
  noNodeIcon: boolean
  connectors: boolean
  expandedLevelOnInit: number
}

type DemoDmsItem = {
  id: string
  label: string
  name: string
  type: 'folder' | 'file'
  size?: string
  locked?: boolean
  protected?: boolean
  reviewed?: boolean
  children?: DemoDmsItem[]
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'tree-dms')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'crud-and-actions', title: 'CRUD lifecycle & on-request delete confirmation' },
  { id: 'multi-select-actions', title: 'Multi-select & bulk toolbar' },
]

function createInitialDmsItems(): DemoDmsItem[] {
  return [
    {
      id: 'folder-docs',
      label: 'Documents',
      name: 'Documents',
      type: 'folder',
      children: [
        {
          id: 'folder-specs',
          label: 'Specifications',
          name: 'Specifications',
          type: 'folder',
          children: [
            {
              id: 'file-arch',
              label: 'architecture.md',
              name: 'architecture.md',
              type: 'file',
            },
            {
              id: 'file-api',
              label: 'api-contract.json',
              name: 'api-contract.json',
              type: 'file',
            },
          ],
        },
        {
          id: 'file-readme',
          label: 'README.md',
          name: 'README.md',
          type: 'file',
        },
      ],
    },
    {
      id: 'folder-assets',
      label: 'Assets',
      name: 'Assets',
      type: 'folder',
      children: [
        {
          id: 'file-logo',
          label: 'brand-logo.svg',
          name: 'brand-logo.svg',
          type: 'file',
        },
        {
          id: 'file-theme',
          label: 'tokens.css',
          name: 'tokens.css',
          type: 'file',
        },
      ],
    },
    {
      id: 'file-license',
      label: 'LICENSE',
      name: 'LICENSE',
      type: 'file',
    },
  ]
}

const defaults: TreeDmsState = {
  label: 'Workspace Explorer',
  searchable: true,
  actionsEnabled: true,
  contextMenuEnabled: true,
  dndEnabled: true,
  noNodeIcon: false,
  connectors: true,
  expandedLevelOnInit: 1,
}

const presets: PlaygroundPreset<TreeDmsState>[] = [
  {
    id: 'default',
    label: 'Default',
    props: {
      label: 'Workspace Explorer',
      searchable: true,
      actionsEnabled: true,
      contextMenuEnabled: true,
      dndEnabled: true,
      noNodeIcon: false,
      connectors: true,
      expandedLevelOnInit: 1,
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    props: {
      label: '',
      searchable: false,
      actionsEnabled: false,
      contextMenuEnabled: true,
      dndEnabled: false,
      noNodeIcon: true,
      connectors: false,
      expandedLevelOnInit: 2,
    },
  },
  {
    id: 'read-only',
    label: 'No context menu',
    props: {
      label: 'Read-only Tree',
      searchable: true,
      actionsEnabled: true,
      contextMenuEnabled: false,
      dndEnabled: false,
      noNodeIcon: false,
      connectors: true,
      expandedLevelOnInit: 2,
    },
  },
]

const controls: PlaygroundControl<TreeDmsState>[] = [
  { key: 'label', type: 'text', placeholder: 'Header label' },
  { key: 'searchable', type: 'boolean' },
  { key: 'actionsEnabled', type: 'boolean' },
  { key: 'contextMenuEnabled', type: 'boolean' },
  { key: 'dndEnabled', type: 'boolean' },
  { key: 'noNodeIcon', type: 'boolean' },
  { key: 'connectors', type: 'boolean' },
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
  tag: 'TreeDms',
  defaults,
  presets,
  controls,
})

const dmsItems = ref<DemoDmsItem[]>(createInitialDmsItems())
const lastAction = ref('Ready — right-click a node or use header actions')

const modifiers = {
  onItemCreate: ({
    item,
    parent,
  }: {
    item: DemoDmsItem
    parent?: DemoDmsItem | null
  }) => {
    const fallback = item.type === 'folder' ? 'New folder' : 'untitled.txt'
    const nextLabel = item.label.trim() || fallback
    const created: DemoDmsItem = {
      ...item,
      label: nextLabel,
      name: nextLabel,
    }
    const target = parent ? ` in ${parent.label}` : ''
    lastAction.value = `created ${created.type}: ${created.label}${target}`
    logEvent('modifier:onItemCreate', created.label)

    return created
  },
  onItemRename: ({ item }: { item: DemoDmsItem }) => {
    const nextLabel = item.label.trim() || item.name
    const renamed: DemoDmsItem = {
      ...item,
      label: nextLabel,
      name: nextLabel,
    }
    lastAction.value = `renamed ${renamed.type}: ${renamed.label}`
    logEvent('modifier:onItemRename', renamed.label)

    return renamed
  },
  onItemDelete: ({ item }: { item: DemoDmsItem }) => {
    lastAction.value = `deleted ${item.type}: ${item.label}`
    logEvent('modifier:onItemDelete', item.label)
  },
  onItemMove: ({
    item,
    parent,
  }: {
    item: DemoDmsItem
    parent?: DemoDmsItem | null
  }) => {
    const dest = parent ? parent.label : 'root'
    lastAction.value = `moved ${item.label} -> ${dest}`
    logEvent('modifier:onItemMove', `${item.label} -> ${dest}`)

    return item
  },
}

const treeProps = computed(() => ({
  connectors: state.connectors,
  collapseConfig: { expandedLevelOnInit: state.expandedLevelOnInit },
  searchConfig: {
    enabled: state.searchable,
    keepParents: true,
    includeInSearch: false,
    inputProps: {
      autofocus: false,
      placeholder: 'Search files...',
    },
  },
  actionsConfig: { enabled: state.actionsEnabled },
  dndConfig: { enabled: state.dndEnabled },
}))

function handleReset() {
  dmsItems.value = createInitialDmsItems()
  lastAction.value = 'Ready — right-click a node or use header actions'
  reset()
}

// Section 1: CRUD lifecycle with on-request delete confirmation & custom menu
function createCrudDmsItems(): DemoDmsItem[] {
  return [
    {
      id: 'crud-src',
      label: 'src',
      name: 'src',
      type: 'folder',
      children: [
        {
          id: 'crud-app',
          label: 'app.vue',
          name: 'app.vue',
          type: 'file',
          size: '2.4 KB',
          protected: true,
        },
        {
          id: 'crud-notes',
          label: 'scratchpad.md',
          name: 'scratchpad.md',
          type: 'file',
          size: '0.8 KB',
        },
      ],
    },
    {
      id: 'crud-reports',
      label: 'reports',
      name: 'reports',
      type: 'folder',
      children: [
        {
          id: 'crud-q4',
          label: 'q4-summary.pdf',
          name: 'q4-summary.pdf',
          type: 'file',
          size: '412 KB',
          protected: true,
        },
      ],
    },
    {
      id: 'crud-pkg',
      label: 'package.json',
      name: 'package.json',
      type: 'file',
      size: '1.1 KB',
      locked: true,
    },
    {
      id: 'crud-tmp',
      label: 'draft.txt',
      name: 'draft.txt',
      type: 'file',
      size: '0.3 KB',
    },
  ]
}

const crudDmsItems = ref<DemoDmsItem[]>(createCrudDmsItems())
const crudMutationLog = ref<string[]>([
  'Right-click any node: folders & protected files ask confirmation before delete; draft.txt deletes immediately; package.json is locked.',
])
const refuseCrudMutations = ref(false)
let crudSeq = 0

function pushCrudLog(entry: string) {
  crudMutationLog.value = [entry, ...crudMutationLog.value].slice(0, 8)
}

function updateItemInTree(
  items: DemoDmsItem[],
  targetId: string,
  updater: (item: DemoDmsItem) => DemoDmsItem,
): DemoDmsItem[] {
  return items.map(entry => {
    const next = entry.id === targetId ? updater(entry) : entry

    if (next.children?.length) {
      return { ...next, children: updateItemInTree(next.children, targetId, updater) }
    }

    return next
  })
}

async function simulateCrudServer(action: string) {
  await new Promise(resolve => setTimeout(resolve, 220))

  if (refuseCrudMutations.value) {
    throw new Error(`Server refused: ${action}`)
  }
}

function handleCrudError({ error }: ITreeDmsError) {
  pushCrudLog(error instanceof Error ? error.message : String(error))
}

const crudModifiers = {
  onItemCreate: async ({
    item,
    parent,
  }: {
    item: DemoDmsItem
    parent?: DemoDmsItem | null
  }) => {
    const fallback = item.type === 'folder' ? 'new-folder' : 'notes.md'
    const label = item.label.trim() || fallback
    await simulateCrudServer(`create ${label}`)

    const created: DemoDmsItem = {
      ...item,
      id: `srv-${++crudSeq}`,
      label,
      name: label,
      size: item.type === 'file' ? '0.1 KB' : undefined,
    }
    pushCrudLog(`Created ${created.type} "${created.label}" in ${parent?.label ?? 'root'}`)

    return created
  },
  onItemRename: async ({ item }: { item: DemoDmsItem }) => {
    const label = item.label.trim() || item.name
    await simulateCrudServer(`rename ${label}`)

    const renamed: DemoDmsItem = {
      ...item,
      label,
      name: label,
    }
    pushCrudLog(`Renamed ${renamed.type} -> "${renamed.label}"`)

    return renamed
  },
  onItemMove: async ({
    item,
    parent,
  }: {
    item: DemoDmsItem
    parent?: DemoDmsItem | null
  }) => {
    await simulateCrudServer(`move ${item.label}`)
    pushCrudLog(`Moved "${item.label}" -> ${parent?.label ?? 'root'}`)

    return item
  },
  onItemDelete: async ({
    item,
    confirmed,
  }: {
    item: DemoDmsItem
    confirmed?: boolean
  }) => {
    if (!confirmed && (item.type === 'folder' || item.protected)) {
      const reason = item.type === 'folder'
        ? `Folder "${item.label}" may contain nested files. Delete anyway?`
        : `"${item.label}" is marked protected. Permanently delete it?`
      pushCrudLog(`Requested confirmation for "${item.label}"`)

      return { confirm: reason }
    }

    await simulateCrudServer(`delete ${item.label}`)
    pushCrudLog(`Deleted ${item.type} "${item.label}"${confirmed ? ' (confirmed)' : ' (immediate)'}`)
  },
}

const crudContextMenuConfig = {
  enabled: true,
  deleteConfirmation: 'on-request' as const,
  newItem: ({ type }: { type: string }) => ({
    label: type === 'folder' ? 'new-folder' : 'notes.md',
    name: type === 'folder' ? 'new-folder' : 'notes.md',
  }),
  extendOptions: ({ item }: { item?: DemoDmsItem }) => {
    if (item?.type !== 'file') {
      return []
    }

    const lockOption = {
      id: 'toggle-lock',
      size: 'sm' as const,
      noUppercase: true,
      align: 'left' as const,
      icon: item.locked ? 'i-lucide:unlock' : 'i-lucide:lock',
      label: item.locked ? 'Unlock file' : 'Lock file',
      style: 'order: 5;',
      onClick: () => {
        crudDmsItems.value = updateItemInTree(crudDmsItems.value, item.id, entry => ({
          ...entry,
          locked: !entry.locked,
        }))
        pushCrudLog(`${item.locked ? 'Unlocked' : 'Locked'} "${item.label}"`)
        $hide()
      },
    }

    return [lockOption]
  },
  getOptions: ({
    item,
    options,
  }: {
    item?: DemoDmsItem
    options: Array<IBtnProps & { id: string }>
  }) => {
    if (!item?.locked) {
      return options
    }

    return options.filter(option => option.id !== 'rename' && option.id !== 'delete')
  },
}

const crudTreeProps = {
  connectors: true,
  collapseConfig: { expandedLevelOnInit: 2 },
  searchConfig: {
    enabled: true,
    keepParents: true,
    inputProps: { autofocus: false, placeholder: 'Search files...' },
  },
  actionsConfig: { enabled: true },
  dndConfig: { enabled: true },
}

function resetCrudDms() {
  crudDmsItems.value = createCrudDmsItems()
  refuseCrudMutations.value = false
  crudMutationLog.value = ['Reset CRUD workspace to initial files.']
}

// Section 2: Multi-select DMS files with live bulk toolbar
function createMultiDmsItems(): DemoDmsItem[] {
  return [
    {
      id: 'm-contracts',
      label: 'Contracts',
      name: 'Contracts',
      type: 'folder',
      children: [
        { id: 'm-msa', label: 'master-service-agreement.pdf', name: 'master-service-agreement.pdf', type: 'file', size: '1.2 MB', reviewed: true },
        { id: 'm-nda', label: 'mutual-nda.pdf', name: 'mutual-nda.pdf', type: 'file', size: '340 KB' },
        { id: 'm-dpa', label: 'data-processing-addendum.pdf', name: 'data-processing-addendum.pdf', type: 'file', size: '510 KB' },
      ],
    },
    {
      id: 'm-invoices',
      label: 'Invoices',
      name: 'Invoices',
      type: 'folder',
      children: [
        { id: 'm-inv-01', label: 'INV-2026-001.pdf', name: 'INV-2026-001.pdf', type: 'file', size: '124 KB', reviewed: true },
        { id: 'm-inv-02', label: 'INV-2026-002.pdf', name: 'INV-2026-002.pdf', type: 'file', size: '118 KB' },
      ],
    },
    { id: 'm-checklist', label: 'audit-checklist.md', name: 'audit-checklist.md', type: 'file', size: '14 KB' },
  ]
}

type TreeDmsExposed = {
  getStore: () => {
    nodeSelected: Ref<unknown>
  }
}

const multiDmsRef = useTemplateRef<TreeDmsExposed>('multiDmsRef')
const multiDmsItems = ref<DemoDmsItem[]>(createMultiDmsItems())
const multiBulkStatus = ref('Check any files or folders to activate bulk actions.')

const multiTreeProps = {
  connectors: true,
  collapseConfig: { expandedLevelOnInit: 2 },
  searchConfig: {
    enabled: true,
    keepParents: true,
    inputProps: { autofocus: false, placeholder: 'Filter documents...' },
  },
  actionsConfig: { enabled: true },
  selectionConfig: {
    enabled: true,
    multi: true,
    emitKey: true,
    clearable: true,
  },
}

function flattenItems(items: DemoDmsItem[]): DemoDmsItem[] {
  const flat: DemoDmsItem[] = []

  for (const item of items) {
    flat.push(item)

    if (item.children?.length) {
      flat.push(...flattenItems(item.children))
    }
  }

  return flat
}

const selectedMultiIds = computed<string[]>(() => {
  const raw = multiDmsRef.value?.getStore().nodeSelected.value as unknown

  if (Array.isArray(raw)) {
    return raw.map(entry => String(entry))
  }

  if (!isNil(raw)) {
    return [String(raw)]
  }

  return []
})

const selectedMultiItems = computed<DemoDmsItem[]>(() => {
  const all = flattenItems(multiDmsItems.value)
  const idSet = new Set(selectedMultiIds.value)

  return all.filter(item => idSet.has(item.id))
})

function clearMultiSelection() {
  const store = multiDmsRef.value?.getStore()

  if (store) {
    store.nodeSelected.value = []
  }
}

function toggleReviewedSelected() {
  const idSet = new Set(selectedMultiIds.value)

  if (!idSet.size) {
    return
  }

  const walk = (items: DemoDmsItem[]): DemoDmsItem[] =>
    items.map(entry => ({
      ...entry,
      reviewed: idSet.has(entry.id) && entry.type === 'file' ? !entry.reviewed : entry.reviewed,
      children: entry.children ? walk(entry.children) : undefined,
    }))

  multiDmsItems.value = walk(multiDmsItems.value)
  multiBulkStatus.value = `Toggled reviewed badge on ${idSet.size} selected item(s).`
}

function deleteSelectedBulk() {
  const idSet = new Set(selectedMultiIds.value)

  if (!idSet.size) {
    return
  }

  const prune = (items: DemoDmsItem[]): DemoDmsItem[] =>
    items
      .filter(entry => !idSet.has(entry.id))
      .map(entry => ({
        ...entry,
        children: entry.children ? prune(entry.children) : undefined,
      }))

  const count = idSet.size
  multiDmsItems.value = prune(multiDmsItems.value)
  clearMultiSelection()
  multiBulkStatus.value = `Removed ${count} selected item(s) in bulk.`
}

function resetMultiDms() {
  multiDmsItems.value = createMultiDmsItems()
  clearMultiSelection()
  multiBulkStatus.value = 'Reset documents workspace.'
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
    @update-prop="setProp($event.key as keyof TreeDmsState, $event.value as never)"
    @reset="handleReset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="tree-dms-stage">
      <div class="tree-dms-frame">
        <TreeDms
          :key="`tree-dms-${state.expandedLevelOnInit}`"
          v-model="dmsItems"
          data-testid="demo-tree-dms"
          :label="state.label || undefined"
          :no-node-icon="state.noNodeIcon"
          :context-menu-config="{ enabled: state.contextMenuEnabled }"
          :modifiers
          :tree-props
        />
      </div>
      <span
        class="model-readout"
        data-testid="model-value"
      >
        {{ lastAction }} ({{ dmsItems.length }} root items)
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="crud-and-actions"
        title="CRUD lifecycle & on-request delete confirmation"
        description="Right-click items to create, rename, lock/unlock, or delete. With deleteConfirmation set to 'on-request', folders and protected files ask first while regular files delete immediately."
      >
        <div class="section-toolbar">
          <Toggle
            v-model="refuseCrudMutations"
            size="sm"
            label="Simulate server refusal (cancel mutations)"
          />
          <Btn
            size="xs"
            outlined
            no-uppercase
            label="Reset workspace"
            @click="resetCrudDms"
          />
        </div>

        <div class="split-layout">
          <div class="tree-dms-frame tree-dms-frame--section">
            <TreeDms
              v-model="crudDmsItems"
              label="Protected Repository"
              :context-menu-config="crudContextMenuConfig"
              :modifiers="crudModifiers"
              :tree-props="crudTreeProps"
              @error="handleCrudError"
            >
              <template #context-menu-item="{ node }">
                <div class="ctx-header">
                  {{ node?.label ?? 'Repository root' }}
                </div>
              </template>

              <template #prepend="{ node }">
                <span
                  v-if="node.ref.locked"
                  class="i-lucide:lock node-flag node-flag--locked"
                  title="Locked: rename & delete hidden"
                />
                <span
                  v-else-if="node.ref.protected"
                  class="i-lucide:shield-alert node-flag node-flag--protected"
                  title="Protected: prompts before delete"
                />
              </template>

              <template #append="{ node }">
                <span
                  v-if="node.ref.size"
                  class="size-pill"
                >
                  {{ node.ref.size }}
                </span>
              </template>
            </TreeDms>
          </div>

          <div class="side-panel">
            <span class="side-panel-title">Live mutation log</span>
            <ul class="log-list">
              <li
                v-for="(entry, idx) in crudMutationLog"
                :key="idx"
                class="log-item"
              >
                {{ entry }}
              </li>
            </ul>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="multi-select-actions"
        title="Multi-select & bulk toolbar"
        description="Enable multi-select checkboxes via treeProps.selectionConfig, render a live bulk toolbar in #search-below, and inspect getStore().nodeSelected."
      >
        <div class="split-layout">
          <div class="tree-dms-frame tree-dms-frame--section">
            <TreeDms
              ref="multiDmsRef"
              v-model="multiDmsItems"
              label="Document Vault"
              :context-menu-config="{ enabled: true }"
              :tree-props="multiTreeProps"
            >
              <template #search-below>
                <div class="bulk-bar">
                  <span class="bulk-count">
                    {{ selectedMultiIds.length }} selected
                  </span>
                  <div class="bulk-actions">
                    <Btn
                      size="xs"
                      outlined
                      no-uppercase
                      label="Toggle reviewed"
                      :disabled="!selectedMultiIds.length"
                      @click="toggleReviewedSelected"
                    />
                    <Btn
                      size="xs"
                      outlined
                      no-uppercase
                      label="Delete"
                      :disabled="!selectedMultiIds.length"
                      @click="deleteSelectedBulk"
                    />
                    <Btn
                      size="xs"
                      outlined
                      no-uppercase
                      label="Clear"
                      :disabled="!selectedMultiIds.length"
                      @click="clearMultiSelection"
                    />
                  </div>
                </div>
              </template>

              <template #append="{ node }">
                <span
                  v-if="node.ref.reviewed"
                  class="reviewed-pill"
                >
                  reviewed
                </span>
                <span
                  v-else-if="node.ref.size"
                  class="size-pill"
                >
                  {{ node.ref.size }}
                </span>
              </template>
            </TreeDms>
          </div>

          <div class="side-panel">
            <div class="side-panel-head">
              <span class="side-panel-title">Selection summary</span>
              <Btn
                size="xs"
                outlined
                no-uppercase
                label="Reset files"
                @click="resetMultiDms"
              />
            </div>

            <div
              v-if="selectedMultiItems.length"
              class="chip-wrap"
            >
              <Chip
                v-for="item in selectedMultiItems"
                :key="item.id"
                :label="item.label"
              />
            </div>
            <p
              v-else
              class="empty-note"
            >
              No files selected yet. Check any node in the tree to run bulk review or deletion.
            </p>

            <span class="model-readout">
              {{ multiBulkStatus }}
            </span>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.tree-dms-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.tree-dms-frame {
  display: flex;
  height: 22rem;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.tree-dms-frame--section {
  height: 22rem;
}

.tree-dms-frame :deep(.tree) {
  height: 100%;
}

.section-toolbar {
  margin-bottom: 0.875rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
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

.log-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3125rem;
  padding: 0;
  list-style: none;
}

.log-item {
  border-radius: 0.375rem;
  background-color: var(--color-surface);
  padding: 0.375rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.ctx-header {
  border-bottom: 1px solid var(--color-line-soft);
  padding: 0.375rem 0.625rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-subtle);
}

.node-flag {
  font-size: 0.8125rem;
  flex-shrink: 0;
}

.node-flag--locked {
  color: var(--color-warning);
}

.node-flag--protected {
  color: var(--color-primary);
}

.size-pill {
  flex-shrink: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.reviewed-pill {
  flex-shrink: 0;
  border-radius: 9999px;
  background-color: var(--color-positive);
  padding: 0.0625rem 0.4375rem;
  font-size: 0.625rem;
  font-weight: 600;
  color: #fff;
}

.bulk-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.375rem 0.625rem;
}

.bulk-count {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
}

.bulk-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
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

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
