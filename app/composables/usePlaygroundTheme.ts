export type PlaygroundThemePreset = {
  id: string
  label: string
  primary: string
}

export type PlaygroundRadiusOption = {
  id: string
  label: string
  value: string
}

export const PLAYGROUND_COLOR_PRESETS: PlaygroundThemePreset[] = [
  { id: 'default', label: 'Default', primary: '#075985' },
  { id: 'indigo', label: 'Indigo', primary: '#4F46E5' },
  { id: 'emerald', label: 'Emerald', primary: '#059669' },
  { id: 'rose', label: 'Rose', primary: '#E11D48' },
  { id: 'amber', label: 'Amber', primary: '#D97706' },
  { id: 'violet', label: 'Violet', primary: '#7C3AED' },
]

export const PLAYGROUND_RADIUS_OPTIONS: PlaygroundRadiusOption[] = [
  { id: 'none', label: '0', value: '0rem' },
  { id: 'sm', label: 'SM', value: '0.25rem' },
  { id: 'md', label: 'MD', value: '0.5rem' },
  { id: 'lg', label: 'LG', value: '0.75rem' },
  { id: 'xl', label: 'XL', value: '1rem' },
]

export type PlaygroundFont = {
  id: string
  label: string
  /** The CSS `font-family` value for the sample in the menu (named families quoted, generic keywords bare) */
  family: string
}

/**
 * The first is the playground's own `--font-sans` (`app/css/tailwind.css`); each other one has a rule there too, which
 * is how `@nuxt/fonts` finds and serves it
 */
export const PLAYGROUND_FONTS: PlaygroundFont[] = [
  { id: 'default', label: 'Poppins', family: "'Poppins', sans-serif" },
  { id: 'system', label: 'System', family: 'ui-sans-serif, system-ui, sans-serif' },
  { id: 'inter', label: 'Inter', family: "'Inter', sans-serif" },
  { id: 'geist', label: 'Geist', family: "'Geist', sans-serif" },
  { id: 'roboto', label: 'Roboto', family: "'Roboto', sans-serif" },
  { id: 'dm-sans', label: 'DM Sans', family: "'DM Sans', sans-serif" },
  { id: 'ibm-plex-sans', label: 'IBM Plex Sans', family: "'IBM Plex Sans', sans-serif" },
  { id: 'manrope', label: 'Manrope', family: "'Manrope', sans-serif" },
]

export type PlaygroundCornerShape = {
  id: string
  label: string
  /** The `corner-shape` value */
  value: string
  /** The superellipse parameter the value stands for: 1 is round, 2 a squircle, 0 a bevel, below 0 concave */
  k: number
}

export const PLAYGROUND_CORNER_SHAPES: PlaygroundCornerShape[] = [
  { id: 'round', label: 'Round', value: 'round', k: 1 },
  { id: 'smooth', label: 'Smooth', value: 'superellipse(1.5)', k: 1.5 },
  { id: 'squircle', label: 'Squircle', value: 'squircle', k: 2 },
  { id: 'crisp', label: 'Crisp', value: 'superellipse(3)', k: 3 },
  { id: 'bevel', label: 'Bevel', value: 'bevel', k: 0 },
  { id: 'scoop', label: 'Scoop', value: 'scoop', k: -1 },
  { id: 'notch', label: 'Notch', value: 'notch', k: -Infinity },
]

/**
 * How much to grow a radius so a corner with superellipse parameter `k` cuts about as deep as a round one. A squircle
 * hugs its corner, so at the same radius it looks sharper. Matching the depth on the diagonal exactly makes a squircle
 * almost twice as large and hides what makes it a squircle, so this meets the round corner halfway (the square root).
 * Bevels and concave shapes keep their radius.
 */
export function getCornerScale(k: number): number {
  if (k <= 1) {
    return 1
  }

  const roundDepth = 1 - Math.SQRT1_2
  const shapeDepth = 1 - 2 ** (-1 / 2 ** k)

  return Math.round(Math.sqrt(roundDepth / shapeDepth) * 100) / 100
}

/** `corner-shape` ships in Chromium only so far; elsewhere UI keeps round corners at the normal radius */
export function supportsCornerShape(): boolean {
  return import.meta.client && CSS.supports('corner-shape', 'squircle')
}

function hexToRgbChannels(hex: string): string | null {
  const normalized = hex.replace('#', '').trim()
  if (normalized.length !== 6) {
    return null
  }

  const r = Number.parseInt(normalized.slice(0, 2), 16)
  const g = Number.parseInt(normalized.slice(2, 4), 16)
  const b = Number.parseInt(normalized.slice(4, 6), 16)

  if ([r, g, b].some(Number.isNaN)) {
    return null
  }

  return `${r} ${g} ${b}`
}

function usePlaygroundThemeState() {
  const primaryHex = ref(PLAYGROUND_COLOR_PRESETS[0]!.primary)
  const radius = ref('0.5rem')
  const cornerShape = ref('round')
  const font = ref('default')

  function applyThemeVars() {
    if (!import.meta.client) {
      return
    }

    const root = document.documentElement
    const isDefaultPrimary = primaryHex.value.toLowerCase() === PLAYGROUND_COLOR_PRESETS[0]!.primary.toLowerCase()

    if (isDefaultPrimary) {
      root.style.removeProperty('--color-primary')
      root.style.removeProperty('--color-primary-rgb')
      root.removeAttribute('data-theme-scope')
    } else {
      const rgb = hexToRgbChannels(primaryHex.value)
      root.style.setProperty('--color-primary', primaryHex.value)
      if (rgb) {
        root.style.setProperty('--color-primary-rgb', rgb)
      }
      root.setAttribute('data-theme-scope', 'primary')
    }

    if (radius.value === '0.5rem') {
      root.style.removeProperty('--corner-radius')
    } else {
      root.style.setProperty('--corner-radius', radius.value)
    }

    if (font.value === 'default') {
      root.removeAttribute('data-font')
    } else {
      root.setAttribute('data-font', font.value)
    }

    // (UI's `data-corner-shape` scope scales the radius tokens, only where `corner-shape` is supported)
    const shape = PLAYGROUND_CORNER_SHAPES.find(item => item.id === cornerShape.value)
    const isRound = isNil(shape) || shape.id === 'round'

    if (isRound) {
      root.removeAttribute('data-corner-shape')
      root.style.removeProperty('--corner-shape')
      root.style.removeProperty('--corner-scale')
    } else {
      root.setAttribute('data-corner-shape', shape.id)
      root.style.setProperty('--corner-shape', shape.value)
      root.style.setProperty('--corner-scale', String(getCornerScale(shape.k)))
    }
  }

  watch([primaryHex, radius, cornerShape, font], applyThemeVars)

  onMounted(applyThemeVars)

  function setPrimary(hex: string) {
    primaryHex.value = hex
  }

  function setRadius(value: string) {
    radius.value = value
  }

  function setCornerShape(id: string) {
    cornerShape.value = id
  }

  function setFont(id: string) {
    font.value = id
  }

  function resetTheme() {
    primaryHex.value = PLAYGROUND_COLOR_PRESETS[0]!.primary
    radius.value = '0.5rem'
    cornerShape.value = 'round'
    font.value = 'default'
  }

  return {
    primaryHex,
    radius,
    cornerShape,
    font,
    setPrimary,
    setRadius,
    setCornerShape,
    setFont,
    resetTheme,
  }
}

export const usePlaygroundTheme = createSharedComposable(usePlaygroundThemeState)
