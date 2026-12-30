import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

// Known cross-cutting bug outside Batch 2 scope:
// packages/UI/app/components/Table/TableHeader/TableHeaderColumnFiltering/TableHeaderColumnFilteringValue.vue:154
// has a root-level HTML comment making the Vapor template a fragment, which triggers a hydration mismatch
// on /components/query-builder's ChipInput (ComparatorEnum.IN) row.
const KNOWN_CROSS_CUTTING_QB_HYDRATION_ERROR = 'Hydration completed but contains mismatches.'

function trackErrors(page, options = {}) {
  const { allowKnownQbHydration = false } = options
  const pageErrors = []
  const consoleErrors = []

  const onPageError = err => pageErrors.push(err.message)
  const onConsole = msg => {
    if (msg.type() !== 'error') {
      return
    }

    const text = msg.text()

    if (allowKnownQbHydration && text.includes(KNOWN_CROSS_CUTTING_QB_HYDRATION_ERROR)) {
      return
    }

    consoleErrors.push(text)
  }

  page.on('pageerror', onPageError)
  page.on('console', onConsole)

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected uncaught page errors').toEqual([])
      expect(consoleErrors, 'Unexpected console errors').toEqual([])
    },
    dispose() {
      page.off('pageerror', onPageError)
      page.off('console', onConsole)
    },
  }
}

test.describe('Collections & Query Components (Batch 2)', () => {
  test.describe('Selector', () => {
    test('keeps the menu edges on the field edges at fractional positions', async ({ page }) => {
      await gotoHydrated(page, '/components/selector')

      const field = page.locator('[data-onboarding="selector"]').first()
      const menu = page.locator('.selector-menu:visible').first()

      // Rounding the menu's left alone moves its right border a pixel in (x.4) or out (x.5)
      for (const [offset, width] of [[0.4, 447.2], [0.5, 447.6]]) {
        await field.evaluate((el, { offset, width }) => {
          Object.assign(el.style, { position: 'relative', left: '0', width: `${width}px`, maxWidth: 'none' })
          const { x } = el.getBoundingClientRect()
          el.style.left = `${Math.ceil(x) - x + offset}px`
        }, { offset, width })

        await field.click({ position: { x: 100, y: 30 } })
        await expect(menu).toBeVisible()

        await expect.poll(() => menu.evaluate(el => {
          const anchor = [...document.querySelectorAll('[style*="anchor-name"]')]
            .find(node => node.style.anchorName.includes(el.style.positionAnchor))
          const field = anchor.getBoundingClientRect()
          const popup = el.getBoundingClientRect()

          return Math.max(Math.abs(popup.left - field.left), Math.abs(popup.right - field.right))
        })).toBeLessThan(0.05)

        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()
      }
    })

    test('only outlined fields extend their border around the attached popup', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        for (const variant of ['filled', 'cell', 'bare', 'outlined']) {
          await gotoHydrated(page, `/components/selector?variant=${variant}`)
          const demo = page.getByTestId('demo-selector')
          await expect(demo).toHaveAttribute('data-variant', variant)
          const dropdown = await demo.locator('[data-slot="dropdown-icon"]').boundingBox()
          const clear = await demo.getByRole('button', { name: 'Clear' }).boundingBox()
          expect(clear.x).toBeGreaterThanOrEqual(dropdown.x + dropdown.width)

          await demo.locator('[data-slot="control"]').first().click()
          const menu = page.locator('[data-cy="drop-down-list"]:visible')
          await expect(menu).toHaveCSS('border-left-width', variant === 'outlined' ? '1px' : '0px')
          const search = menu.locator('[data-slot="search"]')
          await expect(menu).toHaveAttribute('data-side', /^(top|bottom)$/)
          const above = await menu.getAttribute('data-side') === 'top'
          await expect(search).toHaveCSS(above ? 'border-top-width' : 'border-bottom-width', '1px')
          await expect(search).toHaveCSS(above ? 'border-bottom-width' : 'border-top-width', variant === 'filled' ? '1px' : '0px')
          await page.keyboard.press('Escape')
        }
        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('supports single/multi select, search filtering, seam borders, keyboard nav, and clearable', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/selector')

        const demoSelector = page.getByTestId('demo-selector')
        const control = demoSelector.locator('[data-slot="control"]').first()
        const menu = page.locator('[data-cy="drop-down-list"]').first()

        // Open menu and verify seam border & zero phantom scrollbar
        await control.click()
        await expect(menu).toBeVisible()

        await expect.poll(async () => page.evaluate(() => {
          const m = document.querySelector('[data-cy="drop-down-list"]')
          const vs = m?.querySelector('[data-slot="virtual-scroller"]')
          const side = m?.getAttribute('data-side')
          const style = m ? getComputedStyle(m) : null

          return {
            hasSide: side === 'top' || side === 'bottom',
            seamBorderWidth: side === 'top' ? style?.borderBottomWidth : style?.borderTopWidth,
            hasPhantomScroll: vs ? vs.scrollHeight > vs.clientHeight + 1 : null,
          }
        })).toEqual({
          hasSide: true,
          seamBorderWidth: '0px',
          hasPhantomScroll: false,
        })

        // Filter down to 1 item -> 0 items ("No data") -> clear back to all 6 items
        const searchInput = menu.locator('input[data-cy="list-search"]')
        await searchInput.fill('Play')
        await expect(menu.locator('[data-cy="item-selectable"]')).toHaveCount(1)
        await expect(menu.locator('[data-cy="item-selectable"]').first()).toContainText('Playwright')

        await searchInput.fill('zzzz-no-match')
        await expect(menu.locator('[data-slot="no-data"]')).toBeVisible()
        await expect(menu.locator('[data-slot="no-data"]')).toContainText('No data')

        await menu.getByRole('button', { name: 'Clear', exact: true }).click()
        await expect(searchInput).toBeFocused()
        await expect(searchInput).toHaveValue('')
        await expect(menu.locator('[data-slot="search-icon"]')).toBeVisible()
        await expect(menu.locator('[data-cy="item-selectable"]')).toHaveCount(6)

        // Keyboard navigation: ArrowDown + Enter selects next item and closes menu
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Enter')
        await expect(menu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('"pinia"')

        // Clearable button clears selection
        const clearBtn = demoSelector.locator('[data-slot="clear-btn"], button[aria-label*="Clear"], [data-cy="clear-btn"]').first()
        await clearBtn.click()
        await expect(page.getByTestId('model-value')).toHaveText('v-model:')

        // Multi-select preset & Escape closes menu
        await page.getByTestId('preset-multi').click()
        await expect(page.getByTestId('model-value')).toContainText('["vue","nuxt"]')
        await control.click()
        await expect(menu).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()

        // No-search preset supports keyboard typeahead
        await page.getByTestId('preset-no-search').click()
        await control.focus()
        await page.keyboard.press('ArrowDown')
        await expect(menu).toBeVisible()
        await page.keyboard.type('pl')
        await page.keyboard.press('Enter')
        await expect(menu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('"playwright"')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('a pressed option closes the single menu at once, without waiting for the rows\' colour transitions', async ({ page }) => {
      await gotoHydrated(page, '/components/selector')

      const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
      const menu = page.locator('[data-cy="drop-down-list"]').first()

      await control.click()
      await expect(menu).toBeVisible()

      const option = menu.locator('[data-cy="item-selectable"]').filter({ hasText: 'Pinia' })
      await option.hover()

      // From the press to the popup leaving the DOM (the rows' transitions held it ~170ms before)
      await page.evaluate(() => {
        window.__selectorClose = new Promise(resolve => {
          document.addEventListener('pointerdown', () => {
            const start = performance.now()
            const check = () => document.querySelector('[data-cy="drop-down-list"]')
              ? requestAnimationFrame(check)
              : resolve(performance.now() - start)

            requestAnimationFrame(check)
          }, { capture: true, once: true })
        })
      })

      await option.click()
      await expect(page.getByTestId('model-value')).toContainText('"pinia"')
      expect(await page.evaluate(() => window.__selectorClose)).toBeLessThan(100)
    })

    test('clicks on the field toggle the menu, as on DateInput', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/selector')

        const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
        const menu = page.locator('[data-cy="drop-down-list"]')

        for (const preset of ['single', 'multi', 'no-search']) {
          await page.getByTestId(`preset-${preset}`).click()

          for (const expanded of ['true', 'false', 'true', 'false']) {
            await control.click()
            await expect(control, `${preset}: click -> ${expanded}`).toHaveAttribute('aria-expanded', expanded)

            if (expanded === 'true') {
              await expect(menu.first()).toBeVisible()
            } else {
              await expect(menu).toHaveCount(0)
            }
          }
        }

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('a press on the field around the control closes the open menu for good', async ({ page }) => {
      await gotoHydrated(page, '/components/selector')

      const field = page.getByTestId('demo-selector')
      const control = field.locator('[data-slot="control"]').first()
      const border = field.locator('[data-slot="border"]').first()
      const menu = page.locator('[data-cy="drop-down-list"]')

      // Every state the field goes through, so a menu that closes and opens again within one click shows
      await field.evaluate(el => {
        window.__selectorStates = []
        new MutationObserver(() => window.__selectorStates.push(el.dataset.state))
          .observe(el, { attributes: true, attributeFilter: ['data-state'] })
      })

      for (const preset of ['single', 'multi', 'no-search']) {
        await page.getByTestId(`preset-${preset}`).click()

        for (const [part, fromRight] of [['bottom padding', false], ['append', true]]) {
          await control.click()
          await expect(menu.first()).toBeVisible()

          const { x, y, width, height } = await border.boundingBox()
          await page.evaluate(() => window.__selectorStates = [])
          await page.mouse.click(fromRight ? x + width - 6 : x + 30, y + height - 3, { delay: 60 })

          await expect(menu, `${preset}: ${part}`).toHaveCount(0)
          expect(await page.evaluate(() => window.__selectorStates), `${preset}: ${part}`).toEqual(['closed'])
        }
      }
    })

    test('handles maxChipsRows without 2-row clipping, useScroller, async loadData paging, creatable options, and grouped options', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/selector')

        // Section 1: maxChipsRows (2 rows = 52px including 4px gap -> no clipping) & useScroller
        const section1 = page.locator('#multi-and-chips')
        await section1.scrollIntoViewIfNeeded()

        const wrappedInner = section1.locator('[data-slot="inner"]').first()
        await section1.getByRole('button', { name: '1 row' }).click()
        await expect.poll(() => wrappedInner.evaluate(el => getComputedStyle(el).maxHeight)).toBe('24px')

        await section1.getByRole('button', { name: '2 rows' }).click()
        await expect.poll(() => wrappedInner.evaluate(el => ({
          maxHeight: getComputedStyle(el).maxHeight,
          overflows: el.scrollHeight > el.clientHeight,
        }))).toEqual({ maxHeight: '52px', overflows: false })

        await section1.getByRole('button', { name: '4 rows' }).click()
        await expect.poll(() => wrappedInner.evaluate(el => getComputedStyle(el).maxHeight)).toBe('108px')

        // Remove a chip from the useScroller selector
        const scrollerBlock = section1.locator('.demo-block').nth(1)
        await expect(scrollerBlock.locator('.model-readout')).toContainText('tags (6)')
        await scrollerBlock.locator('[data-slot="chip"] button').first().click()
        await expect(scrollerBlock.locator('.model-readout')).toContainText('tags (5)')

        // Section 2: Async paginated loadData + debounced search
        const section2 = page.locator('#async-and-create')
        await section2.scrollIntoViewIfNeeded()

        const asyncReadout = section2.locator('.model-readout').first()
        await section2.locator('[data-slot="control"]').first().click()
        const openMenu = page.locator('[data-cy="drop-down-list"]:visible').first()
        await expect(openMenu).toBeVisible()
        await expect(asyncReadout).toContainText('requests: 1')

        // Scroll to bottom to trigger fetchMore page 2
        await openMenu.locator('[data-slot="virtual-scroller"]').evaluate(el => {
          el.scrollTop = el.scrollHeight
        })
        await expect(asyncReadout).toContainText('requests: 2')

        // An empty remote result must release the height of the last page of options.
        const search = openMenu.locator('input[data-cy="list-search"]')
        const fullHeight = (await openMenu.boundingBox()).height
        await search.fill('nonexistent')
        await expect(openMenu.getByText('No data', { exact: true })).toBeVisible()
        await expect.poll(async () => (await openMenu.boundingBox()).height).toBeLessThan(fullHeight / 2)
        await search.clear()
        await expect(openMenu.locator('[data-cy="item-selectable"]').first()).toBeVisible()
        await expect.poll(async () => (await openMenu.boundingBox()).height).toBeGreaterThan(fullHeight / 2)

        // Remote search query
        await search.fill('Person 99')
        await expect(asyncReadout).toContainText('query: Person 99')
        await expect(openMenu.locator('[data-cy="item-selectable"]')).toHaveCount(1)
        await openMenu.locator('[data-cy="item-selectable"]').first().click()
        await expect(asyncReadout).toContainText('selected: 99')

        // Section 2: Creatable options (addConfig)
        await section2.locator('[data-slot="control"]').nth(1).click()
        const createMenu = page.locator('[data-cy="drop-down-list"]:visible').first()
        await expect(createMenu).toBeVisible()
        await createMenu.locator('input[data-cy="list-search"]').fill('GraphQL')
        await expect(createMenu.locator('[data-cy="item-selectable"]').first()).toContainText('GraphQL')
        await createMenu.locator('[data-cy="item-selectable"]').first().click()
        await expect(section2.locator('.model-readout').nth(1)).toContainText('"GraphQL"')
        await expect(section2.locator('.model-readout').nth(2)).toContainText('created (1): GraphQL')
        await page.keyboard.press('Escape')

        // Section 3: Grouped options + #menu-above & #menu-below
        const section3 = page.locator('#custom-rendering')
        await section3.scrollIntoViewIfNeeded()
        await section3.locator('[data-slot="control"]').nth(1).click()

        const groupedMenu = page.locator('[data-cy="drop-down-list"]:visible').first()
        await expect(groupedMenu).toBeVisible()
        await expect(groupedMenu.locator('.menu-banner')).toContainText('Workflow stages (5)')
        await expect(groupedMenu.locator('.status-group-head')).toHaveCount(2)
        await groupedMenu.getByRole('button', { name: 'Add custom QA stage' }).click()
        await expect(section3.locator('.model-readout').nth(1)).toContainText('status: "qa-1"')
        await expect(section3.locator('.model-readout').nth(1)).toContainText('custom stages added: 1')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('shows one loader: in the body on the first load, in the search while rows refresh', async ({ page }) => {
      // Stretch the demo's 220 ms request so each loading state stays long enough to assert
      await page.addInitScript(() => {
        const setTimeoutNative = window.setTimeout
        window.setTimeout = (fn, ms, ...args) => setTimeoutNative(fn, ms === 220 ? 1500 : ms, ...args)
      })
      await gotoHydrated(page, '/components/selector')
      const section = page.locator('#async-and-create')
      await section.scrollIntoViewIfNeeded()
      await section.locator('[data-slot="control"]').first().click()

      const menu = page.locator('[data-cy="drop-down-list"]:visible').first()
      const loaders = menu.locator('[data-slot="loading"]')
      const searchLoader = menu.locator('[data-slot="search"] [data-slot="loading"]')
      const rows = menu.locator('[data-cy="item-selectable"]')

      // No rows yet: the loader takes their place, the search field shows none
      await expect(loaders).toHaveCount(1)
      await expect(searchLoader).toHaveCount(0)
      await expect(rows.first()).toBeVisible()
      await expect(loaders).toHaveCount(0)

      // Rows on screen: they stay while the search field spins
      await menu.locator('input[data-cy="list-search"]').fill('Person 1')
      await expect(searchLoader).toHaveCount(1)
      await expect(loaders).toHaveCount(1)
      await expect(rows.first()).toBeVisible()
    })

    test('keeps picked labels through a remote search, submits keys to a native form, and preselects late options', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/selector')

        const section = page.locator('#forms-and-late-options')
        await section.scrollIntoViewIfNeeded()

        // preselectFirst: the options come after setup; the hidden input is there before the menu ever mounts
        const regionValue = page.getByTestId('late-options-value')
        const regionInput = section.locator('input[type="hidden"][name="region"]')
        await expect(regionValue).toHaveText('region:')
        await expect(regionInput).toHaveCount(0)
        await section.getByRole('button', { name: 'Load regions' }).click()
        await expect(regionValue).toHaveText('region: "eu"')
        await expect(regionInput).toHaveValue('eu')

        // Clearing does not pick again
        await page.getByTestId('late-options-selector').locator('[data-slot="clear-btn"], button[aria-label*="Clear"]').first().click()
        await expect(regionValue).toHaveText('region:')
        await expect(regionInput).toHaveCount(0)
        await page.waitForTimeout(150)
        await expect(regionValue).toHaveText('region:')

        // Options pushed into the array the Selector already got preselect too
        const pushedValue = page.getByTestId('pushed-options-value')
        await expect(pushedValue).toHaveText('region:')
        await section.getByRole('button', { name: 'Push regions' }).click()
        await expect(pushedValue).toHaveText('region: "eu"')

        // An empty multi Selector submits nothing, like a <select>
        const form = page.getByTestId('selector-form')
        const formData = page.getByTestId('selector-form-data')
        await form.getByRole('button', { name: 'Submit form' }).click()
        await expect(formData).toHaveText('form data: (empty)')

        // Pick from two remote searches: the first pick keeps its label once the options are replaced
        await form.locator('[data-slot="control"]').first().click()
        const menu = page.locator('[data-cy="drop-down-list"]:visible').first()
        const search = menu.locator('input[data-cy="list-search"]')

        for (const name of ['Person 17', 'Person 99']) {
          await search.fill(name)
          await expect(menu.locator('[data-cy="item-selectable"]')).toHaveCount(1)
          await expect(menu.locator('[data-cy="item-selectable"]').first()).toContainText(name)
          await menu.locator('[data-cy="item-selectable"]').first().click()
        }

        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()
        await expect(form.locator('.model-readout').first()).toContainText('[17,99]')
        await expect(form.locator('[data-slot="chip"]')).toHaveText(['Person 17', 'Person 99'])

        await form.getByRole('button', { name: 'Submit form' }).click()
        await expect(formData).toHaveText('form data: owners=17&owners=99')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('an input method\'s composed text searches once it is committed', async ({ page }) => {
      await gotoHydrated(page, '/components/selector')

      const control = page.getByTestId('demo-selector').locator('[data-slot="control"]').first()
      const menu = page.locator('[data-cy="drop-down-list"]').first()
      const items = menu.locator('[data-cy="item-selectable"]')

      await control.click()
      await expect(items).toHaveCount(6)

      const search = menu.locator('input[data-cy="list-search"]')
      await search.focus()

      // Chrome's IME: the composed text shows in the field, the options stay unfiltered
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.imeSetComposition', { text: 'Play', selectionStart: 4, selectionEnd: 4 })
      await expect(search).toHaveValue('Play')
      await page.waitForTimeout(100)
      await expect(items).toHaveCount(6)

      await cdp.send('Input.insertText', { text: 'Play' })
      await expect(search).toHaveValue('Play')
      await expect(items).toHaveCount(1)
      await expect(items.first()).toContainText('Playwright')
    })

    test('opens and closes cleanly as a mobile sheet on touch viewports', async ({ browser, baseURL }) => {
      const mobileContext = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const mobilePage = await mobileContext.newPage()
        const tracker = trackErrors(mobilePage)

        await gotoHydrated(mobilePage, '/components/selector?isolated=true')
        const control = mobilePage.getByTestId('demo-selector').locator('[data-slot="control"]').first()
        await control.tap()

        const sheet = mobilePage.locator('[data-cy="drop-down-list"]').first()
        await expect(sheet).toBeVisible()
        await expect(sheet).toHaveAttribute('data-presentation', 'sheet')
        await expect(sheet.locator('[data-slot="sheet-header"]')).toBeVisible()

        // Close using the explicit sheet close button
        await sheet.locator('[data-cy="selector-sheet-close"]').tap()
        await expect(sheet).toBeHidden()

        tracker.assertClean()
      } finally {
        await mobileContext.close()
      }
    })
  })

  for (const component of ['list', 'tree']) {
    test(`${component} overlays its scrollbar on hover and hides it on exit without resizing rows`, async ({ page }) => {
      await gotoHydrated(page, `/components/${component}`)
      const demo = page.getByTestId(`demo-${component}`)
      const viewport = demo.locator('[data-slot="virtual-scroller"]')
      const bar = demo.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]')
      await expect(viewport).toHaveCSS('scrollbar-width', 'none')
      const width = await viewport.evaluate(el => el.clientWidth)
      await viewport.hover()
      await expect(bar).toHaveCSS('opacity', '1')
      await page.mouse.wheel(0, 100)
      await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
      await page.getByTestId('playground-brand').hover()
      await expect(bar).toHaveCSS('opacity', '0')
      expect(await viewport.evaluate(el => el.clientWidth)).toBe(width)
    })
  }

  test.describe('List', () => {
    test('supports bounded scrolling, single/multi selection, search, disabled rows, DnD reorder, and external search', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/list')

        const demoList = page.getByTestId('demo-list')

        // Bounded scrollability inside frame
        const scrollCheck = await demoList.evaluate(el => {
          const vs = el.querySelector('[data-slot="virtual-scroller"]')

          return {
            overflowY: vs ? getComputedStyle(vs).overflowY : null,
            isBounded: vs ? vs.scrollHeight > vs.clientHeight : false,
          }
        })
        expect(scrollCheck).toEqual({ overflowY: 'auto', isBounded: true })

        // Search filtering & empty state
        const primarySearch = demoList.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
        const count = demoList.locator('[data-slot="count"]')
        await expect(count).toHaveCount(0)
        await primarySearch.fill('input')
        await expect(count).toHaveText('2 of 8')
        await expect(demoList.locator('[data-slot="match"]')).toHaveText(['Input', 'Input'])
        await primarySearch.fill('Pivot')
        await expect(demoList.locator('[role="option"]')).toHaveCount(1)
        await expect(demoList.locator('[role="option"]').first()).toContainText('Pivot')

        await primarySearch.fill('no-such-row')
        await expect(count).toHaveText('0 of 8')
        await expect(demoList.locator('[data-slot="no-data"]')).toBeVisible()

        await primarySearch.fill('')
        await expect(count).toHaveCount(0)
        await expect(demoList.locator('[role="option"]')).toHaveCount(8)

        // Single select click updates readout
        await demoList.locator('[role="option"]', { hasText: 'Selector' }).first().click()
        await expect(page.getByTestId('model-value')).toContainText('"6"')

        // Section 1: Grouped multi-select & disabled rows
        const section1 = page.locator('#selection-and-groups')
        await section1.scrollIntoViewIfNeeded()

        const produceList = section1.locator('[data-slot="list"]').first()
        await expect(produceList.locator('.group-header')).toHaveCount(3)
        const produceSearch = produceList.getByPlaceholder('Filter produce...')
        await produceSearch.fill('ap')
        await expect(produceList.locator('[data-slot="count"]')).toHaveText('2 of 9')
        await produceSearch.fill('')

        // Scroll to Legumes and verify disabled row cannot be selected
        await produceList.locator('[data-slot="virtual-scroller"]').evaluate(el => {
          el.scrollTop = el.scrollHeight
        })
        const lentilRow = produceList.locator('[role="option"]', { hasText: 'Lentil' }).first()
        await expect(lentilRow).toHaveAttribute('aria-disabled', 'true')
        await lentilRow.click({ force: true })
        await expect(section1.locator('.model-readout')).toContainText('["apple","carrot"]')

        // Selecting an enabled row adds to selection; Clear empties it
        await produceList.locator('[data-slot="virtual-scroller"]').evaluate(el => {
          el.scrollTop = 0
        })
        await produceList.locator('[role="option"]', { hasText: 'Apricot' }).first().click()
        await expect(section1.locator('.model-readout')).toContainText('"apricot"')
        await section1.getByRole('button', { name: 'Clear', exact: true }).click()
        await expect(section1.locator('.model-readout')).toContainText('[]')

        // Section 2: Pointer drag-and-drop reordering
        const section2 = page.locator('#drag-and-drop')
        await section2.scrollIntoViewIfNeeded()

        const reorderList = section2.locator('[data-slot="list"]').first()
        const handle0 = reorderList.locator('[role="option"]').nth(0).locator('[data-slot="move-handle"]').first()
        const option2 = reorderList.locator('[role="option"]').nth(2)

        const handleBox = await handle0.boundingBox()
        const targetBox = await option2.boundingBox()
        expect(handleBox).not.toBeNull()
        expect(targetBox).not.toBeNull()

        await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height - 4, { steps: 12 })
        await page.mouse.up()

        await expect(section2.locator('.model-readout')).toContainText('Moved "1. Static analysis & lint" to position 3')
        await expect(section2.locator('.order-list-item').nth(0)).toContainText('2. TypeScript verification')
        await expect(section2.locator('.order-list-item').nth(2)).toContainText('1. Static analysis & lint')

        await section2.getByRole('button', { name: 'Reset order' }).click()
        await expect(section2.locator('.order-list-item').nth(0)).toContainText('1. Static analysis & lint')

        // A release in the gap between two rows (on the scroller's row wrapper, outside the List row) keeps the target
        await expect(reorderList.locator('[role="option"]').nth(0)).toContainText('1. Static analysis & lint')
        const rowsSettled = () => expect.poll(() => reorderList.evaluate(list => {
          return [...list.querySelectorAll('.content-row')].every(row => !row.getAnimations().length)
        })).toBe(true)
        await rowsSettled()
        const gapHandleBox = await handle0.boundingBox()
        const gapTargetBox = await option2.boundingBox()
        await page.mouse.move(gapHandleBox.x + gapHandleBox.width / 2, gapHandleBox.y + gapHandleBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(gapTargetBox.x + gapTargetBox.width / 2, gapTargetBox.y + gapTargetBox.height - 4, { steps: 12 })
        // The rows slid aside; the gap is below the third row, which now sits in the second place
        await rowsSettled()
        const gapY = await option2.evaluate(row => {
          const rowBox = row.getBoundingClientRect()
          const wrapperBox = row.parentElement.getBoundingClientRect()

          return rowBox.bottom < wrapperBox.bottom ? (rowBox.bottom + wrapperBox.bottom) / 2 : (wrapperBox.top + rowBox.top) / 2
        })
        await page.mouse.move(gapTargetBox.x + gapTargetBox.width / 2, gapY)
        await page.mouse.up()

        await expect(section2.locator('.model-readout')).toContainText('Moved "1. Static analysis & lint" to position 3')
        await section2.getByRole('button', { name: 'Reset order' }).click()
        await expect(section2.locator('.order-list-item').nth(0)).toContainText('1. Static analysis & lint')

        // Section 3: External search (regression for raw item fuse keys), loading & empty toggles
        const section3 = page.locator('#custom-rows-and-search')
        await section3.scrollIntoViewIfNeeded()

        const extSearch = section3.locator('.external-search-box input').first()
        await extSearch.fill('Backend')
        await expect(section3.locator('.list-slot-bar--top')).toContainText('2 visible')

        await extSearch.fill('Eva')
        await expect(section3.locator('.list-slot-bar--top')).toContainText('1 visible')

        await section3.getByRole('button', { name: 'Clear filter' }).click()
        await expect(section3.locator('.list-slot-bar--top')).toContainText('6 visible')

        await section3.getByText('Empty data', { exact: true }).click()
        await expect(section3.locator('[data-slot="no-data"]')).toBeVisible()
        await section3.getByText('Empty data', { exact: true }).click()

        await section3.getByText('Loading', { exact: true }).click()
        await expect(section3.locator('[data-slot="list"] [data-slot="loading"]').first()).toBeVisible()

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('the loading preset uses inline dots and keeps the loaded rows', async ({ page }) => {
      await gotoHydrated(page, '/components/list')
      const list = page.getByTestId('demo-list')
      const loader = list.locator('[data-slot="loading"] [data-variant="inline"]')
      await page.getByTestId('preset-loading').click()
      await expect(loader).toBeVisible()
      await expect(list.getByRole('option', { name: 'Pivot' })).toBeVisible()
      await page.getByTestId('preset-default').click()
      await expect(loader).toHaveCount(0)
    })

    test('toggle tracks and thumbs follow the checkbox shape while round buttons stay round', async ({ page }) => {
      await gotoHydrated(page, '/components/list')
      test.skip(!await page.evaluate(() => CSS.supports('corner-shape', 'squircle')), 'No corner-shape support')
      const toggle = page.getByTestId('playground-controls').locator('[data-slot="toggle"]').first()
      const track = toggle.locator('[data-slot="track"]')
      const thumb = toggle.locator('[data-slot="bullet"]')
      const shape = el => getComputedStyle(el).cornerShape
      const round = await track.evaluate(shape)
      const trigger = page.getByTestId('theme-config-trigger')
      await trigger.click()
      await page.getByTestId('theme-corner-crisp').click()
      const box = page.locator('#selection-and-groups [data-slot="checkbox"] [data-slot="box"]').first()
      const crisp = await box.evaluate(shape)
      expect(crisp).not.toBe(round)
      await expect(track).toHaveCSS('corner-shape', crisp)
      await expect(thumb).toHaveCSS('corner-shape', crisp)
      await expect(trigger).toHaveCSS('corner-shape', round)
      await page.getByTestId('theme-corner-round').click()
      await expect(track).toHaveCSS('corner-shape', round)
      await expect(thumb).toHaveCSS('corner-shape', round)
    })

    test('shows a failed load with a retry, keeps rows when a next page fails', async ({ page }) => {
      await gotoHydrated(page, '/components/list?listFail=1')

      const section = page.locator('#remote-loading')
      await section.scrollIntoViewIfNeeded()
      const remoteList = page.getByTestId('remote-list')
      const loadError = remoteList.locator('[data-slot="load-error"]')

      // The first page failed: an announced error with Retry instead of "No data"
      await expect(loadError.getByRole('alert')).toHaveText('The items could not be loaded')
      await expect(remoteList.locator('[data-slot="no-data"]')).toHaveCount(0)
      await expect(page.getByTestId('remote-error')).toContainText('The demo server is unavailable')

      await section.getByText('Fail requests', { exact: true }).click()
      await loadError.getByRole('button', { name: 'Retry' }).click()
      await expect(remoteList.locator('[role="option"]').first()).toContainText('City #01')
      await expect(loadError).toHaveCount(0)

      // The next page fails: the loaded rows stay, the error and Retry sit below them
      await section.getByText('Fail requests', { exact: true }).click()
      const scroller = remoteList.locator('[data-slot="virtual-scroller"]')
      await scroller.evaluate(el => {
        el.scrollTop = el.scrollHeight
      })
      await expect(loadError.getByRole('alert')).toHaveText('More items could not be loaded')
      await expect(loadError).toHaveAttribute('data-inline')
      await expect(remoteList.locator('[role="option"]', { hasText: 'City #15' })).toHaveCount(1)

      await section.getByText('Fail requests', { exact: true }).click()
      await loadError.getByRole('button', { name: 'Retry' }).click()
      await expect(loadError).toHaveCount(0)
      await scroller.evaluate(el => {
        el.scrollTop = el.scrollHeight
      })
      await expect(remoteList.locator('[role="option"]', { hasText: 'City #16' })).toHaveCount(1)
    })

    test('adds an item with the selection off and clears to emptyValue', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/list')

        const section = page.locator('#adding-and-empty-value')
        await section.scrollIntoViewIfNeeded()

        // Adding without selection: the new row adds the tag and clears the search
        const addList = page.getByTestId('add-list')
        const addSearch = addList.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
        await addSearch.fill('Escalated')
        await addList.locator('[role="option"][data-new]').click()
        await expect(page.getByTestId('added-tags')).toContainText('["Escalated"]')
        await expect(addSearch).toHaveValue('')
        await expect(addList.locator('[role="option"]', { hasText: 'Escalated' })).toHaveCount(1)
        await expect(addList.locator('[role="option"][aria-selected="true"]')).toHaveCount(0)

        // Clearing the single selection sets emptyValue (null), not undefined
        const emptyValueList = page.getByTestId('empty-value-list')
        await expect(page.getByTestId('empty-value-selection')).toHaveText('selection: "billing"')
        await emptyValueList.locator('[role="option"]', { hasText: 'Billing' }).click()
        await expect(page.getByTestId('empty-value-selection')).toHaveText('selection: null')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })
  })

  test.describe('Tree', () => {
    test('supports expand/collapse, keepParents search, expandAll/collapseAll, multi-select, DnD modes, and lazy children', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/tree')

        const demoTree = page.getByTestId('demo-tree')
        await expect(demoTree.locator('[data-slot="connector"]').first()).toBeVisible()

        // Collapse and re-expand Engineering
        const engItem = demoTree.locator('[role="treeitem"]', { hasText: 'Engineering' }).first()
        const engToggle = engItem.locator('button, [data-slot="collapse-btn"]').first()
        await expect(engItem).toHaveAttribute('aria-expanded', 'true')
        await engToggle.click()
        await expect(engItem).toHaveAttribute('aria-expanded', 'false')
        await expect(demoTree.locator('[role="treeitem"]', { hasText: 'Frontend' })).toHaveCount(0)
        await engToggle.click()
        await expect(engItem).toHaveAttribute('aria-expanded', 'true')
        await expect(demoTree.locator('[role="treeitem"]', { hasText: 'Frontend' })).toHaveCount(1)

        // Search filtering with keepParents
        const searchInput = demoTree.locator('input').first()
        await searchInput.fill('Vapor')
        await expect(demoTree.locator('[role="treeitem"]')).toHaveCount(3)
        await expect(demoTree.locator('[role="treeitem"]').nth(0)).toContainText('Engineering')
        await expect(demoTree.locator('[role="treeitem"]').nth(1)).toContainText('Frontend')
        await expect(demoTree.locator('[role="treeitem"]').nth(2)).toContainText('Vapor Components')

        await searchInput.fill('zzz-no-node')
        await expect(demoTree.locator('[data-slot="no-data"]')).toBeVisible()
        await searchInput.fill('')

        // Section 1: Collapse all / Expand all, multi-select, DnD reparenting + pinned constraint
        const section1 = page.locator('#selection-and-dnd')
        await section1.scrollIntoViewIfNeeded()

        const dndTree = section1.locator('[data-slot="tree"]').first()
        await section1.getByRole('button', { name: 'Collapse all' }).click()
        await expect(dndTree.locator('[role="treeitem"]')).toHaveCount(3)

        await section1.getByRole('button', { name: 'Expand all' }).click()
        await expect(dndTree.locator('[role="treeitem"]')).toHaveCount(10)

        // Multi-select toggle
        const appCheckbox = dndTree
          .locator('[role="treeitem"]', { hasText: 'app.vue' })
          .locator('[data-slot="checkbox"], input[type="checkbox"]')
          .first()
        await appCheckbox.click()
        await expect(section1.locator('.model-readout').first()).toContainText('"app-vue"')

        // Scroll slightly so target folder isn't in the auto-scroll bottom edge zone, then drag app.vue -> docs
        await dndTree.locator('[data-slot="virtual-scroller"]').evaluate(el => {
          el.scrollTop = 60
        })
        const appNode = dndTree.locator('.tree-node', { hasText: 'app.vue' }).first()
        const docsNode = dndTree.locator('.tree-node', { hasText: 'docs' }).first()
        const appBox = await appNode.boundingBox()
        const docsBox = await docsNode.boundingBox()
        expect(appBox).not.toBeNull()
        expect(docsBox).not.toBeNull()

        await page.mouse.move(appBox.x + appBox.width / 2, appBox.y + appBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(docsBox.x + docsBox.width / 2, docsBox.y + docsBox.height / 2, { steps: 12 })
        await page.mouse.up()
        await expect(section1.locator('.log-item').first()).toContainText('Moved "app.vue" -> docs')

        // Pinned node cannot be dragged
        const pinnedNode = dndTree.locator('.tree-node', { hasText: 'README.md' }).first()
        const pinnedBox = await pinnedNode.boundingBox()
        expect(pinnedBox).not.toBeNull()
        await page.mouse.move(pinnedBox.x + pinnedBox.width / 2, pinnedBox.y + pinnedBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(docsBox.x + docsBox.width / 2, docsBox.y + docsBox.height / 2, { steps: 10 })
        await page.mouse.up()
        await expect(section1.locator('.log-item').first()).toContainText('Moved "app.vue" -> docs')

        // Place mode drag
        await section1.getByRole('button', { name: 'Reset tree' }).click()
        await section1.getByRole('button', { name: 'place', exact: true }).click()
        const btnBox = await dndTree.locator('.tree-node', { hasText: 'Btn.vue' }).first().boundingBox()
        const treeVueBox = await dndTree.locator('.tree-node', { hasText: 'Tree.vue' }).first().boundingBox()
        expect(btnBox).not.toBeNull()
        expect(treeVueBox).not.toBeNull()

        await page.mouse.move(treeVueBox.x + treeVueBox.width / 2, treeVueBox.y + treeVueBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(btnBox.x + btnBox.width / 2, btnBox.y + 4, { steps: 10 })
        await page.mouse.up()
        await expect(section1.locator('.log-item').first()).toContainText('Moved "Tree.vue"')

        // Section 2: Custom search filter + Lazy async children loading
        const section2 = page.locator('#custom-search-and-lazy')
        await section2.scrollIntoViewIfNeeded()

        const customTree = section2.locator('[data-slot="tree"]').first()
        await section2.getByRole('button', { name: 'starred', exact: true }).click()
        await expect(customTree.locator('[role="treeitem"]', { hasText: 'Tree.vue' })).toHaveCount(1)
        await expect(customTree.locator('[role="treeitem"]', { hasText: 'Btn.vue' })).toHaveCount(0)

        const lazyTree = section2.locator('[data-slot="tree"]').nth(1)
        const europeToggle = lazyTree
          .locator('[role="treeitem"]', { hasText: 'Europe' })
          .locator('button, [data-slot="collapse-btn"]')
          .first()
        await europeToggle.click()
        await expect(lazyTree.locator('[role="treeitem"]', { hasText: 'Prague Hub' })).toBeVisible()
        await expect(section2.locator('.model-readout').nth(1)).toContainText('Loaded 3 children for "Europe"')

        // Expand second level lazily
        await lazyTree
          .locator('[role="treeitem"]', { hasText: 'Prague Hub' })
          .locator('button, [data-slot="collapse-btn"]')
          .first()
          .click()
        await expect(lazyTree.locator('[role="treeitem"]', { hasText: 'Prague Hub · Cluster A' })).toBeVisible()

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('a drop between two rows or in the indent goes to the nearest row, below the rows to the root', async ({ page }) => {
      await gotoHydrated(page, '/components/tree')
      const section = page.locator('#selection-and-dnd')
      const tree = section.locator('[data-slot="tree"]').first()
      const lastLog = section.locator('.log-item').first()
      const getBox = label => tree.locator('.tree-node', { hasText: label }).first().boundingBox()

      const drag = async (label, getTarget) => {
        await section.getByRole('button', { name: 'Reset tree' }).click()
        await expect(lastLog).toContainText('Reset project tree')
        await section.scrollIntoViewIfNeeded()
        const from = await getBox(label)
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
        await page.mouse.down()
        const target = await getTarget()
        await page.mouse.move(target.x, target.y, { steps: 12 })
        await page.mouse.up()
      }

      // The indent beside a nested folder
      await drag('Btn.vue', async () => {
        const [row, scroller] = [await getBox('composables'), await tree.locator('[data-slot="virtual-scroller"]').boundingBox()]
        expect(row.x - scroller.x).toBeGreaterThan(6)

        return { x: scroller.x + 3, y: row.y + row.height / 2 }
      })
      await expect(lastLog).toContainText('Moved "Btn.vue" -> composables')

      // The empty area below the last row. The tree's folders are closed, so that there is one
      await section.getByRole('button', { name: 'Reset tree' }).click()
      await tree.locator('[role="treeitem"]', { hasText: 'src' }).locator('[data-slot="collapse-btn"], button').first().click()
      const [docs, last] = [await getBox('architecture.md'), await getBox('README.md')]
      await page.mouse.move(docs.x + docs.width / 2, docs.y + docs.height / 2)
      await page.mouse.down()
      await page.mouse.move(last.x + last.width / 2, last.y + last.height + 40, { steps: 12 })
      await page.mouse.up()
      await expect(lastLog).toContainText('Moved "architecture.md" -> root')
    })
  })

  test.describe('TreeDms', () => {
    test('supports folder/file CRUD, on-request delete confirmation, custom lock/unlock option, and multi-select bulk actions', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/tree-dms')

        const demoDms = page.getByTestId('demo-tree-dms')

        await demoDms.getByRole('button', { name: 'Create folder' }).click()
        const folderName = demoDms.locator('[contenteditable="true"]')
        await expect(folderName).toBeFocused()
        expect((await folderName.boundingBox()).height).toBeGreaterThanOrEqual(28)
        await demoDms.getByRole('button', { name: 'Cancel' }).click()
        await expect(folderName).toHaveCount(0)

        // Primary: create file inside Documents via right-click context menu
        await demoDms.locator('[role="treeitem"]', { hasText: 'Documents' }).first().click({ button: 'right' })
        const ctxMenu = page.locator('[data-slot="menu"]:visible').first()
        await expect(ctxMenu).toBeVisible()
        await ctxMenu.getByRole('button', { name: 'Create file' }).click()

        const editingSpan = demoDms.locator('[contenteditable="true"]').first()
        await expect(editingSpan).toBeVisible()
        await editingSpan.click()
        await page.keyboard.type('roadmap.md')
        await page.keyboard.press('Enter')
        await expect(page.getByTestId('model-value')).toContainText('created file: roadmap.md in Documents')
        await expect(demoDms.locator('[role="treeitem"]', { hasText: 'roadmap.md' })).toBeVisible()

        // Rename created file
        await demoDms.locator('[role="treeitem"]', { hasText: 'roadmap.md' }).first().click({ button: 'right' })
        await page.locator('[data-slot="menu"]:visible').first().getByRole('button', { name: 'Rename' }).click()
        const renameSpan = demoDms.locator('[contenteditable="true"]').first()
        await expect(renameSpan).toBeVisible()
        await renameSpan.click()
        await page.keyboard.press('ControlOrMeta+A')
        await page.keyboard.type('roadmap-v2.md')
        await page.keyboard.press('Enter')
        await expect(page.getByTestId('model-value')).toContainText('renamed file: roadmap-v2.md')

        // Search filtering
        const dmsSearch = demoDms.locator('input').first()
        await dmsSearch.fill('roadmap-v2')
        await expect(demoDms.locator('[role="treeitem"]', { hasText: 'roadmap-v2.md' })).toBeVisible()
        await expect(demoDms.locator('[role="treeitem"]', { hasText: 'Assets' })).toHaveCount(0)
        await dmsSearch.fill('')

        // Header action buttons stay uniform and header remains visible when search is disabled
        const headerBtns = await demoDms.locator('.tree-dms__header button').evaluateAll(els =>
          els.map(el => {
            const rect = el.getBoundingClientRect()

            return { w: Math.round(rect.width), h: Math.round(rect.height) }
          }),
        )
        expect(headerBtns).toHaveLength(4)
        for (const btn of headerBtns) {
          expect(btn).toEqual(headerBtns[0])
        }

        const searchableSwitch = page.locator('label, [role="switch"]').filter({ hasText: 'searchable' }).first()
        await searchableSwitch.click()
        await expect(demoDms.locator('.tree-dms__header')).toBeVisible()
        await expect(demoDms.locator('input[placeholder="Search files..."]')).toHaveCount(0)
        await searchableSwitch.click()
        await expect(demoDms.locator('input[placeholder="Search files..."]')).toBeVisible()

        // Section 1: on-request delete confirmation + custom Lock/Unlock + server refusal
        const section1 = page.locator('#crud-and-actions')
        await section1.scrollIntoViewIfNeeded()

        const crudTree = section1.locator('[data-slot="tree"]').first()

        // Immediate delete for non-protected file (draft.txt)
        const draftItem = crudTree.locator('[role="treeitem"]', { hasText: 'draft.txt' }).first()
        await draftItem.scrollIntoViewIfNeeded()
        await draftItem.click({ button: 'right' })
        await page.locator('[data-slot="menu"]:visible').first().getByRole('button', { name: 'Delete' }).click()
        await expect(crudTree.locator('[role="treeitem"]', { hasText: 'draft.txt' })).toHaveCount(0)
        await expect(section1.locator('.log-item').first()).toContainText('Deleted file "draft.txt" (immediate)')

        // Protected file (app.vue) requests confirmation before deleting
        const appItem = crudTree.locator('[role="treeitem"]', { hasText: 'app.vue' }).first()
        await appItem.scrollIntoViewIfNeeded()
        await appItem.click({ button: 'right' })
        await page.locator('[data-slot="menu"]:visible').first().getByRole('button', { name: 'Delete' }).click()
        await expect(page.locator('[data-cy="tree-dms-delete-question"]')).toContainText('marked protected')
        await page.locator('[data-cy="tree-dms-delete-confirm"]').click()
        await expect(crudTree.locator('[role="treeitem"]', { hasText: 'app.vue' })).toHaveCount(0)

        // Custom Lock / Unlock option closes menu cleanly and updates available options
        const pkgItem = crudTree.locator('[role="treeitem"]', { hasText: 'package.json' }).first()
        await pkgItem.scrollIntoViewIfNeeded()
        await pkgItem.click({ button: 'right' })
        const pkgMenu = page.locator('[data-slot="menu"]:visible').first()
        await expect(pkgMenu.getByRole('button', { name: 'Unlock file' })).toBeVisible()
        await expect(pkgMenu.getByRole('button', { name: 'Rename' })).toHaveCount(0)
        await pkgMenu.getByRole('button', { name: 'Unlock file' }).click()
        await expect(page.locator('[data-slot="menu"]:visible')).toHaveCount(0)

        // Re-opening context menu on package.json now shows Lock file, Rename, Delete
        await pkgItem.click({ button: 'right' })
        const unlockedMenu = page.locator('[data-slot="menu"]:visible').first()
        await expect(unlockedMenu.getByRole('button', { name: 'Lock file' })).toBeVisible()
        await expect(unlockedMenu.getByRole('button', { name: 'Rename' })).toBeVisible()
        await expect(unlockedMenu.getByRole('button', { name: 'Delete' })).toBeVisible()
        await page.keyboard.press('Escape')

        // Server refusal keeps item intact and logs refusal cleanly
        await section1.getByText('Simulate server refusal').click()
        const scratchItem = crudTree.locator('[role="treeitem"]', { hasText: 'scratchpad.md' }).first()
        await scratchItem.click({ button: 'right' })
        await page.locator('[data-slot="menu"]:visible').first().getByRole('button', { name: 'Delete' }).click()
        await expect(section1.locator('.log-item').first()).toContainText('Server refused: delete scratchpad.md')
        await expect(crudTree.locator('[role="treeitem"]', { hasText: 'scratchpad.md' })).toHaveCount(1)

        // Section 2: Multi-select & bulk toolbar + regression for single delete preserving remaining selection
        const section2 = page.locator('#multi-select-actions')
        await section2.scrollIntoViewIfNeeded()

        const multiTree = section2.locator('[data-slot="tree"]').first()
        await multiTree
          .locator('[role="treeitem"]', { hasText: 'mutual-nda.pdf' })
          .locator('[data-slot="checkbox"]')
          .first()
          .click()
        await multiTree
          .locator('[role="treeitem"]', { hasText: 'INV-2026-002.pdf' })
          .locator('[data-slot="checkbox"]')
          .first()
          .click()
        await expect(section2.locator('.bulk-count')).toContainText('2 selected')

        await section2.getByRole('button', { name: 'Toggle reviewed' }).click()
        await expect(section2.locator('.model-readout')).toContainText('Toggled reviewed badge on 2 selected item(s)')

        // Regression: context-menu deleting one selected item preserves the other selected item
        await multiTree.locator('[role="treeitem"]', { hasText: 'mutual-nda.pdf' }).first().click({ button: 'right' })
        await page.locator('[data-slot="menu"]:visible').first().getByRole('button', { name: 'Delete' }).click()
        await page.locator('[data-cy="tree-dms-delete-confirm"]').click()
        await expect(multiTree.locator('[role="treeitem"]', { hasText: 'mutual-nda.pdf' })).toHaveCount(0)
        await expect(section2.locator('.bulk-count')).toContainText('1 selected')

        // Bulk delete removes remaining selected item
        await section2.getByRole('button', { name: 'Delete', exact: true }).click()
        await expect(section2.locator('.bulk-count')).toContainText('0 selected')
        await expect(section2.locator('.model-readout')).toContainText('Removed 1 selected item(s) in bulk')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })
  })

  test.describe('QueryBuilder', () => {
    test('supports row alignment, CRUD, AND/OR & negation, field dataType value reset, DnD reorder, compact stacking, and live filtering', async ({ page }) => {
      const tracker = trackErrors(page, { allowKnownQbHydration: true })

      try {
        await gotoHydrated(page, '/components/query-builder')

        const demoQb = page.getByTestId('demo-query-builder')

        // Verify drag handle, field, comparator, value, and delete button are vertically aligned
        const midYs = await demoQb.evaluate(el => {
          const row = el.querySelector('[data-slot="item"]')
          const getMidY = selector => {
            const node = row?.querySelector(selector)
            const rect = node?.getBoundingClientRect()

            return rect ? rect.top + rect.height / 2 : null
          }

          return {
            handle: getMidY('.query-builder-move-handler'),
            field: getMidY('.qb-item__content-field [data-slot="body"]'),
            comparator: getMidY('.qb-item__content-comparator [data-slot="body"]'),
            value: getMidY('.qb-item__content-value [data-slot="body"]'),
            remove: getMidY('.qb-item__remove'),
          }
        })
        expect(Math.abs(midYs.handle - midYs.field)).toBeLessThanOrEqual(2)
        expect(Math.abs(midYs.field - midYs.comparator)).toBeLessThanOrEqual(2)
        expect(Math.abs(midYs.field - midYs.value)).toBeLessThanOrEqual(2)
        expect(Math.abs(midYs.field - midYs.remove)).toBeLessThanOrEqual(2)

        // Add condition & add nested group
        const rootControls = demoQb.locator('[data-slot="group"]').first().locator('[data-slot="controls"]').first()
        await rootControls.locator('button').nth(0).click()
        await expect(demoQb.locator('[data-slot="item"]')).toHaveCount(4)
        // The new condition focuses its field, whose menu can open over the group controls: close it first
        await page.keyboard.press('Escape')
        await expect(page.locator('[data-cy="drop-down-list"]:visible')).toHaveCount(0)

        await rootControls.locator('button').nth(1).click()
        await expect(demoQb.locator('[data-slot="group"]')).toHaveCount(3)

        // Drag-and-drop reorder first condition below second condition
        const item0 = demoQb.locator('[data-slot="item"]').nth(0)
        const item1 = demoQb.locator('[data-slot="item"]').nth(1)
        const handleBox = await item0.locator('.query-builder-move-handler').first().boundingBox()
        const targetBox = await item1.boundingBox()
        expect(handleBox).not.toBeNull()
        expect(targetBox).not.toBeNull()

        await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height - 2, { steps: 12 })
        await expect(page.locator('[data-query-builder-drop-indicator]')).toBeVisible()
        await page.mouse.up()
        await expect(demoQb.locator('[data-slot="item"]').nth(0).locator('.qb-item__content-field')).toContainText('Order Total')

        // Field change resets value when dataType changes (currency -> boolean)
        await demoQb.locator('[data-slot="item"]').nth(0).locator('.qb-item__content-field [data-slot="control"]').click()
        const fieldMenu = page.locator('[data-cy="drop-down-list"]:visible').first()
        await fieldMenu.locator('[data-cy="item-selectable"]', { hasText: 'Paid' }).first().click()
        await expect(demoQb.locator('[data-slot="item"]').nth(0).locator('.qb-item__content-field')).toContainText('Paid')
        const firstCondition = await page.getByTestId('model-value').textContent()
        expect(firstCondition).toContain('"field":"paid"')
        expect(firstCondition).not.toContain('"value":500')

        // Comparator change to IS_EMPTY clears value
        await demoQb.locator('[data-slot="item"]').nth(1).locator('.qb-item__content-comparator [data-slot="control"]').click()
        const compMenu = page.locator('[data-cy="drop-down-list"]:visible').first()
        await compMenu.locator('[data-cy="item-selectable"]', { hasText: /is empty/i }).first().click()
        await expect(page.getByTestId('model-value')).toContainText('"comparator":"is.$empty"')

        // Negation preset toggles NOT_AND / NOT_OR
        await page.getByTestId('preset-negation').click()
        const negBtn = demoQb.locator('.qb-group-negation').first()
        await expect(negBtn).toHaveAttribute('aria-pressed', 'false')
        await negBtn.click()
        await expect(negBtn).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByTestId('model-value')).toContainText('"condition":"NOT_AND"')

        // Compact stacked preset dynamically updates data-compact (regression for breakpoint watcher)
        await page.getByTestId('preset-compact').click()
        await expect(demoQb).toHaveAttribute('data-compact', 'true')

        // Read-only preset hides edit controls
        await page.getByTestId('preset-readonly').click()
        await expect(demoQb).not.toHaveAttribute('data-compact', 'true')
        await expect(demoQb.locator('[data-slot="controls"] button')).toHaveCount(0)
        await expect(demoQb.locator('.qb-item__remove')).toHaveCount(0)
        await expect(demoQb.locator('.query-builder-move-handler')).toHaveCount(0)

        // Section 1: Live client-side filter preview
        const liveSection = page.locator('#live-filter-preview')
        await liveSection.scrollIntoViewIfNeeded()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 4 of 12 orders')
        await liveSection.getByRole('button', { name: 'Clear all' }).click()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 12 of 12 orders')
        await liveSection.getByRole('button', { name: 'Reset query' }).click()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 4 of 12 orders')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })
  })

  test.describe('QueryBuilderInline', () => {
    test('supports inline chip popover editing, condition/negation menu, empty add-first-condition flow, and live presets', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/query-builder-inline')

        const demoQbi = page.getByTestId('demo-query-builder-inline')
        await expect(demoQbi.locator('[data-slot="item"]')).toHaveCount(3)

        // Click first chip -> edit value -> submit with Enter
        const firstChip = demoQbi.locator('[data-slot="item"]').first()
        await firstChip.click()
        const editor = page.locator('[data-slot="editor"]:visible').first()
        await expect(editor).toBeVisible()

        const valInput = editor.locator('.qb-item__content-value input').first()
        await valInput.fill('Globex')
        await valInput.press('Enter')
        await expect(editor).toBeHidden()
        await expect(firstChip).toContainText('Globex')

        // Enable negation preset -> open condition menu -> switch to OR & toggle negation
        await page.getByTestId('preset-negation').click()
        const rootCondition = demoQbi.locator('[data-slot="condition"]').first()
        await rootCondition.click()
        const condMenu = page.locator('[data-slot="menu"]:visible').first()
        await expect(condMenu).toBeVisible()
        await condMenu.getByRole('button', { name: 'OR' }).click()
        await expect(rootCondition).toContainText(/or/i)

        await rootCondition.click()
        const condMenu2 = page.locator('[data-slot="menu"]:visible').first()
        await condMenu2.locator('[role="switch"], input[type="checkbox"], [data-slot="toggle"]').first().click()
        await expect(rootCondition).toContainText(/not or/i)

        // Remove all conditions -> "Add first condition" appears -> click auto-opens editor -> Escape cleans up empty draft
        const removeBtns = demoQbi.locator('.qb-item__remove')
        while (await removeBtns.count() > 0) {
          await removeBtns.first().click()
        }

        const addFirstBtn = demoQbi.locator('.add-first-condition')
        await expect(addFirstBtn).toBeVisible()
        await addFirstBtn.click()
        await expect(page.locator('[data-slot="editor"]:visible')).toHaveCount(1)
        await page.keyboard.press('Escape')
        await expect(page.locator('[data-slot="editor"]:visible')).toHaveCount(0)
        await expect(addFirstBtn).toBeVisible()

        // No overlay preset & reset expression
        await page.getByTestId('preset-no-overlay').click()
        await page.getByRole('button', { name: 'Reset expression' }).click()
        await expect(demoQbi.locator('[data-slot="item"]')).toHaveCount(3)

        // Live inline filter bar presets
        const liveSection = page.locator('#live-inline-bar')
        await liveSection.scrollIntoViewIfNeeded()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 5 of 12 orders')
        await liveSection.getByRole('button', { name: 'High value' }).click()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 6 of 12 orders')
        await liveSection.getByRole('button', { name: 'Negated group' }).click()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 7 of 12 orders')
        await liveSection.getByRole('button', { name: 'Clear all' }).click()
        await expect(liveSection.locator('.match-counter')).toContainText('Matching 12 of 12 orders')

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })

    test('clamps the inline condition editor popover within narrow mobile viewports', async ({ browser, baseURL }) => {
      const mobileContext = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const mobilePage = await mobileContext.newPage()
        const tracker = trackErrors(mobilePage)

        await gotoHydrated(mobilePage, '/components/query-builder-inline?isolated=true')
        await mobilePage.getByTestId('demo-query-builder-inline').locator('[data-slot="item"]').first().tap()

        const editor = mobilePage.locator('[data-slot="editor"]:visible').first()
        await expect(editor).toBeVisible()

        const bounds = await editor.evaluate(el => {
          const rect = el.getBoundingClientRect()

          return {
            left: rect.left,
            right: rect.right,
            viewportWidth: window.innerWidth,
          }
        })
        expect(bounds.left).toBeGreaterThanOrEqual(0)
        expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth + 1)

        tracker.assertClean()
      } finally {
        await mobileContext.close()
      }
    })
  })

  test.describe('VirtualScroller & VirtualScrollerVertical', () => {
    const scrollerCases = [
      {
        name: 'VirtualScroller',
        path: '/components/virtual-scroller',
        testId: 'demo-virtual-scroller',
        midJumpLabel: 'Jump to #100',
        midExpectedStart: '100',
        midStickyText: 'Batch 6',
        bottomStickyText: 'Batch 10',
        filterQuery: 'Security',
        singleQuery: 'REC-0500',
        singleExpectedText: 'REC-0500',
      },
      {
        name: 'VirtualScrollerVertical',
        path: '/components/virtual-scroller-vertical',
        testId: 'demo-virtual-scroller-vertical',
        midJumpLabel: 'Jump to #120',
        midExpectedStart: '120',
        midStickyText: 'Section 5',
        bottomStickyText: 'Section 10',
        filterQuery: 'EU-Central',
        singleQuery: 'EVT-0500',
        singleExpectedText: 'EVT-0500',
      },
    ]

    for (const cfg of scrollerCases) {
      test(`${cfg.name} virtualizes rows, pins sticky headers, jumps cleanly, and filters 2,000 rows without blank frames`, async ({ page }) => {
        const tracker = trackErrors(page)

        try {
          await gotoHydrated(page, cfg.path)

          const scroller = page.getByTestId(cfg.testId)
          await expect(scroller).toHaveAttribute('data-virtual', /^(?:true)?$/)

          // Rendered DOM row count stays far below full dataset size
          const initialRendered = await scroller.locator('[data-slot="row"]').count()
          expect(initialRendered).toBeGreaterThan(5)
          expect(initialRendered).toBeLessThan(80)

          // Jump to middle -> sticky header updates and stays pinned at top
          await page.getByRole('button', { name: cfg.midJumpLabel }).click()
          await expect(page.getByTestId('model-value')).toContainText(`visible: ${cfg.midExpectedStart}–`)
          await expect(scroller.locator('[data-sticky-active]')).toContainText(cfg.midStickyText)

          // Scroll to bottom -> sticky header switches to last group & visible rows stay populated
          await page.getByRole('button', { name: 'Scroll to bottom' }).click()
          await expect(scroller.locator('[data-sticky-active]')).toContainText(cfg.bottomStickyText)

          const visibleAtBottom = await scroller.evaluate(el => {
            const rect = el.getBoundingClientRect()

            return [...el.querySelectorAll('[data-slot="row"]')].filter(row => {
              const r = row.getBoundingClientRect()

              return r.bottom > rect.top && r.top < rect.bottom
            }).length
          })
          expect(visibleAtBottom).toBeGreaterThan(5)

          // Scroll back to top
          await page.getByRole('button', { name: 'Scroll to top' }).click()
          await expect.poll(() => scroller.evaluate(el => Math.round(el.scrollTop))).toBe(0)

          // Smooth incremental scrolling produces zero blank frames
          for (const targetScroll of [600, 1800, 3600]) {
            const visibleCount = await scroller.evaluate((el, y) => {
              el.scrollTop = y
              const rect = el.getBoundingClientRect()

              return [...el.querySelectorAll('[data-slot="row"]')].filter(row => {
                const r = row.getBoundingClientRect()

                return r.bottom > rect.top && r.top < rect.bottom
              }).length
            }, targetScroll)
            expect(visibleCount).toBeGreaterThan(0)
          }

          // 2,000-row searchable dataset section
          const largeSection = page.locator('#large-dataset-jump')
          await largeSection.scrollIntoViewIfNeeded()

          const largeScroller = largeSection.locator('[data-slot="virtual-scroller"]').first()
          const largeReadout = largeSection.locator('.model-readout')
          await expect(largeReadout).toContainText('matches: 2000 / 2000')
          await expect(largeReadout).toContainText('sticky headers: 40')

          // Jump #500 and #1999
          await largeSection.getByRole('button', { name: 'Jump #500' }).click()
          await expect(largeReadout).toContainText('visible: 500–')

          await largeSection.getByRole('button', { name: 'Jump #1999' }).click()
          await expect(largeReadout).toContainText('1999')

          // Live search recomputes sticky headers while scrolled deep
          const searchInput = largeSection.locator('input').first()
          await searchInput.fill(cfg.filterQuery)
          await expect(largeReadout).toContainText('matches: 250 / 2000')
          await expect(largeReadout).toContainText('sticky headers: 5')
          await expect(largeScroller.locator('[data-sticky-active]')).toContainText(cfg.filterQuery)

          // Single match + 0-match recovery
          await searchInput.fill(cfg.singleQuery)
          await expect(largeReadout).toContainText('matches: 1 / 2000')
          await expect(largeScroller.locator('[data-slot="row"]').first()).toContainText(cfg.singleExpectedText)

          await searchInput.fill('NO_MATCH_99999')
          await expect(largeReadout).toContainText('matches: 0 / 2000')
          await expect(largeScroller.locator('[data-slot="row"]')).toHaveCount(0)

          // Jump when 0 matches does not throw; clearing search restores full dataset
          await largeSection.getByRole('button', { name: 'Jump #500' }).click()
          await searchInput.fill('')
          await expect(largeReadout).toContainText('matches: 2000 / 2000')
          await expect(largeScroller.locator('[data-slot="row"]').first()).toBeVisible()

          tracker.assertClean()
        } finally {
          tracker.dispose()
        }
      })
    }

    test('VirtualScroller disables virtualization below threshold and VirtualScrollerVertical supports plain preset', async ({ page }) => {
      const tracker = trackErrors(page)

      try {
        await gotoHydrated(page, '/components/virtual-scroller?preset=below-threshold')
        const vs = page.getByTestId('demo-virtual-scroller')
        await expect(vs).not.toHaveAttribute('data-virtual')
        await expect(vs.locator('[data-slot="row"]')).toHaveCount(40)

        await gotoHydrated(page, '/components/virtual-scroller-vertical?preset=plain')
        const vsv = page.getByTestId('demo-virtual-scroller-vertical')
        await expect(vsv).toHaveAttribute('data-virtual', /^(?:true)?$/)
        await expect(vsv.locator('[data-sticky]')).toHaveCount(0)

        tracker.assertClean()
      } finally {
        tracker.dispose()
      }
    })
  })
})
