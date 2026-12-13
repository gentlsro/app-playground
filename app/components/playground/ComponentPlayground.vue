<script setup lang="ts">
import type {
  PlaygroundComponentMeta,
  PlaygroundControl,
  PlaygroundEventEntry,
  PlaygroundPreset,
} from '~/types/playground.type'

type PlaygroundSectionLink = {
  id: string
  title: string
}

type IProps = {
  meta: PlaygroundComponentMeta
  state: Record<string, unknown>
  controls: PlaygroundControl<Record<string, unknown>>[]
  presets: PlaygroundPreset<Record<string, unknown>>[]
  activePresetId?: string
  isIsolated?: boolean
  codeSnippet: string
  syncedUrl: string
  events?: PlaygroundEventEntry[]
  sections?: PlaygroundSectionLink[]
}

const props = defineProps<IProps>()

const emit = defineEmits<{
  (e: 'apply-preset', id: string): void
  (e: 'update-prop', payload: { key: string, value: unknown }): void
  (e: 'reset'): void
  (e: 'toggle-isolated'): void
  (e: 'clear-events'): void
}>()

const textControls = computed(() =>
  props.controls.filter(c => c.type !== 'boolean'),
)

const booleanControls = computed(() =>
  props.controls.filter(c => c.type === 'boolean'),
)

function getSelectOptions(control: PlaygroundControl<Record<string, unknown>>) {
  return (control.options ?? []).map(opt => ({
    id: isNil(opt.value) ? '__none__' : String(opt.value),
    label: opt.label,
    rawValue: opt.value,
  }))
}

function getSelectModel(control: PlaygroundControl<Record<string, unknown>>) {
  const current = props.state[control.key]

  return isNil(current) ? '__none__' : String(current)
}

function handleSelectUpdate(
  control: PlaygroundControl<Record<string, unknown>>,
  val: unknown,
) {
  const matched = (control.options ?? []).find(
    opt => (isNil(opt.value) ? '__none__' : String(opt.value)) === String(val ?? '__none__'),
  )
  emit('update-prop', {
    key: control.key,
    value: matched ? matched.value : undefined,
  })
}
</script>

<template>
  <!-- Isolated canvas mode for E2E & visual testing -->
  <div
    v-if="isIsolated"
    class="playground-isolated-stage"
    data-testid="playground-stage"
  >
    <slot />
  </div>

  <!-- Standard interactive playground -->
  <div
    v-else
    class="playground-page"
  >
    <header
      class="playground-page-header"
      data-testid="playground-header"
    >
      <div class="playground-header-main">
        <div class="playground-breadcrumb">
          {{ meta.categoryLabel }} / {{ meta.name }}
        </div>
        <div class="playground-title-row">
          <h1 class="playground-title">
            {{ meta.name }}
          </h1>
          <span class="playground-tag">{{ meta.tag }}</span>
        </div>
      </div>

      <div class="playground-header-actions">
        <span
          class="playground-url-pill"
          data-testid="playground-url"
          title="Synced URL state for sharing and Playwright E2E"
        >
          {{ syncedUrl }}
        </span>
        <Btn
          data-testid="playground-isolate"
          label="Isolate"
          icon="i-material-symbols:fullscreen-rounded"
          size="xs"
          outlined
          no-uppercase
          @click="emit('toggle-isolated')"
        />
      </div>
      <p class="playground-description">
        {{ meta.description }}
      </p>
    </header>

    <nav
      v-if="sections && sections.length > 1"
      class="playground-toc"
      aria-label="On this page"
      data-testid="playground-toc"
    >
      <span class="playground-bar-label">Sections</span>
      <a
        v-for="section in sections"
        :key="section.id"
        :href="`#${section.id}`"
        class="playground-toc-link"
      >
        {{ section.title }}
      </a>
    </nav>

    <section class="playground-card">
      <!-- Presets Bar -->
      <div
        v-if="presets.length > 0"
        class="playground-presets"
        data-testid="playground-presets"
      >
        <span class="playground-bar-label">Presets</span>
        <div class="playground-preset-list">
          <Btn
            v-for="preset in presets"
            :key="preset.id"
            :data-testid="`preset-${preset.id}`"
            :label="preset.label"
            size="xs"
            no-uppercase
            :outlined="activePresetId !== preset.id"
            :ui="{
              containerClass: ({ defaults }) => [
                defaults.all,
                activePresetId === preset.id
                  ? 'bg-primary text-on-primary'
                  : 'text-ink',
              ],
            }"
            @click="emit('apply-preset', preset.id)"
          />
        </div>
        <Btn
          data-testid="playground-reset"
          label="Reset"
          icon="i-material-symbols:restart-alt-rounded"
          size="xs"
          no-uppercase
          @click="emit('reset')"
        />
      </div>

      <!-- Stage + Props Controls -->
      <div class="playground-split">
        <div class="playground-stage-col">
          <div
            class="playground-stage-canvas"
            data-testid="playground-stage"
          >
            <slot />
          </div>

          <div
            v-if="events"
            class="playground-events-bar"
            data-testid="playground-events"
          >
            <span class="playground-bar-label">Events</span>
            <div class="playground-events-list">
              <span
                v-if="events.length === 0"
                class="playground-events-empty"
              >
                No events yet
              </span>
              <span
                v-for="entry in events.slice(0, 3)"
                v-else
                :key="entry.id"
                class="playground-event-pill"
              >
                @{{ entry.name }}<template v-if="entry.payload">: {{ entry.payload }}</template>
              </span>
            </div>
            <Btn
              v-if="events.length > 0"
              label="Clear"
              size="xs"
              no-uppercase
              @click="emit('clear-events')"
            />
          </div>

          <div class="playground-code-bar">
            <code
              class="playground-code"
              data-testid="playground-code"
            >{{ codeSnippet }}</code>
            <CopyBtn
              :model-value="codeSnippet"
              size="xs"
            />
          </div>
        </div>

        <aside
          class="playground-controls-col"
          data-testid="playground-controls"
        >
          <div class="playground-bar-label">
            Props
          </div>

          <div
            v-for="control in textControls"
            :key="control.key"
            class="playground-control-field"
            :data-testid="`control-${control.key}`"
          >
            <TextInput
              v-if="control.type === 'text'"
              :model-value="String(state[control.key] ?? '')"
              empty-value=""
              :label="control.label ?? control.key"
              :placeholder="control.placeholder"
              size="sm"
              @update:model-value="String($event ?? '') !== String(state[control.key] ?? '') && emit('update-prop', { key: control.key, value: $event ?? '' })"
            />

            <NumberInput
              v-else-if="control.type === 'number'"
              :model-value="(state[control.key] as number | undefined)"
              :label="control.label ?? control.key"
              :min="control.min"
              :max="control.max"
              :step="control.step"
              size="sm"
              @update:model-value="emit('update-prop', { key: control.key, value: $event })"
            />

            <Selector
              v-else-if="control.type === 'select'"
              :model-value="getSelectModel(control)"
              :label="control.label ?? control.key"
              :options="getSelectOptions(control)"
              option-key="id"
              option-label="label"
              emit-key
              no-search
              size="sm"
              @update:model-value="handleSelectUpdate(control, $event)"
            />
          </div>

          <div
            v-if="booleanControls.length > 0"
            class="playground-toggles"
          >
            <div
              v-for="control in booleanControls"
              :key="control.key"
              :data-testid="`control-${control.key}`"
            >
              <Toggle
                :model-value="Boolean(state[control.key])"
                :label="control.label ?? control.key"
                size="sm"
                @update:model-value="emit('update-prop', { key: control.key, value: Boolean($event) })"
              />
            </div>
          </div>
        </aside>
      </div>
    </section>

    <div
      v-if="$slots.sections"
      class="playground-sections"
    >
      <slot name="sections" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.playground-isolated-stage {
  display: flex;
  min-height: 100vh;
  width: 100%;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.playground-page {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.playground-page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.375rem 1rem;
}

.playground-header-main {
  min-width: 0;
  flex: 1 1 auto;
}

.playground-breadcrumb {
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-subtle);
}

.playground-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem;
}

.playground-title {
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}

.playground-tag {
  max-width: 100%;
  overflow-wrap: anywhere;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.playground-description {
  flex-basis: 100%;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.playground-header-actions {
  display: flex;
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.playground-url-pill {
  max-width: min(20rem, 100%);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 0.375rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-muted);
  padding: 0.25rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.playground-card {
  overflow: hidden;
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
}

.playground-presets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.625rem 1rem;
}

.playground-preset-list {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
}

.playground-bar-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-subtle);
}

.playground-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
}

.playground-stage-col {
  display: flex;
  min-width: 0;
  flex-direction: column;
  border-right: 1px solid var(--color-line-soft);
}

.playground-stage-canvas {
  display: flex;
  min-height: 16rem;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  background-image: radial-gradient(color-mix(in srgb, var(--color-line) 55%, transparent) 1px, transparent 1px);
  background-size: 16px 16px;
}

.playground-events-bar {
  display: flex;
  height: 2.5rem;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
  border-top: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0 1rem;
}

.playground-events-list {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-wrap: nowrap;
  align-items: center;
  gap: 0.375rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.playground-events-empty {
  font-size: 0.75rem;
  color: var(--color-faint);
}

.playground-event-pill {
  flex-shrink: 0;
  white-space: nowrap;
  border-radius: 0.25rem;
  background-color: var(--color-surface-muted);
  padding: 0.125rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-muted);
}

.playground-code-bar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-top: 1px solid var(--color-line-soft);
  background-color: #0b0c0e;
  padding: 0.625rem 1rem;
}

.playground-code {
  min-width: 0;
  flex: 1;
  overflow-x: auto;
  white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: #f3f4f6;
}

.playground-controls-col {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
}

.playground-control-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.playground-toggles {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding-top: 0.25rem;
}

.playground-sections {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.playground-toc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.5rem;
  border-radius: 0.625rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.5rem 0.875rem;
}

.playground-toc-link {
  border-radius: 0.375rem;
  padding: 0.1875rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-muted);
  text-decoration: none;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background-color: var(--color-hover);
    color: var(--color-ink);
  }
}

@media (max-width: 960px) {
  .playground-split {
    grid-template-columns: minmax(0, 1fr);
  }

  .playground-stage-col {
    border-right: 0;
    border-bottom: 1px solid var(--color-line-soft);
  }
}
</style>
