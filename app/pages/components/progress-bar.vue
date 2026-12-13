<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ProgressBarColor = 'primary' | 'secondary' | 'positive' | 'negative' | 'warning' | 'info'

type ProgressBarState = {
  color: ProgressBarColor
  progress: number
  max: number
  size: 'xs' | 'sm' | 'md' | 'lg'
  caption: string
  label: string
  labelPosition: '' | 'inside' | 'top' | 'end'
  indeterminate: boolean
  buffer: number
  segments: number
  striped: boolean
  animatedStripes: boolean
  thresholds: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'progress-bar')!

useHead({ title: meta.name })

const defaults: ProgressBarState = {
  color: 'primary',
  progress: 65,
  max: 100,
  size: 'lg',
  caption: '',
  label: '',
  labelPosition: '',
  indeterminate: false,
  buffer: 0,
  segments: 0,
  striped: false,
  animatedStripes: false,
  thresholds: false,
}

const presets: PlaygroundPreset<ProgressBarState>[] = [
  { id: 'mid', label: '65%', props: { progress: 65 } },
  { id: 'complete', label: 'Complete', props: { color: 'positive', progress: 100, label: 'Done' } },
  { id: 'low', label: 'Starting', props: { progress: 15, label: 'Uploading...' } },
  { id: 'thin', label: 'Thin with caption', props: { size: 'xs', progress: 75, caption: 'Progress' } },
  { id: 'steps', label: 'Steps', props: { size: 'sm', progress: 2, max: 5, segments: 5, caption: 'Onboarding', label: '2 / 5' } },
  { id: 'indeterminate', label: 'Indeterminate', props: { size: 'sm', indeterminate: true, caption: 'Preparing export' } },
  { id: 'buffer', label: 'Buffer', props: { size: 'sm', progress: 30, buffer: 70, caption: 'Streaming', labelPosition: 'end' } },
  { id: 'quota', label: 'Quota thresholds', props: { size: 'sm', progress: 86, thresholds: true, caption: 'Storage', labelPosition: 'end' } },
  { id: 'striped', label: 'Striped', props: { progress: 45, striped: true, animatedStripes: true } },
]

const colorOptions = (['primary', 'secondary', 'positive', 'negative', 'warning', 'info'] as const)
  .map(value => ({ label: value, value }))

const controls: PlaygroundControl<ProgressBarState>[] = [
  { key: 'color', type: 'select', options: colorOptions },
  { key: 'progress', type: 'number', min: 0, step: 5 },
  { key: 'max', type: 'number', min: 1, step: 1 },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs (4px)', value: 'xs' },
      { label: 'sm (8px)', value: 'sm' },
      { label: 'md (24px)', value: 'md' },
      { label: 'lg (32px)', value: 'lg' },
    ],
  },
  { key: 'caption', type: 'text', placeholder: 'Task name above the bar' },
  { key: 'label', type: 'text', placeholder: 'Value text (default: percent)' },
  {
    key: 'labelPosition',
    type: 'select',
    options: [
      { label: 'auto', value: '' },
      { label: 'inside', value: 'inside' },
      { label: 'top', value: 'top' },
      { label: 'end', value: 'end' },
    ],
  },
  { key: 'indeterminate', type: 'boolean' },
  { key: 'buffer', type: 'number', min: 0, step: 5 },
  { key: 'segments', type: 'number', min: 0, max: 20, step: 1 },
  { key: 'striped', type: 'boolean' },
  { key: 'animatedStripes', label: 'animated stripes', type: 'boolean', snippetAttribute: 'striped="animated"' },
  { key: 'thresholds', type: 'boolean', snippetAttribute: ':thresholds="{ warning: 80, negative: 95 }"' },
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
  clearEvents,
} = usePlaygroundState({
  tag: 'ProgressBar',
  defaults,
  presets,
  controls,
})

// Thresholds on the value's own scale: 80% and 95% of `max`
const demoThresholds = computed(() => {
  return state.thresholds ? { warning: state.max * 0.8, negative: state.max * 0.95 } : undefined
})

// Value text formatters: a function receives the raw progress and the normalised details
function fractionLabel(_progress: number | undefined, { value, max }: IProgressBarDetails) {
  return `${value} / ${max}`
}

function tasksLabel(progress?: number) {
  return `${progress} of 100 tasks`
}

function playbackLabel(progress?: number) {
  const seconds = Math.round(progress ?? 0)

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} / 1:40`
}

function quotaLabel(progress?: number) {
  return `${progress} / 100 GB`
}

// Steps section
const STEPS = ['Account', 'Workspace', 'Team', 'Billing', 'Launch']
const step = ref(2)

// Thresholds section
const QUOTAS = [
  { name: 'Documents', used: 42 },
  { name: 'Media', used: 84 },
  { name: 'Backups', used: 97 },
]

// Buffer section
const played = ref(24)
const buffered = ref(58)

// Simulated upload workflow section
type UploadStatus = 'idle' | 'uploading' | 'complete' | 'failed'

const uploadProgress = ref(0)
const uploadStatus = ref<UploadStatus>('idle')
let uploadInterval: ReturnType<typeof setInterval> | undefined

function stopUploadTimer() {
  if (!isNil(uploadInterval)) {
    clearInterval(uploadInterval)
    uploadInterval = undefined
  }
}

function startUpload() {
  stopUploadTimer()
  if (uploadStatus.value === 'complete' || uploadStatus.value === 'failed') {
    uploadProgress.value = 0
  }

  uploadStatus.value = 'uploading'
  uploadInterval = setInterval(() => {
    const next = Math.min(100, uploadProgress.value + 10)
    uploadProgress.value = next

    if (next >= 100) {
      uploadStatus.value = 'complete'
      stopUploadTimer()
    }
  }, 350)
}

function stepUpload() {
  stopUploadTimer()
  const next = Math.min(100, uploadProgress.value + 20)
  uploadProgress.value = next
  uploadStatus.value = next >= 100 ? 'complete' : 'uploading'
}

function failUpload() {
  stopUploadTimer()
  if (uploadProgress.value === 0) {
    uploadProgress.value = 42
  }
  uploadStatus.value = 'failed'
}

function completeUpload() {
  stopUploadTimer()
  uploadProgress.value = 100
  uploadStatus.value = 'complete'
}

function resetUpload() {
  stopUploadTimer()
  uploadProgress.value = 0
  uploadStatus.value = 'idle'
}

const uploadLabel = computed(() => {
  if (uploadStatus.value === 'failed') {
    return `Failed at ${uploadProgress.value}%`
  }

  if (uploadStatus.value === 'complete') {
    return 'Upload complete (100%)'
  }

  if (uploadStatus.value === 'uploading') {
    return `Uploading · ${uploadProgress.value}%`
  }

  return 'Ready (0%)'
})

const uploadStatusText = computed(() => {
  if (uploadStatus.value === 'failed') {
    return 'Connection interrupted while transferring chunk 4/10.'
  }

  if (uploadStatus.value === 'complete') {
    return 'Checksum verified · 48.4 MB stored in eu-central-1.'
  }

  if (uploadStatus.value === 'uploading') {
    const transferred = ((48.4 * uploadProgress.value) / 100).toFixed(1)

    return `Transferring ${transferred} / 48.4 MB...`
  }

  return 'Click Start or +20% to simulate a chunked file upload.'
})

const uploadBarColor = computed<ProgressBarState['color']>(() => {
  if (uploadStatus.value === 'failed') {
    return 'negative'
  }

  if (uploadStatus.value === 'complete') {
    return 'positive'
  }

  return 'primary'
})

const uploadStripes = computed(() => (uploadStatus.value === 'uploading' ? 'animated' : false))

onBeforeUnmount(stopUploadTimer)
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
    @update-prop="setProp($event.key as keyof ProgressBarState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="progress-stage">
      <ProgressBar
        data-testid="demo-progress-bar"
        :color="state.color"
        :progress="state.progress"
        :max="state.max"
        :size="state.size"
        :caption="state.caption || undefined"
        :label="state.label || true"
        :label-position="state.labelPosition || undefined"
        :indeterminate="state.indeterminate"
        :buffer="state.buffer || undefined"
        :segments="state.segments || undefined"
        :striped="state.animatedStripes ? 'animated' : state.striped"
        :thresholds="demoThresholds"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="sizes-and-labels"
        title="Sizes and label placement"
        description="Thin xs and sm bars carry their value on a caption row; md and lg fit it inside, split in colour at the fill edge. The value can also sit at the end."
      >
        <div
          class="demo-grid"
          data-testid="progress-sizes"
        >
          <ProgressBar
            size="xs"
            caption="xs · caption row"
            :progress="75"
            label
          />
          <ProgressBar
            size="sm"
            caption="sm · fraction"
            :progress="2"
            :max="5"
            :label="fractionLabel"
          />
          <ProgressBar
            size="md"
            caption="md · inside"
            :progress="40"
            color="info"
            label
          />
          <ProgressBar
            size="lg"
            :progress="58"
            color="secondary"
            :label="tasksLabel"
          />
          <ProgressBar
            size="sm"
            caption="Value at the end"
            label-position="end"
            :progress="33"
            color="positive"
            label
          />
          <ProgressBar
            size="md"
            label-position="end"
            :progress="90"
            color="warning"
            striped
            label
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="indeterminate-and-buffer"
        title="Indeterminate and buffer"
        description="An unknown duration sweeps instead of filling (a soft fade under reduced motion) and has no aria-valuenow. A buffer adds a lighter fill ahead of the value, as in media playback."
      >
        <div class="demo-grid">
          <ProgressBar
            data-testid="progress-indeterminate"
            size="sm"
            caption="Preparing export"
            :progress="null"
            label="Waiting for the server…"
          />
          <ProgressBar
            size="lg"
            color="info"
            indeterminate
          />
          <div class="demo-stack">
            <ProgressBar
              data-testid="progress-buffer"
              size="xs"
              caption="Playback"
              label-position="end"
              :progress="played"
              :buffer="buffered"
              :label="playbackLabel"
              :max="100"
            />
            <div class="demo-actions">
              <Btn
                label="Play +8s"
                icon="i-lucide:play"
                size="xs"
                outlined
                no-uppercase
                @click="played = Math.min(100, played + 8); buffered = Math.min(100, Math.max(buffered, played + 30))"
              />
              <Btn
                label="Rewind"
                icon="i-lucide:rotate-ccw"
                size="xs"
                outlined
                no-uppercase
                @click="played = 0"
              />
            </div>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="steps"
        title="Steps"
        description="segments splits the bar into equal steps that fill in turn; each segment carries data-state complete, progressing or pending. A buffer splits across the segments the same way."
      >
        <div class="demo-stack">
          <ProgressBar
            data-testid="progress-steps"
            size="sm"
            :caption="`Step ${step} of ${STEPS.length}: ${STEPS[step - 1] ?? 'Done'}`"
            :progress="step"
            :min="0"
            :max="STEPS.length"
            :segments="STEPS.length"
            :color="step >= STEPS.length ? 'positive' : 'primary'"
            :label="fractionLabel"
          />
          <div class="demo-actions">
            <Btn
              label="Back"
              icon="i-lucide:chevron-left"
              size="xs"
              outlined
              no-uppercase
              :disabled="step <= 0"
              @click="step = Math.max(0, step - 1)"
            />
            <Btn
              label="Next"
              icon="i-lucide:chevron-right"
              size="xs"
              no-uppercase
              :disabled="step >= STEPS.length"
              @click="step = Math.min(STEPS.length, step + 1)"
            />
          </div>
          <ProgressBar
            data-testid="progress-segment-buffer"
            size="md"
            :progress="62"
            :buffer="85"
            :segments="10"
            color="info"
            striped="animated"
            caption="Ten blocks, partly filled, buffered ahead"
            label
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="thresholds"
        title="Colour thresholds"
        description="thresholds switches the fill colour as the value rises, here warning from 80 GB and negative from 95 GB."
      >
        <div class="demo-grid">
          <ProgressBar
            v-for="quota in QUOTAS"
            :key="quota.name"
            :data-testid="`progress-quota-${quota.name.toLowerCase()}`"
            size="sm"
            label-position="end"
            :caption="quota.name"
            :progress="quota.used"
            :thresholds="{ warning: 80, negative: 95 }"
            :label="quotaLabel"
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="simulated-upload"
        title="Simulated upload workflow"
        description="Drive ProgressBar state transitions across idle, streaming progress, manual stepping, failure, and completion."
      >
        <div class="upload-card">
          <div class="upload-head">
            <div class="upload-file">
              <span class="upload-filename">archive-2026-q4.tar.gz</span>
              <span class="upload-meta">{{ uploadStatusText }}</span>
            </div>
            <Badge
              inline
              :color="uploadStatus === 'complete'
                ? 'positive'
                : uploadStatus === 'failed'
                  ? 'negative'
                  : uploadStatus === 'uploading'
                    ? 'primary'
                    : 'neutral'"
            >
              {{ uploadStatus }}
            </Badge>
          </div>

          <ProgressBar
            :color="uploadBarColor"
            :progress="uploadProgress"
            :label="uploadLabel"
            :striped="uploadStripes"
          />

          <div class="upload-actions">
            <Btn
              label="Start"
              icon="i-lucide:play"
              size="xs"
              no-uppercase
              :disabled="uploadStatus === 'uploading'"
              @click="startUpload"
            />
            <Btn
              label="+20%"
              size="xs"
              outlined
              no-uppercase
              :disabled="uploadProgress >= 100"
              @click="stepUpload"
            />
            <Btn
              label="Fail"
              size="xs"
              outlined
              no-uppercase
              @click="failUpload"
            />
            <Btn
              label="Complete"
              size="xs"
              outlined
              no-uppercase
              @click="completeUpload"
            />
            <Btn
              label="Reset"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              @click="resetUpload"
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.progress-stage {
  width: 100%;
  max-width: 28rem;
}

.upload-card {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.upload-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.upload-file {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.upload-filename {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.upload-meta {
  font-size: 0.75rem;
  color: var(--color-muted);
}

.upload-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.demo-grid {
  display: grid;
  align-items: end;
  grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr));
  gap: 1.5rem 2rem;
}

.demo-stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.demo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
