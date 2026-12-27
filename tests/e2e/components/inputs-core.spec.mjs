import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

function attachRuntimeGuards(page) {
  const pageErrors = []
  const consoleErrors = []

  const onPageError = err => pageErrors.push(err.message)
  const onConsole = msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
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

test.describe('Core Inputs & Form Components', () => {
  test('Form: submit, edit mode without spurious cancel, confirmation, errors dismiss, loading, and sections', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/form')

      const form = page.getByTestId('demo-form')
      const readout = page.getByTestId('model-value')
      const nameInput = page.getByTestId('form-name-input').locator('input')

      // Default submit
      await form.locator('[data-cy="save-button"]').click()
      await expect(readout).toContainText('submits: 1')

      // Clearing input to empty should not crash
      await nameInput.fill('')
      await expect(nameInput).toHaveValue('')

      // Edit / Cancel mode preset
      await page.getByTestId('preset-edit-controls').click()
      await expect(readout).toContainText('editing: false')
      await expect(nameInput).toBeDisabled()

      const eventsClearBtn = page.getByRole('button', { name: 'Clear', exact: true })
      if (await eventsClearBtn.isVisible().catch(() => false)) {
        await eventsClearBtn.click()
      }

      // Enter edit mode, update value, save -> must NOT emit spurious @cancel
      await form.getByRole('button', { name: /Edit/i }).click()
      await expect(readout).toContainText('editing: true')
      await expect(nameInput).toBeEnabled()

      await nameInput.fill('Grace Hopper')
      await form.locator('[data-cy="save-button"]').click()
      await expect(readout).toContainText('editing: false')
      await expect(readout).toContainText('submits: 2')
      await expect(readout).toContainText('Grace Hopper')

      const eventsTextAfterSave = await page.getByTestId('playground-events').textContent().catch(() => '')
      expect(eventsTextAfterSave).not.toContain('@cancel')

      // Re-enter edit mode, modify value, then click Cancel -> resets model & emits @cancel
      await form.getByRole('button', { name: /Edit/i }).click()
      await nameInput.fill('Temporary Edit')
      await form.locator('[data-onboarding="form-cancel-btn"]').click()
      await expect(readout).toContainText('editing: false')
      await expect(readout).toContainText('Jane Doe')

      // Submit confirmation preset
      await page.getByTestId('preset-confirmation').click()
      await form.locator('[data-cy="save-button"]').click()
      const confirmBtn = page.locator('[data-slot="confirm-btn"]').first()
      await expect(confirmBtn).toBeVisible()
      await expect(readout).toContainText('submits: 2')
      await confirmBtn.click()
      await expect(readout).toContainText('submits: 3')

      // FormErrors display & dismiss
      await page.getByTestId('preset-errors').click()
      const errorsSection = form.locator('[data-slot="form-errors"]')
      await expect(errorsSection).toBeVisible()
      await expect(form).toHaveAttribute('aria-describedby', /-errors$/)
      const banners = errorsSection.locator('.banner')
      await expect(banners).toHaveCount(2)
      await banners.first().click()
      await expect(banners).toHaveCount(1)
      await banners.first().click()
      await expect(errorsSection).toHaveCount(0)

      // Loading / Disabled preset
      await page.getByTestId('preset-loading').click()
      await expect(form).toHaveAttribute('aria-busy', 'true')
      await expect(form.locator('[data-cy="save-button"]')).toBeDisabled()

      // Section 1: Zod schema validation
      const zodSection = page.locator('#zod-validation')
      await zodSection.scrollIntoViewIfNeeded()
      await zodSection.getByRole('button', { name: 'Trigger invalid submit' }).click()
      await expect(zodSection.locator('[data-slot="form-errors"]')).toBeVisible()
      expect(await zodSection.locator('[aria-invalid="true"]').count()).toBeGreaterThanOrEqual(3)

      await zodSection.getByRole('button', { name: 'Reset form' }).click()
      await zodSection.locator('[data-cy="save-button"]').click()
      await expect(zodSection.locator('.banner')).toContainText('Provisioned 8 seats for Ada Lovelace')

      // Section 2: Edit mode & confirmation with InputBlock
      const editSection = page.locator('#edit-mode-confirmation')
      await editSection.scrollIntoViewIfNeeded()
      await expect(editSection.locator('.profile-grid')).toContainText('Gentl Labs')
      await editSection.getByRole('button', { name: /Edit/i }).click()
      await editSection.locator('input').first().fill('Gentl Pro')
      await editSection.locator('[data-cy="save-button"]').click()
      const sectionConfirm = page.locator('[data-slot="confirm-btn"]').last()
      await expect(sectionConfirm).toBeVisible()
      await sectionConfirm.click()
      await expect(editSection.locator('.model-readout')).toContainText('saved count: 1')
      await expect(editSection.locator('.model-readout')).toContainText('Gentl Pro')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('TextInput: typing, clearing, focus halo gutter, password toggle, addons, IMask, copy, and dirty tracking', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/text-input')

      const wrapper = page.getByTestId('demo-text-input')
      const input = wrapper.locator('input')
      const readout = page.getByTestId('model-value')

      // Focus ring gutter intact and not clipped
      await input.focus()
      const focusStyle = await wrapper.evaluate(el => {
        const border = el.querySelector('[data-slot="border"]')

        return {
          padding: getComputedStyle(el).padding,
          overflow: getComputedStyle(el).overflow,
          borderBoxShadow: border ? getComputedStyle(border).boxShadow : '',
        }
      })
      expect(focusStyle.padding).toBe('3px')
      expect(focusStyle.overflow).toBe('visible')
      expect(focusStyle.borderBoxShadow).not.toBe('none')

      // Clear & retype
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(input).toHaveValue('')
      await expect(readout).toContainText('""')

      await input.fill('qa@gentl.io')
      await expect(readout).toContainText('"qa@gentl.io"')

      // Password preset toggle visibility
      await page.getByTestId('preset-password').click()
      await expect(input).toHaveAttribute('type', 'password')
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(input).toHaveAttribute('type', 'text')
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(input).toHaveAttribute('type', 'password')

      // Hint & Required preset
      await page.getByTestId('preset-hint-required').click()
      await expect(wrapper).toHaveAttribute('data-required', 'true')
      await expect(wrapper).toContainText('Used in public URLs')
      await expect(input).toHaveAttribute('aria-describedby', /-hint$/)

      // Disabled preset
      await page.getByTestId('preset-disabled').click()
      await expect(input).toBeDisabled()

      // Section: Addons, IMask, readonly auto-copy, dirty tracking
      const section = page.locator('#addons-and-mask')
      await section.scrollIntoViewIfNeeded()
      const cards = section.locator('.feature-card')

      // Addons card
      await cards.nth(0).getByRole('button', { name: 'Cycle' }).click()
      await expect(cards.nth(0).locator('.model-readout')).toContainText('gentl-core')

      // IMask card: initial value formatted properly as INV-2026-4812
      const maskInput = cards.nth(1).locator('input')
      await expect(maskInput).toHaveValue('INV-2026-4812')
      await expect(cards.nth(1).locator('.model-readout')).toContainText('"20264812"')
      await cards.nth(1).locator('[data-slot="addon"] button').first().click()
      await expect(maskInput).toHaveValue('INV-____-____')
      await maskInput.click()
      await maskInput.pressSequentially('20279999')
      await expect(maskInput).toHaveValue('INV-2027-9999')
      await expect(cards.nth(1).locator('.model-readout')).toContainText('"20279999"')

      // Readonly copy button + noCopy toggle
      const copyCard = cards.nth(2)
      await expect(copyCard.locator('[data-slot="addon"] button')).toHaveCount(1)
      await copyCard.locator('[role="switch"], input[type="checkbox"]').first().click({ force: true })
      await expect(copyCard.locator('[data-slot="addon"] button')).toHaveCount(0)

      // originalValue dirty tracking & revert/commit
      const dirtyCard = cards.nth(3)
      const dirtyWrapper = dirtyCard.locator('[data-slot="input-wrapper"]')
      await expect(dirtyWrapper).not.toHaveAttribute('data-modified', 'true')
      await dirtyCard.locator('input').fill('Updated rollout note')
      await expect(dirtyWrapper).toHaveAttribute('data-modified', 'true')
      await dirtyCard.getByRole('button', { name: 'Revert' }).click()
      await expect(dirtyWrapper).not.toHaveAttribute('data-modified', 'true')
      await dirtyCard.locator('input').fill('Committed note')
      await dirtyCard.getByRole('button', { name: 'Commit baseline' }).click()
      await expect(dirtyWrapper).not.toHaveAttribute('data-modified', 'true')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('TextArea: autogrow, top-aligned clear button on single/multi-line, counter & overflow validation', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/text-area')

      const wrapper = page.getByTestId('demo-text-area')
      const textarea = wrapper.locator('textarea')
      const readout = page.getByTestId('model-value')

      const getMetrics = () => wrapper.evaluate(el => {
        const ta = el.querySelector('textarea')
        const clearBtn = el.querySelector('[data-slot="addon"] button')
        if (!ta || !clearBtn) {
          return null
        }

        const taRect = ta.getBoundingClientRect()
        const cs = getComputedStyle(ta)
        const firstLineCenterY = taRect.top + Number.parseFloat(cs.paddingTop) + Number.parseFloat(cs.lineHeight) / 2
        const btnRect = clearBtn.getBoundingClientRect()
        const btnCenterY = btnRect.top + btnRect.height / 2

        return {
          height: taRect.height,
          deltaY: Math.abs(btnCenterY - firstLineCenterY),
        }
      })

      // Single-line alignment
      await textarea.fill('One line')
      const single = await getMetrics()
      expect(single).not.toBeNull()
      expect(single.deltaY).toBeLessThanOrEqual(2)

      // Multi-line autogrow increases height & keeps clear button top-aligned with first line
      await textarea.fill('Line 1\nLine 2\nLine 3\nLine 4\nLine 5')
      await expect.poll(async () => (await getMetrics())?.height ?? 0).toBeGreaterThan(single.height + 40)
      const multi = await getMetrics()
      expect(multi.deltaY).toBeLessThanOrEqual(2)

      // Clear button empties textarea
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(textarea).toHaveValue('')
      await expect(readout).toContainText('0 chars')

      // Disabled preset
      await page.getByTestId('preset-disabled').click()
      await expect(textarea).toBeDisabled()

      // Character counter & overflow validation section
      const counterSection = page.locator('#counter-and-validation')
      await counterSection.scrollIntoViewIfNeeded()
      const counterTextarea = counterSection.locator('textarea')

      await counterSection.getByRole('button', { name: 'Test overflow' }).click()
      await expect(counterTextarea).toHaveAttribute('aria-invalid', 'true')
      await expect(counterSection).toContainText('over limit')

      await counterSection.getByRole('button', { name: 'Trim to 120' }).click()
      await expect(counterTextarea).not.toHaveAttribute('aria-invalid', 'true')

      await counterSection.getByRole('button', { name: 'Reset' }).click()
      await expect(counterSection).toContainText('characters remaining')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('SearchInput: typing, clearing, debounced emission, presets, and live catalog filter', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/search-input?clearable=false')
      const search = page.getByTestId('demo-search-input')
      await expect(search.locator('input')).toHaveValue('gentl')
      await expect(search.locator('[data-slot="clear"]')).toHaveCount(0)

      const snippet = page.getByTestId('playground-code')
      await expect(snippet).toContainText(':clearable="false"')
      await gotoHydrated(page, '/components/search-input?placeholder=Say%20%22hey%22%20%26%20go')
      await expect(snippet).toContainText('placeholder="Say &quot;hey&quot; &amp; go"')
      await expect(snippet).not.toContainText('clearable')

      // Direct debounced query parameter verifies debounce timing cleanly
      await gotoHydrated(page, '/components/search-input?debounce=300')

      const wrapper = page.getByTestId('demo-search-input')
      const input = wrapper.locator('input')
      const readout = page.getByTestId('model-value')

      await expect(readout).toContainText('"gentl"')
      await input.fill('vapor')
      await expect(readout).toContainText('"gentl"')
      await expect(readout).toContainText('"vapor"', { timeout: 2000 })

      // Clear button resets immediately
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(input).toHaveValue('')
      await expect(readout).toContainText('""')

      // Loading & disabled presets
      await page.getByTestId('preset-loading').click()
      await expect(wrapper.locator('[data-slot="loading"] .loading')).toBeVisible()

      await page.getByTestId('preset-disabled').click()
      await expect(input).toBeDisabled()

      // Live debounced catalog filter section
      const filterSection = page.locator('#live-debounced-filter')
      await filterSection.scrollIntoViewIfNeeded()
      const filterInput = filterSection.locator('input')

      await filterInput.fill('stripe')
      await expect(filterSection.locator('.catalog-row')).toHaveCount(1)
      await expect(filterSection.locator('.catalog-row').first()).toContainText('Usage Metering Engine')

      await filterInput.fill('nonexistent-xyz')
      await expect(filterSection.locator('.catalog-empty')).toBeVisible()
      await filterSection.locator('.catalog-empty').getByRole('button', { name: 'Clear filter' }).click()
      await expect(filterSection.locator('.catalog-row')).toHaveCount(8)

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test.describe('touch stepper', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

    test('NumberInput: separates increment from Clear only while both are present', async ({ page }) => {
      await gotoHydrated(page, '/components/number-input')
      const wrapper = page.getByTestId('demo-number-input')
      const steps = wrapper.locator('[data-slot="step"]')
      await expect(steps).toHaveCSS('border-right-width', '1px')
      await wrapper.getByRole('button', { name: 'Clear' }).tap()
      await expect(steps).toHaveCSS('border-right-width', '0px')
    })
  })

  test('NumberInput: stepping, keyboard arrows, clearing, clamping, decimal preset, and linked bounds', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/number-input')

      const wrapper = page.getByTestId('demo-number-input')
      const input = wrapper.locator('input')
      const readout = page.getByTestId('model-value')

      // Step buttons
      await wrapper.getByTestId('number-input-increment').click()
      await expect(readout).toContainText('43')
      await expect(input).toHaveAttribute('aria-valuenow', '43')
      await wrapper.getByTestId('number-input-decrement').click()
      await expect(readout).toContainText('42')

      // Keyboard ArrowUp / ArrowDown
      await input.focus()
      await page.keyboard.press('ArrowUp')
      await expect(readout).toContainText('43')
      await page.keyboard.press('ArrowDown')
      await expect(readout).toContainText('42')

      const steps = await wrapper.locator('[data-slot="step"]').boundingBox()
      const clear = await wrapper.getByRole('button', { name: 'Clear' }).boundingBox()
      expect(clear.x).toBeGreaterThanOrEqual(steps.x + steps.width)

      // Clear to empty/undefined
      await wrapper.getByRole('button', { name: 'Clear' }).click()
      await expect(input).toHaveValue('')

      // Typing respects max bound (1000)
      await input.fill('5000')
      await input.blur()
      await expect(readout).toContainText('500')

      // Decimal preset
      await page.getByTestId('preset-decimal').click()
      await input.fill('10')
      await wrapper.getByTestId('number-input-increment').click()
      await expect(readout).toContainText('10.25')

      // Disabled preset hides step controls & disables input
      await page.getByTestId('preset-disabled').click()
      await expect(input).toBeDisabled()
      await expect(wrapper.getByTestId('number-input-increment')).toHaveCount(0)

      // Linked bounds section
      const boundsSection = page.locator('#linked-bounds')
      await boundsSection.scrollIntoViewIfNeeded()
      const inputs = boundsSection.locator('input')

      // Raising min above target (45 -> 60) dynamically clamps target to 60
      await inputs.nth(0).fill('60')
      await inputs.nth(0).blur()
      await expect(boundsSection.locator('.model-readout')).toContainText('range: [60, 80] | target: 60')

      // Setting min > max surfaces bounds validation error
      await inputs.nth(0).fill('90')
      await inputs.nth(0).blur()
      expect(await boundsSection.locator('[aria-invalid="true"]').count()).toBeGreaterThanOrEqual(1)

      await boundsSection.getByRole('button', { name: 'Reset' }).click()
      await expect(boundsSection.locator('.model-readout')).toContainText('range: [10, 80] | target: 45')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('CurrencyInput: minor-unit typing, symbol placement, stepping, cell variant, and invoice calculator', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/currency-input')

      const wrapper = page.getByTestId('demo-currency-input')
      const input = wrapper.locator('input')
      const readout = page.getByTestId('model-value')
      const symbol = wrapper.locator('[data-slot="currency"]')

      await expect(input).toHaveValue('1,234.50')
      await expect(symbol).toHaveAttribute('data-position', 'prepend')

      // Clear and type till-style minor units
      await wrapper.getByRole('button', { name: 'Clear' }).click()
      await expect(input).toHaveValue('')
      await input.focus()
      await page.keyboard.type('1234')
      await expect(readout).toContainText('12.34')
      await expect(input).toHaveValue('12.34')
      await page.keyboard.press('Backspace')
      await expect(readout).toContainText('1.23')

      // EUR append + step preset
      await page.getByTestId('preset-eur-append').click()
      await expect(symbol).toHaveAttribute('data-position', 'append')
      await expect(symbol).toContainText('EUR')
      await wrapper.getByTestId('number-input-increment').click()
      await expect(readout).toContainText('11.23')

      // Validation error preset
      await page.getByTestId('preset-validation-error').click()
      await expect(input).toHaveAttribute('aria-invalid', 'true')
      await expect(wrapper).toContainText('Exceeds department limit')

      // No currency preset
      await page.getByTestId('preset-no-currency').click()
      await expect(symbol).toHaveCount(0)

      // Invoice calculator section
      const invSection = page.locator('#invoice-line-total')
      await invSection.scrollIntoViewIfNeeded()
      await expect(invSection.locator('.summary-total-value')).toContainText('$239.58')

      await invSection.getByRole('button', { name: 'EUR', exact: true }).click()
      await expect(invSection.locator('[data-slot="currency"]')).toContainText('EUR')
      await expect(invSection.locator('.summary-total-value')).toContainText('217,80')

      await invSection.getByRole('button', { name: 'CZK', exact: true }).click()
      await expect(invSection.locator('[data-slot="currency"]')).toContainText('CZK')
      await expect(invSection.locator('.summary-total-value')).toContainText('566,00')

      // Toggle VAT off reduces total
      const totalWithVat = await invSection.locator('.summary-total-value').textContent()
      await invSection.locator('[role="switch"], input[type="checkbox"]').first().click({ force: true })
      await expect(invSection.locator('.summary-total-value')).not.toHaveText(totalWithVat ?? '')

      // Step unit price -> marks dirty and enables Revert
      await invSection.getByTestId('number-input-increment').first().click()
      await expect(invSection.locator('.invoice-footer')).toContainText('modified: true')
      await invSection.getByRole('button', { name: 'Revert unit price' }).click()
      await expect(invSection.locator('.invoice-footer')).toContainText('modified: false')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('DurationInput: unit switching, ms readout, readonly/disabled unit visibility, no leaked attrs, and workday budget', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/duration-input')

      const wrapper = page.getByTestId('demo-duration-input')
      const input = wrapper.locator('input')
      const msReadout = page.getByTestId('model-value')
      const humanReadout = page.getByTestId('duration-human')
      const unitEl = wrapper.locator('[data-slot="unit"]')

      await expect(input).toHaveValue('1.5')
      await expect(msReadout).toContainText('5400000')
      await expect(humanReadout).toContainText('01 hr 30 min')
      await expect(unitEl).toContainText('hours')

      // Regression: custom props must not leak onto InputWrapper root element
      expect(await wrapper.getAttribute('initialdurationunit')).toBeNull()
      expect(await wrapper.getAttribute('allowedunits')).toBeNull()

      // Switch unit hours -> minutes (value converts 1.5 -> 90 without mutating ms)
      await unitEl.click()
      await page.locator('.floating-element button').filter({ hasText: /minute/i }).first().click()
      await expect(input).toHaveValue('90')
      await expect(msReadout).toContainText('5400000')
      await expect(unitEl).toContainText('minutes')

      // Clearing resets ms cleanly and keeps valid unit label
      await wrapper.getByRole('button', { name: 'Clear' }).click()
      await expect(input).toHaveValue('')
      await expect(humanReadout).toContainText('—')
      await expect(unitEl).toContainText('minutes')

      // Workday budget section
      const budgetSection = page.locator('#workday-budget')
      await budgetSection.scrollIntoViewIfNeeded()
      await expect(budgetSection.locator('.budget-footer')).toContainText('06 hr 45 min')
      const buildInput = budgetSection.locator('input').nth(1)
      await buildInput.fill('7')
      await buildInput.blur()
      await expect(budgetSection.locator('.budget-footer')).toContainText('Over budget!')
      await budgetSection.getByRole('button', { name: 'Reset tasks' }).click()
      await expect(budgetSection.locator('.budget-footer')).not.toContainText('Over budget!')

      // Regression: readonly and disabled states keep the unit label visible as plain text
      await gotoHydrated(page, '/components/duration-input?readonly=true')
      await expect(page.getByTestId('demo-duration-input').locator('input')).toHaveValue('1.5')
      await expect(page.getByTestId('demo-duration-input').locator('[data-slot="unit"]')).toBeVisible()
      await expect(page.getByTestId('demo-duration-input').locator('[data-slot="unit"]')).toContainText('hours')

      await gotoHydrated(page, '/components/duration-input?disabled=true')
      await expect(page.getByTestId('demo-duration-input').locator('input')).toBeDisabled()
      await expect(page.getByTestId('demo-duration-input').locator('[data-slot="unit"]')).toBeVisible()
      await expect(page.getByTestId('demo-duration-input').locator('[data-slot="unit"]')).toContainText('hours')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('ChipInput: add/remove chips, clear all, numeric mode, readonly Backspace guard, and tag editor section', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/chip-input')

      const wrapper = page.getByTestId('demo-chip-input')
      const input = wrapper.locator('input')
      const readout = page.getByTestId('model-value')

      await expect(readout).toContainText('["vue","nuxt","vapor"]')

      // Add single & comma-delimited chips
      await input.fill('playwright')
      await input.press('Enter')
      await expect(readout).toContainText('"playwright"')

      await input.fill('alpha, beta')
      await input.press('Enter')
      await expect(readout).toContainText('"alpha","beta"')

      // Backspace removes last chip
      await input.press('Backspace')
      await expect(readout).not.toContainText('"beta"')

      // Click remove button on first chip
      await wrapper.locator('[data-slot="chips"] button').first().click()
      await expect(readout).not.toContainText('"vue"')

      // Clear all chips via clear button
      await wrapper.locator('[data-slot="addon"] button').first().click()
      await expect(readout).toContainText('[]')

      // Readonly mode: Backspace must NOT delete chips (regression test)
      await gotoHydrated(page, '/components/chip-input?preset=readonly')
      const roWrapper = page.getByTestId('demo-chip-input')
      const roInput = roWrapper.locator('input')
      const roReadout = page.getByTestId('model-value')
      await expect(roWrapper.locator('[data-slot="chips"] button')).toHaveCount(0)
      await roInput.focus()
      // WebKit goes back in history on a Backspace that edits nothing: stop only that default, after the page's handlers
      await page.evaluate(() => window.addEventListener('keydown', event => {
        if (event.key === 'Backspace') {
          event.preventDefault()
        }
      }, { once: true }))
      await roInput.press('Backspace')
      await expect(roReadout).toContainText('["vue","nuxt","vapor"]')

      // Numeric preset: ignores non-numeric strings and parses valid numbers
      await page.getByTestId('preset-numbers').click()
      await expect(roReadout).toContainText('[100,250.5,1024]')
      await roInput.fill('not-a-number')
      await roInput.press('Enter')
      await expect(roReadout).toContainText('[100,250.5,1024]')
      await roInput.fill('42.5')
      await roInput.press('Enter')
      await expect(roReadout).toContainText('[100,250.5,1024,42.5]')

      // Tag editor section: deduplication, suggestions, max limit
      const editorSection = page.locator('#tag-editor')
      await editorSection.scrollIntoViewIfNeeded()
      const editorInput = editorSection.locator('input')

      await editorInput.fill('VAPOR')
      await editorInput.press('Enter')
      await expect(editorSection).toContainText('Duplicate or empty tags were ignored')

      await editorSection.getByRole('button', { name: '+ performance' }).click()
      await editorSection.getByRole('button', { name: '+ ssr' }).click()
      await editorSection.getByRole('button', { name: '+ typescript' }).click()
      await editorSection.getByRole('button', { name: '+ i18n' }).click()
      await expect(editorSection).toContainText('Select at most 5 tags')

      await editorSection.getByRole('button', { name: 'Reset tags' }).click()
      await expect(editorSection.locator('.model-readout')).toContainText('tags (2)')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('RangeInput: keyboard, commit, presets, interval, vertical, disabled, and RGBA mixer section', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/range-input')

      const stage = page.locator('.input-stage')
      const slider = page.getByTestId('demo-range-input')
      const readout = page.getByTestId('model-value')
      const committed = page.getByTestId('committed-value')

      // `id`, the test id and the label reach the thumb's range input
      await expect(slider).toHaveRole('slider')
      await expect(slider).toHaveAttribute('id', 'demo-range-input')
      await expect(stage.getByRole('slider', { name: 'Opacity' })).toHaveCount(1)
      await expect(stage.locator('[data-slot="range-input"]')).toHaveAttribute('data-orientation', 'horizontal')
      await expect(stage.locator('[data-slot="value"]')).toHaveText('40')
      // The built-in label focuses the thumb on click
      await stage.locator('label[data-slot="label"]').click()
      await expect(slider).toBeFocused()

      await expect(readout).toContainText('40')
      await slider.focus()
      await page.keyboard.press('ArrowRight')
      await expect(readout).toContainText('41')
      await expect(committed).toContainText('41')
      await page.keyboard.press('ArrowLeft')
      await expect(readout).toContainText('40')
      await page.keyboard.press('End')
      await expect(readout).toContainText('100')
      await page.keyboard.press('Home')
      await expect(readout).toContainText('0')

      // A press on the track moves the thumb there and commits it
      const track = stage.locator('[data-slot="track"]')
      const box = await track.boundingBox()
      await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2)
      await expect(readout).toContainText('75')
      await expect(committed).toContainText('75')

      // Signed preset (-50..50 step 5): the range input carries the bounds and steps by 5
      await page.getByTestId('preset-signed').click()
      await expect(slider).toHaveAttribute('min', '-50')
      await expect(slider).toHaveAttribute('max', '50')
      await expect(slider).toHaveAttribute('step', '5')
      await expect(readout).toContainText('-10')
      await slider.press('ArrowRight')
      await expect(readout).toContainText('-5')

      // Steps of 10 with marks: one tick per step
      await page.getByTestId('preset-coarse').click()
      await expect(stage.locator('[data-slot="mark"]')).toHaveCount(11)

      // Fractions read as percent in the header and for screen readers
      await page.getByTestId('preset-fine').click()
      const mix = stage.getByRole('slider', { name: 'Mix' })
      await mix.press('ArrowLeft')
      await expect(readout).toContainText('0.39')
      await expect(mix).toHaveAttribute('aria-valuetext', '39%')
      await expect(stage.locator('[data-slot="value"]')).toHaveText('39%')

      // Interval: a thumb per value, each named, and they never pass each other
      await page.getByTestId('preset-interval').click()
      await expect(readout).toContainText('[200,700]')
      await expect(stage.getByRole('group', { name: 'Price' })).toHaveCount(1)
      await stage.getByRole('slider', { name: 'Minimum' }).press('End')
      await expect(readout).toContainText('[700,700]')
      await stage.getByRole('slider', { name: 'Maximum' }).press('ArrowRight')
      await expect(readout).toContainText('[700,710]')
      await expect(stage.locator('[data-slot="value"]')).toHaveText('700 – 710')

      // Vertical: ArrowUp increases, the root says its orientation
      await page.getByTestId('preset-vertical').click()
      const bass = stage.getByRole('slider', { name: 'Bass' })
      await expect(bass).toHaveAttribute('aria-orientation', 'vertical')
      await expect(stage.locator('[data-slot="range-input"]')).toHaveAttribute('data-orientation', 'vertical')
      await bass.press('ArrowUp')
      await expect(readout).toContainText('41')

      // Read-only: focusable, but keys don't move it
      // (the value carries over from the vertical preset: same bounds)
      await page.getByTestId('preset-readonly').click()
      await slider.press('ArrowRight')
      await expect(readout).toContainText('41')
      await expect(stage.locator('[data-slot="value"]')).toHaveText('41')
      await expect(slider).toHaveAttribute('aria-readonly', 'true')

      // Disabled preset
      await page.getByTestId('preset-disabled').click()
      await expect(slider).toBeDisabled()
      await expect(stage.locator('[data-slot="range-input"]')).toHaveAttribute('data-disabled', '')

      // RGBA mixer section
      const mixer = page.locator('#rgba-mixer')
      await mixer.scrollIntoViewIfNeeded()
      const redSlider = mixer.getByRole('slider', { name: 'Red' })
      await expect(redSlider).toHaveAttribute('id', 'range-r')
      await redSlider.focus()
      await page.keyboard.press('ArrowRight')
      await expect(mixer).toContainText('rgba(60, 130, 246, 0.85)')
      await mixer.getByRole('button', { name: 'Reset color' }).click()
      await expect(mixer).toContainText('rgba(59, 130, 246, 0.85)')

      // Price filter keeps five steps between its thumbs
      const priceFilter = page.locator('#price-filter')
      await priceFilter.scrollIntoViewIfNeeded()
      await priceFilter.getByRole('slider', { name: 'Minimum price' }).press('End')
      await expect(priceFilter.locator('[data-slot="value"]')).toHaveText('$700 – $750')
      await expect(priceFilter.locator('[data-slot="mark-label"]')).toHaveText(['$0', '$250', '$500', '$750', '$1k'])

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('DynamicInput: renders all dataTypes cleanly and supports runtime switching & editing', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      const dataTypes = [
        'string',
        'number',
        'percent',
        'currency',
        'duration',
        'boolean',
        'bool',
        'date',
        'datetime',
        'timestamp',
        'fullDateTime',
        'yearMonth',
        'time',
        'decimal',
        'custom',
      ]

      for (const dt of dataTypes) {
        await gotoHydrated(page, `/components/dynamic-input?dataType=${dt}`)
        await expect(page.getByTestId('demo-dynamic-input'), `dataType=${dt} should render`).toBeVisible()
        await expect(page.getByTestId('model-value')).toContainText(`dataType: ${dt}`)
      }

      // Runtime preset switching & editing
      await gotoHydrated(page, '/components/dynamic-input')
      const stage = page.getByTestId('demo-dynamic-input')
      const readout = page.getByTestId('model-value')

      await stage.locator('input').fill('Dynamic Hello')
      await expect(readout).toContainText('"Dynamic Hello"')

      await page.getByTestId('preset-currency').click()
      await expect(stage.locator('[data-slot="currency"]')).toBeVisible()

      await page.getByTestId('preset-duration').click()
      await expect(stage.locator('[data-slot="unit"]')).toBeVisible()

      await page.getByTestId('preset-date').click()
      await expect(stage).toBeVisible()

      await page.getByTestId('preset-time').click()
      await expect(stage).toBeVisible()

      await page.getByTestId('preset-boolean').click()
      await expect(readout).toContainText('true')
      await stage.click()
      await expect(readout).toContainText('false')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('InputWrapper: layouts, sizes, states, focus halo vs cell ring-0, and dirty table cells', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/input-wrapper')

      const wrapper = page.getByTestId('demo-input-wrapper')
      const input = wrapper.locator('input')

      // Regular layout keeps 3px focus gutter
      expect(await wrapper.evaluate(el => getComputedStyle(el).padding)).toBe('3px')

      // Label-inside + marker
      await page.getByTestId('preset-label-inside').click()
      await expect(wrapper).toHaveAttribute('data-layout', 'label-inside')
      await expect(wrapper).toHaveAttribute('data-required', 'true')
      await expect(wrapper.locator('[data-slot="marker"]')).toBeVisible()
      const border = await wrapper.locator('[data-slot="border"]').boundingBox()
      const prepend = await wrapper.locator('[data-slot="prepend"] > span').boundingBox()
      expect(prepend.y + prepend.height / 2).toBeCloseTo(border.y + border.height / 2, 0)

      // Error state
      await page.getByTestId('preset-error').click()
      await expect(wrapper).toHaveAttribute('data-invalid', 'true')
      await expect(input).toHaveAttribute('aria-invalid', 'true')
      await expect(wrapper).toContainText('Please enter a valid corporate email address.')

      // Loading state
      await page.getByTestId('preset-loading').click()
      const loader = wrapper.locator('[data-slot="loading"] .loading')
      await expect(loader).toBeVisible()
      const [loadingBorder, spinner] = await Promise.all([
        wrapper.locator('[data-slot="border"]').boundingBox(),
        loader.boundingBox(),
      ])
      expect(loadingBorder.x + loadingBorder.width - spinner.x - spinner.width).toBeGreaterThanOrEqual(8)

      await page.getByTestId('preset-label-hint').click()
      const hintText = 'Use the address that should receive account notifications.'
      await wrapper.getByRole('button', { name: hintText }).focus()
      await expect(page.getByRole('tooltip').filter({ hasText: hintText })).toBeVisible()

      // Cell variant keeps p-0 & ring-0
      await page.getByTestId('preset-cell').click()
      await expect(wrapper).toHaveAttribute('data-variant', 'cell')
      expect(await wrapper.evaluate(el => getComputedStyle(el).padding)).toBe('0px')

      // Inline layout via query
      await gotoHydrated(page, '/components/input-wrapper?layout=inline&size=lg')
      await expect(page.getByTestId('demo-input-wrapper')).toHaveAttribute('data-layout', 'inline')
      await expect(page.getByTestId('demo-input-wrapper')).toHaveAttribute('data-size', 'lg')

      // Section: custom addons, dirty tracking, and cell table
      const section = page.locator('#slots-and-dirty-tracking')
      await section.scrollIntoViewIfNeeded()
      const domainBlock = section.locator('.addon-block')
      await domainBlock.locator('input').fill('staging.gentl.io')
      await expect(domainBlock.locator('[data-slot="input-wrapper"]')).toHaveAttribute('data-modified', 'true')
      await domainBlock.getByRole('button', { name: 'Revert' }).click()
      await expect(domainBlock.locator('[data-slot="input-wrapper"]')).not.toHaveAttribute('data-modified', 'true')

      const tableBlock = section.locator('.table-block')
      await tableBlock.locator('tbody input').first().fill('GTL-999')
      await expect(tableBlock).toContainText('modified cells: 1')
      await tableBlock.getByRole('button', { name: 'Reset rows' }).click()
      await expect(tableBlock).toContainText('modified cells: 0')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('Picker inputs: a click on any part of the field toggles the picker, focus() opens it', async ({ page }) => {
    test.slow()
    // (tall enough for a menu to open below its field, not over the label)
    await page.setViewportSize({ width: 1280, height: 1100 })

    for (const name of [
      'selector',
      'date-input',
      'time-input',
      'date-time-full-input',
      'color-input',
      'icon-input',
      'year-month-selector',
    ]) {
      await gotoHydrated(page, `/components/${name}`)

      const field = page.getByTestId(`demo-${name}`)
      const control = field.locator('[data-slot="control"]').first()
      const picker = page.locator('.floating-element:visible, .selector-menu:visible')
      const { x, y, width, height } = await field.locator('[data-slot="border"]').first().boundingBox()
      const label = await field.locator('label [data-slot="text"]').first().boundingBox()

      const parts = {
        control: [x + 50, y + height / 2],
        padding: [x + 50, y + height - 2],
        append: [x + width - 3, y + 3],
        label: [label.x + 6, label.y + label.height / 2],
      }

      for (const [part, position] of Object.entries(parts)) {
        await page.mouse.click(...position, { delay: 50 })
        await expect(picker, `${name}: ${part} opens`).toHaveCount(1)

        // Every count of open pickers from here on, so one that closes and opens again within a click shows
        await page.evaluate(() => {
          window.__opened = 0
          window.__observer?.disconnect()
          window.__observer = new MutationObserver(records => {
            window.__opened += records.flatMap(record => [...record.addedNodes])
              .filter(node => node instanceof Element && node.matches('.floating-element, .selector-menu'))
              .length
          })
          window.__observer.observe(document.body, { childList: true, subtree: true })
        })
        await page.mouse.click(...position, { delay: 50 })
        await expect(picker, `${name}: ${part} closes`).toHaveCount(0)
        expect(await page.evaluate(() => window.__opened), `${name}: ${part} stays closed`).toBe(0)
      }

      await control.evaluate(element => {
        element.blur()
        element.focus()
      })
      await expect(picker, `${name}: focus() opens`).toHaveCount(1)
    }
  })

  test('Field: click, placeholder, layouts, disabled accessibility guard, and interactive sections', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/field')

      const field = page.getByTestId('demo-field')
      const control = field.locator('[data-slot="control"]')
      const readout = page.getByTestId('model-value')

      await field.click()
      await expect(readout).toContainText('clicks: 1')

      // Empty placeholder preset
      await page.getByTestId('preset-empty-placeholder').click()
      await expect(control).toHaveAttribute('data-placeholder-shown', 'true')
      await expect(control).toHaveAttribute('data-placeholder', 'Click to select an owner...')

      // Error preset
      await page.getByTestId('preset-error').click()
      await expect(control).toHaveAttribute('aria-invalid', 'true')
      await expect(field).toContainText('At least one reviewer is required.')

      // Readonly preset
      await page.getByTestId('preset-readonly').click()
      await expect(control).toHaveAttribute('aria-readonly', 'true')

      // Regression: disabled Field is not keyboard-focusable and exposes aria-disabled
      await gotoHydrated(page, '/components/field?disabled=true')
      const disabledControl = page.getByTestId('demo-field').locator('[data-slot="control"]')
      expect(await disabledControl.getAttribute('tabindex')).toBeNull()
      await expect(disabledControl).toHaveAttribute('aria-disabled', 'true')
      await page.getByTestId('demo-field').click()
      await expect(page.getByTestId('model-value')).toContainText('clicks: 0')

      // Interactive owner & status table section
      const section = page.locator('#slots-and-dirty-tracking')
      await section.scrollIntoViewIfNeeded()
      await section.getByRole('button', { name: 'Cycle' }).click()
      await expect(section.locator('.owner-footer')).toContainText('modified: true')
      await section.getByRole('button', { name: 'Revert owner' }).click()
      await expect(section.locator('.owner-footer')).toContainText('modified: false')

      const firstCellField = section.locator('tbody [data-slot="input-wrapper"]').first()
      await firstCellField.click()
      await expect(firstCellField).toHaveAttribute('data-modified', 'true')
      await section.getByRole('button', { name: 'Reset statuses' }).click()
      await expect(firstCellField).not.toHaveAttribute('data-modified', 'true')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('FieldWithFormatter: formats every dataType and forwards previousValue, originalValue, and emptyValueString', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/field-with-formatter')

      const field = page.getByTestId('demo-field-with-formatter')
      const control = field.locator('[data-slot="control"]')

      await expect(control).toContainText('4,890.50')

      await page.getByTestId('preset-date').click()
      await expect(control).toContainText('06/15/2026')

      await page.getByTestId('preset-duration').click()
      await expect(control).toContainText('1.5 Hours')

      await page.getByTestId('preset-percent').click()
      await expect(control).toContainText('0.845')

      await page.getByTestId('preset-boolean').click()
      await expect(control).toContainText('Yes')

      // Regression: previousValue, originalValue & emptyValueString forwarded cleanly
      const section = page.locator('#previous-and-original')
      await section.scrollIntoViewIfNeeded()

      const comparison = page.getByTestId('formatter-comparison')
      await expect(comparison).toHaveAttribute('data-modified', 'true')
      await expect(comparison.locator('[data-slot="previous-value"]')).toBeVisible()
      await expect(comparison.locator('[data-slot="previous-value"]')).toContainText('4,200.00')

      await section.getByRole('button', { name: 'Revert to baseline' }).click()
      await expect(comparison).not.toHaveAttribute('data-modified', 'true')

      const emptyField = page.getByTestId('formatter-empty')
      await expect(emptyField.locator('[data-slot="control"]')).toContainText('N/A')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('InputBlock: read/edit toggle, MiniCard history tooltip, empty fallback, and profile card workflow', async ({ page }) => {
    const guards = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/input-block')

      const host = page.getByTestId('demo-input-block')
      const readout = page.getByTestId('model-value')

      await expect(host).toContainText('Company name')
      await expect(host).toContainText('Acme Corporation')

      // Switch to editable, edit value, switch back -> MiniCard history tooltip appears
      await page.getByRole('button', { name: 'Switch to editable' }).click()
      await expect(readout).toContainText('editable: true')
      const editInput = host.locator('input')
      await expect(editInput).toBeVisible()
      await editInput.fill('Gentl Inc.')

      await page.getByRole('button', { name: 'Switch to read-only' }).click()
      await expect(host).toContainText('Gentl Inc.')

      const historyBtn = host.locator('[data-slot="history"] button')
      await expect(historyBtn).toBeVisible()
      await historyBtn.click()
      await expect(page.locator('.floating-element').last()).toContainText('Acme Corporation')
      await page.keyboard.press('Escape')

      // Empty value renders emptyValueString ('—')
      await page.getByRole('button', { name: 'Switch to editable' }).click()
      await host.locator('input').fill('')
      await page.getByRole('button', { name: 'Switch to read-only' }).click()
      await expect(host).toContainText('—')

      // Multi-field profile card section
      const profileCard = page.locator('#profile-card')
      await profileCard.scrollIntoViewIfNeeded()
      await expect(profileCard).toContainText('Clara Novak')

      await profileCard.getByRole('button', { name: 'Edit profile' }).click()
      await profileCard.locator('input').first().fill('Clara Modified')
      await profileCard.getByRole('button', { name: 'Cancel' }).click()
      await expect(profileCard).toContainText('Clara Novak')

      await profileCard.getByRole('button', { name: 'Edit profile' }).click()
      await profileCard.locator('input').first().fill('Clara Saved')
      await profileCard.getByRole('button', { name: 'Save changes' }).click()
      await expect(profileCard).toContainText('rev 2')
      await expect(profileCard).toContainText('Clara Saved')

      guards.assertClean()
    } finally {
      guards.dispose()
    }
  })

  test('Mobile viewport & dark mode: core input pages render cleanly without horizontal overflow', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
    })

    try {
      const page = await context.newPage()
      const guards = attachRuntimeGuards(page)

      try {
        const slugs = ['form', 'text-input', 'text-area', 'currency-input', 'duration-input', 'chip-input', 'input-block']

        for (const slug of slugs) {
          await gotoHydrated(page, `/components/${slug}`)
          const hasOverflowLight = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
          expect(hasOverflowLight, `Horizontal overflow on mobile light /components/${slug}`).toBe(false)

          const themeBtn = page.getByTestId('theme-toggle')
          if (await themeBtn.isVisible().catch(() => false)) {
            await themeBtn.click()
            // The toggle swaps its icon, which may load from /api/runtime-icon: let that finish before the next page,
            // or WebKit reports the fetch the navigation cancels as a page error
            await page.waitForLoadState('networkidle')
            const hasOverflowDark = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
            expect(hasOverflowDark, `Horizontal overflow on mobile dark /components/${slug}`).toBe(false)
          }
        }

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    } finally {
      await context.close()
    }
  })
})
