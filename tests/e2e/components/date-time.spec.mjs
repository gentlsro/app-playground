import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

const BATCH_SLUGS = [
  'date-input',
  'time-input',
  'date-time-full-input',
  'date-picker',
  'year-selector',
  'month-selector',
  'month-selector-grid',
  'year-month-selector',
]

function attachRuntimeGuards(page) {
  const pageErrors = []
  const consoleErrors = []
  const hydrationWarnings = []

  const onPageError = err => pageErrors.push(err.message)
  const onConsole = msg => {
    const text = msg.text()
    if (msg.type() === 'error') {
      consoleErrors.push(text)
    } else if (msg.type() === 'warning' && /hydrat/i.test(text)) {
      hydrationWarnings.push(text)
    }
  }

  page.on('pageerror', onPageError)
  page.on('console', onConsole)

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected pageerror(s)').toEqual([])
      expect(consoleErrors, 'Unexpected console.error(s)').toEqual([])
      expect(hydrationWarnings, 'Unexpected hydration warning(s)').toEqual([])
    },
    dispose() {
      page.off('pageerror', onPageError)
      page.off('console', onConsole)
    },
  }
}

async function waitForStableBox(locator) {
  let prev = ''
  await expect.poll(async () => {
    const box = await locator.boundingBox()
    if (!box || box.width <= 0 || box.height <= 0) {
      return false
    }

    const curr = `${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)},${Math.round(box.height)}`
    const settled = curr === prev
    prev = curr

    return settled
  }, { timeout: 5000, intervals: [50, 75, 100] }).toBe(true)
}

async function assertFitsViewport(locator, label, tolerance = 2) {
  await expect(locator, `${label} should be visible`).toBeVisible()
  await waitForStableBox(locator)

  const metrics = await locator.evaluate(el => {
    const rect = el.getBoundingClientRect()

    return {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      right: Math.round(rect.right),
      bottom: Math.round(rect.bottom),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      vw: window.innerWidth,
      vh: window.innerHeight,
    }
  })

  expect(metrics.left, `${label} clipped left (${JSON.stringify(metrics)})`).toBeGreaterThanOrEqual(-tolerance)
  expect(metrics.top, `${label} clipped top (${JSON.stringify(metrics)})`).toBeGreaterThanOrEqual(-tolerance)
  expect(metrics.right, `${label} clipped right (${JSON.stringify(metrics)})`).toBeLessThanOrEqual(metrics.vw + tolerance)
  expect(metrics.bottom, `${label} clipped bottom (${JSON.stringify(metrics)})`).toBeLessThanOrEqual(metrics.vh + tolerance)

  return metrics
}

test.describe('Date, Time & Calendar Components', () => {
  test.describe('Hydration, theme & viewport sanity across all 8 pages', () => {
    test('all 8 pages hydrate cleanly in light and dark mode on desktop without overflow', async ({ page }) => {
      test.setTimeout(120000)

      for (const slug of BATCH_SLUGS) {
        const guards = attachRuntimeGuards(page)

        try {
          await gotoHydrated(page, `/components/${slug}`)
          await expect(page.getByTestId('playground-stage')).toBeVisible()

          const lightOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
          expect(lightOverflow, `Horizontal overflow in light mode on /components/${slug}`).toBe(true)

          const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
          await page.getByTestId('theme-toggle').click()
          await expect
            .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
            .toBe(!initialDark)

          const toggledOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
          expect(toggledOverflow, `Horizontal overflow after theme toggle on /components/${slug}`).toBe(true)

          // Restore theme state
          await page.getByTestId('theme-toggle').click()
          await expect
            .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
            .toBe(initialDark)

          guards.assertClean()
        } finally {
          guards.dispose()
        }
      }
    })

    test('all 8 pages hydrate cleanly on mobile (390x844) without horizontal overflow', async ({ browser, baseURL }) => {
      test.setTimeout(120000)
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()

        for (const slug of BATCH_SLUGS) {
          const guards = attachRuntimeGuards(page)

          try {
            await gotoHydrated(page, `/components/${slug}`)
            await expect(page.getByTestId('playground-stage')).toBeVisible()

            const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
            expect(noOverflow, `Horizontal overflow on mobile /components/${slug}`).toBe(true)

            guards.assertClean()
          } finally {
            guards.dispose()
          }
        }
      } finally {
        await context.close()
      }
    })
  })

  test.describe('DateInput', () => {
    test('opens picker, selects dates with autoClose on/off, formats DD.MM.YYYY, types manually, and clears', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        // 1. Default autoClose=true
        await gotoHydrated(page, '/components/date-input')
        const input = page.getByTestId('demo-date-input').locator('input')
        const readout = page.getByTestId('model-value')
        const visiblePicker = page.locator('[data-slot="date-picker"]:visible').first()

        await input.click()
        await expect(visiblePicker).toBeVisible()
        await visiblePicker.locator('[data-date="2026-06-20"]').click()
        await expect(visiblePicker).toBeHidden()
        await expect(readout).toContainText('2026-06-20')

        // 2. Manual typed date entry & clearing
        await input.click()
        await page.keyboard.press('ControlOrMeta+a')
        await page.keyboard.type('07252026')
        await expect(readout).toContainText('2026-07-25')

        await page.keyboard.press('Escape')
        await expect(visiblePicker).toBeHidden()
        await page.getByTestId('demo-date-input').locator('button[aria-label="Clear"]').click()
        await expect(readout).toContainText('undefined')

        // 3. autoClose=false keeps picker open after picking
        await gotoHydrated(page, '/components/date-input?autoClose=false')
        await input.click()
        await expect(visiblePicker).toBeVisible()
        await visiblePicker.locator('[data-date="2026-06-22"]').click()
        await expect(readout).toContainText('2026-06-22')
        await expect(visiblePicker).toBeVisible()

        // 4. format=DD.MM.YYYY emits formatted string and reopens highlighting same day
        await gotoHydrated(page, '/components/date-input?format=DD.MM.YYYY')
        await input.click()
        await expect(visiblePicker).toBeVisible()
        await visiblePicker.locator('[data-date="2026-06-22"]').click()
        await expect(visiblePicker).toBeHidden()
        await expect(readout).toContainText('"22.06.2026"')

        await input.click()
        await expect(visiblePicker.locator('[data-slot="day"][data-selected]')).toHaveAttribute('data-date', '2026-06-22')

        // 5. noPickerIcon still opens picker on click; readonly & disabled do not
        await gotoHydrated(page, '/components/date-input?preset=no-icon')
        await input.click()
        await expect(visiblePicker).toBeVisible()

        await gotoHydrated(page, '/components/date-input?readonly=true')
        await input.click()
        await expect(visiblePicker).toHaveCount(0)

        await gotoHydrated(page, '/components/date-input?preset=disabled')
        await expect(input).toBeDisabled()

        // 6. Alt+ArrowDown keyboard shortcut moves focus into calendar
        await gotoHydrated(page, '/components/date-input?isolated=true')
        await input.focus()
        await page.keyboard.press('Alt+ArrowDown')
        await expect(visiblePicker).toBeVisible()
        await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-date'))).toBe('2026-06-15')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('switches month and year views with stretched (non-collapsed) layout', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/date-input')
        await page.getByTestId('demo-date-input').locator('input').click()

        const picker = page.locator('[data-slot="date-picker"]:visible').first()
        await expect(picker).toBeVisible()
        await waitForStableBox(picker)

        const bodyBox = await picker.locator('[data-slot="body"]').boundingBox()
        expect(bodyBox.height).toBeGreaterThan(200)
        expect(bodyBox.width).toBeGreaterThan(260)

        // Months view stretches to match calendar body
        await picker.locator('[data-picker-months]').click()
        const monthGrid = picker.locator('[data-picker-month-grid]')
        await expect(monthGrid).toBeVisible()
        await waitForStableBox(monthGrid)

        const monthGridBox = await monthGrid.boundingBox()
        expect(Math.abs(monthGridBox.height - bodyBox.height)).toBeLessThanOrEqual(4)
        expect(Math.abs(monthGridBox.width - bodyBox.width)).toBeLessThanOrEqual(4)

        // Years view stretches to full height and renders 24 years
        await picker.locator('[data-picker-years]').click()
        const yearGrid = picker.locator('[data-picker-year-grid]')
        await expect(yearGrid).toBeVisible()
        await waitForStableBox(yearGrid)

        const yearGridBox = await yearGrid.boundingBox()
        expect(Math.abs(yearGridBox.height - bodyBox.height)).toBeLessThanOrEqual(4)
        expect(yearGridBox.width).toBeGreaterThan(200)
        await expect(yearGrid.locator('[data-picker-year]')).toHaveCount(24)

        // Pick 2028 -> transitions to months -> pick October -> days view shows October 2028
        await yearGrid.locator('[data-picker-year="2028"]').click()
        await expect(monthGrid).toBeVisible()
        await monthGrid.locator('[data-picker-month="9"]').click()
        await expect(picker).toHaveAttribute('data-view', 'days')
        await expect(picker.locator('[data-picker-months]')).toContainText(/October/i)
        await expect(picker.locator('[data-picker-years]')).toHaveValue('2028')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('enforces disabledDays, allowedDays (including Today button), and syncs Local vs UTC section', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/date-input')

        // 1. disabledDays (weekends disabled)
        const constraintsSec = page.locator('#constraints')
        await constraintsSec.scrollIntoViewIfNeeded()

        const weekdayInput = constraintsSec.locator('input').nth(0)
        await weekdayInput.click()
        const picker = page.locator('[data-slot="date-picker"]:visible').first()
        await expect(picker).toBeVisible()

        // 2026-06-13 is Saturday
        const satCell = picker.locator('[data-date="2026-06-13"]')
        await expect(satCell).toHaveAttribute('aria-disabled', 'true')
        await expect(satCell).toHaveAttribute('data-disabled', '')

        await page.keyboard.press('Escape')
        await expect(picker).toBeHidden()

        // 2. allowedDays window (2026-06-10..19) disables outside days AND disables Today button
        const allowedInput = constraintsSec.locator('input').nth(1)
        await allowedInput.click()
        await expect(picker).toBeVisible()

        const disallowedCell = picker.locator('[data-date="2026-06-20"]')
        await expect(disallowedCell).toHaveAttribute('aria-disabled', 'true')
        await expect(picker.locator('[data-slot="today"]')).toBeDisabled()

        // Allowed day 2026-06-17 can still be selected
        await picker.locator('[data-date="2026-06-17"]').click()
        await expect(picker).toBeHidden()
        await expect(allowedInput).toHaveValue('06/17/2026')

        // 3. Local vs UTC comparison section
        const utcSec = page.locator('#utc-vs-local')
        await utcSec.scrollIntoViewIfNeeded()
        await utcSec.getByRole('button', { name: 'Year End (Dec 31)' }).click()
        await expect(utcSec.locator('.model-readout').nth(0)).toContainText('2026-12-31')
        await expect(utcSec.locator('.model-readout').nth(1)).toContainText('2026-12-31')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('presents dialog on mobile (390x844) without focusing input or popping virtual keyboard', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()
        const guards = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/date-input')
        const input = page.getByTestId('demo-date-input').locator('input')
        await input.tap()

        const picker = page.locator('[data-slot="date-picker"]:visible').first()
        await assertFitsViewport(picker, 'Mobile DateInput dialog picker')
        await expect(input).not.toBeFocused()

        // Month & year selector views remain stretched on mobile
        const bodyBox = await picker.locator('[data-slot="body"]').boundingBox()
        await picker.locator('[data-picker-months]').tap()
        const monthGrid = picker.locator('[data-picker-month-grid]')
        await expect(monthGrid).toBeVisible()
        await waitForStableBox(monthGrid)
        const monthGridBox = await monthGrid.boundingBox()
        expect(Math.abs(monthGridBox.height - bodyBox.height)).toBeLessThanOrEqual(4)

        // Touch year control is a button (not text input) and switches to years grid
        await picker.locator('[data-picker-years]').tap()
        await expect(picker.locator('[data-picker-year-grid]')).toBeVisible()
        await picker.locator('[data-picker-year="2026"]').tap()
        await picker.locator('[data-picker-month="5"]').tap()

        // Pick a day and verify commit + autoClose
        await picker.locator('[data-date="2026-06-18"]').tap()
        await expect(picker).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('2026-06-18')

        guards.assertClean()
        guards.dispose()
      } finally {
        await context.close()
      }
    })
  })

  test.describe('TimeInput', () => {
    test('selects time via shortcuts (vertically centered) and wheels, types 12h AM/PM, clears, and supports custom #shortcuts', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/time-input')
        const input = page.getByTestId('demo-time-input').locator('input')
        const readout = page.getByTestId('model-value')

        await input.click()
        const scroller = page.locator('.scroller-horizontal:visible').first()
        await expect(scroller).toBeVisible()
        await waitForStableBox(scroller)

        await expect(scroller).toHaveCSS('border-top-width', '0px')
        for (const name of ['Hour', 'Minute']) {
          const wheel = page.getByRole('listbox', { name, exact: true })
          await expect(wheel).toBeVisible()
          await expect(wheel.getByRole('option').first()).toHaveCSS('font-size', '14px')
        }
        const field = page.getByTestId('demo-time-input')
        const clear = await field.getByRole('button', { name: 'Clear' }).boundingBox()
        const clock = await field.locator('[data-slot="picker-icon"]').boundingBox()
        expect(clear.x).toBeGreaterThan(clock.x + clock.width - 1)
        await expect(scroller.getByRole('button', { name: '14:30' })).toBeVisible()

        // Verify shortcut chips are vertically centered inside HorizontalScroller
        const centering = await scroller.evaluate(el => {
          const sRect = el.getBoundingClientRect()
          const chip = el.querySelector('.content')?.children?.[0]
          const cRect = chip?.getBoundingClientRect()

          return {
            topGap: cRect ? Math.round(cRect.top - sRect.top) : -1,
            bottomGap: cRect ? Math.round(sRect.bottom - cRect.bottom) : -1,
          }
        })
        expect(centering.topGap).toBeGreaterThanOrEqual(0)
        expect(Math.abs(centering.topGap - centering.bottomGap)).toBeLessThanOrEqual(1)

        // Click shortcuts
        await scroller.getByText('14:30', { exact: true }).click()
        await expect(readout).toContainText('"14:30"')

        await scroller.getByText('08:00', { exact: true }).click()
        await expect(readout).toContainText('"08:00"')

        // Click PM inside picker -> 20:00
        const pmBtn = page.locator('.floating-element button:visible').filter({ hasText: /^PM$/i }).first()
        if (await pmBtn.isVisible()) {
          await pmBtn.click()
          await expect(readout).toContainText('"20:00"')
        }

        // Manual typing with immediate 'a' and 'p' period switching (regression test)
        await input.click()
        await page.keyboard.press('ControlOrMeta+a')
        await page.keyboard.type('1045a')
        await expect(readout).toContainText('"10:45"')

        await page.keyboard.type('p')
        await expect(readout).toContainText('"22:45"')

        // Clear value
        await page.keyboard.press('Escape')
        await page.getByTestId('demo-time-input').locator('button[aria-label="Clear"]').click()
        await expect(readout).toContainText('v-model:')
        await expect(input).toHaveValue('HH:mm')

        // Custom #shortcuts section
        const customSec = page.locator('#custom-shortcuts')
        await customSec.scrollIntoViewIfNeeded()
        await customSec.locator('input').first().click()
        await expect(page.getByText('Quick milestones')).toBeVisible()
        await page.getByRole('button', { name: 'Deploy window (15:00)' }).click()
        await expect(customSec.locator('.model-readout')).toContainText('15:00')
        await expect(customSec.locator('.model-readout')).toContainText('Deploy window')

        // noIcon preset renders without picker icon and still opens picker
        await gotoHydrated(page, '/components/time-input?preset=no-icon')
        await expect(page.getByTestId('demo-time-input').locator('[data-slot="picker-icon"]')).toHaveCount(0)
        await page.getByTestId('demo-time-input').locator('input').click()
        await expect(page.locator('.scroller-horizontal:visible').first()).toBeVisible()

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('does not render touch header inputs when opened via desktop keyboard focus', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 1280, height: 900 },
      })

      try {
        const page = await context.newPage()
        const guards = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/time-input?isolated=true')
        await page.getByTestId('demo-time-input').locator('input').focus()
        await expect(page.locator('.scroller-horizontal:visible').first()).toBeVisible()

        const touchInputCount = await page.locator('.floating-element input, [role="dialog"] input').count()
        expect(touchInputCount).toBe(0)

        guards.assertClean()
        guards.dispose()
      } finally {
        await context.close()
      }
    })

    test('presents dialog on mobile (390x844) with symmetrical touch header inputs and centered shortcuts', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()
        const guards = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/time-input')
        const input = page.getByTestId('demo-time-input').locator('input')
        await input.tap()

        // (the UI's own dialog layer: Nuxt's dev onboarding panel is a role="dialog" too)
        const dialog = page.locator('dialog.dialog-layer[open]').first()
        await assertFitsViewport(dialog, 'Mobile TimeInput dialog')
        await expect(dialog.locator('[data-slot="wheel-title"]:visible')).toHaveCount(0)
        await expect(dialog.getByRole('listbox', { name: 'Hour', exact: true })).toBeVisible()
        await expect(input).not.toBeFocused()

        // Touch hour/minute header inputs are symmetrically aligned
        const headerMetrics = await dialog.evaluate(el => {
          const inputs = [...el.querySelectorAll('input')]
          const header = inputs[0]?.closest('.flex.flex-wrap')
          const hRect = header?.getBoundingClientRect()
          const rects = inputs.map(node => node.closest('.wrapper')?.getBoundingClientRect())

          return {
            count: inputs.length,
            leftGap: hRect && rects[0] ? Math.round(rects[0].left - hRect.left) : -1,
            rightGap: hRect && rects[1] ? Math.round(hRect.right - rects[1].right) : -1,
            widthDiff: rects[0] && rects[1] ? Math.abs(Math.round(rects[0].width - rects[1].width)) : -1,
          }
        })
        expect(headerMetrics.count).toBe(2)
        expect(Math.abs(headerMetrics.leftGap - headerMetrics.rightGap)).toBeLessThanOrEqual(2)
        expect(headerMetrics.widthDiff).toBeLessThanOrEqual(2)

        // Tap shortcut inside mobile dialog
        await dialog.locator('.scroller-horizontal').getByText('17:00', { exact: true }).tap()
        await expect(page.getByTestId('model-value')).toContainText('"17:00"')

        guards.assertClean()
        guards.dispose()
      } finally {
        await context.close()
      }
    })
  })

  test.describe('DateTimeFullInput', () => {
    test('picks date & time side-by-side on desktop, handles autoClose, Remove/Now, manual entry, and Local vs UTC', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/date-time-full-input')
        const input = page.getByTestId('demo-date-time-full-input').locator('input')
        const readout = page.getByTestId('model-value')
        const picker = page.locator('[data-slot="datetime-full-picker"]:visible').first()

        await input.click()
        await assertFitsViewport(picker, 'Desktop DateTimeFullInput picker')
        await expect(picker).not.toHaveAttribute('data-layout', 'compact')

        // Default autoClose=false keeps picker open after picking date
        await picker.locator('[data-date="2026-06-20"]').click()
        await expect(readout).toContainText('2026-06-20T14:30')
        await expect(picker).toBeVisible()

        // Remove clears value; Now sets current minute
        await picker.getByRole('button', { name: 'Remove' }).click()
        await expect(readout).toContainText('undefined')

        await picker.getByRole('button', { name: 'Now' }).click()
        await expect(readout).not.toContainText('undefined')

        await page.keyboard.press('Escape')
        await expect(picker).toBeHidden()

        // Manual typed datetime entry
        await input.click()
        await page.keyboard.press('ControlOrMeta+a')
        await page.keyboard.type('081520260930a')
        await expect(readout).toContainText('2026-08-15T09:30')

        // autoClose=true closes popup on date pick
        await gotoHydrated(page, '/components/date-time-full-input?preset=auto-close')
        await input.click()
        await expect(picker).toBeVisible()
        await picker.locator('[data-date="2026-06-21"]').click()
        await expect(picker).toBeHidden()
        await expect(readout).toContainText('2026-06-21')

        // Local vs UTC section rollover check (2026-12-31T23:30:00Z)
        const utcSec = page.locator('#utc-vs-local')
        await utcSec.scrollIntoViewIfNeeded()
        await utcSec.getByRole('button', { name: 'Late-night rollover (23:30Z)' }).click()
        await expect(utcSec.locator('input').nth(1)).toHaveValue('12/31/2026 11:30 PM')

        await utcSec.locator('input').nth(1).click()
        const utcPicker = page.locator('[data-slot="datetime-full-picker"]:visible').first()
        await expect(utcPicker.locator('[data-slot="day"][data-selected]')).toHaveAttribute('data-date', '2026-12-31')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('renders compact tabbed dialog on mobile (390x844) with properly anchored Apply button and no overflow', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()
        const guards = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/date-time-full-input')
        const input = page.getByTestId('demo-date-time-full-input').locator('input')
        await input.tap()

        const picker = page.locator('[data-slot="datetime-full-picker"]:visible').first()
        await assertFitsViewport(picker, 'Mobile DateTimeFullInput compact dialog')
        await expect(picker).toHaveAttribute('data-layout', 'compact')
        await expect(input).not.toBeFocused()

        // Regression test: Apply button must sit top-right inside picker without overlapping Date/Time tabs
        const applyGeometry = await picker.evaluate(el => {
          const pRect = el.getBoundingClientRect()
          const apply = el.querySelector('.datetime-full-picker__apply')
          const aRect = apply?.getBoundingClientRect()
          const tabs = [...el.querySelectorAll('[role="tab"], .tab')].map(tab => tab.getBoundingClientRect())

          return {
            hasApply: !!aRect,
            insideLeft: aRect ? aRect.left >= pRect.left : false,
            insideRight: aRect ? Math.round(pRect.right - aRect.right) : -1,
            insideTop: aRect ? Math.round(aRect.top - pRect.top) : -1,
            overlapsTabs: aRect
              ? tabs.some(t => !(aRect.right <= t.left || aRect.left >= t.right || aRect.bottom <= t.top || aRect.top >= t.bottom))
              : true,
          }
        })
        expect(applyGeometry.hasApply).toBe(true)
        expect(applyGeometry.insideLeft).toBe(true)
        expect(applyGeometry.insideRight).toBeGreaterThanOrEqual(4)
        expect(applyGeometry.insideRight).toBeLessThanOrEqual(16)
        expect(applyGeometry.insideTop).toBeGreaterThanOrEqual(4)
        expect(applyGeometry.insideTop).toBeLessThanOrEqual(16)
        expect(applyGeometry.overlapsTabs).toBe(false)

        // Tapping a date switches to Time tab automatically when autoClose=false
        await picker.locator('[data-date="2026-06-24"]').tap()
        await expect(picker.locator('.time-picker')).toBeVisible()

        // Verify AM/PM buttons inside Time tab do not overflow the compact picker
        const timeTabBounds = await picker.evaluate(el => {
          const pRect = el.getBoundingClientRect()
          const amBtn = [...el.querySelectorAll('button')].find(btn => btn.textContent?.trim() === 'AM')
          const amRect = amBtn?.getBoundingClientRect()

          return {
            amOverflows: amRect ? amRect.right > pRect.right + 1 : false,
          }
        })
        expect(timeTabBounds.amOverflows).toBe(false)

        // Tap Apply commits and closes
        await picker.locator('.datetime-full-picker__apply').tap()
        await expect(picker).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('2026-06-24')

        guards.assertClean()
        guards.dispose()
      } finally {
        await context.close()
      }
    })
  })

  test.describe('DatePicker', () => {
    test('supports single/multi selection, Today deduplication, navigation, month/year jump, noControls, and shortcuts', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/date-picker')
        const dp = page.getByTestId('demo-date-picker')
        const readout = page.getByTestId('model-value')

        // Single selection & month navigation
        await expect(dp.locator('[data-slot="day"][data-selected]')).toHaveAttribute('data-date', '2026-06-15')
        await dp.locator('[data-picker-next-month]').click()
        await expect(dp.locator('[data-picker-months]')).toContainText(/July/i)
        await dp.locator('[data-date="2026-07-10"]').click()
        await expect(readout).toContainText('2026-07-10')

        // Prev month & typing year in desktop input
        await dp.locator('[data-picker-previous-month]').click()
        await expect(dp.locator('[data-picker-months]')).toContainText(/June/i)

        const yearInput = dp.locator('[data-picker-years]')
        await yearInput.click()
        await expect(dp.locator('[data-picker-year-grid]')).toBeVisible()
        await dp.locator('[data-picker-next-years]').click()
        await dp.locator('[data-picker-previous-years]').click()
        await yearInput.fill('2029')
        await page.keyboard.press('Enter')
        await expect(dp).toHaveAttribute('data-view', 'days')
        await expect(yearInput).toHaveValue('2029')

        // Multi-select mode: toggle off, toggle on, and Today deduplication (regression test)
        await gotoHydrated(page, '/components/date-picker?preset=multi')
        await expect(readout).toContainText('2026-06-15')
        await dp.locator('[data-date="2026-06-15"]').click()
        await expect(readout).not.toContainText('2026-06-15')
        await dp.locator('[data-date="2026-06-16"]').click()
        await expect(readout).toContainText('2026-06-16')

        await dp.locator('[data-slot="today"]').click()
        const afterFirstToday = (await readout.textContent())?.trim()
        await dp.locator('[data-slot="today"]').click()
        const afterSecondToday = (await readout.textContent())?.trim()
        expect(afterSecondToday).toBe(afterFirstToday)

        // Shortcuts preset
        await gotoHydrated(page, '/components/date-picker?preset=shortcuts')
        // (the shortcuts sit in the bottom panel, before `Today`)
        await dp.locator('[data-slot="controls"] [data-slot="shortcuts"]').getByRole('button', { name: 'Jun 30' }).click()
        await expect(readout).toContainText('2026-06-30')

        // noControls preset hides Today button
        await gotoHydrated(page, '/components/date-picker?preset=no-controls')
        await expect(dp.locator('[data-slot="today"]')).toHaveCount(0)

        // UTC preset renders cleanly and allows selection
        await gotoHydrated(page, '/components/date-picker?preset=utc')
        await dp.locator('[data-date="2026-06-18"]').click()
        await expect(readout).toContainText('2026-06-18')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('enforces excludedDays (keyboard skips weekends) and updates DayEvent matching panel', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/date-picker')

        // Excluded weekdays section
        const excludedSec = page.locator('#excluded-days')
        await excludedSec.scrollIntoViewIfNeeded()
        await expect(excludedSec.locator('[data-slot="weekday"]')).toHaveCount(5)

        // Keyboard ArrowRight from Friday 2026-06-12 skips weekend to Monday 2026-06-15
        await excludedSec.locator('[data-date="2026-06-12"]').focus()
        await page.keyboard.press('ArrowRight')
        await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-date'))).toBe('2026-06-15')

        // Events, multi-select & shortcuts section
        const eventsSec = page.locator('#events-and-shortcuts')
        await eventsSec.scrollIntoViewIfNeeded()
        await expect(eventsSec.locator('[data-slot="event"]').first()).toBeVisible()
        await expect(eventsSec.locator('.event-row')).toHaveCount(3)

        await eventsSec.getByRole('button', { name: 'All event days' }).click()
        await expect(eventsSec.locator('.event-row')).toHaveCount(6)

        await eventsSec.getByRole('button', { name: 'Clear' }).click()
        await expect(eventsSec.locator('.event-row')).toHaveCount(0)
        await expect(eventsSec.locator('.planner-empty')).toBeVisible()

        // Selecting a dotted day (2026-06-12) adds its event row
        await eventsSec.locator('[data-date="2026-06-12"]').click()
        await expect(eventsSec.locator('.event-row')).toHaveCount(1)
        await expect(eventsSec.locator('.event-row')).toContainText('Design review')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })
  })

  test.describe('YearSelector, MonthSelector, MonthSelectorGrid & YearMonthSelector', () => {
    test('YearSelector navigates via arrows, quick jumps, dropdown menu, wheel, and utc mode (including mobile arrows)', async ({ page, browser, baseURL }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/year-selector')
        const ys = page.getByTestId('demo-year-selector')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('2026')
        await ys.locator('[aria-label="Next year"]').click()
        await expect(readout).toContainText('2027')

        await ys.locator('[aria-label="Previous year"]').click()
        await expect(readout).toContainText('2026')

        // Quick jump buttons
        await page.getByRole('button', { name: '2020' }).click()
        await expect(readout).toContainText('2020')
        await expect(ys.locator('input')).toHaveValue('2020')

        await page.getByRole('button', { name: '2030' }).click()
        await expect(readout).toContainText('2030')

        // Dropdown menu + wheel scroll + year pick
        await ys.locator('input').click()
        const yearBtns = page.locator('button[name="year"]:visible')
        await expect(yearBtns).toHaveCount(5)

        const menuList = yearBtns.first().locator('..')
        await menuList.dispatchEvent('wheel', { deltaY: 120 })
        await expect(yearBtns.filter({ hasText: '2033' })).toBeVisible()
        await yearBtns.filter({ hasText: '2033' }).click()
        await expect(readout).toContainText('2033')

        // UTC mode preset
        await page.getByTestId('preset-utc').click()
        await expect(readout).toContainText('2033')

        guards.assertClean()
      } finally {
        guards.dispose()
      }

      // Mobile (390x844): previous/next year arrows remain visible (regression test)
      const mobileCtx = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const mobilePage = await mobileCtx.newPage()
        await gotoHydrated(mobilePage, '/components/year-selector')
        const mobileYs = mobilePage.getByTestId('demo-year-selector')

        await expect(mobileYs.locator('[aria-label="Previous year"]')).toBeVisible()
        await expect(mobileYs.locator('[aria-label="Next year"]')).toBeVisible()
        await mobileYs.locator('[aria-label="Next year"]').tap()
        await expect(mobilePage.getByTestId('model-value')).toContainText('2027')
      } finally {
        await mobileCtx.close()
      }
    })

    test('MonthSelector navigates via prev/next arrows, dropdown menu (keyboard focusable), and utc mode', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/month-selector')
        const ms = page.getByTestId('demo-month-selector')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('June 2026')
        await ms.locator('[aria-label="Previous month"]').click()
        await expect(readout).toContainText('May 2026')

        await ms.locator('[aria-label="Next month"]').click()
        await expect(readout).toContainText('June 2026')

        // Open month dropdown and verify buttons are keyboard focusable (no tabindex="-1")
        await ms.getByRole('button', { name: 'June' }).click()
        const novBtn = page.locator('.floating-element button:visible').filter({ hasText: 'November' }).first()
        await expect(novBtn).toBeVisible()
        expect(await novBtn.getAttribute('tabindex')).not.toBe('-1')
        await novBtn.click()
        await expect(readout).toContainText('November 2026')

        // Crossing year boundary (Nov -> Dec -> Jan 2027)
        await ms.locator('[aria-label="Next month"]').click()
        await expect(readout).toContainText('December 2026')
        await ms.locator('[aria-label="Next month"]').click()
        await expect(readout).toContainText('January 2027')

        // UTC mode preset
        await page.getByTestId('preset-utc').click()
        await expect(readout).toContainText('January 2027')

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('MonthSelectorGrid renders 3-column grid, active/current highlights, keyboard activation, and utc toggle', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/month-selector-grid')
        const grid = page.getByTestId('demo-month-selector-grid')
        const readout = page.getByTestId('model-value')
        const buttons = grid.locator('button')

        await expect(buttons).toHaveCount(12)

        // Verify 3-column grid geometry on desktop
        const columnCount = await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)
        expect(columnCount).toBe(3)

        // Active highlight on June
        const june = grid.getByRole('button', { name: 'June' })
        const selectedColor = await june.evaluate(el => getComputedStyle(el).backgroundColor)
        await expect(june).toHaveClass(/(?:^|\s)is-selected(?:\s|$)/)

        // A pressed month stays put, even after any press transition finishes.
        const march = grid.getByRole('button', { name: 'March' })
        await march.hover()
        const resting = await march.boundingBox()
        await page.mouse.down()
        await march.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)))
        expect(await march.boundingBox()).toEqual(resting)
        await page.mouse.up()
        await expect(march).toHaveClass(/(?:^|\s)is-selected(?:\s|$)/)
        await expect(june).not.toHaveClass(/(?:^|\s)is-selected(?:\s|$)/)
        // The highlight transfers immediately, even when clicking faster than a color transition.
        expect(await march.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(selectedColor)
        await expect(readout).toContainText('March 2026')

        // Keyboard accessibility: buttons are focusable (no tabindex="-1") and activate with Enter
        const octBtn = grid.getByRole('button', { name: 'October' })
        expect(await octBtn.getAttribute('tabindex')).not.toBe('-1')
        await octBtn.focus()
        await expect(octBtn).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(readout).toContainText('October 2026')
        await expect(octBtn).toHaveClass(/(?:^|\s)is-selected(?:\s|$)/)

        // UTC mode preset: picking a month in UTC mode displays and highlights that exact UTC month
        await page.getByTestId('preset-utc').click()
        await grid.getByRole('button', { name: 'August' }).click()
        await expect(readout).toContainText('August 2026')
        await expect(grid.getByRole('button', { name: 'August' })).toHaveClass(/(?:^|\s)is-selected(?:\s|$)/)

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })

    test('YearMonthSelector picks year+month in timestamp and YYYY-MM formats, clears, reopens empty, and enforces readonly/utc', async ({ page }) => {
      const guards = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/year-month-selector')
        const yms = page.getByTestId('demo-year-month-selector')
        const readout = page.getByTestId('model-value')
        const popupGrid = page.locator('.month-selector-grid:visible').first()

        // 1. Timestamp format: open popup, pick March -> closes and updates
        await yms.click()
        await expect(popupGrid).toBeVisible()
        await popupGrid.getByRole('button', { name: 'March' }).click()
        await expect(popupGrid).toBeHidden()
        await expect(yms).toContainText('March 2026')

        // 2. YYYY-MM string format + nested YearSelector dropdown + month pick
        await page.getByTestId('preset-year-month').click()
        await expect(readout).toContainText('2026-06')

        await yms.click()
        await expect(popupGrid).toBeVisible()

        const nestedYearInput = page.locator('.floating-element .year-selector input:visible').first()
        await nestedYearInput.click()
        const yearOption2028 = page.locator('button[name="year"]:visible').filter({ hasText: '2028' }).first()
        await expect(yearOption2028).toBeVisible()
        await yearOption2028.click()
        await expect(readout).toContainText('2028-06')
        await expect(popupGrid).toBeVisible()

        await popupGrid.getByRole('button', { name: 'September' }).click()
        await expect(popupGrid).toBeHidden()
        await expect(readout).toContainText('2028-09')

        // 3. Clear -> reopen when empty -> pick October
        await yms.locator('[aria-label="Clear"]').click()
        await expect(readout).toContainText('empty')

        await yms.click()
        await expect(popupGrid).toBeVisible()
        await popupGrid.getByRole('button', { name: 'October' }).click()
        await expect(popupGrid).toBeHidden()
        await expect(readout).toContainText('-10')

        // 4. UTC mode
        await page.getByTestId('preset-utc').click()
        await yms.click()
        await expect(popupGrid).toBeVisible()
        await popupGrid.getByRole('button', { name: 'January' }).click()
        await expect(popupGrid).toBeHidden()
        await expect(yms).toContainText('January 2026')

        // 5. Read-only mode blocks popup open
        await page.getByTestId('preset-readonly').click()
        await yms.click()
        await expect(popupGrid).toHaveCount(0)

        guards.assertClean()
      } finally {
        guards.dispose()
      }
    })
  })
})
