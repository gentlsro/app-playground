<script setup lang="ts">
const { isDark, toggleDark } = useTheme()
const {
  primaryHex,
  radius,
  cornerShape,
  font,
  setPrimary,
  setRadius,
  setCornerShape,
  setFont,
  resetTheme,
} = usePlaygroundTheme()

const radiusButtons = PLAYGROUND_RADIUS_OPTIONS.map(opt => ({
  label: opt.label,
  value: opt.value,
  size: 'xs' as const,
}))

const cornerShapeIds = PLAYGROUND_CORNER_SHAPES.map(shape => shape.id)
const fontIds = PLAYGROUND_FONTS.map(item => item.id)

// A radio group is one tab stop (the checked option); the arrow keys, Home and End check another option and focus it
function handleRadioKeydown(event: KeyboardEvent, ids: string[], select: (id: string) => void) {
  const el = event.currentTarget as HTMLElement
  const next = rovingTarget(ids, ids.indexOf(el.dataset.value ?? ''), event, { el })

  if (isNil(next)) {
    return
  }

  event.preventDefault()
  select(next)
  el.parentElement?.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus()
}
</script>

<template>
  <Menu
    :no-arrow="false"
    no-uplift
  >
    <template #trigger="{ props }">
      <Btn
        data-testid="theme-config-trigger"
        icon="i-material-symbols:palette-outline"
        size="sm"
        round
        no-uppercase
        :tooltip="{ label: 'Theme settings' }"
        v-bind="props"
      />
    </template>

    <div
      class="theme-menu"
      data-testid="theme-config-menu"
    >
      <div class="theme-menu-head">
        <span class="theme-menu-title">Theme</span>
        <Btn
          label="Reset"
          size="xs"
          no-uppercase
          @click="resetTheme"
        />
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Primary color</span>
        <div class="theme-swatch-row">
          <button
            v-for="preset in PLAYGROUND_COLOR_PRESETS"
            :key="preset.id"
            type="button"
            class="theme-swatch"
            :class="{ 'is-active': primaryHex.toLowerCase() === preset.primary.toLowerCase() }"
            :style="{ backgroundColor: preset.primary }"
            :title="preset.label"
            :data-testid="`theme-color-${preset.id}`"
            @click="setPrimary(preset.primary)"
          />
        </div>
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Radius (--corner-radius)</span>
        <ButtonGroup
          :model-value="radius"
          :buttons="radiusButtons"
          variant="segmented"
          @update:model-value="setRadius(String($event))"
        />
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Corner shape</span>
        <div
          class="theme-shape-grid"
          role="radiogroup"
          aria-label="Corner shape"
        >
          <button
            v-for="shape in PLAYGROUND_CORNER_SHAPES"
            :key="shape.id"
            type="button"
            role="radio"
            class="theme-shape"
            :class="{ 'is-active': cornerShape === shape.id }"
            :aria-checked="cornerShape === shape.id"
            :tabindex="cornerShape === shape.id ? 0 : -1"
            :title="`corner-shape: ${shape.value}`"
            :data-value="shape.id"
            :data-testid="`theme-corner-${shape.id}`"
            @click="setCornerShape(shape.id)"
            @keydown="handleRadioKeydown($event, cornerShapeIds, setCornerShape)"
          >
            <span
              class="theme-shape-mark"
              :style="{ cornerShape: shape.value }"
            />
            <span class="theme-shape-label">{{ shape.label }}</span>
          </button>
        </div>
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Font</span>
        <div
          class="theme-font-grid"
          role="radiogroup"
          aria-label="Font"
        >
          <button
            v-for="item in PLAYGROUND_FONTS"
            :key="item.id"
            type="button"
            role="radio"
            class="theme-font"
            :class="{ 'is-active': font === item.id }"
            :aria-checked="font === item.id"
            :tabindex="font === item.id ? 0 : -1"
            :data-value="item.id"
            :data-testid="`theme-font-${item.id}`"
            :style="{ fontFamily: item.family }"
            @click="setFont(item.id)"
            @keydown="handleRadioKeydown($event, fontIds, setFont)"
          >
            <span class="theme-font-sample">Ag</span>
            <span class="theme-font-label">{{ item.label }}</span>
          </button>
        </div>
      </div>

      <div class="theme-menu-group">
        <span class="theme-menu-label">Appearance</span>
        <Btn
          :label="isDark ? 'Switch to light' : 'Switch to dark'"
          :icon="isDark ? 'i-material-symbols:light-mode-outline' : 'i-material-symbols:dark-mode-outline'"
          size="xs"
          outlined
          no-uppercase
          @click="toggleDark()"
        />
      </div>
    </div>
  </Menu>
</template>

<style scoped lang="scss">
.theme-font-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.25rem;
}

.theme-font {
  display: flex;
  cursor: pointer;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.375rem;
  padding: 0.25rem 0.5rem;
  color: var(--color-muted);
  text-align: left;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background-color: var(--color-hover);
  }

  &.is-active {
    background-color: var(--color-selected);
    color: var(--color-primary-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 1px;
  }
}

.theme-font-sample {
  width: 1.5rem;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.5rem;
  color: var(--color-ink);
}

.theme-font-label {
  min-width: 0;
  overflow: hidden;
  font-size: 11px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.theme-shape-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.25rem;
}

.theme-shape {
  display: flex;
  cursor: pointer;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.375rem;
  padding: 0.375rem 0.125rem;
  color: var(--color-muted);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background-color: var(--color-hover);
  }

  &.is-active {
    background-color: var(--color-selected);
    color: var(--color-primary-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 1px;
  }
}

.theme-shape-mark {
  height: 1.5rem;
  width: 1.5rem;
  border-radius: 0.5rem;
  background: linear-gradient(
    135deg,
    var(--color-primary-ink),
    color-mix(in oklab, var(--color-primary-ink) 55%, transparent)
  );
}

.theme-shape-label {
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
}

.theme-menu {
  display: flex;
  width: 15rem;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem;
}

.theme-menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.theme-menu-title {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  color: var(--color-ink);
}

.theme-menu-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.theme-menu-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-subtle);
}

.theme-swatch-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.theme-swatch {
  height: 1.5rem;
  width: 1.5rem;
  cursor: pointer;
  border-radius: 9999px;
  border: 2px solid transparent;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    transform: scale(1.1);
  }

  &.is-active {
    transform: scale(1.1);
    border-color: var(--color-ink);
  }
}
</style>
