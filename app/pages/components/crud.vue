<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CrudState = {
  labels: boolean
  loading: boolean
  showAdd: boolean
  showSave: boolean
  showArchive: boolean
  showDelete: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'crud')!

useHead({ title: meta.name })

const defaults: CrudState = {
  labels: true,
  loading: false,
  showAdd: true,
  showSave: true,
  showArchive: true,
  showDelete: true,
}

const presets: PlaygroundPreset<CrudState>[] = [
  {
    id: 'full',
    label: 'All actions',
    props: { labels: true, loading: false, showAdd: true, showSave: true, showArchive: true, showDelete: true },
  },
  {
    id: 'icons-only',
    label: 'Icons only',
    props: { labels: false, loading: false, showAdd: true, showSave: true, showArchive: true, showDelete: true },
  },
  {
    id: 'save-delete',
    label: 'Save & Delete',
    props: { labels: true, loading: false, showAdd: false, showSave: true, showArchive: false, showDelete: true },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: { labels: true, loading: true, showAdd: true, showSave: true, showArchive: false, showDelete: true },
  },
]

const controls: PlaygroundControl<CrudState>[] = [
  { key: 'labels', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'showAdd', label: 'actions.add', type: 'boolean' },
  { key: 'showSave', label: 'actions.save', type: 'boolean' },
  { key: 'showArchive', label: 'actions.archive', type: 'boolean' },
  { key: 'showDelete', label: 'actions.delete', type: 'boolean' },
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
  tag: 'CrudBtns',
  defaults,
  presets,
  controls,
})

const actions = computed(() => ({
  add: state.showAdd,
  save: state.showSave,
  archive: state.showArchive,
  delete: state.showDelete,
}))

// Section: Realistic entity detail workflow
type EntityRecord = {
  name: string
  owner: string
  plan: string
  notes: string
}

const initialEntity: EntityRecord = {
  name: 'Core Platform EU',
  owner: 'clara@gentl.dev',
  plan: 'enterprise',
  notes: 'Primary production tenant with daily automated backups.',
}

const planOptions = [
  { id: 'starter', label: 'Starter' },
  { id: 'pro', label: 'Pro' },
  { id: 'enterprise', label: 'Enterprise' },
]

const savedEntity = ref<EntityRecord>({ ...initialEntity })
const entityDraft = reactive<EntityRecord>({ ...initialEntity })
const isEntityEditing = ref(false)
const isEntityArchived = ref(false)
const isEntityDeleted = ref(false)
const entityStatusNote = ref('Read mode — click Edit to modify fields.')

function syncDraftFromSaved() {
  entityDraft.name = savedEntity.value.name
  entityDraft.owner = savedEntity.value.owner
  entityDraft.plan = savedEntity.value.plan
  entityDraft.notes = savedEntity.value.notes
}

function handleSaveEntity() {
  savedEntity.value = {
    name: (entityDraft.name ?? '').trim() || savedEntity.value.name,
    owner: (entityDraft.owner ?? '').trim() || savedEntity.value.owner,
    plan: entityDraft.plan,
    notes: entityDraft.notes,
  }
  syncDraftFromSaved()
  isEntityEditing.value = false
  entityStatusNote.value = `Saved "${savedEntity.value.name}" (${savedEntity.value.plan}).`
  logEvent('entity-save', savedEntity.value.name)
}

function handleCancelEntity() {
  syncDraftFromSaved()
  isEntityEditing.value = false
  entityStatusNote.value = 'Edits discarded — reverted to saved record.'
  logEvent('entity-cancel')
}

function handleToggleArchiveEntity() {
  isEntityArchived.value = !isEntityArchived.value
  if (isEntityArchived.value) {
    isEntityEditing.value = false
  }
  entityStatusNote.value = isEntityArchived.value
    ? 'Record archived. Restore it to resume editing.'
    : 'Record restored to active state.'
  logEvent(isEntityArchived.value ? 'entity-archive' : 'entity-restore')
}

function handleDeleteEntity() {
  isEntityDeleted.value = true
  isEntityEditing.value = false
  entityStatusNote.value = 'Record deleted via DeleteBtn confirmation.'
  logEvent('entity-delete', savedEntity.value.name)
}

function handleRestoreDeletedEntity() {
  isEntityDeleted.value = false
  isEntityArchived.value = false
  syncDraftFromSaved()
  entityStatusNote.value = 'Deleted record restored.'
  logEvent('entity-restore-deleted')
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
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof CrudState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <CrudBtns
      data-testid="demo-crud-btns"
      :actions
      :add-to="false"
      :labels="state.labels"
      :loading="state.loading"
      @add="logEvent('add')"
      @save="logEvent('save')"
      @archive="logEvent('archive')"
      @delete="logEvent('delete')"
    />

    <template #sections>
      <PlaygroundSection
        id="entity-workflow"
        title="Entity detail read / edit / delete workflow"
        description="Compose CrudEditBtn, CrudBtnCancel, CrudBtnSave, CrudBtnArchive, and DeleteBtn on a live entity record card."
      >
        <div
          v-if="isEntityDeleted"
          class="entity-deleted-card"
        >
          <p class="entity-deleted-copy">
            <strong>{{ savedEntity.name }}</strong> (#ENT-204) was deleted.
          </p>
          <Btn
            label="Restore record"
            preset="RESTORE"
            size="sm"
            outlined
            no-uppercase
            @click="handleRestoreDeletedEntity"
          />
        </div>

        <div
          v-else
          class="entity-card"
          :class="{ 'is-archived': isEntityArchived }"
        >
          <div class="entity-header">
            <div class="entity-title-group">
              <div class="entity-title-row">
                <h3 class="entity-title">
                  {{ savedEntity.name }}
                </h3>
                <span class="entity-id">#ENT-204</span>
                <span
                  class="entity-badge"
                  :class="isEntityArchived ? 'is-archived' : isEntityEditing ? 'is-editing' : 'is-reading'"
                >
                  {{ isEntityArchived ? 'Archived' : isEntityEditing ? 'Editing' : 'Read-only' }}
                </span>
              </div>
              <span class="entity-note">{{ entityStatusNote }}</span>
            </div>

            <div class="entity-header-actions">
              <CrudBtnArchive
                :is-archived="isEntityArchived"
                :btn-props="{ size: 'sm', outlined: true, noUppercase: true }"
                @archive="handleToggleArchiveEntity"
              />
              <DeleteBtn
                :label="$t('general.delete')"
                size="sm"
                outlined
                confirmation-text="Delete workspace record #ENT-204?"
                @delete="handleDeleteEntity"
              />
            </div>
          </div>

          <div class="entity-fields-grid">
            <TextInput
              v-model="entityDraft.name"
              label="Workspace name"
              :readonly="!isEntityEditing || isEntityArchived"
              size="sm"
            />
            <TextInput
              v-model="entityDraft.owner"
              label="Primary owner"
              type="email"
              :readonly="!isEntityEditing || isEntityArchived"
              size="sm"
            />
            <Selector
              v-model="entityDraft.plan"
              label="Billing plan"
              :options="planOptions"
              option-key="id"
              option-label="label"
              emit-key
              no-search
              :readonly="!isEntityEditing || isEntityArchived"
              size="sm"
            />
            <TextArea
              v-model="entityDraft.notes"
              label="Operational notes"
              :rows="2"
              :readonly="!isEntityEditing || isEntityArchived"
              size="sm"
            />
          </div>

          <div class="entity-footer">
            <div class="entity-footer-controls">
              <CrudBtnCancel
                v-model:is-editing="isEntityEditing"
                :editing="isEntityEditing"
                :disabled="isEntityArchived"
                @cancel="handleCancelEntity"
              />
              <CrudBtnSave
                :disabled="!isEntityEditing || isEntityArchived"
                :btn-props="{ noUppercase: true }"
                @save="handleSaveEntity"
              />
              <CrudEditBtn
                v-model:is-editing="isEntityEditing"
                :editing="isEntityEditing"
                :disabled="isEntityArchived"
              />
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.entity-deleted-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border: 1px dashed var(--color-line);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1.25rem;
}

.entity-deleted-copy {
  font-size: 0.875rem;
  color: var(--color-muted);
}

.entity-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;

  &.is-archived {
    opacity: 0.85;
  }
}

.entity-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.entity-title-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.entity-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.entity-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
}

.entity-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.entity-badge {
  border-radius: 9999px;
  background-color: var(--color-surface-muted);
  padding: 0.0625rem 0.5rem;
  font-size: 0.6875rem;
  font-weight: 600;

  &.is-reading {
    color: var(--color-muted);
  }

  &.is-editing {
    color: var(--color-primary-ink);
  }

  &.is-archived {
    color: var(--color-subtle);
  }
}

.entity-note {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.entity-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.entity-fields-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 0.75rem;
}

.entity-footer {
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--color-line-soft);
  padding-top: 0.75rem;
}

.entity-footer-controls {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: var(--radius-custom, 0.5rem);
}
</style>
