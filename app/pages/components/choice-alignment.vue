<script setup lang="ts">
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

const meta = PLAYGROUND_COMPONENTS.find(component => component.id === 'choice-alignment')!

useHead({ title: meta.name })

const sizes = ['xs', 'sm', 'md', 'lg'] as const
const options = [
  { value: 'all', label: 'All updates' },
  { value: 'reports', label: 'Updates when a teammate publishes a report' },
] as const

type ChoiceExample = {
  size: (typeof sizes)[number]
  checked: Record<(typeof options)[number]['value'], boolean>
  enabled: Record<(typeof options)[number]['value'], boolean | null | undefined>
  selected: string
}

const examples = reactive(sizes.map<ChoiceExample>(size => ({
  size,
  checked: { all: true, reports: false },
  enabled: { all: true, reports: false },
  selected: 'all',
})))
</script>

<template>
  <div
    data-testid="choice-alignment"
    class="mx-auto max-w-5xl space-y-4"
  >
    <header>
      <h1 class="text-xl font-semibold text-ink">
        {{ meta.name }}
      </h1>
      <p class="mt-1 text-sm text-subtle">
        {{ meta.description }}
      </p>
    </header>

    <div class="overflow-x-auto rounded-xl border border-line-soft bg-surface">
      <table class="w-full min-w-[40rem] table-fixed text-left">
        <thead class="bg-surface-muted text-sm font-semibold text-ink">
          <tr>
            <th
              scope="col"
              class="w-16 px-3 py-2"
            >
              Size
            </th>
            <th
              scope="col"
              class="px-3 py-2"
            >
              Checkbox
            </th>
            <th
              scope="col"
              class="px-3 py-2"
            >
              Radio
            </th>
            <th
              scope="col"
              class="px-3 py-2"
            >
              Toggle
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="example in examples"
            :key="example.size"
            class="border-t border-line-soft align-top"
          >
            <th
              scope="row"
              class="px-3 pt-4 font-mono text-sm text-subtle"
            >
              {{ example.size }}
            </th>
            <td class="p-3">
              <Checkbox
                v-for="option in options"
                :key="option.value"
                v-model="example.checked[option.value]"
                :size="example.size"
                :label="option.label"
                class="max-w-52"
              />
            </td>
            <td class="p-3">
              <RadioGroup
                v-model="example.selected"
                :size="example.size"
                :name="`project-updates-${example.size}`"
                :label="`Project updates (${example.size})`"
                class="max-w-52"
              >
                <Radio
                  v-for="option in options"
                  :key="option.value"
                  :val="option.value"
                  :label="option.label"
                />
              </RadioGroup>
            </td>
            <td class="p-3">
              <Toggle
                v-for="option in options"
                :key="option.value"
                v-model="example.enabled[option.value]"
                :size="example.size"
                :label="option.label"
                class="max-w-52"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
