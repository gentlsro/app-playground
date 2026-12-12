import { Buffer } from 'node:buffer'
import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

function attachRuntimeGuards(page, options = {}) {
  const { ignoreConsolePatterns = [] } = options
  const pageErrors = []
  const consoleErrors = []

  const onPageError = err => pageErrors.push(err.message)
  const onConsole = msg => {
    if (msg.type() === 'error') {
      const text = msg.text()
      if (!ignoreConsolePatterns.some(pattern => pattern.test(text))) {
        consoleErrors.push(text)
      }
    }
  }

  page.on('pageerror', onPageError)
  page.on('console', onConsole)

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected pageerror(s)').toEqual([])
      expect(consoleErrors, 'Unexpected console.error(s)').toEqual([])
    },
    dispose() {
      page.off('pageerror', onPageError)
      page.off('console', onConsole)
    },
  }
}

async function mockIconifySearch(contextOrPage) {
  await contextOrPage.route('https://api.iconify.design/search*', async route => {
    const url = new URL(route.request().url())
    const query = url.searchParams.get('query') ?? ''

    if (query === 'zzznoresults') {
      await route.fulfill({ json: { icons: [] } })

      return
    }

    if (query === 'failme') {
      await route.abort('failed')

      return
    }

    await route.fulfill({
      json: {
        icons: ['lucide:sparkles', 'lucide:home', 'lucide:search', 'lucide:star'],
      },
    })
  })
}

async function assertNoUninvitedKeyboardFocus(page, label) {
  const focused = await page.evaluate(() => {
    const el = document.activeElement
    if (!el || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
      return { triggersKeyboard: false }
    }

    const type = el instanceof HTMLInputElement ? (el.type || 'text').toLowerCase() : 'textarea'
    const nonKeyboardTypes = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'])
    const triggersKeyboard = !nonKeyboardTypes.has(type)
      && !el.readOnly
      && !el.disabled
      && el.getAttribute('inputmode') !== 'none'

    return { triggersKeyboard, tag: el.tagName, type }
  })

  expect(focused.triggersKeyboard, `${label} focused editable input unexpectedly`).toBe(false)
}

test.describe('Gentl UI Inputs, Media & Selection Controls', () => {
  test('choice controls align with the first line at every size', async ({ page }) => {
    await gotoHydrated(page, '/cs-CZ/components/checkbox')
    await page.getByPlaceholder('Filter components...').fill('Choice control alignment')
    await page.getByTestId('sidebar-item-choice-alignment').click()
    await expect(page).toHaveURL(/\/cs-CZ\/components\/choice-alignment$/)

    const controls = page.getByTestId('choice-alignment').locator('[data-slot="checkbox"], [data-slot="radio"], [data-slot="toggle"]')
    await expect(controls).toHaveCount(24)
    const metrics = await controls.evaluateAll(elements => elements.map(control => {
      const indicator = control.querySelector('[data-slot="box"], [data-slot="control"], [data-slot="track"]').getBoundingClientRect()
      const label = control.querySelector('[data-slot="label"]')
      const rect = label.getBoundingClientRect()
      const style = getComputedStyle(label)
      const lineHeight = Number.parseFloat(style.lineHeight)
      const paddingTop = Number.parseFloat(style.paddingTop)
      const firstLineCenter = rect.top + paddingTop + lineHeight / 2

      return {
        offset: indicator.top + indicator.height / 2 - firstLineCenter,
        wraps: rect.height - paddingTop - Number.parseFloat(style.paddingBottom) > lineHeight + 1,
      }
    }))

    expect(metrics.filter(metric => metric.wraps)).toHaveLength(12)
    for (const { offset } of metrics) {
      expect(Math.abs(offset)).toBeLessThan(1)
    }
  })

  // =========================================================================
  // 1. Checkbox
  // =========================================================================
  test.describe('Checkbox', () => {
    test('toggles checked/unchecked via click and Space, cycles indeterminate, respects readonly/disabled, and syncs select-all group', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/checkbox')
        const checkbox = page.getByTestId('demo-checkbox')
        const readout = page.getByTestId('model-value')

        // Initial checked state
        await expect(checkbox).toHaveAttribute('role', 'checkbox')
        await expect(checkbox).toHaveAttribute('aria-checked', 'true')
        await expect(checkbox).toHaveAttribute('data-state', 'checked')
        await expect(checkbox.locator('[data-slot="check"]')).toBeVisible()
        await expect(readout).toContainText('true')

        // Click -> unchecked
        await checkbox.click()
        await expect(checkbox).toHaveAttribute('aria-checked', 'false')
        await expect(checkbox).toHaveAttribute('data-state', 'unchecked')
        await expect(checkbox.locator('[data-slot="check"]')).toHaveCount(0)
        await expect(readout).toContainText('false')

        // Keyboard Space -> checked
        await checkbox.focus()
        await page.keyboard.press('Space')
        await expect(checkbox).toHaveAttribute('data-state', 'checked')
        await expect(readout).toContainText('true')

        // Indeterminate preset: mixed -> checked -> unchecked -> mixed
        await page.getByTestId('preset-indeterminate').click()
        await expect(checkbox).toHaveAttribute('aria-checked', 'mixed')
        await expect(checkbox).toHaveAttribute('data-state', 'indeterminate')
        await expect(checkbox.locator('[data-slot="dash"]')).toBeVisible()
        await expect(readout).toContainText('null')

        await checkbox.click()
        await expect(checkbox).toHaveAttribute('data-state', 'checked')
        await expect(readout).toContainText('true')

        await checkbox.click()
        await expect(checkbox).toHaveAttribute('data-state', 'unchecked')
        await expect(readout).toContainText('false')

        await checkbox.click()
        await expect(checkbox).toHaveAttribute('data-state', 'indeterminate')
        await expect(readout).toContainText('null')

        // Disabled blocks click & removes from tab order
        await page.getByTestId('preset-disabled').click()
        await expect(checkbox).toHaveAttribute('aria-disabled', 'true')
        await expect(checkbox).toHaveAttribute('tabindex', '-1')
        const valueBeforeDisabled = await readout.textContent()
        await checkbox.click({ force: true })
        await expect(readout).toHaveText(valueBeforeDisabled ?? '')

        // Select-all parent/child tri-state checklist
        const section = page.locator('#indeterminate-group')
        const groupCheckboxes = section.locator('[data-slot="checkbox"]')
        const parentCb = groupCheckboxes.first()
        const sectionReadout = section.locator('.model-readout')

        await expect(parentCb).toHaveAttribute('data-state', 'indeterminate')
        await expect(parentCb).toHaveAttribute('aria-checked', 'mixed')
        await expect(section.locator('.count-pill')).toContainText('2 / 3')

        // Click mixed parent -> checks all 3 children
        await parentCb.click()
        await expect(parentCb).toHaveAttribute('data-state', 'checked')
        await expect(section.locator('.count-pill')).toContainText('3 / 3')
        await expect(sectionReadout).toContainText('parent: true')

        // Click checked parent -> unchecks all 3 children
        await parentCb.click()
        await expect(parentCb).toHaveAttribute('data-state', 'unchecked')
        await expect(section.locator('.count-pill')).toContainText('0 / 3')
        await expect(sectionReadout).toContainText('parent: false')

        // Check one child -> parent returns to indeterminate
        await groupCheckboxes.nth(1).click()
        await expect(parentCb).toHaveAttribute('data-state', 'indeterminate')
        await expect(section.locator('.count-pill')).toContainText('1 / 3')
        await expect(sectionReadout).toContainText('parent: null')

        // Readonly query param blocks click and Space mutations
        await gotoHydrated(page, '/components/checkbox?readonly=true&size=lg&color=positive')
        const roCheckbox = page.getByTestId('demo-checkbox')
        await expect(roCheckbox).toHaveAttribute('aria-readonly', 'true')
        await expect(roCheckbox).toHaveAttribute('data-state', 'checked')
        await roCheckbox.click()
        await roCheckbox.focus()
        await page.keyboard.press('Space')
        await expect(roCheckbox).toHaveAttribute('data-state', 'checked')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 2. Toggle
  // =========================================================================
  test.describe('Toggle', () => {
    test('toggles switch via click/Space/Enter, centers bullet in indeterminate, respects readonly/disabled, and syncs parent/child group', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/toggle')
        const toggle = page.getByTestId('demo-toggle')
        const readout = page.getByTestId('model-value')

        await expect(toggle).toHaveAttribute('role', 'switch')
        await expect(toggle).toHaveAttribute('aria-checked', 'true')
        await expect(toggle).toHaveAttribute('data-state', 'checked')

        // Click -> unchecked; bullet slides left
        await toggle.click()
        await expect(toggle).toHaveAttribute('data-state', 'unchecked')
        await expect(readout).toContainText('false')

        // Space -> checked
        await toggle.focus()
        await page.keyboard.press('Space')
        await expect(toggle).toHaveAttribute('data-state', 'checked')
        await expect(readout).toContainText('true')

        // Enter -> unchecked
        await page.keyboard.press('Enter')
        await expect(toggle).toHaveAttribute('data-state', 'unchecked')

        // Indeterminate preset: role switches to checkbox, aria-checked=mixed, bullet centered
        await page.getByTestId('preset-indeterminate').click()
        await expect(toggle).toHaveAttribute('role', 'checkbox')
        await expect(toggle).toHaveAttribute('aria-checked', 'mixed')
        await expect(toggle).toHaveAttribute('data-state', 'indeterminate')
        await expect(readout).toContainText('null')

        await expect.poll(async () => {
          return toggle.evaluate(el => {
            const tr = el.querySelector('[data-slot="track"]').getBoundingClientRect()
            const br = el.querySelector('[data-slot="bullet"]').getBoundingClientRect()

            return Math.abs((br.left - tr.left) - (tr.right - br.right))
          })
        }).toBeLessThanOrEqual(2)

        // Cycles mixed -> checked -> unchecked -> mixed
        await toggle.click()
        await expect(toggle).toHaveAttribute('data-state', 'checked')
        await toggle.click()
        await expect(toggle).toHaveAttribute('data-state', 'unchecked')
        await toggle.click()
        await expect(toggle).toHaveAttribute('data-state', 'indeterminate')

        // Uncontained preset renders larger bullet overhanging track
        await page.getByTestId('preset-uncontained').click()
        const isOverhanging = await toggle.evaluate(el => {
          const tr = el.querySelector('[data-slot="track"]').getBoundingClientRect()
          const br = el.querySelector('[data-slot="bullet"]').getBoundingClientRect()

          return br.height > tr.height
        })
        expect(isOverhanging).toBe(true)

        // Parent / child tri-state toggle group
        const section = page.locator('#indeterminate-group')
        const toggles = section.locator('[data-slot="toggle"]')
        const parentToggle = toggles.first()

        await expect(parentToggle).toHaveAttribute('data-state', 'indeterminate')
        await expect(parentToggle).toHaveAttribute('aria-checked', 'mixed')
        await parentToggle.click()
        await expect(parentToggle).toHaveAttribute('data-state', 'checked')
        await expect(section.locator('.model-readout')).toContainText('parent: true')
        await parentToggle.click()
        await expect(parentToggle).toHaveAttribute('data-state', 'unchecked')
        await expect(section.locator('.model-readout')).toContainText('parent: false')

        // Readonly blocks click & keyboard
        await gotoHydrated(page, '/components/toggle?readonly=true')
        const roToggle = page.getByTestId('demo-toggle')
        await expect(roToggle).toHaveAttribute('aria-readonly', 'true')
        await roToggle.click()
        await roToggle.focus()
        await page.keyboard.press('Space')
        await expect(roToggle).toHaveAttribute('data-state', 'checked')

        // Disabled blocks click & removes from tab order
        await gotoHydrated(page, '/components/toggle?disabled=true')
        const disToggle = page.getByTestId('demo-toggle')
        await expect(disToggle).toHaveAttribute('aria-disabled', 'true')
        await expect(disToggle).toHaveAttribute('tabindex', '-1')
        await disToggle.click({ force: true })
        await expect(disToggle).toHaveAttribute('data-state', 'checked')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 3. Radio
  // =========================================================================
  test.describe('Radio', () => {
    test('selects via click and arrow keys, blocks disabled radios, and skips individually disabled rich option', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/radio')
        const radios = page.locator('[data-testid="demo-radio-group"] [data-slot="radio"]')
        const readout = page.getByTestId('model-value')

        await expect(radios).toHaveCount(3)
        await expect(radios.nth(0)).toHaveAttribute('data-state', 'checked')
        await expect(readout).toContainText('"monthly"')

        // Click 3rd radio
        await radios.nth(2).click()
        await expect(radios.nth(2)).toHaveAttribute('data-state', 'checked')
        await expect(readout).toContainText('"annual"')

        // ArrowUp moves focus and selects previous
        await radios.nth(2).focus()
        await page.keyboard.press('ArrowUp')
        await expect(readout).toContainText('"quarterly"')
        await expect(radios.nth(1)).toBeFocused()

        // ArrowDown moves back to annual
        await page.keyboard.press('ArrowDown')
        await expect(readout).toContainText('"annual"')

        // Disabled preset blocks interaction
        await page.getByTestId('preset-disabled').click()
        await expect(radios.nth(0)).toHaveAttribute('aria-disabled', 'true')
        await expect(radios.nth(0)).toHaveAttribute('tabindex', '-1')
        await radios.nth(0).click({ force: true })
        await expect(readout).toContainText('"annual"')

        // Rich options section with individually disabled 4th option
        const richSection = page.locator('#rich-options')
        const richRadios = richSection.locator('[data-slot="radio"]')
        const richReadout = richSection.locator('.model-readout')

        await expect(richRadios).toHaveCount(4)
        await expect(richRadios.nth(3)).toHaveAttribute('aria-disabled', 'true')
        await richRadios.nth(3).click({ force: true })
        await expect(richReadout).toContainText('"pro"')

        // ArrowDown from 3rd (Enterprise) skips disabled 4th (Legacy) and wraps to 1st (Starter)
        await richRadios.nth(2).click()
        await expect(richReadout).toContainText('"enterprise"')
        await richRadios.nth(2).focus()
        await page.keyboard.press('ArrowDown')
        await expect(richReadout).toContainText('"starter"')
        await expect(richRadios.nth(0)).toBeFocused()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 4. RadioGroup
  // =========================================================================
  test.describe('RadioGroup', () => {
    test('manages roving tabindex, vertical/horizontal orientations, Home/End keys, disabled group, and skips disabled tier', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/radio-group')
        const group = page.getByTestId('demo-radio-group')
        const radios = group.locator('[data-slot="radio"]')
        const readout = page.getByTestId('model-value')

        await expect(group).toHaveAttribute('role', 'radiogroup')
        await expect(group).toHaveAttribute('data-orientation', 'vertical')
        await expect(readout).toContainText('"pro"')

        // Roving tabindex: only checked radio has tabindex=0
        await expect(radios.nth(0)).toHaveAttribute('tabindex', '-1')
        await expect(radios.nth(1)).toHaveAttribute('tabindex', '0')
        await expect(radios.nth(2)).toHaveAttribute('tabindex', '-1')

        // Keyboard roving: ArrowDown, Home, End
        await radios.nth(1).focus()
        await page.keyboard.press('ArrowDown')
        await expect(readout).toContainText('"enterprise"')
        await expect(radios.nth(2)).toHaveAttribute('tabindex', '0')
        await expect(radios.nth(1)).toHaveAttribute('tabindex', '-1')

        await page.keyboard.press('Home')
        await expect(readout).toContainText('"starter"')
        await expect(radios.nth(0)).toBeFocused()

        await page.keyboard.press('End')
        await expect(readout).toContainText('"enterprise"')
        await expect(radios.nth(2)).toBeFocused()

        // Horizontal preset switches flex-direction to row and supports ArrowRight
        await page.getByTestId('preset-horizontal').click()
        await expect(group).toHaveAttribute('data-orientation', 'horizontal')
        const flexDir = await group.evaluate(el => getComputedStyle(el).flexDirection)
        expect(flexDir).toBe('row')

        await radios.nth(2).focus()
        await page.keyboard.press('ArrowRight')
        await expect(readout).toContainText('"starter"')

        // Disabled group blocks all options
        await page.getByTestId('preset-disabled').click()
        await expect(group).toHaveAttribute('aria-disabled', 'true')
        await expect(radios.nth(1)).toHaveAttribute('tabindex', '-1')
        await radios.nth(1).click({ force: true })
        await expect(readout).toContainText('"starter"')

        // Rich deployment tiers: ArrowDown from Dedicated skips disabled On-Prem -> Hybrid
        const richSection = page.locator('#rich-options')
        const tierRadios = richSection.locator('[data-slot="radio"]')
        const tierReadout = richSection.locator('.model-readout')

        await expect(tierReadout).toContainText('"dedicated"')
        await tierRadios.nth(2).click({ force: true })
        await expect(tierReadout).toContainText('"dedicated"')

        await tierRadios.nth(1).focus()
        await page.keyboard.press('ArrowDown')
        await expect(tierReadout).toContainText('"hybrid"')
        await expect(tierRadios.nth(3)).toBeFocused()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 5. ColorInput
  // =========================================================================
  test.describe('ColorInput', () => {
    test('handles HEX/RGBA/TW/transformTw modes, autoClose true vs false, clearable, disallowedColors, and live card preview', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/color-input')
        const colorInput = page.getByTestId('demo-color-input')
        const input = colorInput.locator('input')
        const readout = page.getByTestId('model-value')

        // Default autoClose=false keeps menu open after selecting a swatch
        await input.click()
        const emeraldSwatch = page.locator('.floating-element [data-color="emerald-500"]')
        await expect(emeraldSwatch).toBeVisible()
        await emeraldSwatch.click()
        await expect(readout).toContainText('"#00bc7d"')
        await expect(colorInput.locator('span.tracking-wide')).toHaveText('emerald-500')

        // Wait past MenuProxy transitionDuration (250ms) to verify popup truly stayed open
        await page.waitForTimeout(350)
        await expect(emeraldSwatch).toBeVisible()

        // Clear via input clear button
        await colorInput.locator('button').last().click()
        await expect(input).toHaveValue('')

        // autoClose=true closes popup automatically after picking
        await gotoHydrated(page, '/components/color-input?autoClose=true')
        await page.getByTestId('demo-color-input').locator('input').click()
        const blueSwatch = page.locator('.floating-element [data-color="blue-500"]')
        await expect(blueSwatch).toBeVisible()
        await blueSwatch.click()
        await expect(blueSwatch).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('"#2b7fff"')

        // clearable=false still shows the Tailwind token badge in #append
        await gotoHydrated(page, '/components/color-input?clearable=false')
        await page.getByTestId('demo-color-input').locator('input').click()
        await page.locator('.floating-element [data-color="emerald-500"]').click()
        await expect(page.getByTestId('demo-color-input').locator('span.tracking-wide')).toHaveText('emerald-500')

        // RGBA preset: picking a swatch keeps popup open so opacity slider can adjust alpha
        await gotoHydrated(page, '/components/color-input?preset=rgba')
        await page.getByTestId('demo-color-input').locator('input').click()
        const redSwatch = page.locator('.floating-element [data-color="red-500"]')
        await expect(redSwatch).toBeVisible()
        await redSwatch.click()
        await expect(page.getByTestId('model-value')).toContainText('rgba(251, 44, 54, 1)')

        const opacityNumber = page.locator('.floating-element input[type="range"]')
        await expect(opacityNumber).toBeVisible()
        await opacityNumber.fill('50')
        await opacityNumber.dispatchEvent('input')
        await opacityNumber.dispatchEvent('change')
        await expect(page.getByTestId('model-value')).toContainText('rgba(251, 44, 54, 0.5)')

        // Tailwind token preset (autoClose=true)
        await gotoHydrated(page, '/components/color-input?preset=tailwind')
        await page.getByTestId('demo-color-input').locator('input').click()
        await page.locator('.floating-element [data-color="violet-500"]').click()
        await expect(page.getByTestId('model-value')).toContainText('"violet-500"')
        await expect(page.locator('.floating-element [data-color="violet-500"]')).toBeHidden()

        // transformTw preset converts token to HEX on blur
        await gotoHydrated(page, '/components/color-input?preset=transform-tw')
        const twInput = page.getByTestId('demo-color-input').locator('input')
        await twInput.click()
        await twInput.fill('emerald-500')
        await page.keyboard.press('Tab')
        await expect(twInput).toHaveValue('#00bc7d')
        await expect(page.getByTestId('model-value')).toContainText('"#00bc7d"')

        // Restricted palette section: disallowedColors hidden & live card preview updates
        const restrictedSection = page.locator('#disallowed-and-preview')
        const accentInput = restrictedSection.locator('input').first()
        await accentInput.click()
        await expect(page.locator('.floating-element')).toHaveCount(1)
        await expect(page.locator('.floating-element [data-color="blue-500"]')).toBeVisible()
        await expect(page.locator('.floating-element [data-color="transparent"]')).toHaveCount(0)
        await expect(page.locator('.floating-element [data-color="white"]')).toHaveCount(0)
        await expect(page.locator('.floating-element [data-color="black"]')).toHaveCount(0)
        await expect(page.locator('.floating-element [data-color="red-500"]')).toHaveCount(0)

        await page.locator('.floating-element [data-color="emerald-500"]').click()
        await expect(restrictedSection.locator('.model-readout')).toContainText('#00bc7d')
        await restrictedSection.getByRole('button', { name: 'Reset colors' }).click()
        await expect(restrictedSection.locator('.model-readout')).toContainText('#2563eb')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('opens compact modal within mobile 390x844 viewport without uninvited keyboard focus', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/color-input?isolated=true')
        await page.getByTestId('demo-color-input').locator('[data-slot="control"]').first().tap()

        const dialog = page.locator('[data-slot="dialog"]').first()
        await expect(dialog).toBeVisible()
        await assertNoUninvitedKeyboardFocus(page, 'mobile ColorInput open')

        const box = await dialog.boundingBox()
        expect(box).not.toBeNull()
        expect(box.x).toBeGreaterThanOrEqual(-2)
        expect(box.x + box.width).toBeLessThanOrEqual(392)
        expect(box.height).toBeLessThanOrEqual(420)

        guard.assertClean()
        guard.dispose()
      } finally {
        await context.close()
      }
    })
  })

  // =========================================================================
  // 6. ColorPicker
  // =========================================================================
  test.describe('ColorPicker', () => {
    test('handles swatch selection, transparent vs Auto clearing, RGBA opacity, TW names, disallowedColors, and dark-mode contrast', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/color-picker')
        const picker = page.getByTestId('demo-color-picker')
        const readout = page.getByTestId('model-value')

        // Select blue-500 swatch
        const blueSwatch = picker.locator('[data-color="blue-500"]')
        await blueSwatch.click()
        await expect(readout).toContainText('"#2b7fff"')
        await expect(blueSwatch).toHaveClass(/is-selected/)
        await expect(blueSwatch).toHaveAttribute('aria-pressed', 'true')

        // Transparent highlights transparent swatch cleanly
        const transparentSwatch = picker.locator('[data-color="transparent"]')
        await transparentSwatch.click()
        await expect(readout).toContainText('"transparent"')
        await expect(transparentSwatch).toHaveClass(/is-selected/)
        await expect(transparentSwatch).toHaveAttribute('aria-pressed', 'true')

        // Auto clears value and leaves ZERO swatches selected (no false transparent highlight!)
        await picker.locator('.color-block--auto').click()
        await expect(readout).toHaveText('v-model:')
        await expect(picker.locator('.color-block.is-selected')).toHaveCount(0)
        await expect(transparentSwatch).toHaveAttribute('aria-pressed', 'false')

        // Dark mode contrast: both white & black swatches have inset border definition
        await page.getByTestId('theme-toggle').click()
        const contrastInfo = await picker.evaluate(el => {
          const white = el.querySelector('[data-color="white"]')
          const black = el.querySelector('[data-color="black"]')

          return {
            whiteShadow: white ? getComputedStyle(white).boxShadow : 'none',
            blackShadow: black ? getComputedStyle(black).boxShadow : 'none',
          }
        })
        expect(contrastInfo.whiteShadow).not.toBe('none')
        expect(contrastInfo.blackShadow).not.toBe('none')

        // RGBA preset exposes opacity slider
        await page.getByTestId('preset-rgba').click()
        const slider = picker.locator('input[type="range"]')
        await expect(slider).toBeVisible()
        await expect(slider).toHaveValue('80')
        await slider.fill('40')
        await slider.dispatchEvent('input')
        await slider.dispatchEvent('change')
        await expect(readout).toContainText('rgba(59, 130, 246, 0.4)')

        // Tailwind preset emits token names
        await page.getByTestId('preset-tw').click()
        await picker.locator('[data-color="teal-500"]').click()
        await expect(readout).toContainText('"teal-500"')

        // Disallowed neutrals preset hides transparent, white, black
        await page.getByTestId('preset-disallowed').click()
        await expect(picker.locator('[data-color="transparent"]')).toHaveCount(0)
        await expect(picker.locator('[data-color="white"]')).toHaveCount(0)
        await expect(picker.locator('[data-color="black"]')).toHaveCount(0)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 7. IconInput
  // =========================================================================
  test.describe('IconInput', () => {
    test('renders bundled icons via quick-select, clears value, and searches/picks icons via mocked Iconify API', async ({ page }) => {
      const guard = attachRuntimeGuards(page)
      await mockIconifySearch(page)

      try {
        await gotoHydrated(page, '/components/icon-input')
        const iconInput = page.getByTestId('demo-icon-input')
        const input = iconInput.locator('input')
        const readout = page.getByTestId('model-value')

        // Quick-select renders an actual visible icon (not a blank stub)
        await page.locator('.quick-row button', { hasText: 'Sparkles' }).click()
        await expect(readout).toContainText('"i-lucide:sparkles"')
        await expect(input).toHaveValue('i-lucide:sparkles')

        const renderedIcon = iconInput.locator('[data-icon="lucide:sparkles"]')
        await expect(renderedIcon).toHaveAttribute('data-icon-status', 'ready')
        const iconMetrics = await renderedIcon.evaluate(el => {
          const rect = el.getBoundingClientRect()
          const cs = getComputedStyle(el)

          return {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            hasGraphic: cs.maskImage !== 'none' || cs.webkitMaskImage !== 'none' || cs.backgroundImage !== 'none',
          }
        })
        expect(iconMetrics.width).toBeGreaterThan(0)
        expect(iconMetrics.height).toBeGreaterThan(0)
        expect(iconMetrics.hasGraphic).toBe(true)

        // Clear value via clear button
        await iconInput.locator('button').last().click()
        await expect(input).toHaveValue('')

        // Search in input -> opens menu with icon buttons -> picking sets value and closes menu
        await input.click()
        await input.fill('home')
        const firstOption = page.locator('.floating-element button.icon-picker__content-item').first()
        await expect(firstOption).toBeVisible()
        await firstOption.click()

        await expect(readout).toContainText('"lucide:sparkles"')
        await expect(page.locator('.floating-element .icon-picker')).toBeHidden()
        await expect(iconInput.locator('[data-icon="lucide:sparkles"]')).toHaveAttribute('data-icon-status', 'ready')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('mobile touch opens menu without keyboard pop and exposes in-menu search input to pick an icon', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        await mockIconifySearch(context)
        const page = await context.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/icon-input?isolated=true')
        await page.getByTestId('demo-icon-input').locator('[data-slot="control"]').first().tap()

        const menu = page.locator('.floating-element .icon-picker')
        await expect(menu).toBeVisible()
        await assertNoUninvitedKeyboardFocus(page, 'mobile IconInput open')

        // Touch user can tap the in-menu search input, search, and tap an icon
        const menuSearch = menu.locator('input')
        await expect(menuSearch).toBeVisible()
        await menuSearch.tap()
        await menuSearch.fill('home')

        const item = menu.locator('button.icon-picker__content-item').first()
        await expect(item).toBeVisible()
        await item.tap()

        await expect(page.getByTestId('model-value')).toContainText('"lucide:sparkles"')
        await expect(menu).toBeHidden()

        guard.assertClean()
        guard.dispose()
      } finally {
        await context.close()
      }
    })
  })

  // =========================================================================
  // 8. IconPicker
  // =========================================================================
  test.describe('IconPicker', () => {
    test('handles minSearchLength, bare prefix, accessible icon buttons, readonly/noSearch presets, and offline fetch failure', async ({ page }) => {
      const guard = attachRuntimeGuards(page, {
        ignoreConsolePatterns: [/Failed to load resource: net::ERR_FAILED/],
      })
      await mockIconifySearch(page)

      try {
        await gotoHydrated(page, '/components/icon-picker')
        const picker = page.getByTestId('demo-icon-picker')
        const searchInput = picker.locator('input')
        const readout = page.getByTestId('model-value')

        // Initial min-length prompt
        await expect(picker).toContainText('2')

        // Bare prefix 'mdi:' still shows min-length prompt (not "No results")
        await searchInput.fill('mdi:')
        await expect(picker).toContainText('2')

        // Search returns rendered icon buttons
        await searchInput.fill('star')
        const buttons = picker.locator('button.icon-picker__content-item')
        await expect(buttons).toHaveCount(4)

        const firstBtn = buttons.first()
        await expect(firstBtn).toHaveAttribute('aria-label', 'lucide:sparkles')
        await expect(firstBtn.locator('[data-icon="lucide:sparkles"]')).toHaveAttribute('data-icon-status', 'ready')

        // Keyboard selection via Enter
        await firstBtn.focus()
        await page.keyboard.press('Enter')
        await expect(readout).toContainText('v-model: "lucide:sparkles"')
        await expect(firstBtn).toHaveAttribute('aria-pressed', 'true')

        // Readonly disables buttons
        await page.getByTestId('preset-readonly').click()
        await expect(buttons.first()).toBeDisabled()

        // No-search preset hides search input
        await page.getByTestId('preset-no-search').click()
        await expect(picker.locator('input')).toHaveCount(0)

        // Reset back to default and verify empty & failed network fetches do not throw pageerror
        await page.getByTestId('preset-default').click()
        await searchInput.fill('zzznoresults')
        await expect(picker).toContainText(/no results/i)

        await searchInput.fill('failme')
        await expect(picker).toContainText(/no results/i)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 9. FileInput
  // =========================================================================
  test.describe('FileInput', () => {
    test('uploads via filechooser, respects reactive single/accept constraints, drag-and-drop overlay/filter, removal, and mixed gallery', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/file-input')
        const fileInput = page.getByTestId('demo-file-input')
        const readout = page.getByTestId('model-value')

        await expect(fileInput.locator('.file-preview')).toHaveCount(2)
        await expect(readout).toContainText('quarterly-report.pdf')

        // Multi-file upload including an SVG image renders thumbnail preview
        const [multiChooser] = await Promise.all([
          page.waitForEvent('filechooser'),
          fileInput.locator('.file-add').click(),
        ])
        expect(multiChooser.isMultiple()).toBe(true)
        await multiChooser.setFiles([
          { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Release notes') },
          {
            name: 'logo.svg',
            mimeType: 'image/svg+xml',
            buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="#3b82f6"/></svg>'),
          },
        ])

        await expect(fileInput.locator('.file-preview')).toHaveCount(4)
        await expect(readout).toContainText('logo.svg')
        const uploadedImg = fileInput.locator('.file-preview img').first()
        await expect(uploadedImg).toBeVisible()
        await expect.poll(() => uploadedImg.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true)

        // Single preset updates filechooser multiple=false and accept=".pdf,.csv"
        await page.getByTestId('preset-single').click()
        await expect(fileInput.locator('.file-preview')).toHaveCount(1)
        await expect(fileInput.locator('.file-add')).toHaveCount(0)

        const [singleChooser] = await Promise.all([
          page.waitForEvent('filechooser'),
          fileInput.locator('.file-input__inner').click(),
        ])
        expect(singleChooser.isMultiple()).toBe(false)
        await singleChooser.setFiles({
          name: 'contract.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('%PDF-1.4'),
        })
        await expect(readout).toContainText('["contract.pdf"]')

        // Drag-over applies visual drag classes; dropping disallowed .png is ignored while .csv is accepted
        await fileInput.evaluate(el => {
          const dt = new DataTransfer()
          dt.items.add(new File(['img'], 'blocked.png', { type: 'image/png' }))
          el.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }))
          el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }))
        })
        await expect(fileInput).toHaveClass(/dragged-over/)
        await expect(fileInput.locator('.file-input__inner')).toHaveClass(/is-dragged-over/)

        await fileInput.evaluate(el => {
          const dt = new DataTransfer()
          dt.items.add(new File(['img'], 'blocked.png', { type: 'image/png' }))
          el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
        })
        await expect(readout).toContainText('["contract.pdf"]')

        await fileInput.evaluate(el => {
          const dt = new DataTransfer()
          dt.items.add(new File(['a,b\n1,2'], 'dropped.csv', { type: 'text/csv' }))
          el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
        })
        await expect(readout).toContainText('["dropped.csv"]')

        // Removing the single file reveals FileInputEmpty and Restore button
        await fileInput.locator('.file-preview button').first().click()
        await expect(fileInput.locator('.file-input__empty')).toBeVisible()
        await expect(readout).toContainText('v-model (0): []')
        await page.getByRole('button', { name: 'Restore sample files' }).click()
        await expect(fileInput.locator('.file-preview')).toHaveCount(1)

        // Readonly hides remove buttons and add button
        await page.getByTestId('preset-readonly').click()
        await expect(fileInput.locator('.file-add')).toHaveCount(0)
        await expect(fileInput.locator('.file-preview button[aria-label*="Remove" i]')).toHaveCount(0)

        // noPreview preset hides image thumbnail and shows image icon well
        await page.getByTestId('preset-no-download').click()
        await expect(fileInput.locator('.file-preview img')).toHaveCount(0)
        await expect(fileInput.locator('.file-preview .file-preview__icon-well.is-image')).toHaveCount(1)

        // Upload progress & lifecycle section: uploaded, uploading progress bar, queued, failed
        const uploadLifecycle = page.locator('#upload-lifecycle')
        await uploadLifecycle.scrollIntoViewIfNeeded()
        await expect(uploadLifecycle.locator('.file-preview')).toHaveCount(4)
        await expect(uploadLifecycle.locator('[role="progressbar"]')).toHaveCount(1)
        await expect(uploadLifecycle.getByTestId('upload-lifecycle-readout')).toContainText('product-demo.pdf: 64%')
        await expect(uploadLifecycle.getByTestId('upload-lifecycle-readout')).toContainText('corrupted-archive.zip: failed')

        await uploadLifecycle.getByRole('button', { name: 'Simulate upload' }).click()
        await expect(uploadLifecycle.getByTestId('upload-lifecycle-readout')).toContainText('product-demo.pdf: uploaded', { timeout: 6000 })
        await uploadLifecycle.getByRole('button', { name: 'Retry failed' }).click()
        await expect(uploadLifecycle.getByTestId('upload-lifecycle-readout')).not.toContainText('corrupted-archive.zip: failed')
        await uploadLifecycle.getByRole('button', { name: 'Reset states' }).click()
        await expect(uploadLifecycle.getByTestId('upload-lifecycle-readout')).toContainText('product-demo.pdf: 64%')

        // Mixed media gallery section: SVG thumbnail + PDF/CSV cards + append/clear/restore
        const gallery = page.locator('#mixed-gallery')
        await expect(gallery.locator('.file-preview')).toHaveCount(3)
        const galleryImg = gallery.locator('.file-preview img').first()
        await expect.poll(() => galleryImg.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true)

        await gallery.getByRole('button', { name: 'Add sample PDF' }).click()
        await expect(gallery.locator('.file-preview')).toHaveCount(4)
        await gallery.getByRole('button', { name: 'Clear gallery' }).click()
        await expect(gallery.locator('.file-preview')).toHaveCount(0)
        await gallery.getByRole('button', { name: 'Restore defaults' }).click()
        await expect(gallery.locator('.file-preview')).toHaveCount(3)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 10. FileInputSimple
  // =========================================================================
  test.describe('FileInputSimple', () => {
    test('manages chip queue, file upload, chip removal, maxChipsRows height, horizontal scroller spacing, readonly, and mixed manifest section', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/file-input-simple')
        const fis = page.getByTestId('demo-file-input-simple')
        const readout = page.getByTestId('model-value')

        // Initial 3 chips
        const chips = fis.locator('[data-slot="chip"], .chip')
        await expect(chips).toHaveCount(3)
        await expect(readout).toContainText('invoice-042.pdf')

        // Upload via attachment button
        const [chooser] = await Promise.all([
          page.waitForEvent('filechooser'),
          fis.locator('button[aria-label]').last().click(),
        ])
        await chooser.setFiles({
          name: 'new-budget.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from('col1,col2\n1,2'),
        })
        await expect(chips).toHaveCount(4)
        await expect(readout).toContainText('new-budget.csv')

        // Remove chip without opening file chooser
        let unexpectedChooser = false
        const onChooser = () => {
          unexpectedChooser = true
        }
        page.on('filechooser', onChooser)
        await chips.last().locator('button').last().click()
        await expect(chips).toHaveCount(3)
        expect(unexpectedChooser).toBe(false)
        page.off('filechooser', onChooser)

        // maxChipsRows=1 gives full 26px chip height (not clipped to 24px)
        await gotoHydrated(page, '/components/file-input-simple?maxChipsRows=1')
        const maxH = await page.getByTestId('demo-file-input-simple')
          .locator('.file-input-simple__inner')
          .evaluate(el => getComputedStyle(el).maxHeight)
        expect(maxH).toBe('26px')

        // Scroller preset renders horizontal scroller with positive gap between chips
        await gotoHydrated(page, '/components/file-input-simple?preset=scroller')
        const scrollerEl = page.getByTestId('demo-file-input-simple').locator('.scroller-horizontal')
        await expect(scrollerEl).toBeVisible()
        const chipGap = await scrollerEl.evaluate(el => {
          const items = [...el.querySelectorAll('[data-slot="chip"], .chip')]
          const first = items[0].getBoundingClientRect()
          const second = items[1].getBoundingClientRect()

          return Math.round(second.left - first.right)
        })
        expect(chipGap).toBeGreaterThanOrEqual(4)

        // Readonly disables attachment button and hides chip remove controls
        await gotoHydrated(page, '/components/file-input-simple?preset=readonly')
        const roFis = page.getByTestId('demo-file-input-simple')
        await expect(roFis.locator('button[aria-label]').last()).toBeDisabled()

        // Mixed attachment queue section: append, toggle scroller, clear, restore
        const section = page.locator('#mixed-gallery')
        await expect(section.locator('.manifest-row')).toHaveCount(3)
        await section.getByRole('button', { name: 'Append CSV' }).click()
        await expect(section.locator('.manifest-row')).toHaveCount(4)

        await section.locator('[data-slot="toggle"]').click()
        await expect(section.locator('.scroller-horizontal')).toBeVisible()

        await section.getByRole('button', { name: 'Clear all' }).click()
        await expect(section.locator('.manifest-row')).toHaveCount(0)
        await section.getByRole('button', { name: 'Restore gallery' }).click()
        await expect(section.locator('.manifest-row')).toHaveCount(3)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })
})
