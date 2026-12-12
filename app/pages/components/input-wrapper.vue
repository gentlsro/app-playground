<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type InputWrapperState = {
  label: string
  placeholder: string
  hint: string
  showLabelHint: boolean
  errorText: string
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  variant: 'outlined' | 'filled' | 'cell' | 'bare'
  stackLabel: boolean
  loading: boolean
  noBorder: boolean
  showMarker: boolean
  required: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'input-wrapper')!

useHead({ title: meta.name })

const inputId = useId()
const INITIAL_VALUE = 'hello@gentl.io'
const LABEL_HINT = 'Use the address that should receive account notifications.'
const rawValue = ref(INITIAL_VALUE)

const defaults: InputWrapperState = {
  label: 'Custom wrapped input',
  placeholder: 'Type something...',
  hint: '',
  showLabelHint: false,
  errorText: '',
  size: 'md',
  layout: 'regular',
  variant: 'outlined',
  stackLabel: true,
  loading: false,
  noBorder: false,
  showMarker: false,
  required: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<InputWrapperState>[] = [
  {
    id: 'regular',
    label: 'Outlined',
    props: {
      label: 'Custom wrapped input',
      hint: 'Wraps any native or custom control with consistent chrome.',
      errorText: '',
      layout: 'regular',
      variant: 'outlined',
      size: 'md',
      loading: false,
      showMarker: false,
    },
  },
  {
    id: 'filled',
    label: 'Filled',
    props: {
      label: 'Filled input',
      hint: 'Tinted box at rest; primary border & surface fill on focus.',
      errorText: '',
      layout: 'regular',
      variant: 'filled',
      size: 'md',
      loading: false,
      showMarker: false,
    },
  },
  {
    id: 'label-inside',
    label: 'Label inside + marker',
    props: {
      label: 'Workspace domain',
      layout: 'label-inside',
      variant: 'outlined',
      size: 'md',
      showMarker: true,
      required: true,
    },
  },
  {
    id: 'label-hint',
    label: 'Label hint',
    props: {
      label: 'Notification email',
      hint: 'We’ll send account updates to this address.',
      showLabelHint: true,
    },
  },
  {
    id: 'error',
    label: 'Validation error',
    props: {
      label: 'Contact email',
      errorText: 'Please enter a valid corporate email address.',
      required: true,
      variant: 'outlined',
    },
  },
  {
    id: 'cell',
    label: 'Cell variant (xs)',
    props: {
      label: '',
      variant: 'cell',
      size: 'xs',
      layout: 'regular',
      hint: '',
      errorText: '',
    },
  },
  {
    id: 'bare',
    label: 'Bare variant',
    props: {
      label: '',
      variant: 'bare',
      size: 'md',
      layout: 'regular',
      hint: '',
      errorText: '',
    },
  },
  {
    id: 'loading',
    label: 'Loading',
    props: {
      label: 'Checking availability',
      loading: true,
      variant: 'outlined',
    },
  },
]

const controls: PlaygroundControl<InputWrapperState>[] = [
  { key: 'label', type: 'text' },
  { key: 'placeholder', type: 'text' },
  { key: 'hint', type: 'text' },
  {
    key: 'showLabelHint',
    type: 'boolean',
    label: 'Label hint',
    snippetAttribute: `:label-hint="{ label: '${LABEL_HINT}' }"`,
  },
  { key: 'errorText', type: 'text', label: 'error' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outlined', value: 'outlined' },
      { label: 'filled', value: 'filled' },
      { label: 'cell', value: 'cell' },
      { label: 'bare', value: 'bare' },
    ],
  },
  { key: 'stackLabel', type: 'boolean' },
  { key: 'loading', type: 'boolean' },
  { key: 'noBorder', type: 'boolean' },
  { key: 'showMarker', type: 'boolean' },
  { key: 'required', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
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
  tag: 'InputWrapper',
  defaults,
  presets,
  controls,
})

const marker = computed(() => {
  return state.showMarker ? { text: 'Synced field', color: 'bg-primary' } : undefined
})

function handleInput(ev: Event) {
  const target = ev.target as HTMLInputElement
  rawValue.value = target.value
  logEvent('input', rawValue.value)
}

// Section: Custom addons, dirty tracking, marker tooltip & cell variant inside a mini table
const domainInputId = useId()
const BASELINE_DOMAIN = 'app.gentl.io'
const customDomain = ref(BASELINE_DOMAIN)
const isDomainDirty = computed(() => customDomain.value !== BASELINE_DOMAIN)

function handleDomainInput(ev: Event) {
  customDomain.value = (ev.target as HTMLInputElement).value
}

function resetDomain() {
  customDomain.value = BASELINE_DOMAIN
}

type CellRow = {
  id: string
  sku: string
  originalSku: string
  note: string
  originalNote: string
}

const INITIAL_ROWS: CellRow[] = [
  { id: 'r1', sku: 'GTL-101', originalSku: 'GTL-101', note: 'Primary license', originalNote: 'Primary license' },
  { id: 'r2', sku: 'GTL-204', originalSku: 'GTL-204', note: 'SSO add-on', originalNote: 'SSO add-on' },
  { id: 'r3', sku: 'GTL-309', originalSku: 'GTL-309', note: 'Priority support', originalNote: 'Priority support' },
]

const tableRows = ref<CellRow[]>(INITIAL_ROWS.map(row => ({ ...row })))

const modifiedCellCount = computed(() =>
  tableRows.value.reduce((count, row) => {
    const skuChanged = row.sku !== row.originalSku ? 1 : 0
    const noteChanged = row.note !== row.originalNote ? 1 : 0

    return count + skuChanged + noteChanged
  }, 0),
)

function resetTableRows() {
  tableRows.value = INITIAL_ROWS.map(row => ({ ...row }))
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
    @update-prop="setProp($event.key as keyof InputWrapperState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <InputWrapper
        :id="inputId"
        data-testid="demo-input-wrapper"
        :label="state.label || undefined"
        :placeholder="state.placeholder"
        :hint="state.hint || undefined"
        :label-hint="state.showLabelHint ? { label: LABEL_HINT } : undefined"
        :errors="state.errorText ? [state.errorText] : undefined"
        :error-visible="true"
        :error-takes-space="true"
        :size="state.size"
        :layout="state.layout"
        :variant="state.variant"
        :stack-label="state.stackLabel"
        :loading="state.loading"
        :no-border="state.noBorder"
        :marker="marker"
        :required="state.required"
        :readonly="state.readonly"
        :disabled="state.disabled"
        :model-value="rawValue"
        :original-value="INITIAL_VALUE"
        :has-content="Boolean(rawValue)"
        @label-click="logEvent('label-click')"
      >
        <template #prepend>
          <span
            class="i-lucide:mail wrapper-icon"
            aria-hidden="true"
          />
        </template>

        <template #default="{ inputClass, ariaProps }">
          <input
            :id="inputId"
            :value="rawValue"
            :class="inputClass"
            :placeholder="state.placeholder"
            :readonly="state.readonly"
            :disabled="state.disabled"
            v-bind="ariaProps"
            @input="handleInput"
          >
        </template>
      </InputWrapper>

      <span
        class="model-readout"
        data-testid="model-value"
      >
        value: {{ JSON.stringify(rawValue) }} (modified: {{ rawValue !== INITIAL_VALUE }})
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="slots-and-dirty-tracking"
        title="Custom addons, dirty tracking, marker & table cells"
        description="Pair #prepend/#append slots, originalValue change detection, and marker tooltips, plus variant='cell' inside a compact grid."
      >
        <div class="wrapper-workflows">
          <div class="addon-block">
            <InputWrapper
              :id="domainInputId"
              label="Custom domain"
              hint="Edit the hostname to activate the dirty indicator and inline Revert button."
              :model-value="customDomain"
              :original-value="BASELINE_DOMAIN"
              :has-content="Boolean(customDomain)"
              :marker="{ text: 'DNS verified', color: 'bg-primary' }"
            >
              <template #prepend>
                <span class="protocol-prefix">https://</span>
              </template>

              <template #default="{ inputClass, ariaProps }">
                <input
                  :id="domainInputId"
                  :value="customDomain"
                  :class="inputClass"
                  placeholder="app.example.com"
                  v-bind="ariaProps"
                  @input="handleDomainInput"
                >
              </template>

              <template #append>
                <div class="append-group">
                  <Btn
                    v-if="isDomainDirty"
                    label="Revert"
                    size="xs"
                    outlined
                    no-uppercase
                    @click="resetDomain"
                  />
                </div>
              </template>
            </InputWrapper>
            <span class="model-readout">
              endpoint: https://{{ customDomain || '—' }} | modified: {{ isDomainDirty }}
            </span>
          </div>

          <div class="table-block">
            <div class="table-head-bar">
              <span class="table-title">Inline cell variant (variant="cell" · size="xs")</span>
              <div class="table-head-meta">
                <span class="model-readout">modified cells: {{ modifiedCellCount }}</span>
                <Btn
                  label="Reset rows"
                  size="xs"
                  outlined
                  no-uppercase
                  :disabled="modifiedCellCount === 0"
                  @click="resetTableRows"
                />
              </div>
            </div>

            <table class="mini-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Line note</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in tableRows"
                  :key="row.id"
                >
                  <td>
                    <InputWrapper
                      :id="`${row.id}-sku`"
                      variant="cell"
                      size="xs"
                      :model-value="row.sku"
                      :original-value="row.originalSku"
                      :has-content="Boolean(row.sku)"
                    >
                      <template #default="{ inputClass, ariaProps }">
                        <input
                          :id="`${row.id}-sku`"
                          v-model="row.sku"
                          :class="inputClass"
                          v-bind="ariaProps"
                        >
                      </template>
                    </InputWrapper>
                  </td>
                  <td>
                    <InputWrapper
                      :id="`${row.id}-note`"
                      variant="cell"
                      size="xs"
                      :model-value="row.note"
                      :original-value="row.originalNote"
                      :has-content="Boolean(row.note)"
                    >
                      <template #default="{ inputClass, ariaProps }">
                        <input
                          :id="`${row.id}-note`"
                          v-model="row.note"
                          :class="inputClass"
                          v-bind="ariaProps"
                        >
                      </template>
                    </InputWrapper>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.wrapper-workflows {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 1.25rem;
}

.addon-block {
  display: flex;
  max-width: 32rem;
  flex-direction: column;
  gap: 0.5rem;
}

.protocol-prefix {
  margin-left: 0.625rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.append-group {
  display: flex;
  align-items: center;
  padding-right: 0.375rem;
}

.table-block {
  display: flex;
  max-width: 38rem;
  flex-direction: column;
  gap: 0.5rem;
}

.table-head-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.table-title {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-ink);
}

.table-head-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.mini-table {
  width: 100%;
  border-collapse: collapse;
  overflow: hidden;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  font-size: 0.8125rem;

  th {
    border-bottom: 1px solid var(--color-line-soft);
    background-color: var(--color-surface-alt);
    padding: 0.375rem 0.625rem;
    text-align: left;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-subtle);
  }

  td {
    border-top: 1px solid var(--color-line-soft);
    padding: 0.125rem 0.25rem;
  }
}

.wrapper-icon {
  width: 1rem;
  height: 1rem;
  margin-left: 0.625rem;
  color: var(--color-subtle);
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
