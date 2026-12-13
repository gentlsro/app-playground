import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { gotoHydrated } from './navigation.mjs'

function loadRegisteredComponents() {
  const dir = resolve(process.cwd(), 'app/constants/registry')
  const files = readdirSync(dir)
    .filter(file => file.endsWith('.constant.ts'))
    .sort()

  const entries = []
  const entryRegex = /\{\s*id:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?path:\s*'([^']+)'/g

  for (const file of files) {
    const content = readFileSync(resolve(dir, file), 'utf8')
    for (const match of content.matchAll(entryRegex)) {
      entries.push({
        id: match[1],
        category: match[2],
        path: match[3],
      })
    }
  }

  return entries
}

const ALL_COMPONENTS = loadRegisteredComponents()
const CATEGORIES = [...new Set(ALL_COMPONENTS.map(item => item.category))]

test.describe('Gentl UI Playground', () => {
  test('renders home catalog, navigates via List sidebar, and filters components', async ({ page }) => {
    const errors = []
    page.on('pageerror', err => errors.push(err.message))

    await gotoHydrated(page, '/')
    await expect(page.getByTestId('playground-brand')).toBeVisible()
    await expect(page.getByTestId('playground-home')).toBeVisible()
    await expect(page.getByTestId('playground-sidebar')).toBeVisible()

    // Ensure registry loaded all expected categories
    expect(ALL_COMPONENTS.length).toBeGreaterThanOrEqual(80)

    // Click Btn in the List-powered sidebar
    await page.getByTestId('sidebar-item-btn').click()
    await expect(page).toHaveURL(/\/components\/btn/)
    await expect(page.getByTestId('demo-btn')).toBeVisible()

    // The sidebar's search has its autofocus off: a pick must not move the focus into it
    await page.getByTestId('sidebar-item-button-group').click()
    await expect(page).toHaveURL(/\/components\/button-group/)
    await expect(page.getByPlaceholder('Filter components...')).not.toBeFocused()
    expect(errors).toEqual([])
  })

  test('sidebar search starts at the first match even under a resting pointer', async ({ page }) => {
    await gotoHydrated(page, '/components/btn')
    const sidebar = page.getByTestId('playground-sidebar')
    const search = sidebar.getByPlaceholder('Filter components...')
    const options = sidebar.getByRole('option')
    const highlighted = sidebar.locator('[data-highlighted]')

    await search.fill('menu')
    await expect(highlighted).toHaveText('Menu')
    await search.press('ArrowDown')
    await search.press('ArrowDown')
    await expect(options.nth(2)).toHaveAttribute('data-highlighted')

    await search.fill('input')
    await expect(page.getByTestId('sidebar-item-text-input')).toBeVisible()
    await expect(options.first()).toHaveAttribute('data-highlighted')
    await options.nth(3).hover()
    await expect(options.nth(3)).toHaveAttribute('data-highlighted')

    // Replacing the rows under the mouse must leave keyboard navigation in charge.
    await search.fill('menu')
    await expect(highlighted).toHaveText('Menu')
    await search.press('ArrowDown')
    await expect(options.nth(1)).toHaveAttribute('data-highlighted')
    await expect(search).toHaveAttribute('aria-activedescendant', await options.nth(1).getAttribute('id'))
    await search.fill('zzzz-no-match')
    await expect(highlighted).toHaveCount(0)
    await expect(search).not.toHaveAttribute('aria-activedescendant')
  })

  test('syncs presets and manual prop overrides with URL query for E2E', async ({ page }) => {
    await gotoHydrated(page, '/components/btn')
    await expect(page.getByTestId('demo-btn')).toBeVisible()

    // Apply preset via UI -> updates URL and component
    await page.getByTestId('preset-destructive').click()
    await expect(page).toHaveURL(/preset=destructive/)
    await expect(page.getByTestId('demo-btn')).toContainText('Delete')

    // Direct URL navigation with prop overrides
    await gotoHydrated(page, '/components/btn?label=Custom+CTA&disabled=true')
    await expect(page.getByTestId('demo-btn')).toContainText('Custom CTA')
    await expect(page.getByTestId('demo-btn')).toBeDisabled()
  })

  test('supports isolated canvas mode (?isolated=true) across categories', async ({ page }) => {
    const cases = [
      { path: '/components/btn?preset=add&isolated=true', testId: 'demo-btn' },
      { path: '/components/text-input?isolated=true', testId: 'demo-text-input' },
      { path: '/components/table?isolated=true', testId: 'demo-table' },
      { path: '/components/tabs?isolated=true', testId: 'demo-tabs' },
      { path: '/components/banner?isolated=true', testId: 'demo-banner' },
    ]

    for (const item of cases) {
      await gotoHydrated(page, item.path)
      await expect(page.getByTestId('isolated-shell')).toBeVisible()
      await expect(page.getByTestId('playground-stage')).toBeVisible()
      await expect(page.getByTestId('playground-sidebar')).toHaveCount(0)
      await expect(page.getByTestId('playground-controls')).toHaveCount(0)
      await expect(page.getByTestId(item.testId)).toBeVisible()
    }
  })

  test('toggles global theme and applies primary color CSS variable', async ({ page }) => {
    await gotoHydrated(page, '/components/btn')

    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    await page.getByTestId('theme-toggle').click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(!initialDark)

    await page.getByTestId('theme-config-trigger').click()
    await expect(page.getByTestId('theme-config-menu')).toBeVisible()
    await page.getByTestId('theme-color-indigo').click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--color-primary').trim()))
      .toBe('#4F46E5')
  })

  test('interactive smoke checks across representative components', async ({ page }) => {
    // Dialog opens on trigger click
    await gotoHydrated(page, '/components/dialog')
    await page.getByTestId('open-dialog-btn').click()
    await expect(page.getByTestId('demo-dialog')).toBeVisible()

    // Drawer opens on trigger click
    await gotoHydrated(page, '/components/drawer')
    await page.getByTestId('demo-drawer-trigger').click()
    await expect(page.getByTestId('demo-drawer')).toBeVisible()

    // Tabs switches active tab readout
    await gotoHydrated(page, '/components/tabs')
    await page.getByRole('tab', { name: 'Members' }).or(page.getByRole('button', { name: 'Members' })).first().click()
    await expect(page.getByTestId('model-value')).toContainText('members')

    // KeyboardShortcut renders visibly on load
    await gotoHydrated(page, '/components/keyboard-shortcut')
    await expect(page.getByTestId('demo-keyboard-shortcut')).toBeVisible()
  })

  test('suppresses intrusive search autofocus on phones while keeping it on desktop and tablets', async ({ browser, baseURL }) => {
    // 1. Phone touch viewport (< 640px, pointer: coarse): autofocus must stay suppressed
    const phoneContext = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })

    try {
      const phonePage = await phoneContext.newPage()
      await gotoHydrated(phonePage, '/components/list?isolated=true')

      const listSearch = phonePage.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
      await expect(listSearch).toBeVisible()
      await expect(listSearch).not.toBeFocused()

      // Selector opens as a sheet on phone: neither 1st nor 2nd open should autofocus search
      await gotoHydrated(phonePage, '/components/selector?isolated=true')
      const selectorControl = phonePage.getByTestId('demo-selector').locator('[data-slot="control"]').first()
      await selectorControl.tap()

      const selectorSearch = phonePage.locator('input[data-cy="list-search"]').first()
      await expect(selectorSearch).toBeInViewport({ ratio: 1 })
      await expect(selectorSearch).not.toBeFocused()

      // Close and open a second time to verify sheet initialFocus stays suppressed
      await phonePage.keyboard.press('Escape')
      await expect(phonePage.locator('[data-cy="drop-down-list"]')).toBeHidden()
      await selectorControl.tap()
      await expect(selectorSearch).toBeInViewport({ ratio: 1 })
      await expect(selectorSearch).not.toBeFocused()

      // Wait for the bottom sheet slide-up transition to settle before tapping search
      let previousY = -1
      await expect.poll(async () => {
        const box = await selectorSearch.boundingBox()
        const currentY = box ? Math.round(box.y) : -1
        const isSettled = currentY > 0 && currentY === previousY
        previousY = currentY

        return isSettled
      }).toBe(true)

      // Explicit user tap on the search input still focuses it normally
      await selectorSearch.tap()
      await expect(selectorSearch).toBeFocused()
    } finally {
      await phoneContext.close()
    }

    // 2. Unfolded foldable / compact-height touch viewport (e.g. Galaxy Fold 840x650):
    // wide width but limited height -> must suppress autofocus, use sheet, and set inputmode="none" on no-search
    const foldableContext = await browser.newContext({
      baseURL,
      viewport: { width: 840, height: 650 },
      hasTouch: true,
      isMobile: true,
    })

    try {
      const foldablePage = await foldableContext.newPage()
      await gotoHydrated(foldablePage, '/components/button-group?disabled=true')
      await foldablePage.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

      const variantControl = foldablePage.getByTestId('control-variant').locator('[data-slot="control"]').first()
      await variantControl.tap()

      const variantMenu = foldablePage.locator('[data-cy="drop-down-list"]').first()
      await expect(variantMenu).toBeVisible()
      await expect(variantMenu).toHaveAttribute('data-presentation', 'sheet')
      await expect(variantMenu.locator('[data-slot="sheet-header"]')).toBeVisible()
      await expect(variantMenu.locator('[data-slot="combobox-header"]')).toBeHidden()

      const variantSearch = foldablePage.locator('input[data-cy="list-search"]').first()
      await expect(variantSearch).toHaveAttribute('inputmode', 'none')
      await expect(variantSearch).not.toBeFocused()

      // Sheet close button dismisses the sheet cleanly
      await variantMenu.locator('[data-cy="selector-sheet-close"]').tap()
      await expect(variantMenu).toBeHidden()
    } finally {
      await foldableContext.close()
    }

    // 3. Tall tablet touch viewport (>= 640px wide AND >= 820px tall): autofocus remains enabled
    const tabletContext = await browser.newContext({
      baseURL,
      viewport: { width: 768, height: 1024 },
      hasTouch: true,
      isMobile: true,
    })

    try {
      const tabletPage = await tabletContext.newPage()
      await gotoHydrated(tabletPage, '/components/list?isolated=true')

      const tabletListSearch = tabletPage.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
      await expect(tabletListSearch).toBeFocused()
    } finally {
      await tabletContext.close()
    }

    // 4. Desktop viewport: autofocus remains enabled on List and Selector
    const desktopContext = await browser.newContext({
      baseURL,
      viewport: { width: 1280, height: 800 },
    })

    try {
      const desktopPage = await desktopContext.newPage()
      await gotoHydrated(desktopPage, '/components/list?isolated=true')

      const desktopListSearch = desktopPage.locator('[data-cy="list-search"] input, input[data-cy="list-search"]').first()
      await expect(desktopListSearch).toBeFocused()
    } finally {
      await desktopContext.close()
    }
  })

  test('mounts deferred examples on scroll, keyboard focus or section navigation and retains edits', async ({ page }) => {
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await gotoHydrated(page, '/components/btn')
    await page.getByTestId('sidebar-item-selector').click()
    await expect(page.getByTestId('demo-selector')).toBeVisible()

    const forms = page.locator('#forms-and-late-options')
    const tocLink = page.getByTestId('playground-toc').locator('a[href="#forms-and-late-options"]')
    await expect(tocLink).toBeVisible()
    await expect(forms.getByRole('heading')).toBeAttached()
    await expect(forms.getByTestId('late-options-selector')).toHaveCount(0)

    const addConfig = page.locator('#add-config')
    await addConfig.locator('a[href="#add-config"]').evaluate(link => link.focus({ preventScroll: true }))
    await expect(addConfig.getByRole('combobox', { name: 'Validated tags' })).toBeAttached()

    const remote = page.locator('#async-and-create')
    await remote.scrollIntoViewIfNeeded()
    await expect(remote.getByRole('combobox', { name: 'Directory owner' })).toBeVisible()
    await tocLink.click()
    await expect(page).toHaveURL(/#forms-and-late-options$/)
    const loadRegions = forms.getByRole('button', { name: 'Load regions' })
    await expect(loadRegions).toBeInViewport()
    await loadRegions.click()
    await expect(page.getByTestId('late-options-value')).toHaveText('region: "eu"')
    await page.getByTestId('demo-selector').scrollIntoViewIfNeeded()
    await expect(page.getByTestId('late-options-value')).toHaveText('region: "eu"')
    expect(errors).toEqual([])
  })

  test('serves complete Selector HTML and hydrates direct section links', async ({ page }) => {
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', msg => {
      if (msg.type() === 'error' || /hydration mismatch/i.test(msg.text())) {
        errors.push(msg.text())
      }
    })

    const response = await page.request.get('/components/selector')
    expect(await response.text()).toContain('data-testid="late-options-selector"')
    await gotoHydrated(page, '/components/selector#forms-and-late-options')
    await expect(page.getByRole('button', { name: 'Load regions' })).toBeInViewport()
    expect(errors).toEqual([])
  })

  for (const category of CATEGORIES) {
    const items = ALL_COMPONENTS.filter(item => item.category === category)

    test(`all ${category} component pages (${items.length}) hydrate without runtime errors`, async ({ page }) => {
      test.setTimeout(120000)

      for (const item of items) {
        const errors = []
        page.on('pageerror', err => errors.push(err.message))

        await gotoHydrated(page, item.path)
        // Choice alignment renders a comparison grid in place of the interactive stage.
        const stage = item.id === 'choice-alignment' ? 'choice-alignment' : 'playground-stage'
        await expect(page.getByTestId(stage), `Stage missing on ${item.path}`).toBeVisible()
        expect(errors, `Runtime errors on ${item.path}`).toEqual([])

        page.removeAllListeners('pageerror')
      }
    })
  }
})
