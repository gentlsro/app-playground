<script setup lang="ts">
import type { PlaygroundComponentMeta } from '~/types/playground.type'
import { useLayoutStore } from '#layers/ui/app/stores/layout.store'
import {
  getPlaygroundComponentByPath,
  PLAYGROUND_COMPONENTS,
} from '~/constants/playground-registry.constant'

const { isDark, toggleDark } = useTheme()
const localePath = useLocalePath()
const route = useRoute()

const navigationOpen = ref(false)
const changelogOpen = ref(false)

// PageDrawer starts below the navigation by this height (the header is 3.25rem)
useLayoutStore().navigationHeight = 52
const search = ref('')
const isHydrated = ref(false)

onMounted(() => {
  isHydrated.value = true
})

const isIsolated = computed(() => route.query.isolated === 'true')

const activeComponent = computed(() => getPlaygroundComponentByPath(route.path))

type NavigationItem = PlaygroundComponentMeta & { preset?: string }

const navigationPresets: Record<string, { preset: string, name: string }[]> = {
  'input-wrapper': [
    { preset: 'label-inside', name: 'InputWrapper · Label inside' },
    { preset: 'loading', name: 'InputWrapper · Loading' },
    { preset: 'label-hint', name: 'InputWrapper · Label hint' },
  ],
  'element-movement': [{ preset: 'corners', name: 'ElementMovement · Corner handles' }],
}

const navigationItems: NavigationItem[] = PLAYGROUND_COMPONENTS.flatMap(component => [
  component,
  ...(navigationPresets[component.id] ?? []).map(variant => ({
    ...component,
    ...variant,
    id: `${component.id}-${variant.preset}`,
  })),
])

const activeComponentId = computed(() => {
  const component = activeComponent.value
  const variant = navigationItems.find(item => item.path === component?.path && item.preset === route.query.preset)

  return variant?.id ?? component?.id
})

const groupBy = [
  new GroupItem<PlaygroundComponentMeta>({
    field: 'categoryLabel',
    name: 'categoryLabel',
  }),
]

const searchConfig = {
  enabled: true,
  fuseOptions: {
    keys: ['name', 'categoryLabel', 'keywords', 'description'],
  },
  inputProps: {
    placeholder: 'Filter components...',
    autofocus: false,
  },
}

function handleSelectItem(row: { ref?: NavigationItem }) {
  const target = row.ref
  if (isNil(target)) {
    return
  }

  navigationOpen.value = false
  const query = target.preset ? { preset: target.preset } : undefined
  void navigateTo(localePath({ path: target.path, query }))
}

watch(() => route.fullPath, () => {
  navigationOpen.value = false
})
</script>

<template>
  <main
    v-if="isIsolated"
    class="playground-isolated-shell"
    data-testid="isolated-shell"
    :data-hydrated="isHydrated ? 'true' : undefined"
  >
    <slot />
  </main>

  <div
    v-else
    class="playground-layout"
    data-testid="playground-shell"
    :data-hydrated="isHydrated ? 'true' : undefined"
  >
    <header class="playground-header">
      <div class="playground-header-left">
        <Btn
          class="playground-menu-button"
          icon="i-material-symbols:menu-rounded"
          size="sm"
          :aria-expanded="navigationOpen"
          aria-controls="playground-sidebar"
          @click="navigationOpen = !navigationOpen"
        />

        <NuxtLink
          :to="localePath({ path: '/' })"
          class="playground-brand"
          data-testid="playground-brand"
        >
          <span class="playground-brand-mark">G</span>
          <span class="playground-brand-title">Gentl UI</span>
          <span class="playground-brand-sub">Playground</span>
        </NuxtLink>
      </div>

      <div class="playground-actions">
        <Btn
          data-testid="changelog-trigger"
          icon="i-material-symbols:history-rounded"
          size="sm"
          round
          :tooltip="{ label: 'Changelog' }"
          :aria-expanded="changelogOpen"
          @click="changelogOpen = !changelogOpen"
        />
        <ThemeConfigMenu />
        <Btn
          data-testid="theme-toggle"
          :icon="isDark ? 'i-material-symbols:light-mode-outline' : 'i-material-symbols:dark-mode-outline'"
          size="sm"
          round
          :tooltip="{ label: isDark ? 'Light mode' : 'Dark mode' }"
          @click="toggleDark()"
        />
        <LocaleSwitch />
      </div>
    </header>

    <div class="playground-body">
      <aside
        id="playground-sidebar"
        class="playground-sidebar"
        :class="{ 'is-open': navigationOpen }"
        data-testid="playground-sidebar"
      >
        <List
          v-model:search="search"
          list-id="playground-sidebar-list"
          :items="navigationItems"
          :group-by
          :selection="activeComponentId"
          :selection-config="{ enabled: true, emitKey: true }"
          :search-config
          :sorting-config="{ enabled: false }"
          :clearable="false"
          item-key="id"
          item-label="name"
          dense
          :ui="{ base: 'h-full' }"
          @select:item="handleSelectItem"
        >
          <template #item="{ row }">
            <div
              class="sidebar-item"
              :data-testid="`sidebar-item-${row.ref.id}`"
            >
              <span
                class="sidebar-item-icon"
                :class="row.ref.icon"
              />
              <span class="sidebar-item-name">{{ row.ref.name }}</span>
            </div>
          </template>
        </List>
      </aside>

      <!-- The drawer precedes the PageWrapper: an open one pushes the page aside -->
      <ChangelogDrawer v-model="changelogOpen" />

      <!-- The document scrolls, as before, so the wrapper and its content do not -->
      <PageWrapper
        class="playground-content"
        :pad="false"
        :ui="{ base: 'overflow-visible', content: 'overflow-visible' }"
      >
        <template #pageTitle />

        <div class="playground-content-inner">
          <slot />
        </div>
      </PageWrapper>
    </div>
  </div>
</template>

<style scoped lang="scss">
.playground-isolated-shell {
  min-height: 100vh;
  background-color: var(--color-surface-alt);
  color: var(--color-ink);
}

.playground-layout {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  background-color: var(--color-surface-alt);
  color: var(--color-ink);
}

.playground-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  height: 3.25rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-bottom: 1px solid var(--color-line-soft);
  background-color: color-mix(in srgb, var(--color-surface) 92%, transparent);
  padding: 0 1rem;
  backdrop-filter: blur(8px);
}

.playground-header-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.playground-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
  color: var(--color-ink);
  text-decoration: none;
}

.playground-brand-mark {
  display: flex;
  height: 1.5rem;
  width: 1.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  background-color: var(--color-primary);
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-on-primary);
}

.playground-brand-title {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: -0.015em;
}

.playground-brand-sub {
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--color-subtle);
}

.playground-actions {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.playground-menu-button {
  display: none;
}

.playground-body {
  display: grid;
  flex: 1;
  grid-template-columns: 260px minmax(0, 1fr);
}

.playground-sidebar {
  position: sticky;
  top: 3.25rem;
  height: calc(100dvh - 3.25rem);
  border-right: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 0.5rem;
}

.sidebar-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.125rem 0;
  font-size: 0.875rem;
}

.sidebar-item-icon {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  color: var(--color-subtle);
}

.sidebar-item-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.playground-content {
  min-width: 0;
  background-color: var(--color-surface-alt);
  padding: 1.5rem;
}

.playground-content-inner {
  width: 100%;
}

@media (max-width: 767px) {
  .playground-menu-button {
    display: inline-flex;
  }

  .playground-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .playground-sidebar {
    display: none;
    height: 24rem;
    border-right: 0;
    border-bottom: 1px solid var(--color-line-soft);

    &.is-open {
      display: block;
    }
  }

  .playground-content {
    padding: 1rem;
  }
}
</style>
