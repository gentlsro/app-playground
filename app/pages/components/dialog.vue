<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type DialogState = {
  title: string
  position: 'center' | 'top' | 'bottom' | 'left' | 'right'
  persistent: boolean
  dense: boolean
  noClose: boolean
  noOverlay: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'dialog')!

useHead({ title: meta.name })

const isOpen = ref(false)

const profileOpen = ref(false)
const member = ref('')
const { createDialog, dialogs } = useDialog()

function showProfile() {
  member.value = 'Alex Morgan'
  profileOpen.value = true
}

const sectionLinks = [
  { id: 'directory', title: 'Team directory' },
  { id: 'stacking', title: 'Nested dialogs & menu' },
  { id: 'form-and-scroll', title: 'Scrollable form' },
  { id: 'list', title: 'List in a dialog' },
]

// Section 1: Nested dialogs & menu stacking
const stackPrimaryOpen = ref(false)
const stackNestedOpen = ref(false)
const stackLastAction = ref('No action yet')

const stackMenuActions = [
  { id: 'mfa', label: 'Reset MFA', preset: 'EDIT' as const },
  { id: 'sessions', label: 'Revoke active sessions', preset: 'ARCHIVE' as const },
  { id: 'audit', label: 'Export audit log', preset: 'LAUNCH' as const },
]

// Section 2: Scrollable form with sticky header/footer
const scrollDialogOpen = ref(false)
const listDialogOpen = ref(false)
const listRegion = ref('eu-central')
const releaseForm = reactive({
  version: 'v2.8.0',
  owner: 'ops@gentl.dev',
  region: 'eu-central',
  notes: 'Includes top-layer dialog stacking and sticky footer layout refinements.',
  runSmokeTests: true,
  notifyChannel: true,
})
const lastSubmittedRelease = ref<string>('Not submitted yet')

const regionOptions = [
  { id: 'eu-central', label: 'EU Central (Frankfurt)' },
  { id: 'us-east', label: 'US East (Virginia)' },
  { id: 'ap-northeast', label: 'Asia Pacific (Tokyo)' },
]

const checklistSteps = [
  { id: 1, title: 'Database migrations verified', detail: 'Schema diff reviewed against staging snapshot with zero destructive locks.' },
  { id: 2, title: 'Feature flags audited', detail: 'Rollout percentages match the release plan for canary and GA cohorts.' },
  { id: 3, title: 'Rollback artifact pinned', detail: 'Previous container digest cached across all regional registries.' },
  { id: 4, title: 'Observability alerts armed', detail: 'Error budget and p95 latency monitors active for the next 24 hours.' },
  { id: 5, title: 'Status page draft queued', detail: 'Maintenance summary prepared for external workspace subscribers.' },
]

const defaults: DialogState = {
  title: 'Confirm deployment',
  position: 'center',
  persistent: false,
  dense: false,
  noClose: false,
  noOverlay: false,
}

const presets: PlaygroundPreset<DialogState>[] = [
  { id: 'center', label: 'Centered', props: { title: 'Confirm deployment', position: 'center', persistent: false, dense: false, noClose: false } },
  { id: 'persistent', label: 'Persistent', props: { title: 'Unsaved changes', position: 'center', persistent: true, noClose: false } },
  { id: 'right', label: 'Right sheet', props: { title: 'Inspector details', position: 'right', persistent: false, dense: false } },
  { id: 'bottom', label: 'Bottom sheet', props: { title: 'Quick actions', position: 'bottom', persistent: false, dense: true } },
]

const controls: PlaygroundControl<DialogState>[] = [
  { key: 'title', type: 'text' },
  {
    key: 'position',
    type: 'select',
    options: [
      { label: 'center', value: 'center' },
      { label: 'top', value: 'top' },
      { label: 'bottom', value: 'bottom' },
      { label: 'left', value: 'left' },
      { label: 'right', value: 'right' },
    ],
  },
  { key: 'persistent', type: 'boolean' },
  { key: 'dense', type: 'boolean' },
  { key: 'noClose', type: 'boolean' },
  { key: 'noOverlay', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  codeSnippet: dialogTag,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'Dialog',
  defaults,
  presets,
  controls,
})

const codeSnippet = computed(() => dialogTag.value.replace(' />', `>
  <template #trigger="{ props }">
    <Btn label="Open Dialog" v-bind="props" />
  </template>
</Dialog>`))

function handleStackMenuAction(label: string, hide: () => void) {
  stackLastAction.value = `Menu: ${label}`
  logEvent('stack-menu', label)
  hide()
}

function handleConfirmNestedTransfer() {
  stackLastAction.value = 'Confirmed ownership transfer'
  stackNestedOpen.value = false
  stackPrimaryOpen.value = false
  logEvent('stack-confirm')
}

function handleReleaseSubmit() {
  const regionLabel = regionOptions.find(option => option.id === releaseForm.region)?.label ?? releaseForm.region
  lastSubmittedRelease.value = `${releaseForm.version} → ${regionLabel} (${releaseForm.owner || 'unassigned'})`
  scrollDialogOpen.value = false
  logEvent('form-submit', releaseForm.version)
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
    @update-prop="setProp($event.key as keyof DialogState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <Dialog
      v-model="isOpen"
      data-testid="demo-dialog"
      :title="state.title"
      :position="state.position"
      :persistent="state.persistent"
      :dense="state.dense"
      :no-close="state.noClose"
      :no-overlay="state.noOverlay"
      @show="logEvent('show')"
      @hide="logEvent('hide')"
    >
      <template #trigger="{ props }">
        <Btn
          data-testid="open-dialog-btn"
          label="Open Dialog"
          preset="LAUNCH"
          outlined
          no-uppercase
          v-bind="props"
        />
      </template>

      <div class="dialog-body">
        <p class="dialog-text">
          This modal is rendered using Gentl UI's Dialog component. Adjust position, persistence, and padding in the controls panel.
        </p>
        <div class="dialog-actions">
          <Btn
            label="Close"
            size="sm"
            outlined
            no-uppercase
            @click="isOpen = false"
          />
          <Btn
            label="Confirm"
            preset="SAVE"
            size="sm"
            no-uppercase
            @click="isOpen = false"
          />
        </div>
      </div>
    </Dialog>

    <template #sections>
      <PlaygroundSection
        id="directory"
        title="Team directory"
        description="Details sets the selected member and opens a controlled dialog. Team info uses DialogHost."
      >
        <div class="section-row">
          <h4>Design team</h4>
          <span>Alex Morgan</span>
          <Btn
            label="Details"
            size="sm"
            @click="showProfile"
          />
          <Btn
            label="Team info"
            size="sm"
            outlined
            @click="createDialog({ title: 'Team info', ui: { base: 'h-auto' } })"
          />
          <Dialog
            v-model="profileOpen"
            title="Member profile"
            :ui="{ base: 'h-auto' }"
          >
            <p>{{ member }} · Product designer</p>
            <Btn
              label="Close profile"
              class="mt-4 self-end"
              outlined
              size="sm"
              @click="profileOpen = false"
            />
          </Dialog>
          <DialogHost :dialogs>
            <template #default="{ hide }">
              <p>Design team · 1 member</p>
              <Btn
                label="Done"
                @click="hide()"
              />
            </template>
          </DialogHost>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="stacking"
        title="Nested dialogs & menu stacking"
        description="Open a Menu or a second persistent Dialog from inside Dialog 1 to verify ESC order, backdrop isolation, and z-index layering."
      >
        <div class="section-row">
          <Btn
            label="Open member dialog"
            preset="LAUNCH"
            size="sm"
            outlined
            no-uppercase
            @click="stackPrimaryOpen = true"
          />
          <span class="section-readout">
            Last action: {{ stackLastAction }}
          </span>
        </div>

        <Dialog
          v-model="stackPrimaryOpen"
          title="Edit workspace member"
        >
          <div class="stack-dialog-body">
            <p class="dialog-text">
              Open the quick-actions menu or launch the persistent confirmation dialog on top. Pressing Escape dismisses
              only the topmost layer.
            </p>

            <div class="stack-controls-row">
              <Menu
                title="Member actions"
                placement="bottom-start"
              >
                <template #trigger="{ props: menuTriggerProps }">
                  <Btn
                    v-bind="menuTriggerProps"
                    label="Quick actions"
                    icon="i-material-symbols:more-horiz"
                    size="sm"
                    outlined
                    no-uppercase
                  />
                </template>

                <template #default="{ hide }">
                  <div class="stack-menu-list">
                    <Btn
                      v-for="item in stackMenuActions"
                      :key="item.id"
                      :label="item.label"
                      :preset="item.preset"
                      size="sm"
                      align="left"
                      no-uppercase
                      @click="handleStackMenuAction(item.label, hide)"
                    />
                  </div>
                </template>
              </Menu>

              <Btn
                label="Transfer ownership…"
                preset="TRASH"
                size="sm"
                outlined
                no-uppercase
                @click="stackNestedOpen = true"
              />
            </div>

            <div class="dialog-actions">
              <Btn
                label="Close"
                size="sm"
                outlined
                no-uppercase
                @click="stackPrimaryOpen = false"
              />
            </div>
          </div>
        </Dialog>

        <Dialog
          v-model="stackNestedOpen"
          title="Confirm ownership transfer"
          persistent
        >
          <div class="stack-dialog-body">
            <p class="dialog-text">
              This second dialog is persistent: clicking the backdrop bounces it while keeping the parent dialog intact
              underneath.
            </p>
            <div class="dialog-actions">
              <Btn
                label="Cancel"
                size="sm"
                outlined
                no-uppercase
                @click="stackNestedOpen = false"
              />
              <Btn
                label="Confirm transfer"
                preset="SAVE"
                size="sm"
                no-uppercase
                @click="handleConfirmNestedTransfer"
              />
            </div>
          </div>
        </Dialog>
      </PlaygroundSection>

      <PlaygroundSection
        id="form-and-scroll"
        title="Scrollable form with sticky header & footer"
        description="Constrained maxHeight keeps the dialog header and action footer pinned while the form fields and checklist scroll."
      >
        <div class="section-row">
          <Btn
            label="Open release form"
            preset="EDIT"
            size="sm"
            outlined
            no-uppercase
            @click="scrollDialogOpen = true"
          />
          <span class="section-readout">
            Last submission: {{ lastSubmittedRelease }}
          </span>
        </div>

        <Dialog
          v-model="scrollDialogOpen"
          title="Release deployment checklist"
          max-height="26rem"
          dense
        >
          <form
            class="scroll-form-shell"
            @submit.prevent="handleReleaseSubmit"
          >
            <div class="scroll-form-body">
              <TextInput
                v-model="releaseForm.version"
                label="Release version"
                size="sm"
              />
              <TextInput
                v-model="releaseForm.owner"
                label="Release owner"
                type="email"
                size="sm"
              />
              <Selector
                v-model="releaseForm.region"
                label="Target region"
                :options="regionOptions"
                option-key="id"
                option-label="label"
                emit-key
                no-search
                size="sm"
              />
              <TextArea
                v-model="releaseForm.notes"
                label="Changelog notes"
                :rows="3"
                size="sm"
              />

              <div class="scroll-form-toggles">
                <Toggle
                  v-model="releaseForm.runSmokeTests"
                  label="Run post-deploy smoke suite"
                  size="sm"
                />
                <Toggle
                  v-model="releaseForm.notifyChannel"
                  label="Notify #releases channel"
                  size="sm"
                />
              </div>

              <div class="checklist-box">
                <div class="checklist-heading">
                  Pre-flight verification
                </div>
                <div
                  v-for="step in checklistSteps"
                  :key="step.id"
                  class="checklist-item"
                >
                  <div class="checklist-title">
                    {{ step.id }}. {{ step.title }}
                  </div>
                  <p class="checklist-detail">
                    {{ step.detail }}
                  </p>
                </div>
              </div>
            </div>

            <div class="scroll-form-footer">
              <Btn
                label="Cancel"
                size="sm"
                outlined
                no-uppercase
                @click="scrollDialogOpen = false"
              />
              <Btn
                label="Publish release"
                preset="SAVE"
                size="sm"
                type="submit"
                no-uppercase
              />
            </div>
          </form>
        </Dialog>
      </PlaygroundSection>

      <PlaygroundSection
        id="list"
        title="List in a dialog"
        description="Tab in the list's search moves the focus and the dialog stays open. In the Selector and the menu, Tab closes only that popup."
      >
        <div class="section-row">
          <Btn
            label="Choose regions"
            preset="LAUNCH"
            size="sm"
            outlined
            no-uppercase
            @click="listDialogOpen = true"
          />
        </div>

        <Dialog
          v-model="listDialogOpen"
          title="Deployment regions"
        >
          <div class="stack-dialog-body">
            <List
              :items="regionOptions"
              item-key="id"
              item-label="label"
              class="h-52"
            />

            <div class="stack-controls-row">
              <Selector
                v-model="listRegion"
                label="Primary region"
                :options="regionOptions"
                option-key="id"
                option-label="label"
                emit-key
                size="sm"
              />

              <Menu placement="bottom-start">
                <template #trigger="{ props: menuTriggerProps }">
                  <Btn
                    v-bind="menuTriggerProps"
                    label="Fallback regions"
                    size="sm"
                    outlined
                    no-uppercase
                  />
                </template>

                <List
                  :items="regionOptions"
                  item-key="id"
                  item-label="label"
                  class="h-52 w-64"
                />
              </Menu>
            </div>
          </div>
        </Dialog>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.dialog-body {
  display: flex;
  max-width: 28rem;
  flex-direction: column;
  gap: 1rem;
  padding: 0.5rem;
}

.dialog-text {
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--color-muted);
}

.dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

.section-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
}

.section-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.stack-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.stack-controls-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.stack-menu-list {
  display: flex;
  min-width: 12.5rem;
  flex-direction: column;
  gap: 0.25rem;
}

.scroll-form-shell {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.scroll-form-body {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 0.875rem;
  overflow-y: auto;
  padding: 1rem;
}

.scroll-form-toggles {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.checklist-box {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.75rem;
}

.checklist-heading {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-subtle);
}

.checklist-item {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.checklist-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.checklist-detail {
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.scroll-form-footer {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  border-top: 1px solid var(--color-line-soft);
  background-color: var(--color-elevated, var(--color-surface));
  padding: 0.75rem 1rem;
}
</style>
