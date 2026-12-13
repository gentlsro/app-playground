<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CornerShapeState = {
  shape: string
  k: number
  radius: string
  scaled: boolean
  morph: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'corner-shape')!

useHead({ title: meta.name })

const defaults: CornerShapeState = {
  shape: 'squircle',
  k: 2,
  radius: '1rem',
  scaled: true,
  morph: false,
}

const presets: PlaygroundPreset<CornerShapeState>[] = [
  { id: 'squircle', label: 'Squircle', props: { shape: 'squircle', radius: '1rem', scaled: true, morph: false } },
  { id: 'smooth', label: 'Smooth', props: { shape: 'smooth', radius: '1rem', scaled: true, morph: false } },
  { id: 'bevel', label: 'Bevel', props: { shape: 'bevel', radius: '0.75rem', scaled: false, morph: false } },
  { id: 'scoop', label: 'Scoop', props: { shape: 'scoop', radius: '1rem', scaled: false, morph: false } },
  { id: 'morph', label: 'Morph', props: { shape: 'squircle', radius: '1.5rem', scaled: false, morph: true } },
]

const controls: PlaygroundControl<CornerShapeState>[] = [
  {
    key: 'shape',
    type: 'select',
    options: [
      ...PLAYGROUND_CORNER_SHAPES.map(shape => ({ label: shape.value, value: shape.id })),
      { label: 'superellipse(k)', value: 'custom' },
    ],
  },
  { key: 'k', label: 'k (custom)', type: 'number', min: -3, max: 6, step: 0.1 },
  {
    key: 'radius',
    type: 'select',
    options: ['0.5rem', '0.75rem', '1rem', '1.5rem', '2rem'].map(value => ({ label: value, value })),
  },
  { key: 'scaled', label: 'Scale radius to match round', type: 'boolean' },
  { key: 'morph', label: 'Morph the hero', type: 'boolean' },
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
  clearEvents,
} = usePlaygroundState({
  tag: 'div',
  defaults,
  presets,
  controls,
})

const isSupported = ref(true)

onMounted(() => {
  isSupported.value = supportsCornerShape()
})

const activeShape = computed(() => PLAYGROUND_CORNER_SHAPES.find(shape => shape.id === state.shape))

const k = computed(() => activeShape.value?.k ?? state.k)

const shapeValue = computed(() => activeShape.value?.value ?? `superellipse(${state.k})`)

const scale = computed(() => (state.scaled ? getCornerScale(k.value) : 1))

/** The radius as drawn: scaled only where `corner-shape` works, so other browsers keep the plain radius */
const drawnRadius = computed(() => (isSupported.value && scale.value !== 1
  ? `calc(${state.radius} * ${scale.value})`
  : state.radius))

const scopeStyle = computed(() => ({
  '--corner-shape': shapeValue.value,
  '--corner-scale': String(scale.value),
  '--demo-radius': drawnRadius.value,
}))

const roundScopeStyle = {
  '--corner-shape': 'round',
  '--corner-scale': '1',
  '--demo-radius': '1rem',
}

const codeSnippet = computed(() => [
  '.card {',
  `  border-radius: ${state.radius === drawnRadius.value ? state.radius : `calc(${state.radius} * ${scale.value})`};`,
  `  corner-shape: ${shapeValue.value};`,
  '}',
].join('\n'))

// The slider runs over the superellipse parameter; landing on a named shape selects it
const SLIDER_MARKS = [
  { value: -1, label: 'scoop' },
  { value: 0, label: 'bevel' },
  { value: 1, label: 'round' },
  { value: 2, label: 'squircle' },
  { value: 3, label: 'crisp' },
]

function handleSlider(value: number | number[] | null) {
  if (typeof value !== 'number') {
    return
  }

  const named = PLAYGROUND_CORNER_SHAPES.find(shape => shape.k === value)
  setProp('k', value)
  setProp('shape', named?.id ?? 'custom')
}

const APP_ICONS = [
  { icon: 'i-lucide:message-circle', label: 'Messages', from: '#34d399', to: '#059669' },
  { icon: 'i-lucide:camera', label: 'Camera', from: '#94a3b8', to: '#475569' },
  { icon: 'i-lucide:music', label: 'Music', from: '#fb7185', to: '#e11d48' },
  { icon: 'i-lucide:map', label: 'Maps', from: '#7dd3fc', to: '#0284c7' },
  { icon: 'i-lucide:calendar', label: 'Calendar', from: '#fdba74', to: '#ea580c' },
  { icon: 'i-lucide:image', label: 'Photos', from: '#c4b5fd', to: '#7c3aed' },
  { icon: 'i-lucide:mail', label: 'Mail', from: '#93c5fd', to: '#2563eb' },
  { icon: 'i-lucide:settings', label: 'Settings', from: '#d4d4d8', to: '#52525b' },
]

const segment = ref('week')
const segmentButtons = [
  { label: 'Day', value: 'day', size: 'xs' as const },
  { label: 'Week', value: 'week', size: 'xs' as const },
  { label: 'Month', value: 'month', size: 'xs' as const },
]
const projectName = ref('Northwind rollout')
const notify = ref(true)
const archived = ref(false)

const sections = [
  { id: 'gallery', title: 'Shape gallery' },
  { id: 'compare', title: 'Against a round corner' },
  { id: 'components', title: 'On real components' },
  { id: 'full', title: 'Pills and circles' },
]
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
    :sections
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof CornerShapeState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div
      class="corner-hero"
      data-corner-shape
      data-testid="corner-hero"
      :style="scopeStyle"
    >
      <div class="corner-hero-glow" />

      <div class="corner-hero-main">
        <div
          class="corner-hero-tile"
          :class="{ 'is-morphing': state.morph }"
          data-testid="corner-hero-tile"
        >
          <span class="i-lucide:squircle corner-hero-tile-icon" />
          <code class="corner-hero-tile-code">
            corner-shape: <strong>{{ state.morph ? 'morphing…' : shapeValue }}</strong>
          </code>
          <span class="corner-hero-tile-meta">radius {{ state.radius }}<template v-if="scale !== 1 && isSupported"> × {{ scale }}</template></span>
        </div>

        <div class="corner-hero-apps">
          <div
            v-for="app in APP_ICONS"
            :key="app.label"
            class="corner-hero-app"
          >
            <span
              class="corner-hero-app-icon"
              :style="{ backgroundImage: `linear-gradient(160deg, ${app.from}, ${app.to})` }"
            >
              <span :class="app.icon" />
            </span>
            <span class="corner-hero-app-label">{{ app.label }}</span>
          </div>
        </div>
      </div>

      <RangeInput
        class="corner-hero-slider"
        label="Superellipse k"
        size="sm"
        show-value
        :model-value="k === -Infinity ? -3 : k"
        :min="-3"
        :max="6"
        :step="0.1"
        :marks="SLIDER_MARKS"
        @update:model-value="handleSlider"
      />
    </div>

    <template #sections>
      <Banner
        v-if="!isSupported"
        label="This browser does not draw corner-shape yet, so every corner here stays round. Open the page in Chrome or Edge 139+."
        variant="warning"
      />

      <PlaygroundSection
        id="gallery"
        title="Shape gallery"
        description="Every corner-shape keyword at the same radius. Pick one to try it on the whole page."
      >
        <div class="corner-gallery">
          <button
            v-for="shape in PLAYGROUND_CORNER_SHAPES"
            :key="shape.id"
            type="button"
            class="corner-gallery-item"
            :class="{ 'is-active': state.shape === shape.id }"
            :data-testid="`corner-gallery-${shape.id}`"
            @click="setProp('shape', shape.id)"
          >
            <span
              class="corner-gallery-swatch"
              :style="{ cornerShape: shape.value }"
            />
            <span class="corner-gallery-name">{{ shape.label }}</span>
            <code class="corner-gallery-value">{{ shape.value }}</code>
          </button>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="compare"
        title="Against a round corner"
        description="The dashed outline is a round corner at the base radius. A squircle at the same radius cuts less of the corner and reads sharper; scaling the radius brings it back to the same visual weight while keeping the smooth curve."
      >
        <div class="corner-compare">
          <figure class="corner-compare-item">
            <div
              class="corner-compare-box"
              :style="{ '--box-radius': state.radius, '--box-radius-base': state.radius, 'cornerShape': shapeValue }"
            />
            <figcaption>{{ shapeValue }} · {{ state.radius }}</figcaption>
          </figure>
          <figure class="corner-compare-item">
            <div
              class="corner-compare-box"
              :style="{ '--box-radius': drawnRadius, '--box-radius-base': state.radius, 'cornerShape': shapeValue }"
            />
            <figcaption>{{ shapeValue }} · {{ state.radius }} × {{ scale }}</figcaption>
          </figure>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="components"
        title="On real components"
        description="The same card twice: on the left with today's round corners, on the right inside a data-corner-shape scope. Inputs, buttons, chips and checkboxes pick the shape up without any change to their code."
      >
        <div class="corner-components">
          <div
            v-for="side in ['round', 'shaped']"
            :key="side"
            class="corner-components-side"
          >
            <span class="corner-components-caption">
              {{ side === 'round' ? 'round (today)' : shapeValue }}
            </span>
            <div
              class="corner-card"
              data-corner-shape
              :data-testid="`corner-card-${side}`"
              :style="side === 'round' ? roundScopeStyle : scopeStyle"
            >
              <div class="corner-card-head">
                <span class="corner-card-avatar">NW</span>
                <div class="corner-card-title">
                  <strong>Northwind</strong>
                  <span>Project settings</span>
                </div>
                <Badge
                  inline
                  color="positive"
                >
                  Live
                </Badge>
              </div>

              <TextInput
                v-model="projectName"
                label="Project name"
                size="sm"
              />

              <ButtonGroup
                v-model="segment"
                variant="segmented"
                :buttons="segmentButtons"
              />

              <div class="corner-card-chips">
                <Chip label="Design" />
                <Chip label="Q3 launch" />
                <Chip
                  label="Priority"
                  has-remove
                />
              </div>

              <div class="corner-card-checks">
                <Checkbox
                  v-model="notify"
                  label="Notify the team"
                />
                <Checkbox
                  v-model="archived"
                  label="Archive when done"
                />
              </div>

              <div class="corner-card-actions">
                <Btn
                  label="Cancel"
                  size="sm"
                  outlined
                  rounded
                  no-uppercase
                />
                <Btn
                  preset="SAVE"
                  label="Save"
                  size="sm"
                  rounded
                  no-uppercase
                />
              </div>
            </div>
          </div>
        </div>

        <div class="corner-loupe">
          <figure
            v-for="side in ['round', 'shaped']"
            :key="side"
            class="corner-loupe-item"
          >
            <div
              class="corner-loupe-lens"
              data-corner-shape
              :style="side === 'round' ? roundScopeStyle : scopeStyle"
            >
              <div class="corner-loupe-zoom">
                <TextInput
                  model-value="Northwind"
                  size="sm"
                  tabindex="-1"
                />
              </div>
            </div>
            <figcaption>{{ side === 'round' ? 'round' : shapeValue }} · input corner × 6</figcaption>
          </figure>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="full"
        title="Pills and circles stay round"
        description="Full rounding is a choice of its own: rounded-full (a round Btn, the pill ButtonGroup, toggles, avatars) keeps a true pill or circle under any shape, at every breakpoint it applies to."
      >
        <div
          class="corner-full"
          data-corner-shape
          data-testid="corner-full"
          :style="scopeStyle"
        >
          <Btn
            label="Round button"
            size="sm"
            round
            outlined
            no-uppercase
          />
          <ButtonGroup
            v-model="segment"
            :buttons="segmentButtons"
          />
          <Toggle
            v-model="notify"
            label="Toggle"
          />
          <span
            class="corner-full-tag rounded-lg md:rounded-full"
            data-testid="corner-full-responsive"
          >
            rounded-lg md:rounded-full
          </span>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
// ---------------------------------------------------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------------------------------------------------

.corner-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  overflow: hidden;
  border-radius: var(--demo-radius);
  background:
    radial-gradient(120% 80% at 0% 0%, color-mix(in oklab, var(--color-primary-ink) 18%, transparent), transparent 60%),
    radial-gradient(90% 70% at 100% 100%, rgb(244 114 182 / 0.16), transparent 60%), var(--color-surface-muted);
  padding: 1.75rem;
}

.corner-hero-glow {
  pointer-events: none;
  position: absolute;
  inset: -40% -10% auto auto;
  height: 18rem;
  width: 18rem;
  border-radius: 9999px;
  background: radial-gradient(closest-side, rgb(129 140 248 / 0.35), transparent);
  filter: blur(8px);
}

.corner-hero-main {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2rem;
}

.corner-hero-tile {
  display: flex;
  height: 13rem;
  width: 13rem;
  flex-shrink: 0;
  flex-direction: column;
  justify-content: space-between;
  border-radius: calc(var(--demo-radius) * 2.5);
  background: linear-gradient(145deg, #6366f1, #a855f7 55%, #ec4899);
  padding: 1.25rem;
  color: white;
  box-shadow:
    0 24px 48px -16px rgb(124 58 237 / 0.55),
    inset 0 1px 0 rgb(255 255 255 / 0.25);
  transition:
    corner-shape 0.4s ease,
    border-radius 0.4s ease;

  &.is-morphing {
    animation: corner-morph 6s ease-in-out infinite;
  }
}

.corner-hero-tile-icon {
  height: 2.25rem;
  width: 2.25rem;
  opacity: 0.9;
}

.corner-hero-tile-code {
  font-size: 0.8125rem;
  line-height: 1.35;
  opacity: 0.85;

  strong {
    display: block;
    font-size: 1.125rem;
    opacity: 1;
  }
}

.corner-hero-tile-meta {
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.75;
}

.corner-hero-apps {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, 4rem);
  gap: 1.25rem 1.5rem;
}

.corner-hero-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
}

.corner-hero-app-icon {
  display: flex;
  height: 3.75rem;
  width: 3.75rem;
  align-items: center;
  justify-content: center;
  border-radius: calc(var(--demo-radius) * 0.9);
  color: white;
  font-size: 1.625rem;
  box-shadow:
    0 6px 14px -6px rgb(15 23 42 / 0.45),
    inset 0 1px 0 rgb(255 255 255 / 0.3);
  transition: transform 0.2s ease;

  &:hover {
    transform: translateY(-3px) scale(1.04);
  }
}

.corner-hero-app-label {
  font-size: 0.6875rem;
  color: var(--color-muted);
}

.corner-hero-slider {
  position: relative;
  max-width: 34rem;
}

@keyframes corner-morph {
  0%,
  100% {
    corner-shape: squircle;
  }

  25% {
    corner-shape: scoop;
  }

  50% {
    corner-shape: bevel;
  }

  75% {
    corner-shape: superellipse(4);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------------------------------------------------

.corner-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
  gap: 0.75rem;
}

.corner-gallery-item {
  display: flex;
  cursor: pointer;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1rem 0.5rem 0.75rem;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.15s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: var(--color-line);
  }

  &.is-active {
    border-color: var(--color-primary-ink);
    box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-primary-ink) 20%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
}

.corner-gallery-swatch {
  height: 4.5rem;
  width: 4.5rem;
  border-radius: 1.5rem;
  background: linear-gradient(145deg, #38bdf8, #6366f1);
  box-shadow: 0 10px 20px -10px rgb(79 70 229 / 0.6);
}

.corner-gallery-name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.corner-gallery-value {
  font-size: 0.6875rem;
  color: var(--color-subtle);
}

// ---------------------------------------------------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------------------------------------------------

.corner-compare {
  display: flex;
  flex-wrap: wrap;
  gap: 2.5rem;
}

.corner-compare-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  margin: 0;

  figcaption {
    font-family: ui-monospace, monospace;
    font-size: 0.75rem;
    color: var(--color-muted);
  }
}

.corner-compare-box {
  position: relative;
  height: 11rem;
  width: 11rem;
  border-radius: calc(var(--box-radius) * 3);
  background: color-mix(in oklab, var(--color-primary-ink) 22%, transparent);
  box-shadow: inset 0 0 0 2px var(--color-primary-ink);

  // The round reference: the base radius, always round
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border: 2px dashed rgb(236 72 153 / 0.85);
    border-radius: calc(var(--box-radius-base, 1rem) * 3);
    corner-shape: round;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------------------------------------------------

.corner-components {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.5rem;
}

.corner-components-side {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.corner-components-caption {
  font-family: ui-monospace, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.corner-card {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  border-radius: var(--demo-radius);
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1.125rem;
  box-shadow: var(--shadow-popover);
}

.corner-card-head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.corner-card-avatar {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: calc(var(--demo-radius) * 0.75);
  background: linear-gradient(145deg, #f59e0b, #ef4444);
  color: white;
  font-size: 0.8125rem;
  font-weight: 700;
}

.corner-card-title {
  display: flex;
  flex: 1;
  flex-direction: column;
  font-size: 0.875rem;
  color: var(--color-ink);

  span {
    font-size: 0.75rem;
    color: var(--color-subtle);
  }
}

.corner-card-chips,
.corner-card-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
}

.corner-card-chips {
  gap: 0.375rem;
}

.corner-loupe {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
  margin-top: 1.5rem;
}

.corner-loupe-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;

  figcaption {
    font-family: ui-monospace, monospace;
    font-size: 0.75rem;
    color: var(--color-subtle);
  }
}

// A window onto the input's top-left corner, magnified with `zoom` so the browser redraws it sharp
.corner-loupe-lens {
  position: relative;
  height: 9rem;
  width: 14rem;
  overflow: hidden;
  border-radius: 1rem;
  border: 1px solid var(--color-line-soft);
  background:
    radial-gradient(circle, var(--color-line-soft) 1px, transparent 1px) 0 0 / 0.75rem 0.75rem,
    var(--color-surface);
  pointer-events: none;
}

.corner-loupe-zoom {
  position: absolute;
  // (offsets on a zoomed element are zoomed too: 0.25rem lands 1.5rem in)
  top: 0.25rem;
  left: 0.25rem;
  width: 20rem;
  zoom: 6;
}

.corner-full {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.5rem;
}

.corner-full-tag {
  border: 1px solid var(--color-line);
  background-color: var(--color-surface-muted);
  padding: 0.375rem 0.875rem;
  font-family: ui-monospace, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.corner-card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>
