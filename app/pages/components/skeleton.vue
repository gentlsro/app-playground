<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type SkeletonState = {
  variant: 'wave' | 'blink' | 'pulse'
  animationSpeed: number
  width: string
  height: string
  rounded: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'skeleton')!

useHead({ title: meta.name })

const defaults: SkeletonState = {
  variant: 'wave',
  animationSpeed: 1500,
  width: '16rem',
  height: '1.5rem',
  rounded: true,
}

// Varied widths (percent) so the loading page reads as content rather than stripes
const CARD_TITLE_WIDTHS = [70, 55, 82]
const LIST_ROW_WIDTHS: [number, number][] = [[35, 90], [50, 72], [28, 95], [44, 64], [38, 84]]

const presets: PlaygroundPreset<SkeletonState>[] = [
  { id: 'wave', label: 'Wave', props: { variant: 'wave', animationSpeed: 1500, width: '16rem', height: '1.5rem' } },
  { id: 'blink', label: 'Blink', props: { variant: 'blink', animationSpeed: 1200, width: '16rem', height: '1.5rem' } },
  { id: 'pulse', label: 'Pulse', props: { variant: 'pulse', animationSpeed: 1800, width: '12rem', height: '3rem' } },
  { id: 'block', label: 'Card block', props: { variant: 'wave', animationSpeed: 1500, width: '20rem', height: '4rem' } },
]

const controls: PlaygroundControl<SkeletonState>[] = [
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'wave', value: 'wave' },
      { label: 'blink', value: 'blink' },
      { label: 'pulse', value: 'pulse' },
    ],
  },
  { key: 'animationSpeed', type: 'number', min: 100, step: 100 },
  {
    key: 'width',
    type: 'select',
    options: [
      { label: '4rem', value: '4rem' },
      { label: '12rem', value: '12rem' },
      { label: '16rem', value: '16rem' },
      { label: '20rem', value: '20rem' },
    ],
  },
  {
    key: 'height',
    type: 'select',
    options: [
      { label: '1rem', value: '1rem' },
      { label: '1.5rem', value: '1.5rem' },
      { label: '3rem', value: '3rem' },
      { label: '4rem', value: '4rem' },
    ],
  },
  { key: 'rounded', type: 'boolean' },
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
  tag: 'Skeleton',
  defaults,
  presets,
  controls,
})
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
    @update-prop="setProp($event.key as keyof SkeletonState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="skeleton-stage">
      <Skeleton
        data-testid="demo-skeleton"
        :variant="state.variant"
        :animation-speed="state.animationSpeed"
        :style="{
          width: state.width,
          height: state.height,
          borderRadius: state.rounded ? '0.5rem' : '0',
        }"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="composition"
        title="Card placeholder composition"
        description="Combine multiple Skeleton blocks to match a profile card layout."
      >
        <div class="card-skeleton">
          <Skeleton
            :variant="state.variant"
            :animation-speed="state.animationSpeed"
            class="card-skeleton-avatar"
          />
          <div class="card-skeleton-lines">
            <Skeleton
              :variant="state.variant"
              :animation-speed="state.animationSpeed"
              class="card-skeleton-title"
            />
            <Skeleton
              :variant="state.variant"
              :animation-speed="state.animationSpeed"
              class="card-skeleton-body"
            />
            <Skeleton
              :variant="state.variant"
              :animation-speed="state.animationSpeed"
              class="card-skeleton-short"
            />
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="page"
        title="Loading page"
        description="Many skeletons of different sizes share one wave, so the shine crosses the whole page in step."
      >
        <div
          class="page-skeleton"
          data-testid="page-skeleton"
        >
          <div class="page-skeleton-cards">
            <div
              v-for="card in 3"
              :key="card"
              class="page-skeleton-card"
            >
              <Skeleton
                :variant="state.variant"
                :animation-speed="state.animationSpeed"
                class="page-skeleton-media"
              />
              <Skeleton
                :variant="state.variant"
                :animation-speed="state.animationSpeed"
                class="page-skeleton-line"
                :style="{ width: `${CARD_TITLE_WIDTHS[card - 1]}%` }"
              />
              <Skeleton
                :variant="state.variant"
                :animation-speed="state.animationSpeed"
                class="page-skeleton-line"
              />
            </div>
          </div>

          <div class="page-skeleton-list">
            <div
              v-for="(widths, row) in LIST_ROW_WIDTHS"
              :key="row"
              class="page-skeleton-row"
            >
              <Skeleton
                :variant="state.variant"
                :animation-speed="state.animationSpeed"
                class="card-skeleton-avatar"
              />
              <div class="card-skeleton-lines">
                <Skeleton
                  :variant="state.variant"
                  :animation-speed="state.animationSpeed"
                  class="card-skeleton-title"
                  :style="{ width: `${widths[0]}%` }"
                />
                <Skeleton
                  :variant="state.variant"
                  :animation-speed="state.animationSpeed"
                  class="card-skeleton-body"
                  :style="{ width: `${widths[1]}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.skeleton-stage {
  display: flex;
  min-height: 6rem;
  align-items: center;
  justify-content: center;
}

.card-skeleton {
  display: flex;
  max-width: 24rem;
  align-items: flex-start;
  gap: 0.875rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 1rem;
}

.card-skeleton-avatar {
  height: 3rem;
  width: 3rem;
  flex-shrink: 0;
  border-radius: 9999px;
}

.card-skeleton-lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
}

.card-skeleton-title {
  height: 1.125rem;
  width: 60%;
  border-radius: 0.375rem;
}

.card-skeleton-body {
  height: 0.875rem;
  width: 100%;
  border-radius: 0.375rem;
}

.card-skeleton-short {
  height: 0.875rem;
  width: 75%;
  border-radius: 0.375rem;
}

.page-skeleton {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.page-skeleton-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 1rem;
}

.page-skeleton-card {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.75rem;
}

.page-skeleton-media {
  height: 7rem;
  border-radius: 0.375rem;
}

.page-skeleton-line {
  height: 0.875rem;
  border-radius: 0.375rem;
}

.page-skeleton-list {
  display: flex;
  flex-direction: column;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
}

.page-skeleton-row {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.75rem 1rem;

  & + & {
    border-top: 1px solid var(--color-line-soft);
  }
}
</style>
