<script setup lang="ts">
import type { IBtnUi } from '$uiProps'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type BtnPlaygroundState = {
  label: string
  preset?: 'ADD' | 'SAVE' | 'EDIT' | 'TRASH' | 'CLOSE' | 'DONE' | 'FILTER' | 'SEARCH' | 'HELP'
  size: 'xs' | 'xm' | 'sm' | 'md' | 'lg'
  outlined: boolean
  loading: boolean
  disabled: boolean
  round: boolean
  stacked: boolean
  noUppercase: boolean
  ripple: boolean
  noPressEffect: boolean
  themed: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'btn')!

useHead({ title: meta.name })

const localePath = useLocalePath()

const sectionLinks = [
  { id: 'companion-buttons', title: 'BtnConfirmation & CopyBtn' },
  { id: 'navigation-and-download', title: 'Navigation & slots' },
]

const defaults: BtnPlaygroundState = {
  label: 'Save changes',
  preset: undefined,
  size: 'md',
  outlined: false,
  loading: false,
  disabled: false,
  round: false,
  stacked: false,
  noUppercase: true,
  ripple: false,
  noPressEffect: false,
  themed: false,
}

const presets: PlaygroundPreset<BtnPlaygroundState>[] = [
  {
    id: 'primary',
    label: 'Primary',
    props: { label: 'Save changes', preset: 'SAVE' },
  },
  {
    id: 'theme-slots',
    label: 'Theme slots',
    props: { preset: 'SAVE', themed: true },
  },
  {
    id: 'outlined',
    label: 'Outlined',
    props: { label: 'Edit item', preset: 'EDIT', outlined: true },
  },
  {
    id: 'add',
    label: 'Add',
    props: { label: 'Add record', preset: 'ADD' },
  },
  {
    id: 'destructive',
    label: 'Destructive',
    props: { label: 'Delete', preset: 'TRASH' },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: { label: 'Submitting', preset: 'SAVE', loading: true },
  },
  {
    id: 'stacked',
    label: 'Stacked',
    props: { label: 'Filter', preset: 'FILTER', stacked: true, noUppercase: true },
  },
  {
    id: 'ripple',
    label: 'Ripple',
    props: { label: 'Save changes', preset: 'SAVE', ripple: true, noPressEffect: true },
  },
]

const themedUi = {
  base: 'rounded-full bg-primary px-5 text-on-primary disabled:bg-hover disabled:text-faint',
  icon: 'size-5',
  label: 'font-semibold normal-case tracking-normal',
  loading: 'bg-surface',
  loader: 'size-5',
} satisfies IBtnUi

const controls: PlaygroundControl<BtnPlaygroundState>[] = [
  { key: 'label', type: 'text', placeholder: 'Button label' },
  {
    key: 'preset',
    type: 'select',
    options: [
      { label: 'None', value: undefined },
      { label: 'ADD', value: 'ADD' },
      { label: 'SAVE', value: 'SAVE' },
      { label: 'EDIT', value: 'EDIT' },
      { label: 'TRASH', value: 'TRASH' },
      { label: 'CLOSE', value: 'CLOSE' },
      { label: 'DONE', value: 'DONE' },
      { label: 'FILTER', value: 'FILTER' },
      { label: 'SEARCH', value: 'SEARCH' },
      { label: 'HELP', value: 'HELP' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'xm', value: 'xm' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'themed',
    type: 'boolean',
    label: 'Theme slots',
    snippetAttribute: `:ui="{ ${Object.entries(themedUi).map(([key, value]) => `${key}: '${value}'`).join(', ')} }"`,
  },
  { key: 'outlined', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
  { key: 'round', type: 'boolean' },
  { key: 'stacked', type: 'boolean' },
  { key: 'noUppercase', type: 'boolean' },
  { key: 'ripple', type: 'boolean' },
  { key: 'noPressEffect', type: 'boolean' },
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
  tag: 'Btn',
  defaults,
  presets,
  controls,
})

// Section 1: Companion buttons (BtnConfirmation & CopyBtn)
type BtnConfirmationExposed = {
  showTemporarily: (onCleanup?: () => void) => void
}

const labeledConfirmRef = useTemplateRef<BtnConfirmationExposed>('labeledConfirmRef')
const positiveInsideConfirmRef = useTemplateRef<BtnConfirmationExposed>('positiveInsideConfirmRef')
const negativeInsideConfirmRef = useTemplateRef<BtnConfirmationExposed>('negativeInsideConfirmRef')
const saveCount = ref(0)
const verifyStatus = ref<'idle' | 'verified' | 'failed'>('idle')

const sampleToken = 'gnt_live_9f4a2c8e1b'
const sampleSnapshot = {
  workspace: 'gentl-playground',
  region: 'eu-central',
  flags: ['vapor', 'top-layer-dialogs'],
}

function triggerLabeledSave() {
  saveCount.value += 1
  labeledConfirmRef.value?.showTemporarily()
  logEvent('btn-confirm-save', saveCount.value)
}

function triggerInsideVerify(ok: boolean) {
  verifyStatus.value = ok ? 'verified' : 'failed'
  if (ok) {
    positiveInsideConfirmRef.value?.showTemporarily()
  } else {
    negativeInsideConfirmRef.value?.showTemporarily()
  }
  logEvent('btn-confirm-verify', verifyStatus.value)
}

function formatSnapshot(payload: unknown) {
  return JSON.stringify(payload, null, 2)
}

// Section 2: Navigation, download, and slot composition
const unreadAlerts = ref(4)
const downloadHref = ref<string | undefined>()

onMounted(() => {
  const json = JSON.stringify(sampleSnapshot, null, 2)
  downloadHref.value = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
})

onBeforeUnmount(() => {
  if (downloadHref.value) {
    URL.revokeObjectURL(downloadHref.value)
  }
})

function handleAckAlert() {
  unreadAlerts.value = unreadAlerts.value > 0 ? unreadAlerts.value - 1 : 4
  logEvent('alerts-remaining', unreadAlerts.value)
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
    @update-prop="setProp($event.key as keyof BtnPlaygroundState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <Btn
      data-testid="demo-btn"
      :label="state.label"
      :preset="state.preset"
      :size="state.size"
      :ui="state.themed ? themedUi : undefined"
      :outlined="state.outlined"
      :loading="state.loading"
      :disabled="state.disabled"
      :round="state.round"
      :stacked="state.stacked"
      :no-uppercase="state.noUppercase"
      :ripple="state.ripple"
      :no-press-effect="state.noPressEffect"
      @click="logEvent('click')"
    />

    <template #sections>
      <PlaygroundSection
        id="companion-buttons"
        title="BtnConfirmation & CopyBtn workflows"
        description="Trigger transient inline confirmations via BtnConfirmation.showTemporarily() and copy raw or transformed values with CopyBtn."
      >
        <div class="companion-grid">
          <div class="demo-card">
            <div class="demo-card-title">
              BtnConfirmation (labeled & inside modes)
            </div>
            <p class="demo-card-copy">
              Place BtnConfirmation inside a Btn to show a floating confirmation pill or an in-place animated checkmark
              after an action completes.
            </p>
            <div class="showcase-row">
              <Btn
                preset="SAVE"
                label="Save preferences"
                size="sm"
                outlined
                no-uppercase
                @click="triggerLabeledSave"
              >
                <BtnConfirmation
                  ref="labeledConfirmRef"
                  mode="labeled"
                  position="right"
                  label="Saved"
                />
              </Btn>

              <Btn
                icon="i-material-symbols:verified-outline-rounded"
                label="Verify token"
                size="sm"
                outlined
                no-uppercase
                @click="triggerInsideVerify(true)"
              >
                <BtnConfirmation
                  ref="positiveInsideConfirmRef"
                  mode="inside"
                  type="positive"
                />
              </Btn>

              <Btn
                preset="TRASH"
                label="Simulate failure"
                size="sm"
                outlined
                no-uppercase
                @click="triggerInsideVerify(false)"
              >
                <BtnConfirmation
                  ref="negativeInsideConfirmRef"
                  mode="inside"
                  type="negative"
                />
              </Btn>
            </div>
            <span class="model-readout">
              saves: {{ saveCount }} · verify: {{ verifyStatus }}
            </span>
          </div>

          <div class="demo-card">
            <div class="demo-card-title">
              CopyBtn (clipboard + custom transform)
            </div>
            <p class="demo-card-copy">
              CopyBtn handles clipboard state, swaps to an animated checkmark, and formats payloads via the transform
              prop.
            </p>
            <div class="showcase-row">
              <CopyBtn
                :model-value="sampleToken"
                label="Copy API token"
                position="right"
                size="sm"
                no-uppercase
              />
              <CopyBtn
                :model-value="sampleSnapshot"
                :transform="formatSnapshot"
                label="Copy JSON snapshot"
                position="right"
                size="sm"
                no-uppercase
              />
            </div>
            <span class="model-readout">
              token: {{ sampleToken }}
            </span>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="navigation-and-download"
        title="Navigation links, downloads & slot composition"
        description="Render Btn as a localized Nuxt route link, external target, file download trigger, or custom slotted badge button."
      >
        <div class="showcase-row">
          <Btn
            :to="localePath({ path: '/components/dialog' })"
            label="Dialog playground"
            icon="i-material-symbols:open-in-new-rounded"
            size="sm"
            outlined
            no-uppercase
          />

          <Btn
            to="https://nuxt.com"
            external
            target="_blank"
            rel="noopener noreferrer"
            label="Nuxt Docs"
            icon="i-material-symbols:north-east-rounded"
            size="sm"
            outlined
            no-uppercase
          />

          <Btn
            :to="downloadHref"
            external
            download="workspace-config.json"
            label="Download config.json"
            icon="i-material-symbols:download-rounded"
            size="sm"
            outlined
            no-uppercase
            :tooltip="{ label: 'Downloads the sample workspace snapshot as JSON' }"
          />

          <Btn
            size="sm"
            outlined
            no-uppercase
            @click="handleAckAlert"
          >
            <template #icon>
              <span
                class="i-material-symbols:notifications-outline-rounded slot-icon"
                aria-hidden="true"
              />
            </template>

            <template #label>
              <span class="slot-label">Inbox alerts</span>
            </template>

            <span class="slot-badge">
              {{ unreadAlerts }}
            </span>
          </Btn>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.showcase-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.companion-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
  gap: 1rem;
}

.demo-card {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  border: 1px solid var(--color-line-soft);
  border-radius: 0.5rem;
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.demo-card-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-ink);
}

.demo-card-copy {
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--color-muted);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.slot-icon {
  width: 1rem;
  height: 1rem;
}

.slot-label {
  font-size: 0.8125rem;
  font-weight: 500;
}

.slot-badge {
  display: inline-flex;
  min-width: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background-color: var(--color-primary);
  padding: 0 0.375rem;
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--color-on-primary);
}
</style>
