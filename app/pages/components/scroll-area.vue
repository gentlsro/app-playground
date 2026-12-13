<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ScrollAreaState = {
  orientation: 'vertical' | 'horizontal' | 'both'
  type: 'hover' | 'scroll' | 'auto' | 'always'
  stickToEnd: boolean
  itemCount: number
}

type ScrollAreaInstance = {
  update: () => void
  scrollToBottom: () => void
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'scroll-area')!

useHead({ title: meta.name })

const scrollAreaRef = ref<ScrollAreaInstance | null>(null)

const defaults: ScrollAreaState = {
  orientation: 'vertical',
  type: 'hover',
  stickToEnd: false,
  itemCount: 16,
}

const presets: PlaygroundPreset<ScrollAreaState>[] = [
  {
    id: 'vertical',
    label: 'Vertical list',
    props: { orientation: 'vertical', type: 'hover', stickToEnd: false, itemCount: 16 },
  },
  {
    id: 'both-axes',
    label: 'Both axes',
    props: { orientation: 'both', type: 'hover', stickToEnd: false, itemCount: 16 },
  },
  {
    id: 'always',
    label: 'Always visible',
    props: { orientation: 'vertical', type: 'always', stickToEnd: false, itemCount: 16 },
  },
  {
    id: 'stick-to-end',
    label: 'Stick to end',
    props: { orientation: 'vertical', type: 'hover', stickToEnd: true, itemCount: 16 },
  },
  {
    id: 'compact',
    label: 'Compact (no overflow)',
    props: { orientation: 'vertical', type: 'hover', stickToEnd: false, itemCount: 3 },
  },
]

const controls: PlaygroundControl<ScrollAreaState>[] = [
  { key: 'itemCount', type: 'number', min: 0, step: 2 },
  {
    key: 'orientation',
    type: 'select',
    options: [
      { label: 'vertical', value: 'vertical' },
      { label: 'horizontal', value: 'horizontal' },
      { label: 'both', value: 'both' },
    ],
  },
  {
    key: 'type',
    type: 'select',
    options: [
      { label: 'hover', value: 'hover' },
      { label: 'scroll', value: 'scroll' },
      { label: 'auto', value: 'auto' },
      { label: 'always', value: 'always' },
    ],
  },
  { key: 'stickToEnd', type: 'boolean' },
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
  tag: 'ScrollArea',
  defaults,
  presets,
  controls,
})

const items = computed(() => {
  const count = Math.max(0, Math.trunc(Number(state.itemCount) || 0))

  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    title: `Activity entry #${idx + 1}`,
    detail: `Synchronized workspace snapshot revision r${1040 + idx}`,
  }))
})

function handleScrollToBottom() {
  scrollAreaRef.value?.scrollToBottom()
  logEvent('scrollToBottom')
}

function handleUpdate() {
  scrollAreaRef.value?.update()
  logEvent('update')
}

// Dynamic & wide grid section
const dynamicScrollRef = ref<ScrollAreaInstance | null>(null)
const dynamicEntryCount = ref(6)

const dynamicEntries = computed(() =>
  Array.from({ length: dynamicEntryCount.value }, (_, idx) => ({
    id: idx + 1,
    timestamp: `09:${String(idx % 60).padStart(2, '0')}:12`,
    event: `Sync batch #${idx + 1} committed`,
    nodes: `${(idx % 4) + 2} nodes`,
  })),
)

const wideColumns = ['Service', 'Region', 'Latency p50', 'Latency p95', 'Throughput', 'Error rate', 'Status']
const wideRows = Array.from({ length: 10 }, (_, idx) => ({
  id: `svc-${idx + 1}`,
  service: `edge-worker-${String(idx + 1).padStart(2, '0')}`,
  region: ['eu-central-1', 'us-east-1', 'ap-northeast-1'][idx % 3]!,
  p50: `${14 + idx * 2} ms`,
  p95: `${38 + idx * 5} ms`,
  throughput: `${1200 + idx * 140} req/s`,
  errorRate: `${(0.02 + (idx % 3) * 0.01).toFixed(2)}%`,
  status: idx === 4 ? 'Degraded' : 'Healthy',
}))

function addFiveEntries() {
  dynamicEntryCount.value += 5
}

function removeFiveEntries() {
  dynamicEntryCount.value = Math.max(1, dynamicEntryCount.value - 5)
}

function scrollDynamicToBottom() {
  dynamicScrollRef.value?.scrollToBottom()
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
    @update-prop="setProp($event.key as keyof ScrollAreaState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="scroll-area-stage">
      <ScrollArea
        ref="scrollAreaRef"
        data-testid="demo-scroll-area"
        class="scroll-area-viewport"
        :orientation="state.orientation"
        :type="state.type"
        :stick-to-end="state.stickToEnd"
      >
        <div
          class="scroll-area-content"
          :class="{ 'is-wide': state.orientation !== 'vertical' }"
        >
          <div
            v-for="item in items"
            :key="item.id"
            class="scroll-row"
          >
            <span class="scroll-row-title">{{ item.title }}</span>
            <span class="scroll-row-detail">{{ item.detail }}</span>
          </div>
        </div>
      </ScrollArea>

      <div class="scroll-actions">
        <Btn
          data-testid="scroll-to-bottom-btn"
          label="Scroll to bottom"
          size="xs"
          outlined
          no-uppercase
          @click="handleScrollToBottom"
        />
        <Btn
          data-testid="scroll-update-btn"
          label="Refresh scrollbar"
          size="xs"
          outlined
          no-uppercase
          @click="handleUpdate"
        />
        <span
          class="model-readout"
          data-testid="model-value"
        >
          items: {{ items.length }}
        </span>
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="dynamic-and-wide"
        title="Dynamic content & wide horizontal grid"
        description="ScrollArea measures its content as rows are added or removed, keeping the scrollbars in sync, and scrolls on both axes."
      >
        <div class="section-grid">
          <div class="demo-pane">
            <div class="demo-pane-head">
              <span class="demo-pane-title">Live ResizeObserver sync</span>
              <span class="model-readout">entries: {{ dynamicEntries.length }}</span>
            </div>

            <div class="scroll-actions">
              <Btn
                label="Add 5"
                icon="i-lucide:plus"
                size="xs"
                outlined
                no-uppercase
                @click="addFiveEntries"
              />
              <Btn
                label="Remove 5"
                icon="i-lucide:minus"
                size="xs"
                outlined
                no-uppercase
                :disabled="dynamicEntryCount <= 1"
                @click="removeFiveEntries"
              />
              <Btn
                label="Scroll to bottom"
                icon="i-lucide:arrow-down-to-line"
                size="xs"
                outlined
                no-uppercase
                @click="scrollDynamicToBottom"
              />
            </div>

            <ScrollArea
              ref="dynamicScrollRef"
              class="scroll-area-viewport"
              orientation="vertical"
            >
              <div class="scroll-area-content">
                <div
                  v-for="entry in dynamicEntries"
                  :key="entry.id"
                  class="scroll-row"
                >
                  <span class="scroll-row-title">{{ entry.event }}</span>
                  <span class="scroll-row-detail">{{ entry.timestamp }} · {{ entry.nodes }}</span>
                </div>
              </div>
            </ScrollArea>
          </div>

          <div class="demo-pane">
            <div class="demo-pane-head">
              <span class="demo-pane-title">Wide horizontal & vertical grid</span>
              <span class="model-readout">7 cols × {{ wideRows.length }} rows</span>
            </div>

            <ScrollArea
              class="scroll-area-viewport"
            >
              <div class="wide-grid">
                <div class="wide-grid-row wide-grid-row--head">
                  <span
                    v-for="col in wideColumns"
                    :key="col"
                    class="wide-grid-cell"
                  >
                    {{ col }}
                  </span>
                </div>
                <div
                  v-for="row in wideRows"
                  :key="row.id"
                  class="wide-grid-row"
                >
                  <span class="wide-grid-cell wide-grid-cell--strong">{{ row.service }}</span>
                  <span class="wide-grid-cell">{{ row.region }}</span>
                  <span class="wide-grid-cell">{{ row.p50 }}</span>
                  <span class="wide-grid-cell">{{ row.p95 }}</span>
                  <span class="wide-grid-cell">{{ row.throughput }}</span>
                  <span class="wide-grid-cell">{{ row.errorRate }}</span>
                  <span class="wide-grid-cell">
                    <Badge
                      inline
                      :color="row.status === 'Healthy' ? 'positive' : 'warning'"
                    >
                      {{ row.status }}
                    </Badge>
                  </span>
                </div>
              </div>
            </ScrollArea>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.scroll-area-stage {
  display: flex;
  width: 100%;
  max-width: 28rem;
  flex-direction: column;
  gap: 0.75rem;
}

.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
  gap: 1.25rem;
}

.demo-pane {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.625rem;
}

.demo-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.demo-pane-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.scroll-area-viewport {
  height: 14rem;
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.scroll-area-content {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;

  &.is-wide {
    min-width: 38rem;
  }
}

.scroll-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
  font-size: 0.875rem;
}

.scroll-row-title {
  font-weight: 500;
  color: var(--color-ink);
  white-space: nowrap;
}

.scroll-row-detail {
  font-size: 0.75rem;
  color: var(--color-muted);
  text-align: end;
  text-wrap: balance;
}

.wide-grid {
  display: flex;
  min-width: 44rem;
  flex-direction: column;
  padding: 0.5rem;
}

.wide-grid-row {
  display: grid;
  grid-template-columns: 10rem 8rem 6rem 6rem 7rem 5.5rem 6rem;
  align-items: center;
  border-bottom: 1px solid var(--color-line-soft);
  padding: 0.5rem 0.625rem;
  font-size: 0.8125rem;
  color: var(--color-muted);

  &--head {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-subtle);
    background-color: var(--color-surface-alt);
    border-radius: 0.375rem 0.375rem 0 0;
  }
}

.wide-grid-cell {
  white-space: nowrap;

  &--strong {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-weight: 600;
    color: var(--color-ink);
  }
}

.scroll-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.model-readout {
  margin-left: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
