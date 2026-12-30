import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

function attachErrorCollector(page) {
  const pageErrors = []
  const consoleErrors = []

  page.on('pageerror', err => pageErrors.push(err.message))
  page.on('console', msg => {
    const type = msg.type()
    const text = msg.text()

    if (type === 'error') {
      consoleErrors.push(text)
    } else if (type === 'warning' && text.includes('[Menu] No trigger')) {
      consoleErrors.push(text)
    }
  })

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected pageerror(s)').toEqual([])
      expect(consoleErrors, 'Unexpected console error/warning(s)').toEqual([])
    },
  }
}

test.describe('Table Component E2E', () => {
  test('search, search help menu, single & multi-column sorting, QB dialog, presets and pagination', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const mainTable = page.getByTestId('demo-table')
    await expect(mainTable).toBeVisible()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    // Search filters rows and search help menu opens with searchable columns
    const searchInput = mainTable.locator('.table-search input').first()
    await searchInput.fill('Amina')
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(1)
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Amina Lindqvist')

    await mainTable.locator('.table-search__help').first().click()
    const helpMenu = page.locator('.table-search-help').last()
    await expect(helpMenu).toBeVisible()
    await expect(helpMenu).toContainText('Name')
    await expect(helpMenu).toContainText('Department')
    await expect(helpMenu).toContainText('Role')
    await page.keyboard.press('Escape')
    await expect(helpMenu).toBeHidden()

    await searchInput.fill('')
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    // Quick-sort (Shift+click) asc -> desc, multi-sort second column, and remove sort chips
    const nameFilterBtn = mainTable.locator('.th[data-column="name"] .filter-btn').first()
    const salaryFilterBtn = mainTable.locator('.th[data-column="salary"] .filter-btn').first()

    await nameFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(1)
    await expect(mainTable.locator('[data-slot="sorting-chip"]').first()).toContainText('Name')
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Amina Lindqvist')

    await nameFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('.tr[data-view]').first()).toContainText('Sofia Rossi')

    await salaryFilterBtn.click({ modifiers: ['Shift'] })
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(2)

    await mainTable.locator('[data-slot="sorting-chip"]').first().click()
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(1)
    await mainTable.locator('[data-slot="sorting-chip"]').first().click()
    await expect(mainTable.locator('[data-slot="sorting-chip"]')).toHaveCount(0)

    // QueryBuilder dialog opens and closes cleanly
    await mainTable.locator('.qb-dialog-btn').first().click()
    const qbDialog = page.locator('dialog[open]').last()
    await expect(qbDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(qbDialog).toBeHidden()

    // Paginated preset: page 1 -> page 2
    await page.getByTestId('preset-paginated').click()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(5)
    await expect(mainTable.locator('.table-bottom')).toContainText('1 - 5 out of 12')
    await mainTable.locator('.table-pagination button').filter({ hasText: /^2$/ }).first().click()
    await expect(mainTable.locator('.table-bottom')).toContainText('6 - 10 out of 12')

    // Grouped preset (renders card-group in card view or group-row in row view)
    await page.getByTestId('preset-grouped').click()
    await expect(mainTable.locator('[data-slot="group-row"], [data-slot="card-group"]').first()).toBeVisible()

    // Reset back to default
    await page.getByTestId('preset-default').click()
    await expect(mainTable.locator('.tr[data-view]')).toHaveCount(12)

    collector.assertClean()
  })

  test('filtering section: presets, Remove filters btn for root-group QB filters, distinct header filter and filter chips', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#filtering')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    // Initial active QueryBuilder filter inside root group shows matched subset AND Remove filters button (regression)
    await expect(section.locator('.section-meta')).toContainText('Showing 26 of 48 rows')
    const removeFiltersBtn = table.locator('[data-cy="remove-filters"]')
    await expect(removeFiltersBtn).toBeVisible()

    // Switch quick presets
    await section.getByRole('button', { name: 'Engineering OR Design' }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 20 of 48 rows')

    // Clear all filters via TableTopRemoveFiltersBtn menu
    await removeFiltersBtn.click()
    const removeAllBtn = page.locator('[data-cy="remove-all-filters"]').last()
    await expect(removeAllBtn).toBeVisible()
    await removeAllBtn.click()
    await expect(section.locator('.section-meta')).toContainText('Showing 48 of 48 rows')
    await expect(removeFiltersBtn).toBeHidden()

    // Column header distinct-value filter on Department -> Engineering
    await table.locator('.th[data-column="department"] .filter-btn').click()
    const filterMenu = page.locator('.floating-element.menu').last()
    await expect(filterMenu).toBeVisible()
    await filterMenu.getByText('Engineering', { exact: true }).first().click()
    await expect(section.locator('.section-meta')).toContainText('Showing 10 of 48 rows')
    await page.keyboard.press('Escape')

    await section.getByRole('button', { name: 'Show filter details' }).click()
    // Filter chip renders and clicking its remove button clears the filter
    const filterChip = table.locator('.table-filter-chip').first()
    await expect(filterChip).toBeVisible()
    await expect(filterChip).toContainText('Department')
    await expect(filterChip).toContainText('Engineering')
    const quickFilter = table.locator('[data-slot="quick-filter"][data-filter-field="department"]')
    await expect(quickFilter).toHaveAttribute('data-state', 'active')

    await filterChip.locator('.table-filter-chip__remove').click()
    await expect(table.locator('.table-filter-chip')).toHaveCount(0)
    await expect(quickFilter).toHaveAttribute('data-state', 'idle')
    await expect(section.locator('.section-meta')).toContainText('Showing 48 of 48 rows')

    collector.assertClean()
  })

  test('quick filters share column state and can be unpinned without clearing the selection', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#filtering')
    await section.getByRole('button', { name: 'Clear presets' }).click()
    const department = section.locator('[data-slot="quick-filter"][data-filter-field="department"]')
    const header = section.locator('.th[data-column="department"] .filter-btn')
    const count = section.locator('.section-meta')
    const menu = page.locator('.floating-element.menu').last()

    await department.click()
    await menu.getByText('Engineering', { exact: true }).click()
    await expect(count).toContainText('Showing 10 of 48')
    await menu.locator('input').first().fill('Design')
    await expect(menu.getByText('Engineering', { exact: true })).toBeHidden()
    await menu.getByRole('option', { name: 'Design' }).click()
    await expect(count).toContainText('Showing 20 of 48')
    await expect(department.locator('[data-slot="quick-filter-count"]')).toHaveText('2')
    await page.keyboard.press('Escape')

    await header.click()
    await page.getByRole('button', { name: 'Unpin filter' }).click()
    await expect(department).toHaveCount(0)
    await expect(count).toContainText('Showing 20 of 48')
    await page.getByRole('button', { name: 'Pin filter', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(department).toHaveAttribute('data-state', 'active')

    await department.click()
    await menu.getByRole('button', { name: 'Clear filter' }).click()
    await expect(department).toHaveAttribute('data-state', 'idle')
    await expect(count).toContainText('Showing 48 of 48')
    await page.keyboard.press('Escape')

    collector.assertClean()
  })

  test('quick presets, booleans, clearing one field and reusing a pinned text filter', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    const quick = field => section.locator(`[data-slot="quick-filter"][data-filter-field="${field}"]`)
    const count = section.locator('.section-meta')
    const menu = page.locator('.floating-element.menu').last()
    await section.getByRole('button', { name: 'Clear presets' }).click()
    await quick('started').click()
    await menu.getByRole('button', { name: '2024' }).click()
    await expect(count).toContainText('Showing 9 of 48')
    await quick('started').click()
    await expect(menu.getByRole('button', { name: '2024' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await section.getByRole('button', { name: 'Clear filter for Started' }).click()
    await quick('salary').click()
    await menu.getByText('≥ $140k').click()
    await expect(count).toContainText('Showing 16 of 48')
    await quick('active').click()
    await menu.getByRole('button', { name: 'No', exact: true }).click()
    await expect(count).toContainText('Showing 3 of 48')
    await section.getByRole('button', { name: 'Clear filter for Salary' }).click()
    await expect(count).toContainText('Showing 12 of 48')
    await expect(quick('active')).toContainText('No')

    await section.locator('.th[data-column="name"] .filter-btn').click()
    await page.getByRole('button', { name: 'Pin filter', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(quick('name')).toBeVisible()
    await gotoHydrated(page, '/components/table')
    await expect(count).toContainText('Showing 12 of 48')
    await expect(quick('active')).toContainText('No')
    await quick('name').click()
    await menu.locator('input').first().fill('mina')
    await page.keyboard.press('Enter')
    await expect(count).toContainText('Showing 4 of 48')
    collector.assertClean()
  })

  test('table state remembers an empty bar and layouts restore pins independently of values', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    const pins = section.locator('[data-slot="quick-filter"]')
    const layouts = section.getByRole('button', { name: 'Use layout' })
    const dialog = page.getByRole('dialog', { name: 'Save table layout' })
    const unpin = async field => {
      await section.locator(`.th[data-column="${field}"] .filter-btn`).click()
      await page.getByRole('button', { name: 'Unpin filter' }).click()
      await page.keyboard.press('Escape')
    }

    await section.getByRole('button', { name: 'Clear presets' }).click()
    for (const field of ['department', 'city', 'started']) {
      await unpin(field)
    }
    await expect(pins).toHaveText(['Salary', 'Active'])
    await layouts.click()
    await page.locator('[data-cy="settings"]').click()
    await dialog.getByRole('textbox').fill('Short bar')
    await dialog.getByRole('switch', { name: 'Save columns' }).click()
    await expect(dialog.getByRole('switch', { name: 'Save pinned filters' })).toBeChecked()
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(dialog).toBeHidden()

    await unpin('salary')
    await unpin('active')
    await expect(pins).toHaveCount(0)
    await gotoHydrated(page, '/components/table')
    await expect(section.locator('.tr[data-view]').first()).toBeVisible()
    await expect(pins).toHaveCount(0)
    await section.getByRole('button', { name: 'Clear presets' }).click()
    await section.locator('.th[data-column="active"] .filter-btn').click()
    await page.getByRole('button', { name: 'Pin filter', exact: true }).click()
    await page.keyboard.press('Escape')
    await pins.click()
    await page.locator('.floating-element.menu').last().getByRole('button', { name: 'No', exact: true }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 12 of 48')
    await layouts.click()
    await page.getByText('Short bar', { exact: true }).click()
    await expect(pins).toHaveText(['Salary', /Active.*No/])
    await expect(section.locator('.section-meta')).toContainText('Showing 12 of 48')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('playground.directory')).quickFilters))
      .toEqual(['salary', 'active'])
    collector.assertClean()
  })

  test('saving replaces the entire layout with only the checked parts, retaining its ID', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    const layouts = section.getByRole('button', { name: 'Use layout' })
    const menu = page.locator('.floating-element.menu').last()
    const dialog = page.getByRole('dialog', { name: 'Save table layout' })
    const name = dialog.getByRole('textbox')
    const save = dialog.getByRole('button', { name: 'Save', exact: true })
    const active = section.locator('[data-filter-field="active"]')
    const department = section.locator('[data-filter-field="department"]')
    const entries = () => page.evaluate(() => JSON.parse(localStorage.getItem('playground.directory')).layouts)
    const create = async label => {
      await layouts.click()
      await page.locator('[data-cy="settings"]').click()
      await name.fill(label)
      await save.click()
      await expect(dialog).toBeHidden()
    }
    const edit = async label => {
      await layouts.click()
      await menu.getByText(label, { exact: true }).locator('..').getByRole('button', { name: 'Edit' }).click()
      await expect(name).toHaveValue(label)
    }

    await section.getByRole('button', { name: 'Clear presets' }).click()
    await active.click()
    await menu.getByRole('button', { name: 'No', exact: true }).click()
    await create('Inactive')
    const [original] = await entries()
    await active.click()
    await menu.getByRole('button', { name: 'Yes', exact: true }).click()
    await department.click()
    await menu.getByRole('button', { name: 'Unpin filter' }).click()
    await create('Active')
    await edit('Inactive')
    await name.fill('Active')
    await expect(dialog.getByText('Another layout already uses this name.')).toBeVisible()
    await expect(save).toBeDisabled()
    await name.fill('Current employees')
    await dialog.getByRole('switch', { name: 'Save columns' }).click()
    await dialog.getByRole('switch', { name: 'Save pinned filters' }).click()
    await dialog.getByRole('switch', { name: 'Default', exact: true }).click()
    await save.click()
    await expect(dialog).toBeHidden()
    const saved = await entries()
    expect(saved).toHaveLength(2)
    expect(saved[0]).toMatchObject({ id: original.id, name: 'Current employees', isDefault: true })
    expect(saved[1].id).not.toBe(original.id)
    expect([...new URLSearchParams(saved[0].schema)]).toEqual([['filters', '[active].[is].[true]']])

    await active.click()
    await menu.getByRole('button', { name: 'No', exact: true }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 12 of 48')
    await layouts.click()
    await menu.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(department).toBeVisible()
    await expect(active).toContainText('Yes')
    await expect(section.locator('.section-meta')).toContainText('Showing 36 of 48')
    await layouts.click()
    await menu.getByText('Active', { exact: true }).locator('..').locator('.layout-item-actions button').last().click()
    await menu.getByRole('button', { name: 'Confirm' }).click()
    await expect.poll(entries).toEqual([saved[0]])
    collector.assertClean()
  })

  test('typing and pasting a grouped salary give the same preview and results', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    const salary = section.locator('[data-filter-field="salary"]')
    const panel = page.locator('[data-slot="quick-filter-range"]')
    const to = panel.locator('input:not([type=hidden]):not([type=range])').last()
    await section.getByRole('button', { name: 'Clear presets' }).click()
    for (const method of ['typing', 'paste']) {
      await salary.click()
      if (method === 'typing') {
        await to.pressSequentially('116,050.00')
      } else {
        await to.evaluate(input => {
          const clipboardData = new DataTransfer()
          clipboardData.setData('text/plain', '116,050.00')
          input.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
        })
      }
      await expect(panel.locator('[data-slot="range-count"]')).toHaveText('16 / 48')
      await panel.getByRole('button', { name: 'Apply' }).click()
      await expect(salary).toContainText('≤ $116,050.00')
      await expect(section.locator('.section-meta')).toContainText('Showing 16 of 48')
      await section.getByRole('button', { name: 'Clear filter for Salary' }).click()
      await expect(section.locator('.section-meta')).toContainText('Showing 48 of 48')
    }
    collector.assertClean()
  })

  test('layout round-trips text and currency, then reset restores visible columns', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    const layouts = section.getByRole('button', { name: 'Use layout' })
    const dialog = page.getByRole('dialog', { name: 'Save table layout' })
    const menu = page.locator('.floating-element.menu').last()
    const role = section.locator('[data-filter-field="role"]')
    await section.getByRole('button', { name: 'Clear presets' }).click()
    await section.locator('.th[data-column="role"] .filter-btn').click()
    await page.getByRole('button', { name: 'Pin filter', exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(role).not.toHaveAttribute('data-column', 'role')
    await section.locator('[data-filter-field="salary"]').click()
    await menu.getByText('≥ $140k').click()
    await role.click()
    await menu.locator('input').first().fill('FP&A + C++')
    await page.keyboard.press('Enter')
    await expect(section.locator('.section-meta')).toContainText('Showing 0 of 48')
    await layouts.click()
    await page.locator('[data-cy="settings"]').click()
    await dialog.getByRole('textbox').fill('Amounts')
    await dialog.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(dialog).toBeHidden()
    await section.getByRole('button', { name: 'Clear filter for Role' }).click()
    await section.getByRole('button', { name: 'Clear filter for Salary' }).click()
    await layouts.click()
    await page.getByText('Amounts', { exact: true }).click()
    await expect(role).toContainText('FP&A + C++')
    await expect(section.locator('[data-filter-field="salary"]')).toContainText('$140,000.00')
    await section.locator('.th[data-column="salary"] .filter-btn').click()
    await expect(menu.locator('input').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await layouts.click()
    await menu.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(section.locator('.th[data-column]')).toHaveCount(7)
    await expect(role).toHaveCount(0)
    collector.assertClean()
  })

  test('open range follows debounced searches and supports unpinning from the panel', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#filtering')
    await section.getByRole('button', { name: 'Clear presets' }).click()
    await section.locator('.table-search input').first().fill('Engineering')
    const salary = section.locator('[data-filter-field="salary"]')
    await salary.click()
    await expect(page.locator('[data-slot="range-count"]')).toHaveText('10 / 10')
    await page.keyboard.press('Escape')
    await section.getByRole('link', { name: 'Bounds' }).click()
    await expect(section.locator('.table-search input').first()).toHaveValue('Engineering')
    await salary.click()
    await expect(page.locator('[data-slot="quick-filter-range"]')).toContainText('$136,750.00')
    await expect(page.locator('[data-slot="range-histogram"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Unpin filter' }).click()
    await expect(salary).toHaveCount(0)
    await expect(page.locator('[data-slot="quick-filter-range"]')).toHaveCount(0)
    collector.assertClean()
  })

  test('salary range previews all matching rows before paging and excludes its own bounds', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#filtering')
    const salary = section.locator('[data-slot="quick-filter"][data-filter-field="salary"]')
    const panel = page.locator('[data-slot="quick-filter-range"]')
    const count = panel.locator('[data-slot="range-count"]')
    const fields = panel.locator('input:not([type=hidden]):not([type=range])')
    await section.getByRole('button', { name: 'Clear presets' }).click()
    await salary.click()
    await expect(count).toHaveText('48 / 48')
    await panel.getByRole('slider').first().press('ArrowRight')
    await expect(count).toHaveText('47 / 48')
    await fields.first().fill('115000')
    await fields.last().fill('100000')
    await expect(panel.getByRole('button', { name: 'Apply' })).toBeDisabled()
    await fields.last().fill('145000')
    await expect(count).toHaveText('20 / 48')
    await panel.getByRole('button', { name: 'Apply' }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 20 of 48')
    await expect(salary).toContainText('$115,000.00 – $145,000.00')

    await section.locator('[data-slot="quick-filter"][data-filter-field="department"]').click()
    await page.locator('.floating-element.menu').last().getByText('Engineering', { exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(section.locator('.section-meta')).toContainText('Showing 5 of 48')
    await salary.click()
    await expect(count).toHaveText('5 / 10')
    await panel.getByRole('button', { name: 'Clear filter' }).click()
    await expect(section.locator('.section-meta')).toContainText('Showing 10 of 48')
    collector.assertClean()
  })

  for (const mode of ['histogram', 'bounds', 'presets', 'manual']) {
    test(`salary range with ${mode} uses only the supplied context`, async ({ page }) => {
      await gotoHydrated(page, `/components/table?range=${mode}`)
      const section = page.locator('#filtering')
      await section.getByRole('button', { name: 'Clear presets' }).click()
      await section.locator('[data-slot="quick-filter"][data-filter-field="salary"]').click()
      const panel = page.locator('[data-slot="quick-filter-range"]')
      await expect(panel).toBeVisible()
      await expect(panel.locator('[data-slot="range-histogram"]')).toHaveCount(mode === 'histogram' ? 1 : 0)
      await expect(panel.getByRole('slider')).toHaveCount(['histogram', 'bounds'].includes(mode) ? 2 : 0)
      await expect(panel.getByText('≥ $140k')).toHaveCount(['histogram', 'presets'].includes(mode) ? 1 : 0)
      await expect(panel.locator('[data-slot="range-count"]')).toHaveCount(0)

      const fields = panel.locator('input:not([type=hidden]):not([type=range])')
      await fields.first().fill('115000')
      await fields.last().fill('145000')
      await panel.getByRole('button', { name: 'Apply' }).click()
      await expect(section.locator('.section-meta')).toContainText('Showing 20 of 48')
    })
  }

  test('grouping section: presets, group collapse/expand, Group By menu levels/reorder/add/remove and totals footer', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#grouping')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(table.locator('[data-slot="group-row"]').first()).toBeVisible()
    await expect(table.locator('[data-slot="totals"]')).toBeVisible()
    await expect(table.locator('[data-slot="totals"]')).toContainText('5,454,700.00')
    await expect(section.locator('.section-readout')).toContainText('levels: department:value › city:value')

    // Click first group row to collapse and expand
    await table.locator('[data-slot="group-row"]').first().click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 1')
    await table.locator('[data-slot="group-row"]').first().click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 0')

    // Open Group By menu: Collapse all -> Expand all -> Alt+ArrowDown reorder -> remove -> add
    await table.locator('[data-slot="group-by-button"]').click()
    await expect(page.locator('[data-slot="group-by-levels"]')).toBeVisible()

    await page.locator('[data-slot="group-by-collapse-all"]').click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 8')

    await page.locator('[data-slot="group-by-expand-all"]').click()
    await expect(section.locator('.section-readout')).toContainText('collapsed: 0')

    const firstLevel = page.locator('[data-slot="group-by-levels"] [data-slot="group-by-option"]').first()
    await firstLevel.focus()
    await page.keyboard.press('Alt+ArrowDown')
    await expect(section.locator('.section-readout')).toContainText('levels: city:value › department:value')

    await page.locator('[data-slot="group-by-remove"]').last().click()
    await expect(section.locator('.section-readout')).toContainText('levels: city:value')

    await page.locator('[data-slot="group-by-add"]').click()
    const column = page.locator('li:has(> [data-slot="group-by-option"])').first()
    await expect(column).toHaveCSS('list-style-type', 'none')
    await page.locator('[data-slot="group-by-option"]').filter({ hasText: 'Salary' }).click()
    await page.locator('[data-slot="group-by-confirm"]').click()
    await expect(section.locator('.section-readout')).toContainText('levels: city:value › salary:tier')
    await page.keyboard.press('Escape')

    // Verify custom & band presets
    await section.getByRole('button', { name: 'Salary bands (25k)' }).click()
    await expect(section.locator('.section-readout')).toContainText('levels: salary:band:25000')
    await section.getByRole('button', { name: 'Custom salary tier' }).click()
    await expect(table.locator('[data-slot="group-row"]').first()).toContainText('Principal ($140k+)')

    collector.assertClean()
  })

  test('editing & row detail section: async detail load/retry, full-row edit/save/error-rollback/cancel, and single-cell edit', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#editing')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    // Initial expanded row #1 renders detail card
    await expect(table.locator('.detail-card').first()).toBeVisible()
    await expect(table.locator('.detail-card').first()).toContainText('Amina Lindqvist')

    // Row #4 fails on first detail load -> Retry succeeds
    const row4 = table.locator('.tr[data-view="row"]').nth(3)
    await row4.locator('button').first().click()
    const retryBtn = table.locator('[data-slot="detail-row"] button').filter({ hasText: /retry/i }).first()
    await expect(retryBtn).toBeVisible()
    await retryBtn.click()
    await expect(table.locator('.detail-card').filter({ hasText: 'Sofia Rossi' })).toBeVisible()

    // Collapse all & Expand all
    await section.getByRole('button', { name: 'Collapse all' }).click()
    await expect(section.locator('.section-readout')).toContainText('expanded: []')
    await section.getByRole('button', { name: 'Expand all details' }).click()
    await expect(table.locator('.detail-card').first()).toBeVisible()

    // Full-row edit -> save
    const row1 = table.locator('.tr[data-view="row"]').first()
    await row1.locator('.row-edit-btn').click()
    const nameInput = row1.locator('[data-field="name"] input').first()
    await expect(nameInput).toBeVisible()
    await nameInput.fill('Amina Updated')
    await table.locator('.row-save-btn').first().click()
    await expect(section.locator('.section-readout')).toContainText('saved: 1')
    await expect(row1.locator('[data-field="name"]')).toContainText('Amina Updated')

    // Simulated save error keeps editor open and cancel restores prior value
    await section.getByText('Simulate save error', { exact: true }).click()
    await row1.locator('.row-edit-btn').click()
    await row1.locator('[data-field="name"] input').first().fill('Rejected Name')
    await table.locator('.row-save-btn').first().click()
    await expect(table.getByRole('alert')).toHaveText('Simulated validation error: server rejected row save')
    await expect(row1).toHaveAttribute('data-save-error', 'true')
    await expect(row1.locator('[data-field="name"] input').first()).toHaveValue('Rejected Name')
    await expect(row1.locator('[data-field="name"] input').first()).toBeFocused()
    await table.locator('.row-cancel-btn').first().click()
    await expect(row1).not.toHaveAttribute('data-save-error')
    await expect(section.locator('.section-readout')).toContainText('cancelled: 1')
    await expect(row1.locator('[data-field="name"]')).toContainText('Amina Updated')
    await section.getByText('Simulate save error', { exact: true }).click()

    // Single-cell edit mode: double-click Role cell, edit, press Enter
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    const roleCell = row1.locator('[data-field="role"]')
    await roleCell.dblclick()
    const roleInput = roleCell.locator('input').first()
    await expect(roleInput).toBeVisible()
    await roleInput.fill('Principal Architect')
    await roleInput.press('Enter')
    await expect(roleCell).toContainText('Principal Architect')
    await expect(section.locator('.section-readout')).toContainText('saved: 2')

    await section.getByText('Simulate save error', { exact: true }).click()
    await roleCell.dblclick()
    await roleInput.fill('Rejected cell draft')
    await roleInput.press('Enter')
    await expect(table.getByRole('alert')).toHaveText('Simulated validation error: server rejected cell save')
    await expect(roleInput).toHaveValue('Rejected cell draft')
    await expect(roleInput).toBeFocused()
    await roleInput.press('Escape')
    await expect(roleCell).toContainText('Principal Architect')

    collector.assertClean()
  })

  test('inline editors keep cell geometry and follow spreadsheet navigation', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#editing')
    const table = section.locator('[data-slot="table"]')
    const department = table.locator('.td[data-key="1"][data-field="department"]')
    const role = table.locator('.td[data-key="1"][data-field="role"]')
    const nextRole = table.locator('.td[data-key="2"][data-field="role"]')
    const dimensions = () => department.evaluate(cell => ({
      width: cell.getBoundingClientRect().width,
      height: cell.parentElement.getBoundingClientRect().height,
      rowWidth: cell.parentElement.getBoundingClientRect().width,
    }))

    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    await expect(table.locator('[data-slot="row-actions-header"], [data-slot="row-actions"]')).toHaveCount(0)
    await department.click()
    const initial = await dimensions()
    await expect(department).toBeFocused()
    await page.keyboard.press('F2')
    const option = department.getByRole('option', { name: 'Design', exact: true })
    await expect(option).toBeVisible()
    await expect(table.locator('[data-slot="row-actions-header"], [data-slot="row-actions"]')).toHaveCount(0)
    expect(await dimensions()).toEqual(initial)
    const popupWidth = await option.evaluate(el => el.closest('[popover]').getBoundingClientRect().width)
    expect(popupWidth).toBeGreaterThan(initial.width)

    await option.click()
    await page.keyboard.press('Tab')
    await expect(role).toBeFocused()
    await expect(department).toContainText('Design')

    await page.keyboard.type('X')
    const editor = role.getByRole('textbox', { name: 'Role' })
    await expect(editor).toHaveValue('X')
    await page.keyboard.press('Enter')
    await expect(nextRole).toBeFocused()
    await expect(role).toContainText('X')
    await page.keyboard.press('Shift+Tab')
    await expect(table.locator('.td[data-key="2"][data-field="department"]')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(table.locator('.td[data-key="2"][data-field="name"]')).toBeFocused()

    const salary = table.locator('.td[data-key="1"][data-field="salary"]')
    await salary.hover()
    await expect(salary.getByRole('button', { name: 'Edit Salary' })).toHaveCount(0)
    await salary.dblclick()
    await salary.getByRole('spinbutton', { name: 'Salary' }).fill('151234')
    await table.locator('.td[data-key="1"][data-field="id"]').click()
    await expect(salary).toContainText('151,234.00')

    const active = table.locator('.td[data-key="1"][data-field="active"]')
    await salary.click()
    await page.keyboard.press('ArrowRight')
    await expect(active).toBeFocused()
    await page.keyboard.press('Space')
    await expect(active).toHaveText('No')
    await expect(active).toBeFocused()
    await active.getByText('No', { exact: true }).click()
    await expect(active).toHaveText('Yes')
    await expect(active).toBeFocused()

    await section.getByRole('button', { name: 'Full-row edit mode' }).click()
    const boxGeometry = () => active.evaluate(cell => {
      const box = cell.querySelector('[data-slot="box"]').getBoundingClientRect()
      const rect = cell.getBoundingClientRect()

      return { x: box.x - rect.x, y: box.y - rect.y, width: box.width, height: box.height }
    })
    const beforeBox = await boxGeometry()
    const beforeRow = await dimensions()
    await table.locator('.row-edit-btn[data-key="1"]').click()
    await expect(table.getByRole('textbox', { name: 'Name' })).toBeFocused()
    expect(await dimensions()).toEqual(beforeRow)
    await expect(active).toHaveText('Yes')
    expect(await boxGeometry()).toEqual(beforeBox)
    const checkbox = active.getByRole('checkbox', { name: 'Active' })
    await checkbox.press('Space')
    await expect(checkbox).not.toBeChecked()
    await expect(active).toHaveText('No')
    await page.keyboard.press('Escape')
    await expect(active).toHaveText('Yes')
    await expect(table.locator('.row-edit-btn[data-key="1"]')).toBeFocused()
  })

  test('cell saves allow immediate typing and double-click, and click-away commits without stealing focus', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#editing')
    const cell = (field, key = 1) => section.locator(`.td[data-key="${key}"][data-field="${field}"]`)
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    await cell('role').dblclick()
    await cell('role').getByRole('textbox').fill('First')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Next')
    await expect(cell('role', 2).getByRole('textbox')).toHaveValue('Next')
    await cell('salary', 2).dblclick()
    await expect(cell('salary', 2).getByRole('spinbutton')).toBeFocused()
    await cell('salary', 2).getByRole('spinbutton').fill('135000')
    await section.getByRole('button', { name: 'Collapse all' }).click()
    await page.keyboard.press('Escape')
    await expect(section.locator('.section-readout')).toContainText('saved: 3')
    await expect(cell('role')).toHaveText('First')
    await expect(cell('role', 2)).toHaveText('Next')
    await expect(cell('salary', 2)).toHaveText('135,000.00')
    await expect(cell('salary', 2)).not.toBeFocused()
  })

  test('a rejected save preserves the next editor and a boolean can be retried', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#editing')
    const active = section.locator('.td[data-key="1"][data-field="active"]')
    const role = section.locator('.td[data-key="1"][data-field="role"]')
    const simulate = section.getByText('Simulate save error', { exact: true })
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    await simulate.click()
    await role.dblclick()
    await role.getByRole('textbox').fill('Keep this draft')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Still typing')
    const alert = section.getByRole('alert')
    await expect(alert).toContainText('server rejected cell save')
    const failedRow = section.locator('[data-slot="row"][data-save-error]')
    await expect(failedRow).toHaveCount(1)
    await expect(failedRow).toContainText('Amina')
    const next = section.locator('.td[data-key="2"][data-field="role"]').getByRole('textbox')
    await expect(next).toBeFocused()
    await expect(next).toHaveValue('Still typing')
    await page.keyboard.press('Escape')
    await alert.getByRole('button', { name: 'Edit' }).click()
    await expect(role.getByRole('textbox')).toHaveValue('Keep this draft')
    await page.keyboard.press('Escape')

    await expect(failedRow).toHaveCount(0)
    await active.getByText('Yes').click()
    await expect(alert).toContainText('server rejected cell save')
    await expect(active.getByRole('checkbox', { name: 'Active' })).toBeFocused()
    await expect(active).toHaveText('No')
    await page.keyboard.press('Escape')
    await expect(active).toHaveText('Yes')
    await simulate.click()
    await active.getByText('Yes').click()
    await expect(section.locator('.section-readout')).toContainText('Saved active on #1')
    await expect(active).toHaveText('No')
  })

  test('card Enter activates Cancel and still saves from the editor', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#editing')
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    const role = section.locator('[data-slot="card-cell"][data-key="1"][data-field="role"]')
    const edit = role.getByRole('button', { name: 'Edit Role' })
    const input = role.getByRole('textbox')
    await edit.click()
    await input.fill('Discard me')
    await role.getByRole('button', { name: 'Cancel' }).press('Enter')
    await expect(edit).toBeFocused()
    await expect(role).toContainText('Staff Engineer')
    await expect(section.locator('.section-readout')).toContainText('saved: 0')
    await edit.click()
    await input.fill('Confirmed')
    await input.press('Enter')
    await expect(section.locator('.section-readout')).toContainText('saved: 1')
    await expect(role).toContainText('Confirmed')
  })

  test('a rejected click-away keeps Search focused and a failed toggle retries the displayed value', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')
    const section = page.locator('#editing')
    const table = section.locator('[data-slot="table"]')
    const simulate = section.getByText('Simulate save error', { exact: true })
    const active = table.locator('.td[data-key="1"][data-field="active"]')
    const search = table.getByPlaceholder('Search', { exact: true }).first()
    const alert = table.getByRole('alert')
    await section.getByRole('button', { name: 'Single-cell edit mode' }).click()
    await simulate.click()
    const role = table.locator('.td[data-key="1"][data-field="role"]')
    await role.dblclick()
    await role.getByRole('textbox').fill('Rejected')
    await search.click()
    await expect(alert).toContainText('server rejected cell save')
    await expect(search).toBeFocused()
    await alert.getByRole('button', { name: 'Cancel' }).click()

    await active.getByText('Yes').click()
    await page.keyboard.press('ArrowLeft')
    await expect(alert).toContainText('server rejected cell save')
    await expect(active).toHaveText('Yes')
    await simulate.click()
    await active.getByText('Yes').click()
    await expect(section.locator('.section-readout')).toContainText('Saved active on #1')
    await expect(active).toHaveText('No')
    await expect(alert).toHaveCount(0)
  })

  test('stage presets add and drop the selection column, and the copy button overlays the value', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1920, height: 1000 })
    await gotoHydrated(page, '/components/table')

    const table = page.locator('[data-slot="table"]').first()
    const firstRow = table.locator('.tr[data-view="row"]').first()
    const presets = page.getByRole('button', { name: 'Multi-select', exact: true }).first()

    // Selection switched on after the table mounted
    await expect(firstRow.locator('[data-field="_selectable"]')).toHaveCount(0)
    await presets.click()
    await expect(firstRow.locator('[data-field="_selectable"] [data-slot="checkbox"]')).toBeVisible()
    await expect(table.locator('.th[data-column="_selectable"] [role="checkbox"]')).toBeVisible()
    await page.getByRole('button', { name: 'Default', exact: true }).first().click()
    await expect(firstRow.locator('[data-field="_selectable"]')).toHaveCount(0)

    // The Multi-select preset shows copy buttons: one floats over the value, inside the cell, without squeezing it
    await presets.click()
    const cell = firstRow.locator('.td[data-field="department"]')
    const value = cell.locator('span').first()
    const width = await value.evaluate(el => el.getBoundingClientRect().width)
    await cell.hover()
    const copyBtn = cell.locator('.copy-btn')
    await expect(copyBtn).toBeVisible()
    const box = await copyBtn.evaluate(el => {
      const btn = el.getBoundingClientRect()
      const td = el.closest('.td').getBoundingClientRect()

      return { position: getComputedStyle(el).position, inside: btn.left >= td.left && btn.right <= td.right }
    })
    expect(box).toEqual({ position: 'absolute', inside: true })
    expect(await value.evaluate(el => el.getBoundingClientRect().width)).toBe(width)

    // The table has one, which follows the pointer; on a right-aligned number it sits on the left
    const salary = table.locator('.tr[data-view="row"]').nth(2).locator('.td[data-field="salary"]')
    await salary.hover()
    await expect(table.locator('.copy-btn')).toHaveCount(1)
    await expect(salary.locator('.copy-btn')).toBeVisible()
    const offsets = await salary.locator('.copy-btn').evaluate(el => {
      const btn = el.getBoundingClientRect()
      const td = el.closest('.td').getBoundingClientRect()

      return { left: btn.left - td.left, right: td.right - btn.right }
    })
    expect(offsets.left).toBeLessThan(offsets.right)

    // It copies the value as shown and turns into a checkmark
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    const text = (await salary.textContent()).trim()
    await salary.locator('.copy-btn').click()
    await expect(salary.locator('.copy-btn')).toHaveAttribute('data-state', 'copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text)

    // The next cell gets a fresh one, also after the rows were replaced
    await cell.hover()
    await expect(cell.locator('.copy-btn')).toHaveAttribute('data-state', 'idle')
    await table.locator('.th[data-column="department"]').hover()
    await expect(cell.locator('.copy-btn')).toBeHidden()

    collector.assertClean()
  })

  test('selection section: toolbar selection menu, header select-all skipping locked rows, single-select & card-view locked row guard', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#selection')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(section.locator('.section-readout')).toContainText('selected keys: [101,102]')

    // Regression: toolbar Selected button opens selection-menu (no console warning)
    const selMenuTrigger = table.locator('.table-toolbar button').filter({ hasText: /Selected: 2/i }).first()
    await expect(selMenuTrigger).toBeVisible()
    await selMenuTrigger.click()

    const selMenu = page.locator('.floating-element.menu').last()
    await expect(selMenu).toBeVisible()
    await selMenu.getByRole('button', { name: 'Approve selected' }).click()
    await expect(section.locator('.section-readout')).toContainText('Marked 2 invoice(s) as approved')
    await selMenu.getByRole('button', { name: 'Clear selection' }).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')
    await page.keyboard.press('Escape')

    // Regression: header Select-All selects only 8 unlocked rows (never locked 104 or 108) and toggles back to empty
    const headerSelectAll = table.locator('.th[data-column="_selectable"] [role="checkbox"], .th[data-column="_selectable"] input').first()
    await headerSelectAll.click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101,102,103,105,106,107,109,110]')
    await expect(section.locator('.section-readout')).toContainText('Header select-all selected 8 unlocked rows')

    await headerSelectAll.click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')

    // Single-select mode hides header select-all and replaces selection on click
    await section.getByText('Multi-select', { exact: true }).click()
    await expect(table.locator('.th[data-column="_selectable"] [role="checkbox"]')).toHaveCount(0)
    await table.locator('.tr[data-view="row"]').nth(2).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [103]')
    await table.locator('.tr[data-view="row"]').nth(0).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')
    // Locked row #104 cannot be selected in row view
    await table.locator('.tr[data-view="row"]').nth(3).locator('[data-field="_selectable"]').click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')

    // Regression: locked row #104 cannot be selected in card view either
    await section.getByText('Multi-select', { exact: true }).click()
    await section.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')

    await page.setViewportSize({ width: 900, height: 900 })
    await section.scrollIntoViewIfNeeded()
    await expect(table.locator('.tr[data-view="card"]')).toHaveCount(10)
    await table.locator('.tr[data-view="card"]').nth(3).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: []')
    await table.locator('.tr[data-view="card"]').nth(0).click()
    await expect(section.locator('.section-readout')).toContainText('selected keys: [101]')

    collector.assertClean()
  })

  test('selection section: dragging over the checkboxes and Shift-click select ranges', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#selection')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')
    const readout = section.locator('.section-readout')
    const rows = table.locator('.tr[data-view="row"]')
    const checkbox = index => rows.nth(index).locator('[data-field="_selectable"]')

    async function center(index) {
      const box = await checkbox(index).boundingBox()

      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }

    async function press(index) {
      const { x, y } = await center(index)
      await page.mouse.move(x, y)
      await page.mouse.down()
    }

    async function moveTo(index, steps = 4) {
      const { x, y } = await center(index)
      await page.mouse.move(x + 30, y, { steps })
    }

    await expect(readout).toContainText('selected keys: [101,102]')

    // A plain click still toggles one row
    await checkbox(2).click()
    await expect(readout).toContainText('selected keys: [101,102,103]')
    await checkbox(2).click()
    await expect(readout).toContainText('selected keys: [101,102]')

    // A drag from a checked row clears the rows it passes
    await press(0)
    await moveTo(2)
    await expect(rows.nth(1)).not.toHaveAttribute('data-selected')
    await expect(readout).toContainText('selected keys: [101,102]')
    await page.mouse.up()
    await expect(readout).toContainText('selected keys: []')

    // A fast jump fills the rows in between; the locked row #104 stays out; the selection changes on release
    await press(0)
    await moveTo(5, 1)
    await expect(rows.nth(2)).toHaveAttribute('data-selected', 'true')
    await expect(rows.nth(4)).toHaveAttribute('data-selected', 'true')
    await expect(rows.nth(3)).not.toHaveAttribute('data-selected')
    await expect(readout).toContainText('selected keys: []')
    await page.mouse.up()
    await expect(readout).toContainText('selected keys: [101,102,103,105,106]')

    // Dragging back leaves the rows the drag no longer covers as they were
    await press(0)
    await moveTo(5)
    await moveTo(1)
    await expect(rows.nth(4)).toHaveAttribute('data-selected', 'true')
    await page.mouse.up()
    await expect(readout).toContainText('selected keys: [103,105,106]')

    // Escape puts the rows back
    await press(0)
    await moveTo(2)
    await expect(rows.nth(0)).toHaveAttribute('data-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(rows.nth(0)).not.toHaveAttribute('data-selected')
    await page.mouse.up()
    await expect(readout).toContainText('selected keys: [103,105,106]')

    // Shift-click gives the rows from the last checkbox clicked the state the clicked one gets
    await checkbox(0).click()
    await expect(readout).toContainText('selected keys: [103,105,106,101]')
    await checkbox(5).click({ modifiers: ['Shift'] })
    await expect(readout).toContainText('selected keys: []')
    await checkbox(4).click({ modifiers: ['Shift'] })
    await expect(readout).toContainText('selected keys: [101,102,103,105]')

    // Resting near the bottom edge scrolls the rows, and the drag takes in the rows that scroll under the pointer
    const scroller = await table.locator('[data-slot="content"]').boundingBox()
    await press(6)
    await page.mouse.move(scroller.x + 30, scroller.y + scroller.height - 8, { steps: 4 })
    await expect(rows.filter({ hasText: 'INV-2025-110' })).toHaveAttribute('data-selected', 'true')
    await page.mouse.up()
    await expect(readout).toContainText('selected keys: [101,102,103,105,107,109,110]')

    collector.assertClean()
  })

  test('selection section: a range drag keeps a pinned table scrolled sideways and works in a nested table', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#selection')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]').first()
    const scroller = table.locator('[data-slot="virtual-scroller"]').first()
    const readout = section.locator('.section-readout')
    const rows = scroller.locator('.tr[data-view="row"]:not([data-slot="detail"] .tr)')

    async function drag(from, to) {
      const start = await from.boundingBox()
      const end = await to.boundingBox()
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
      await page.mouse.down()
      await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 4 })
      await page.waitForTimeout(300)
      await page.mouse.up()
    }

    await expect(readout).toContainText('selected keys: [101,102]')

    // The pinned checkbox column sits at the left edge: the drag scrolls no columns sideways
    await expect.poll(() => scroller.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
    await scroller.evaluate(el => {
      el.scrollLeft = 120
    })
    const checkbox = index => rows.nth(index).locator('[data-field="_selectable"] [data-slot="checkbox"]')
    await drag(checkbox(2), checkbox(4))
    await expect(readout).toContainText('selected keys: [101,102,103,105]')
    expect(await scroller.evaluate(el => el.scrollLeft)).toBe(120)
    await scroller.evaluate(el => {
      el.scrollLeft = 0
    })

    // A table in a row detail selects its own range, and the outer selection stays
    await rows.nth(0).locator('[data-field="_expandable"] button').click()
    const lines = section.locator('[data-slot="detail"] [data-slot="table"]')
    const line = index => lines.locator('.tr[data-view="row"]').nth(index).locator('[data-field="_selectable"] [data-slot="checkbox"]')
    await expect(line(2)).toBeVisible()
    await drag(line(0), line(2))
    await expect(readout).toContainText('line keys: ["101-1","101-2","101-3"]')
    await expect(readout).toContainText('selected keys: [101,102,103,105]')

    await line(0).click()
    await expect(readout).toContainText('line keys: ["101-2","101-3"]')
    await line(2).click({ modifiers: ['Shift'] })
    await expect(readout).toContainText('line keys: []')

    collector.assertClean()
  })

  test('layouts, column chooser, resizing, card view, loading, empty state, fetch-more and dark/light alignment', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#layouts-loading')
    await section.scrollIntoViewIfNeeded()
    const table = section.locator('[data-slot="table"]')

    await expect(section.locator('.section-readout')).toContainText('loaded: 30 / 60')

    // Apply Compact Overview layout -> narrows visible columns to 4
    await section.getByRole('button', { name: 'Compact Overview' }).click()
    await expect(table.locator('.th')).toHaveCount(4)
    await expect(table.locator('.th[data-column="account"]')).toBeVisible()
    await expect(table.locator('.th[data-column="arr"]')).toBeVisible()
    await expect(table.locator('[data-slot="grid"]')).not.toHaveAttribute('aria-busy', 'true')

    // Restore All Columns layout -> 8 columns and wait for layout fetch + autofit to settle
    await section.getByRole('button', { name: 'All Columns' }).click()
    await expect(table.locator('.th')).toHaveCount(8)
    await expect(table.locator('[data-slot="grid"]')).not.toHaveAttribute('aria-busy', 'true')

    // Header and body cells stay aligned horizontally
    const alignmentDiffs = await table.evaluate(el => {
      const ths = [...el.querySelectorAll('.th')]
      const firstRow = el.querySelector('.tr[data-view="row"]')
      const tds = firstRow ? [...firstRow.querySelectorAll('.td')] : []
      const diffs = []

      for (let i = 0; i < Math.min(ths.length, tds.length); i++) {
        const thR = ths[i].getBoundingClientRect()
        const tdR = tds[i].getBoundingClientRect()
        if (Math.abs(thR.left - tdR.left) > 2 || Math.abs(thR.width - tdR.width) > 2) {
          diffs.push({ i, leftDiff: thR.left - tdR.left, wDiff: thR.width - tdR.width })
        }
      }

      return diffs
    })
    expect(alignmentDiffs).toEqual([])

    // Pinned row action triggers inspection readout
    await table.locator('.tr[data-view="row"]').first().locator('[aria-label="Inspect account"]').click()
    await expect(section.locator('.section-readout')).toContainText('Workspace 01 Co.')

    // Column chooser opens as a full-height drawer on the right; the trigger shows it pressed
    const columnsBtn = table.locator('[data-cy="columns-button"]')
    const colDrawer = page.locator('[data-slot="column-selection-drawer"]')
    const draftStatus = colDrawer.locator('[data-slot="draft-status"]')
    const availableColumns = colDrawer.locator('[data-slot="available-columns"]')
    const selectedColumns = colDrawer.locator('[data-slot="selected-columns"]')
    const headerFields = () => table.locator('.th[data-column]').evaluateAll(ths => ths.map(th => th.dataset.column))

    await columnsBtn.click()
    await expect(colDrawer).toBeVisible()
    await expect(colDrawer).toHaveAttribute('role', 'dialog')
    await expect(columnsBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect.poll(async () => {
      const box = await colDrawer.boundingBox()

      return box && [Math.round(box.x + box.width), Math.round(box.y), Math.round(box.height)]
    }).toEqual([1440, 0, 900])
    await expect(draftStatus).toHaveCount(0)
    await expect(colDrawer.locator('[data-cy="column-selection-apply"]')).toBeDisabled()

    // Unchecking a column is a draft: Cancel drops it and the table keeps its columns
    await availableColumns.getByText('Seats', { exact: true }).click()
    await expect(draftStatus).toHaveText('1 unsaved')
    await expect(selectedColumns.getByText('Seats', { exact: true })).toHaveCount(0)
    await expect(table.locator('.th')).toHaveCount(8)
    await colDrawer.locator('[data-cy="column-selection-cancel"]').click()
    await expect(colDrawer).toBeHidden()
    await expect(columnsBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(table.locator('.th')).toHaveCount(8)

    // Reopening starts from the table again; Escape closes, and so does a press outside
    await columnsBtn.click()
    await expect(colDrawer).toBeVisible()
    await expect(draftStatus).toHaveCount(0)
    await expect(selectedColumns.getByText('Seats', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(colDrawer).toBeHidden()
    await columnsBtn.click()
    await expect(colDrawer).toBeVisible()
    await page.locator('h1').first().click()
    await expect(colDrawer).toBeHidden()

    // The trigger toggles the drawer (it lies under the open drawer here, so press it from the keyboard)
    await columnsBtn.click()
    await expect(colDrawer).toBeVisible()
    await columnsBtn.focus()
    await page.keyboard.press('Enter')
    await expect(colDrawer).toBeHidden()

    // Hide a column, move one to the top, drag another, then Apply
    await columnsBtn.click()
    await availableColumns.getByText('Seats', { exact: true }).click()
    const healthRow = selectedColumns.locator('[role="option"]').filter({ hasText: 'Health' })
    await healthRow.hover()
    await healthRow.locator('[data-cy="arrow-pin-to-top"]').click()
    await expect(selectedColumns.locator('[role="option"]').first()).toContainText('Health')

    const regionRow = selectedColumns.locator('[role="option"]').filter({ hasText: 'Region' })
    const regionHandle = regionRow.locator('[data-slot="move-handle"]').first()
    const firstOption = selectedColumns.locator('[role="option"]').first()
    const handleBox = await regionHandle.boundingBox()
    const targetBox = await firstOption.boundingBox()
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + 3, { steps: 12 })
    await page.mouse.up()
    await expect(selectedColumns.locator('[role="option"]').first()).toContainText('Region')
    await expect(draftStatus).toBeVisible()

    await colDrawer.locator('[data-cy="column-selection-apply"]').click()
    await expect(colDrawer).toBeHidden()
    await expect(table.locator('.th')).toHaveCount(7)
    await expect(table.locator('.th[data-column="seats"]')).toHaveCount(0)
    await expect.poll(headerFields).toEqual(['region', 'health', 'account', 'owner', 'segment', 'arr', 'renewal'])

    // Back to every column for the checks below
    await section.getByRole('button', { name: 'All Columns' }).click()
    await expect(table.locator('.th')).toHaveCount(8)
    await expect(table.locator('[data-slot="grid"]')).not.toHaveAttribute('aria-busy', 'true')

    // Column resize splitter adjusts column width
    const accountTh = table.locator('.th[data-column="account"]')
    const firstSplitter = table.locator('[data-slot="splitter"]').first()
    await firstSplitter.scrollIntoViewIfNeeded()
    const widthBefore = (await accountTh.boundingBox()).width
    const splitterBox = await firstSplitter.boundingBox()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2, splitterBox.y + splitterBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2 + 50, splitterBox.y + splitterBox.height / 2, { steps: 4 })
    await expect(page.locator('[data-slot="splitter-active"]')).toBeVisible()
    await page.mouse.up()
    await expect.poll(async () => Math.round((await accountTh.boundingBox()).width)).toBeGreaterThan(Math.round(widthBefore) + 30)

    // Responsive card view toggle
    await section.getByText('Card view', { exact: true }).click()
    await expect(table.locator('.tr[data-view="card"]').first()).toBeVisible()
    await section.getByText('Card view', { exact: true }).click()
    await expect(table.locator('.tr[data-view="row"]').first()).toBeVisible()

    // Loading after the first load: a slim bar below the header, no overlay, the rows stay visible
    const progress = table.locator('[data-slot="progress"]')
    await expect(progress).toHaveAttribute('data-state', 'idle')
    await section.getByText('Loading state', { exact: true }).click()
    await expect(progress).toHaveAttribute('data-state', 'loading')
    await expect(progress).toBeVisible()
    const headerBox = await table.locator('[data-slot="header"]').first().boundingBox()
    const barBox = await progress.boundingBox()
    expect(barBox.y).toBeCloseTo(headerBox.y + headerBox.height, 0)
    expect(barBox.x).toBeCloseTo(headerBox.x, 0)
    await expect(table.locator('.table-loading')).toHaveCount(0)
    await expect(table.locator('.tr[data-view="row"]').first()).toBeVisible()
    await section.getByText('Loading state', { exact: true }).click()
    await expect(progress).toHaveAttribute('data-state', 'idle')

    // Empty state & restore
    await section.getByRole('button', { name: 'Empty state' }).click()
    await expect(table.locator('.empty-state')).toBeVisible()
    await section.getByRole('button', { name: 'Restore 60 accounts' }).click()
    await expect(section.locator('.section-readout')).toContainText('loaded: 30 / 60')

    // Infinite scroll fetch-more loads next batch
    await table.evaluate(el => {
      const scroller = el.querySelector('.virtual-scroll') || el.querySelector('[data-slot="content"]')
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight
      }
    })
    await expect(section.locator('.section-readout')).toContainText('loaded: 45 / 60')

    // Dark & Light mode toggle without errors
    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!initialDark)
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(initialDark)

    collector.assertClean()
  })

  test('column drawer in a dialog: focus, shortcuts and Escape stay in the drawer', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/table')

    const section = page.locator('#dialog')
    await section.scrollIntoViewIfNeeded()
    await section.getByTestId('table-dialog-open').click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toHaveCount(1)
    const table = dialog.locator('[data-slot="table"]')
    const columnsBtn = table.locator('[data-cy="columns-button"]')
    const colDrawer = dialog.locator('[data-slot="column-selection-drawer"]')
    const search = colDrawer.locator('[data-slot="available-columns"] [data-slot="search"] input')
    const submits = section.getByTestId('table-dialog-submits')

    // The drawer opens in the dialog with the focus in its search, under one header
    await columnsBtn.click()
    await expect(colDrawer).toBeVisible()
    await expect(search).toBeFocused()
    await expect(colDrawer.getByText('Contact columns', { exact: true })).toHaveCount(1)
    await expect(colDrawer).toHaveAttribute('aria-label', 'Contact columns')
    await expect(colDrawer.getByRole('button', { name: 'Close', exact: true })).toHaveCount(1)

    // Tab in the List moves the focus on and keeps the dialog open; `/` comes back to the search
    await page.keyboard.press('Tab')
    await expect(search).not.toBeFocused()
    await expect(dialog).toHaveCount(1)
    await expect(colDrawer).toBeVisible()
    await page.keyboard.press('/')
    await expect(search).toBeFocused()

    // Escape closes only the drawer and gives the focus back to the trigger
    await page.keyboard.press('Escape')
    await expect(colDrawer).toBeHidden()
    await expect(dialog).toHaveCount(1)
    await expect(columnsBtn).toBeFocused()

    // Reopening focuses the search again; Ctrl+Enter applies without submitting the form
    await columnsBtn.click()
    await expect(search).toBeFocused()
    await colDrawer.locator('[data-slot="available-columns"]').getByText('City', { exact: true }).click()
    await search.focus()
    await page.keyboard.press('Control+Enter')
    await expect(colDrawer).toBeHidden()
    await expect(table.locator('.th[data-column="city"]')).toHaveCount(0)
    await expect(table.locator('.th[data-column="company"]')).toHaveCount(1)
    await expect(dialog).toHaveCount(1)
    await expect(submits).toHaveText('form submits: 0')
    await expect(columnsBtn).toBeFocused()

    // With the drawer closed, Escape closes the dialog
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    collector.assertClean()
  })

  test('narrow column drawer: its panes are tabs with arrow keys, Home and End', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 480, height: 800 })
    await gotoHydrated(page, '/components/table')

    const colDrawer = page.locator('[data-slot="column-selection-drawer"]')
    await page.getByTestId('demo-table').locator('[data-cy="columns-button"]').click()
    await expect(colDrawer).toBeVisible()

    const tabs = colDrawer.getByRole('tab')
    const availableTab = tabs.nth(0)
    const selectedTab = tabs.nth(1)
    const panel = colDrawer.getByRole('tabpanel')

    await expect(tabs).toHaveCount(2)
    await expect(availableTab).toHaveAttribute('aria-selected', 'true')
    await expect(availableTab).toHaveAttribute('tabindex', '0')
    await expect(selectedTab).toHaveAttribute('tabindex', '-1')
    await expect(panel).toHaveCount(1)
    await expect(panel).toHaveAttribute('data-slot', 'available-columns')
    await expect(panel).toHaveAttribute('aria-labelledby', await availableTab.getAttribute('id'))
    await expect(availableTab).toHaveAttribute('aria-controls', await panel.getAttribute('id'))

    await availableTab.focus()
    await page.keyboard.press('ArrowRight')
    await expect(selectedTab).toBeFocused()
    await expect(selectedTab).toHaveAttribute('aria-selected', 'true')
    await expect(panel).toHaveAttribute('data-slot', 'selected-columns')
    await page.keyboard.press('Home')
    await expect(availableTab).toBeFocused()
    await page.keyboard.press('End')
    await expect(selectedTab).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(availableTab).toBeFocused()
    await expect(panel).toHaveAttribute('data-slot', 'available-columns')

    collector.assertClean()
  })
})

test.describe('Pivot Component E2E', () => {
  // Two zones, so at least one differs from the zone the server renders in
  for (const timezoneId of ['America/Los_Angeles', 'Pacific/Auckland']) {
    test.describe(`browser in ${timezoneId}`, () => {
      test.use({ timezoneId })

      test('hydrates the server HTML without mismatches, then shows its own time zone', async ({ page }) => {
        const collector = attachErrorCollector(page)
        await gotoHydrated(page, '/components/pivot')

        collector.assertClean()
        await expect(page.locator('.tz-badge')).toHaveText(`Time zone: ${timezoneId}`)
      })
    })
  }

  test('main pivot: alignment, row/cell click events, row collapse/expand, presets, export menu and isolated mode', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const pivot = page.getByTestId('demo-pivot')
    await expect(pivot).toBeVisible()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Verify row header/body vertical alignment and value header/cell horizontal alignment
    const alignmentReport = await pivot.evaluate(el => {
      const rowItems = [...el.querySelectorAll('.pivot-row-item')]
      const valItems = [...el.querySelectorAll('.pivot-value-item:not(.pivot-value-context)')]
      const verticalDiffs = []

      for (let i = 0; i < Math.min(rowItems.length, valItems.length); i++) {
        const r = rowItems[i].getBoundingClientRect()
        const v = valItems[i].getBoundingClientRect()
        if (Math.abs(r.top - v.top) > 1.5 || Math.abs(r.height - v.height) > 1.5) {
          verticalDiffs.push({ i, topDiff: r.top - v.top, hDiff: r.height - v.height })
        }
      }

      const gridRect = el.querySelector('.pivot-value-header__grid')?.getBoundingClientRect()
      const leafHeaders = gridRect
        ? [...el.querySelectorAll('.pivot-value-header-cell')]
            .filter(c => Math.abs(c.getBoundingClientRect().bottom - gridRect.bottom) <= 2)
            .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        : []
      const firstValCells = valItems[0] ? [...valItems[0].querySelectorAll('.pivot-value-item-cell')] : []
      const horizDiffs = []

      for (let i = 0; i < Math.min(leafHeaders.length, firstValCells.length); i++) {
        const h = leafHeaders[i].getBoundingClientRect()
        const c = firstValCells[i].getBoundingClientRect()
        if (Math.abs(h.left - c.left) > 1.5 || Math.abs(h.width - c.width) > 1.5) {
          horizDiffs.push({ i, leftDiff: h.left - c.left, wDiff: h.width - c.width })
        }
      }

      return { verticalDiffs, horizDiffs }
    })
    expect(alignmentReport.verticalDiffs).toEqual([])
    expect(alignmentReport.horizDiffs).toEqual([])

    // Row click and cell click update readout
    await pivot.locator('.pivot-row-item').first().click()
    await expect(page.getByTestId('model-value')).toContainText('row: AMER')

    await pivot.locator('.pivot-value-item-cell').first().click()
    await expect(page.getByTestId('model-value')).toContainText('cell: AMER')

    // Collapse & re-expand first row group
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(8)
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Export menu opens with Raw data toggle + XLSX/CSV/JSON options
    await pivot.locator('[data-slot="top"] button').filter({ hasText: /export/i }).first().click()
    const exportMenu = page.locator('.floating-element.menu').last()
    await expect(exportMenu).toBeVisible()
    await expect(exportMenu).toContainText('Raw data')
    await expect(exportMenu).toContainText('Excel')
    await expect(exportMenu).toContainText('CSV')
    await expect(exportMenu).toContainText('JSON')
    await page.keyboard.press('Escape')
    await expect(exportMenu).toBeHidden()

    // Presets: values-on-rows, spaced, loading, default
    await page.getByTestId('preset-values-on-rows').click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(20)

    await page.getByTestId('preset-spaced').click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(19)

    await page.getByTestId('preset-loading').click()
    await expect(pivot.locator('[data-slot="loading"]')).toBeVisible()

    await page.getByTestId('preset-default').click()
    await expect(pivot.locator('[data-slot="loading"]')).toBeHidden()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(10)

    // Isolated mode renders cleanly
    await gotoHydrated(page, '/components/pivot?isolated=true')
    await expect(page.getByTestId('isolated-shell')).toBeVisible()
    await expect(page.getByTestId('demo-pivot')).toBeVisible()

    collector.assertClean()
  })

  test('configuration drawer (search, icon type filters, inline aggregator, remove, valuesOnRows, tabs, Apply) & row resizer bounds regression', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#configuration')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')

    // Switch layout preset
    await section.getByRole('button', { name: 'Product › Region × Quarter' }).click()
    await expect(section.locator('.section-readout')).toContainText('rows: [Product › Region] · cols: [Quarter]')

    await section.getByRole('button', { name: 'Region › City × Product' }).click()
    await expect(section.locator('.section-readout')).toContainText('rows: [Region › City] · cols: [Product]')

    // Verify derived Net Margin (col 1) differs from Revenue (col 0) before & after Configuration Apply
    const initialCol0 = (await pivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').nth(0).textContent())?.trim()
    const initialCol1 = (await pivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').nth(1).textContent())?.trim()
    expect(initialCol0).not.toEqual(initialCol1)

    // Open Configuration drawer
    await pivot.locator('[data-slot="title"] button').first().click()
    const cfgDrawer = pivot.locator('[data-slot="pivot-configuration-drawer"]')
    await expect(cfgDrawer).toBeVisible()
    // No draft status while nothing changed
    await expect(cfgDrawer.locator('[data-slot="draft-status"]')).toHaveCount(0)

    // Icon data-type filter strip sits on a single row and filters fields cleanly
    const typeFilters = cfgDrawer.locator('[data-slot="data-type-filters"]')
    await expect(typeFilters).toBeVisible()
    const filterRowHeights = await typeFilters.evaluate(el => {
      const tops = [...el.querySelectorAll('button')].map(btn => Math.round(btn.getBoundingClientRect().top))

      return Math.max(...tops) - Math.min(...tops)
    })
    expect(filterRowHeights).toBeLessThanOrEqual(2)

    await typeFilters.locator('button[data-type="currency"]').click()
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(1)
    await typeFilters.locator('button[data-type="text"]').click()
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(5)
    await typeFilters.locator('button[data-type="all"]').click()

    // Search filters field list and highlights matches
    const fieldSearch = cfgDrawer.locator('[data-slot="fields-search"]')
    await fieldSearch.fill('Rev')
    await expect(cfgDrawer.locator('[data-role="all"] .pivot-configuration__row')).toHaveCount(1)
    await expect(cfgDrawer.locator('[data-role="all"] mark')).toHaveText('Rev')
    await fieldSearch.fill('')

    // Remove Units measure -> the draft counts one change
    await cfgDrawer.locator('button[aria-label="Remove measure Units"]').click()
    await expect(cfgDrawer.locator('button[aria-label="Remove measure Units"]')).toHaveCount(0)
    await expect(cfgDrawer.locator('[data-slot="draft-status"]')).toContainText('1 unsaved')

    // Change Revenue aggregator via inline segmented control (no nested popover)
    await cfgDrawer.locator('[data-slot="measure-summary-trigger"]').first().click()
    const aggOptions = cfgDrawer.locator('[data-slot="measure-summary-options"]')
    await expect(aggOptions).toBeVisible()
    await aggOptions.getByRole('radio', { name: 'Average' }).click()
    await expect(aggOptions).toBeHidden()
    await expect(cfgDrawer.locator('[data-slot="measure-summary-trigger"]').first()).toContainText('Average')

    // Toggle values on rows and Apply
    await cfgDrawer.getByText('Show values on rows', { exact: true }).click()
    await cfgDrawer.locator('[data-slot="configuration-footer"] button').filter({ hasText: /Apply/ }).click()
    await expect(cfgDrawer).toBeHidden()
    await expect(section.locator('.section-readout')).toContainText('measures: 2')

    // Re-open and verify Escape closes the drawer cleanly
    await pivot.locator('[data-slot="title"] button').first().click()
    await expect(cfgDrawer).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(cfgDrawer).toBeHidden()

    // Regression: dragging row resize splitter when vertical virtual scroller is taller than viewport keeps guide inside pivot
    const rowHeaderCell = pivot.locator('.pivot-row-header-cell').first()
    const widthBefore = (await rowHeaderCell.boundingBox()).width
    const pivotBox = await pivot.boundingBox()
    const splitterBox = await pivot.locator('.pivot-row-header .splitter').first().boundingBox()

    await page.mouse.move(splitterBox.x + splitterBox.width / 2, splitterBox.y + splitterBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(splitterBox.x + splitterBox.width / 2 + 40, splitterBox.y + splitterBox.height / 2, { steps: 4 })

    const activeGuideBox = await page.locator('.splitter--active').boundingBox()
    expect(activeGuideBox).not.toBeNull()
    expect(activeGuideBox.y + activeGuideBox.height).toBeLessThanOrEqual(pivotBox.y + pivotBox.height + 2)

    await page.mouse.up()
    await expect.poll(async () => Math.round((await rowHeaderCell.boundingBox()).width)).toBeGreaterThan(Math.round(widthBefore) + 25)

    collector.assertClean()
  })

  test('configuration drawer previews draft changes live, Cancel and Escape revert, Apply commits', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#configuration')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')
    const readout = section.locator('.section-readout')
    const drawer = pivot.locator('[data-slot="pivot-configuration-drawer"]')
    const firstRow = pivot.locator('.pivot-value-item').first()
    const unitsCell = firstRow.locator('.pivot-value-item-cell').nth(2)

    await expect(readout).toContainText('measures: 3')

    // Collapse a group so we can verify the collapsed state survives a reverted preview
    const expandedRowCount = await pivot.locator('.pivot-row-item').count()
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(expandedRowCount - 2)
    const collapsedRowCount = expandedRowCount - 2
    const initialRow = await firstRow.textContent()
    const initialUnits = (await unitsCell.textContent())?.trim()

    async function openAndRemoveUnits() {
      await pivot.locator('[data-slot="title"] button').first().click()
      await expect(drawer).toBeVisible()
      await drawer.locator('button[aria-label="Remove measure Units"]').click()
      // The pivot content follows the draft, the bound model does not
      await expect(unitsCell).not.toHaveText(initialUnits)
      await expect(readout).toContainText('measures: 3')
    }

    await openAndRemoveUnits()
    await drawer.locator('[data-slot="configuration-footer"] button').filter({ hasText: 'Cancel' }).click()
    await expect(drawer).toBeHidden()
    await expect(firstRow).toHaveText(initialRow)
    await expect(pivot.locator('.pivot-row-item')).toHaveCount(collapsedRowCount)

    await openAndRemoveUnits()
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(firstRow).toHaveText(initialRow)

    await openAndRemoveUnits()
    await drawer.locator('[data-slot="configuration-footer"] button').filter({ hasText: /Apply/ }).click()
    await expect(drawer).toBeHidden()
    await expect(readout).toContainText('measures: 2')
    await expect(unitsCell).not.toHaveText(initialUnits)

    collector.assertClean()
  })

  test('Cancel after previewing a new row field keeps the collapsed groups', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#configuration')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')
    const drawer = pivot.locator('[data-slot="pivot-configuration-drawer"]')
    const rowItems = pivot.locator('.pivot-row-item')
    const rowHeaderCells = pivot.locator('.pivot-row-header-cell')

    await expect(rowHeaderCells).toHaveCount(2)
    const expandedRowCount = await rowItems.count()
    await pivot.locator('.pivot-row-item button').first().click()
    await expect(rowItems).toHaveCount(expandedRowCount - 2)

    // A third row field previews a new hierarchy, which starts from its initial collapse
    await pivot.locator('[data-slot="title"] button').first().click()
    await expect(drawer).toBeVisible()
    const channelField = drawer.locator('[data-role="all"] .pivot-configuration__row').filter({ hasText: 'Channel' })
    await channelField.focus()
    await channelField.press('r')
    await expect(rowHeaderCells).toHaveCount(3)

    await drawer.locator('[data-slot="configuration-footer"] button').filter({ hasText: 'Cancel' }).click()
    await expect(drawer).toBeHidden()
    await expect(rowHeaderCells).toHaveCount(2)
    await expect(rowItems).toHaveCount(expandedRowCount - 2)

    collector.assertClean()
  })

  test('filters, sorting, formatting, empty state and immediate-Escape filter clear regression', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    const section = page.locator('#filters-sorting')
    await section.scrollIntoViewIfNeeded()
    const pivot = section.locator('[data-slot="pivot"]')

    await expect(section.locator('.section-readout')).toContainText('region: in ["EMEA","AMER"]')

    // Switch filter presets
    await section.getByRole('button', { name: 'Year = 2025' }).click()
    await expect(section.locator('.section-readout')).toContainText('year: eq 2025')

    await section.getByRole('button', { name: 'All deals' }).click()
    await expect(section.locator('.section-readout')).toContainText('active filters: none')

    // Toggle numeric Tier grouping
    await section.getByText('Group by numeric Tier', { exact: true }).click()
    await expect(pivot.locator('.pivot-row-header')).toContainText('Tier (numeric order)')
    await section.getByText('Group by numeric Tier', { exact: true }).click()

    // Filter Product column to impossible value -> Pivot empty state appears
    const productFilterBtn = pivot.locator('.pivot-top button').filter({ hasText: 'Product' }).first()
    await productFilterBtn.click()
    const menu = page.locator('.floating-element.menu').last()
    await expect(menu).toBeVisible()
    const filterInput = menu.locator('input').first()
    await filterInput.fill('NONEXISTENT_PRODUCT')
    await expect(pivot.locator('[data-slot="empty"]')).toBeVisible()
    await expect(productFilterBtn).toHaveAttribute('data-filtered', 'true')

    // Regression: clearing input and immediately pressing Escape flushes pending edit and clears data-filtered
    await filterInput.fill('')
    await page.keyboard.press('Escape')
    await expect(pivot.locator('[data-slot="empty"]')).toBeHidden()
    await expect(pivot.locator('.pivot-row-item').first()).toBeVisible()
    await expect(productFilterBtn).not.toHaveAttribute('data-filtered', 'true')

    collector.assertClean()
  })

  test('dates/timezone, column collapse, click inspection, horizontal/vertical scroll sync and dark/light mode', async ({ page }) => {
    const collector = attachErrorCollector(page)
    await page.setViewportSize({ width: 1100, height: 900 })
    await gotoHydrated(page, '/components/pivot')

    // Dates & Timezone section
    const datesSec = page.locator('#dates-timezone')
    await datesSec.scrollIntoViewIfNeeded()
    await datesSec.getByRole('button', { name: 'Year-Month (YYYY-MM)' }).click()
    await expect(datesSec.locator('.pivot-row-item').first()).toContainText('2025')
    await datesSec.getByRole('button', { name: 'UTC Instants (ISO datetime)' }).click()
    await expect(datesSec.locator('.pivot-row-item').first()).toContainText('2025')

    // Export & Click inspection section + column group collapse
    const expSec = page.locator('#export-and-events')
    await expSec.scrollIntoViewIfNeeded()
    const expPivot = expSec.locator('[data-slot="pivot"]')

    const valueCellsBefore = await expPivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell').count()
    await expPivot.locator('.pivot-value-header button').first().click()
    await expect(expPivot.locator('.pivot-value-item').first().locator('.pivot-value-item-cell')).toHaveCount(valueCellsBefore - 1)

    await expPivot.locator('.pivot-value-item-cell').first().click()
    await expect(expSec.locator('.inspector-dl')).toContainText('@click:cell')
    await expPivot.locator('.pivot-row-item').first().click()
    await expect(expSec.locator('.inspector-dl')).toContainText('@click:row')

    await expSec.getByRole('button', { name: 'Inspect current view export' }).click()
    await expect(expSec.locator('.snapshot-pre')).toBeVisible()
    await expect(expSec.locator('.snapshot-pre')).toContainText('collapsedColumnGroups')

    // Horizontal & vertical scroll sync on #configuration at 1100px (both axes scrollable when valuesOnRows is on)
    const cfgSec = page.locator('#configuration')
    await cfgSec.scrollIntoViewIfNeeded()
    await cfgSec.getByText('Values on rows', { exact: true }).click()
    const cfgPivot = cfgSec.locator('[data-slot="pivot"]')

    await cfgPivot.evaluate(el => {
      const vals = el.querySelector('.pivot-content__values')
      if (vals) {
        vals.scrollTop = 120
        vals.scrollLeft = 160
      }
    })

    await expect.poll(() => cfgPivot.evaluate(el => {
      const vals = el.querySelector('.pivot-content__values')
      const rows = el.querySelector('.pivot-content__rows')
      const valHeader = el.querySelector('.pivot-value-header')

      return {
        vSynced: Math.abs((vals?.scrollTop ?? 0) - (rows?.scrollTop ?? 0)) <= 2 && (rows?.scrollTop ?? 0) >= 100,
        hSynced: Math.abs((vals?.scrollLeft ?? 0) - (valHeader?.scrollLeft ?? 0)) <= 2 && (valHeader?.scrollLeft ?? 0) >= 140,
      }
    })).toEqual({ vSynced: true, hSynced: true })

    // Dark & light theme toggle without errors
    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!initialDark)
    await page.getByTestId('theme-toggle').click()
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(initialDark)

    collector.assertClean()
  })
})

test.describe('pivot touch configuration', () => {
  test.use({ hasTouch: true, viewport: { width: 844, height: 430 } })

  test('dragging a row reorders it without panning the drawer or page', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch swipes use the Chromium DevTools protocol')
    await gotoHydrated(page, '/components/pivot')
    const pivot = page.locator('#configuration [data-slot="pivot"]')
    await pivot.locator('[data-slot="title"] button').first().tap()

    const roles = pivot.locator('.pivot-configuration__roles')
    const rows = roles.locator('.pivot-configuration__item[data-role="row"]')
    await expect(rows).toHaveText(['Region', 'City'])
    await expect(rows.first()).toBeInViewport({ ratio: 1 })
    const scrollPosition = () => roles.evaluate(el => [el.scrollTop, window.scrollY])
    const before = await scrollPosition()
    const source = await rows.last().boundingBox()
    const target = await rows.first().boundingBox()
    const session = await page.context().newCDPSession(page)
    const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: source.x + 12, y }],
    })

    await touch('touchStart', source.y + source.height / 2)
    await touch('touchMove', source.y - 4)
    await touch('touchMove', target.y + 5)
    await expect(roles.locator('.pivot-configuration__drop-line')).toBeVisible()
    await touch('touchEnd')
    await expect(rows).toHaveText(['City', 'Region'])
    expect(await scrollPosition()).toEqual(before)
  })
})
