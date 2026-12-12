<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type ResizeHandle = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se'

type ElementMovementState = {
  title: string
  handleSet: 'all' | 'corners' | 'edges' | 'east-south'
  constrainToPage: boolean
  initialX: number
  initialY: number
  minW: number
  minH: number
  maxW: number
  maxH: number
}

const HANDLE_SETS: Record<ElementMovementState['handleSet'], ResizeHandle[]> = {
  'all': ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'],
  'corners': ['nw', 'ne', 'sw', 'se'],
  'edges': ['n', 'e', 's', 'w'],
  'east-south': ['e', 's', 'se'],
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'element-movement')!

useHead({ title: meta.name })

const sectionLinks = [
  { id: 'resizable-workspace-card', title: 'Resizable workspace preview pane' },
  { id: 'multi-window-canvas', title: 'Multi-window canvas (Move + Resize)' },
]

const defaults: ElementMovementState = {
  title: 'Floating panel',
  handleSet: 'all',
  constrainToPage: true,
  initialX: 32,
  initialY: 28,
  minW: 160,
  minH: 100,
  maxW: 420,
  maxH: 240,
}

const presets: PlaygroundPreset<ElementMovementState>[] = [
  {
    id: 'all',
    label: 'All 8 handles',
    props: {
      title: 'Floating panel',
      handleSet: 'all',
      constrainToPage: true,
      initialX: 32,
      initialY: 28,
      minW: 160,
      minH: 100,
      maxW: 420,
      maxH: 240,
    },
  },
  {
    id: 'corners',
    label: 'Corners only',
    props: {
      title: 'Corner-resizable card',
      handleSet: 'corners',
      constrainToPage: true,
      initialX: 48,
      initialY: 36,
      minW: 160,
      minH: 100,
      maxW: 420,
      maxH: 240,
    },
  },
  {
    id: 'edges',
    label: 'Edges only',
    props: {
      title: 'Edge-resizable pane',
      handleSet: 'edges',
      constrainToPage: true,
      initialX: 48,
      initialY: 36,
      minW: 160,
      minH: 100,
      maxW: 420,
      maxH: 240,
    },
  },
  {
    id: 'east-south',
    label: 'East & South',
    props: {
      title: 'Anchored inspector',
      handleSet: 'east-south',
      constrainToPage: true,
      initialX: 24,
      initialY: 24,
      minW: 160,
      minH: 100,
      maxW: 400,
      maxH: 240,
    },
  },
  {
    id: 'offset',
    label: 'Offset start',
    props: {
      title: 'Toolbar',
      handleSet: 'all',
      constrainToPage: true,
      initialX: 200,
      initialY: 96,
      minW: 160,
      minH: 100,
      maxW: 420,
      maxH: 240,
    },
  },
]

const controls: PlaygroundControl<ElementMovementState>[] = [
  { key: 'title', type: 'text', placeholder: 'Handle label' },
  {
    key: 'handleSet',
    label: 'Resize handles',
    type: 'select',
    options: [
      { label: 'All (8)', value: 'all' },
      { label: 'Corners (4)', value: 'corners' },
      { label: 'Edges (4)', value: 'edges' },
      { label: 'East & South (3)', value: 'east-south' },
    ],
  },
  { key: 'initialX', label: 'Start X', type: 'number', min: 0, step: 16 },
  { key: 'initialY', label: 'Start Y', type: 'number', min: 0, step: 16 },
  { key: 'minW', type: 'number', min: 0, step: 20 },
  { key: 'minH', type: 'number', min: 0, step: 20 },
  { key: 'maxW', type: 'number', min: 0, step: 20 },
  { key: 'maxH', type: 'number', min: 0, step: 20 },
  { key: 'constrainToPage', type: 'boolean' },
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
  tag: 'ElementMove',
  defaults,
  presets,
  controls,
})

const DEFAULT_W = 240
const DEFAULT_H = 140

const arenaEl = useTemplateRef<HTMLDivElement>('arenaEl')
const { width: arenaWidth, height: arenaHeight } = useElementSize(arenaEl)

const dimensions = ref<{ x?: number | null, y?: number | null, w?: number | null, h?: number | null }>({
  x: state.initialX,
  y: state.initialY,
  w: DEFAULT_W,
  h: DEFAULT_H,
})

const activeHandles = computed(() => HANDLE_SETS[state.handleSet])

const limits = computed(() => ({
  minW: state.minW,
  minH: state.minH,
  maxW: state.maxW,
  maxH: state.maxH,
}))

const maxX = computed(() => {
  const available = arenaWidth.value > 0 ? arenaWidth.value : 640

  return Math.max(0, Math.floor(available - (dimensions.value.w ?? DEFAULT_W)))
})

const maxY = computed(() => {
  const available = arenaHeight.value > 0 ? arenaHeight.value : 320

  return Math.max(0, Math.floor(available - (dimensions.value.h ?? DEFAULT_H)))
})

function clampPosition(x: number | null | undefined, y: number | null | undefined) {
  return {
    x: Math.min(Math.max(0, x ?? 0), maxX.value),
    y: Math.min(Math.max(0, y ?? 0), maxY.value),
  }
}

watch(
  () => [state.initialX, state.initialY],
  ([x, y]) => {
    const next = clampPosition(x, y)
    dimensions.value = {
      ...dimensions.value,
      x: next.x,
      y: next.y,
    }
  },
)

watch(
  () => [dimensions.value.x, dimensions.value.y, dimensions.value.w, dimensions.value.h, maxX.value, maxY.value] as const,
  ([x, y, w, h]) => {
    const next = clampPosition(x, y)
    if (next.x !== (x ?? 0)) {
      dimensions.value.x = next.x
    }
    if (next.y !== (y ?? 0)) {
      dimensions.value.y = next.y
    }

    logEvent('update:dimensions', {
      x: Math.round(next.x),
      y: Math.round(next.y),
      w: Math.round(w ?? DEFAULT_W),
      h: Math.round(h ?? DEFAULT_H),
    })
  },
)

const clampedX = computed(() => Math.min(Math.max(0, dimensions.value.x ?? 0), maxX.value))
const clampedY = computed(() => Math.min(Math.max(0, dimensions.value.y ?? 0), maxY.value))

function resetBox() {
  const next = clampPosition(state.initialX, state.initialY)
  dimensions.value = {
    x: next.x,
    y: next.y,
    w: DEFAULT_W,
    h: DEFAULT_H,
  }
}

function handlePlaygroundReset() {
  reset()
  resetBox()
}

// Section 1: Resizable workspace preview pane
const WORKSPACE_LIMITS = {
  minW: 220,
  minH: 150,
  maxW: 480,
  maxH: 300,
}

const workspaceDims = ref<{ x?: number | null, y?: number | null, w?: number | null, h?: number | null }>({
  x: 0,
  y: 0,
  w: 320,
  h: 196,
})

const workspaceWidth = computed(() => Math.round(workspaceDims.value.w ?? 320))
const workspaceHeight = computed(() => Math.round(workspaceDims.value.h ?? 196))

const clampFlags = computed(() => {
  const flags: string[] = []
  if (workspaceWidth.value <= WORKSPACE_LIMITS.minW) {
    flags.push('Min width')
  } else if (workspaceWidth.value >= WORKSPACE_LIMITS.maxW) {
    flags.push('Max width')
  }

  if (workspaceHeight.value <= WORKSPACE_LIMITS.minH) {
    flags.push('Min height')
  } else if (workspaceHeight.value >= WORKSPACE_LIMITS.maxH) {
    flags.push('Max height')
  }

  return flags
})

function resetWorkspaceCard() {
  workspaceDims.value = { x: 0, y: 0, w: 320, h: 196 }
}

// Section 2: Multi-window canvas combining ElementMove + ElementResize
type CanvasWindow = {
  id: string
  title: string
  subtitle: string
  zIndex: number
  dimensions: { x?: number | null, y?: number | null, w?: number | null, h?: number | null }
}

const canvasEl = useTemplateRef<HTMLDivElement>('canvasEl')
const { width: canvasWidth, height: canvasHeight } = useElementSize(canvasEl)
const topZIndex = ref(2)

function createInitialWindows(): CanvasWindow[] {
  return [
    {
      id: 'inspector',
      title: 'Inspector',
      subtitle: 'Drag header or any corner/edge',
      zIndex: 1,
      dimensions: { x: 24, y: 24, w: 230, h: 148 },
    },
    {
      id: 'layers',
      title: 'Layers',
      subtitle: 'Click to bring to front',
      zIndex: 2,
      dimensions: { x: 280, y: 64, w: 220, h: 148 },
    },
  ]
}

const windows = ref<CanvasWindow[]>(createInitialWindows())

function focusWindow(win: CanvasWindow) {
  topZIndex.value += 1
  win.zIndex = topZIndex.value
}

function getWindowStyle(win: CanvasWindow) {
  const w = Math.round(win.dimensions.w ?? 220)
  const h = Math.round(win.dimensions.h ?? 148)
  const availW = canvasWidth.value > 0 ? canvasWidth.value : 640
  const availH = canvasHeight.value > 0 ? canvasHeight.value : 288
  const x = Math.min(Math.max(0, Math.round(win.dimensions.x ?? 0)), Math.max(0, availW - w))
  const y = Math.min(Math.max(0, Math.round(win.dimensions.y ?? 0)), Math.max(0, availH - h))

  return {
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`,
    zIndex: win.zIndex,
  }
}

function resetCanvasLayout() {
  topZIndex.value = 2
  windows.value = createInitialWindows()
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
    @update-prop="setProp($event.key as keyof ElementMovementState, $event.value as never)"
    @reset="handlePlaygroundReset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="movement-stage">
      <div
        ref="arenaEl"
        class="movement-arena"
      >
        <div
          data-testid="demo-element-movement"
          class="movement-box"
          :style="{
            left: `${clampedX}px`,
            top: `${clampedY}px`,
            width: `${dimensions.w ?? DEFAULT_W}px`,
            height: `${dimensions.h ?? DEFAULT_H}px`,
          }"
        >
          <ElementResize
            v-model:dimensions="dimensions"
            class="movement-resize"
            :handles="activeHandles"
            :constrain-to-page="state.constrainToPage"
            :limits
          />

          <ElementMove v-model:dimensions="dimensions">
            <div class="move-handle">
              <span class="move-handle-icon i-lucide:grip-horizontal" />
              <span class="truncate">{{ state.title }}</span>
            </div>
          </ElementMove>

          <div class="movement-body">
            <span class="movement-hint">Drag the header to move, or any edge/corner to resize.</span>
            <span class="movement-handles-list">{{ activeHandles.join(' · ') }}</span>
          </div>
        </div>
      </div>

      <div class="movement-footer">
        <span
          class="model-readout"
          data-testid="model-value"
        >
          x: {{ Math.round(dimensions.x ?? 0) }}px, y: {{ Math.round(dimensions.y ?? 0) }}px · {{ Math.round(dimensions.w ?? 0) }} × {{ Math.round(dimensions.h ?? 0) }} px
        </span>
        <Btn
          label="Reset box"
          icon="i-lucide:rotate-ccw"
          size="xs"
          outlined
          no-uppercase
          @click="resetBox"
        />
      </div>
    </div>

    <template #sections>
      <PlaygroundSection
        id="resizable-workspace-card"
        title="Resizable workspace preview pane"
        description="Drag the east, south, or southeast handle to inspect live W × H dimensions and min/max clamping feedback."
      >
        <div class="workspace-demo">
          <div class="workspace-toolbar">
            <span class="model-readout">
              {{ workspaceWidth }} × {{ workspaceHeight }} px (bounds: {{ WORKSPACE_LIMITS.minW }}–{{ WORKSPACE_LIMITS.maxW }} × {{ WORKSPACE_LIMITS.minH }}–{{ WORKSPACE_LIMITS.maxH }})
            </span>
            <div class="workspace-badges">
              <Badge
                v-for="flag in clampFlags"
                :key="flag"
                inline
                color="warning"
              >
                {{ flag }}
              </Badge>
              <Badge
                v-if="clampFlags.length === 0"
                inline
                color="positive"
              >
                Within bounds
              </Badge>
              <Btn
                label="Reset size"
                icon="i-lucide:rotate-ccw"
                size="xs"
                outlined
                no-uppercase
                @click="resetWorkspaceCard"
              />
            </div>
          </div>

          <div class="workspace-canvas">
            <div
              class="workspace-card"
              :style="{
                width: `${workspaceWidth}px`,
                height: `${workspaceHeight}px`,
              }"
            >
              <ElementResize
                v-model:dimensions="workspaceDims"
                :handles="['e', 's', 'se']"
                :limits="WORKSPACE_LIMITS"
                :constrain-to-page="false"
              />

              <div class="workspace-card-head">
                <span class="workspace-card-title">Inspector preview</span>
                <span class="workspace-card-dims">{{ workspaceWidth }} × {{ workspaceHeight }}</span>
              </div>

              <div class="workspace-card-body">
                <div class="workspace-metric">
                  <span>Layout mode</span>
                  <strong>{{ workspaceWidth >= 360 ? 'Two-column' : 'Compact' }}</strong>
                </div>
                <div class="workspace-metric">
                  <span>Density</span>
                  <strong>{{ workspaceHeight >= 220 ? 'Expanded' : 'Tight' }}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="multi-window-canvas"
        title="Multi-window canvas (Move + Resize)"
        description="Two independent panels sharing ElementMove and ElementResize with click-to-front stacking."
      >
        <div class="workspace-demo">
          <div class="workspace-toolbar">
            <span class="model-readout">
              {{ windows.map(w => `${w.title}: ${Math.round(w.dimensions.w ?? 0)}×${Math.round(w.dimensions.h ?? 0)}`).join(' | ') }}
            </span>
            <Btn
              label="Reset layout"
              icon="i-lucide:rotate-ccw"
              size="xs"
              outlined
              no-uppercase
              @click="resetCanvasLayout"
            />
          </div>

          <div
            ref="canvasEl"
            class="multi-canvas"
          >
            <div
              v-for="win in windows"
              :key="win.id"
              class="movement-box"
              :style="getWindowStyle(win)"
              @pointerdown="focusWindow(win)"
            >
              <ElementResize
                v-model:dimensions="win.dimensions"
                :handles="['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se']"
                :limits="{ minW: 160, minH: 100, maxW: 360, maxH: 220 }"
                :constrain-to-page="false"
              />

              <ElementMove v-model:dimensions="win.dimensions">
                <div class="move-handle">
                  <span class="move-handle-icon i-lucide:grip-horizontal" />
                  <span class="truncate">{{ win.title }}</span>
                  <span class="ml-auto font-mono text-[10px] font-normal text-subtle">
                    {{ Math.round(win.dimensions.w ?? 0) }}×{{ Math.round(win.dimensions.h ?? 0) }}
                  </span>
                </div>
              </ElementMove>

              <div class="movement-body">
                <span class="movement-hint">{{ win.subtitle }}</span>
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.movement-stage {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.movement-arena {
  position: relative;
  height: 20rem;
  width: 100%;
  overflow: hidden;
  border-radius: var(--radius-custom);
  border: 1px dashed var(--color-line);
  background-color: var(--color-surface-alt);
}

.multi-canvas {
  position: relative;
  height: 18rem;
  width: 100%;
  overflow: hidden;
  border-radius: var(--radius-custom);
  border: 1px dashed var(--color-line-soft);
  background-color: var(--color-surface-alt);
}

.movement-box {
  position: absolute;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-custom);
  border: 1px solid var(--color-primary-line);
  background-color: var(--color-surface);
  box-shadow: 0 4px 12px rgb(0 0 0 / 0.08);
}

.movement-resize
  :deep(
    [data-resize-corner]:is(
        [data-resize-corner='nw'],
        [data-resize-corner='ne'],
        [data-resize-corner='sw'],
        [data-resize-corner='se']
      )::after
  ) {
  position: absolute;
  inset: 0;
  width: 0.25rem;
  height: 0.25rem;
  margin: auto;
  border-radius: 50%;
  background-color: var(--color-primary-ink);
  content: '';
}

.move-handle {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  border-top-left-radius: calc(var(--radius-custom) - 1px);
  border-top-right-radius: calc(var(--radius-custom) - 1px);
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.375rem 0.625rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
  cursor: move;
  user-select: none;
}

.move-handle-icon {
  width: 0.875rem;
  height: 0.875rem;
  flex-shrink: 0;
  color: var(--color-subtle);
}

.movement-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.625rem 0.75rem;
  user-select: none;
}

.movement-hint {
  font-size: 0.75rem;
  line-height: 1.35;
  color: var(--color-muted);
}

.movement-handles-list {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

.movement-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.workspace-demo {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.workspace-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.workspace-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.workspace-canvas {
  overflow-x: auto;
  border-radius: var(--radius-custom);
  border: 1px dashed var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.workspace-card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--radius-custom);
  border: 1px solid var(--color-primary-line);
  background-color: var(--color-surface);
  user-select: none;
}

.workspace-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem 0.75rem;
}

.workspace-card-title {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-ink);
}

.workspace-card-dims {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  color: var(--color-subtle);
}

.workspace-card-body {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 0.5rem;
  padding: 0.75rem;
}

.workspace-metric {
  display: flex;
  flex: 1 1 8rem;
  flex-direction: column;
  gap: 0.125rem;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.5rem;
  font-size: 0.75rem;
  color: var(--color-muted);

  strong {
    color: var(--color-ink);
  }
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}
</style>
