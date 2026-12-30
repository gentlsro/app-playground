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

async function clickNeutralStage(page) {
  const stage = page.getByTestId('playground-stage')
  const box = await stage.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.click(box.x + 12, box.y + 12)
}

test.describe('Gentl UI Overlay & Notification Components', () => {
  // =========================================================================
  // 1. Dialog
  // =========================================================================
  test.describe('Dialog', () => {
    test('Details stays open after bubbling and exit, while heading clicks do nothing', async ({ page }) => {
      await gotoHydrated(page, '/components/dialog')
      const heading = page.getByRole('heading', { name: 'Design team' })
      const profile = page.getByRole('dialog', { name: 'Member profile' })
      await heading.click()
      await expect(page.locator('dialog')).toHaveCount(0)
      const details = page.getByRole('button', { name: 'Details', exact: true })
      await details.click()
      await expect(profile).toContainText('Alex Morgan')
      // A second toggle used to leave a visible but closing panel for 250 ms.
      await page.waitForTimeout(400)
      await expect(profile).toBeVisible()
      await profile.getByRole('button', { name: 'Close profile' }).click()
      await expect(page.locator('dialog')).toHaveCount(0)
      await heading.click()
      await expect(page.locator('dialog')).toHaveCount(0)
    })

    test('slot trigger reports the native dialog and regains keyboard focus', async ({ page }) => {
      await gotoHydrated(page, '/components/dialog')
      const trigger = page.getByTestId('open-dialog-btn')
      await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await trigger.press('Enter')
      const dialog = page.locator('dialog[open]')
      await expect(dialog).toBeVisible()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await expect(trigger).toHaveAttribute('aria-controls', await dialog.getAttribute('id'))
      await expect(dialog).toHaveAccessibleName(/.+/)
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(trigger).not.toHaveAttribute('aria-controls')
    })

    test('DialogHost cleans up programmatic dialogs after slot hide and Escape', async ({ page }) => {
      await gotoHydrated(page, '/components/dialog')
      const open = page.getByRole('button', { name: 'Team info' })
      const dialog = page.getByRole('dialog', { name: 'Team info' })
      await open.press('Enter')
      await expect(dialog).toContainText('1 member')
      await dialog.getByRole('button', { name: 'Done' }).click()
      await expect(page.locator('dialog')).toHaveCount(0)
      await expect(open).toBeFocused()
      await open.press('Enter')
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)
    })

    test('opens and closes via trigger, close button, Escape, and backdrop; respects persistent bounce and noOverlay/noClose', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/dialog')
        const trigger = page.getByTestId('open-dialog-btn')
        const dialog = page.getByTestId('demo-dialog')

        // Open & close via header close button
        await trigger.click()
        await expect(dialog).toBeVisible()
        await dialog.locator('[data-slot="close"]').click()
        await expect(dialog).toBeHidden()

        // Open & close via Escape
        await trigger.click()
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()

        // Open & close via backdrop click
        await trigger.click()
        await expect(dialog).toBeVisible()
        await waitForStableBox(dialog)
        await page.mouse.click(20, 20)
        await expect(dialog).toBeHidden()

        // Persistent mode: backdrop click bounces dialog and keeps it open
        await page.getByTestId('preset-persistent').click()
        await trigger.click()
        await expect(dialog).toBeVisible()
        await waitForStableBox(dialog)

        await dialog.evaluate(el => {
          window.__dialogBounceSeen = false
          const obs = new MutationObserver(() => {
            if (el.hasAttribute('data-bounce')) {
              window.__dialogBounceSeen = true
              obs.disconnect()
            }
          })
          obs.observe(el, { attributes: true, attributeFilter: ['data-bounce'] })
        })

        await page.mouse.click(20, 20)
        await expect.poll(() => page.evaluate(() => Boolean(window.__dialogBounceSeen))).toBe(true)
        await expect(dialog).toBeVisible()

        // Close button still closes persistent dialog
        await dialog.locator('[data-slot="close"]').click()
        await expect(dialog).toBeHidden()

        // noOverlay & noClose props
        await gotoHydrated(page, '/components/dialog?noOverlay=true&noClose=true&isolated=true')
        await trigger.click()
        await expect(dialog).toBeVisible()
        await expect(page.locator('[data-slot="overlay"]')).toHaveCount(0)
        await expect(dialog.locator('[data-slot="close"]')).toHaveCount(0)
        await dialog.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(dialog).toBeHidden()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('supports position presets across desktop and mobile viewports', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await page.setViewportSize({ width: 390, height: 844 })
        for (const position of ['center', 'right', 'bottom']) {
          await gotoHydrated(page, `/components/dialog?position=${position}&isolated=true`)
          await page.getByTestId('open-dialog-btn').click()
          const dialog = page.getByTestId('demo-dialog')
          await assertFitsViewport(dialog, `Dialog (${position}) on 390px mobile`)
          await page.keyboard.press('Escape')
          await expect(dialog).toBeHidden()
        }

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('handles nested dialog + menu stacking with proper top-layer hit-testing and ESC order', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/dialog')
        await page.getByRole('button', { name: 'Open member dialog' }).click()
        const primaryDialog = page.locator('[data-slot="dialog"]', { hasText: 'Edit workspace member' })
        await expect(primaryDialog).toBeVisible()
        await waitForStableBox(primaryDialog)

        // Open nested Menu inside Dialog 1
        await primaryDialog.getByRole('button', { name: 'Quick actions' }).click()
        const nestedMenu = page.locator('[data-slot="menu"]', { hasText: 'Member actions' })
        await expect(nestedMenu).toBeVisible()
        await waitForStableBox(nestedMenu)

        // Nested menu renders inside top-layer dialog and is hit-testable
        const hitInfo = await nestedMenu.evaluate(el => {
          const rect = el.getBoundingClientRect()
          const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)

          return {
            insideDialog: Boolean(el.closest('dialog')),
            hit: Boolean(top && (el === top || el.contains(top))),
          }
        })
        expect(hitInfo).toEqual({ insideDialog: true, hit: true })

        // First ESC dismisses only the nested menu, keeping Dialog 1 open
        await page.keyboard.press('Escape')
        await expect(nestedMenu).toBeHidden()
        await expect(primaryDialog).toBeVisible()

        // Re-open menu and select an action
        await primaryDialog.getByRole('button', { name: 'Quick actions' }).click()
        await expect(nestedMenu).toBeVisible()
        await nestedMenu.getByRole('button', { name: 'Reset MFA' }).click()
        await expect(nestedMenu).toBeHidden()
        await expect(page.locator('#stacking .section-readout')).toContainText('Menu: Reset MFA')

        // Open persistent Dialog 2 on top of Dialog 1
        await primaryDialog.getByRole('button', { name: 'Transfer ownership…' }).click()
        const nestedDialog = page.locator('[data-slot="dialog"]', { hasText: 'Confirm ownership transfer' })
        await expect(nestedDialog).toBeVisible()
        await waitForStableBox(nestedDialog)

        // Backdrop click bounces persistent Dialog 2 and keeps both open
        await page.mouse.click(20, 20)
        await expect(nestedDialog).toBeVisible()
        await expect(primaryDialog).toBeVisible()

        // ESC closes Dialog 2 only, keeping Dialog 1 open
        await page.keyboard.press('Escape')
        await expect(nestedDialog).toBeHidden()
        await expect(primaryDialog).toBeVisible()

        // Re-open Dialog 2 and confirm transfer closes both dialogs
        await primaryDialog.getByRole('button', { name: 'Transfer ownership…' }).click()
        await expect(nestedDialog).toBeVisible()
        await nestedDialog.getByRole('button', { name: 'Confirm transfer' }).click()
        await expect(nestedDialog).toBeHidden()
        await expect(primaryDialog).toBeHidden()
        await expect(page.locator('#stacking .section-readout')).toContainText('Confirmed ownership transfer')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('keeps header and footer pinned in constrained scrollable form dialog with nested Selector', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/dialog')
        await page.getByRole('button', { name: 'Open release form' }).click()
        const dialog = page.locator('[data-slot="dialog"]', { hasText: 'Release deployment checklist' })
        await expect(dialog).toBeVisible()
        await waitForStableBox(dialog)

        const layout = await dialog.evaluate(el => {
          const dlgRect = el.getBoundingClientRect()
          const headerRect = el.querySelector('[data-slot="header"]').getBoundingClientRect()
          const body = el.querySelector('.scroll-form-body')
          const footerRect = el.querySelector('.scroll-form-footer').getBoundingClientRect()

          return {
            headerInside: headerRect.top >= dlgRect.top - 2,
            footerInside: footerRect.bottom <= dlgRect.bottom + 2,
            bodyScrollable: body.scrollHeight > body.clientHeight,
          }
        })
        expect(layout).toEqual({ headerInside: true, footerInside: true, bodyScrollable: true })

        // Embedded Selector works without dismissing dialog
        await dialog.getByText('EU Central (Frankfurt)').click()
        const selectorMenu = page.locator('[data-cy="drop-down-list"]:visible, .selector-menu:visible').first()
        await expect(selectorMenu).toBeVisible()
        await selectorMenu.getByText('US East (Virginia)').click()
        await expect(selectorMenu).toBeHidden()
        await expect(dialog).toBeVisible()

        await dialog.getByRole('button', { name: 'Publish release' }).click()
        await expect(dialog).toBeHidden()
        await expect(page.locator('#form-and-scroll .section-readout')).toContainText('US East (Virginia)')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('Tab in a List moves the focus in a dialog and closes only a menu or a Selector inside it', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/dialog')
        await page.getByRole('button', { name: 'Choose regions' }).click()
        const dialog = page.locator('dialog[open]', { hasText: 'Deployment regions' })
        await expect(dialog).toBeVisible()
        const search = dialog.locator('input').first()

        for (const key of ['Tab', 'Shift+Tab']) {
          await search.click()
          await expect(search).toBeFocused()
          await page.keyboard.press(key)
          await expect(search).not.toBeFocused()
          expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true)
          await expect(dialog).toBeVisible()

          // A menu with a List
          await dialog.getByRole('button', { name: 'Fallback regions' }).click()
          const menu = page.locator('[data-slot="menu"]')
          await expect(menu).toBeVisible()
          await menu.locator('input').click()
          await page.keyboard.press(key)
          await expect(menu).toBeHidden()
          await expect(dialog).toBeVisible()

          // A Selector
          await dialog.getByText('EU Central (Frankfurt)').last().click()
          const options = page.getByRole('listbox').filter({ hasText: 'US East (Virginia)' }).last()
          await expect(page.locator('[data-cy="drop-down-list"]:visible, .selector-menu:visible').first()).toBeVisible()
          await expect(options).toBeVisible()
          await page.keyboard.press(key)
          await expect(page.locator('[data-cy="drop-down-list"]:visible, .selector-menu:visible')).toHaveCount(0)
          await expect(dialog).toBeVisible()
        }

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 2. Drawer
  // =========================================================================
  test.describe('Drawer', () => {
    test('toggles cleanly without reopen glitch, closes on outside click, and supports drag edge resize on both sides', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/drawer')
        const trigger = page.getByTestId('demo-drawer-trigger')
        const drawer = page.getByTestId('demo-drawer')

        // Open and toggle close via trigger button (ignoreClickOutside prevents reopen glitch)
        await trigger.click()
        await expect(drawer).toBeVisible()
        await waitForStableBox(drawer)
        await trigger.click()
        await expect(drawer).toBeHidden()

        // Open and close via outside click on neutral stage
        await trigger.click()
        await expect(drawer).toBeVisible()
        await waitForStableBox(drawer)
        await clickNeutralStage(page)
        await expect(drawer).toBeHidden()

        // Drag resize right-side drawer widens it without closing
        await trigger.click()
        await expect(drawer).toBeVisible()
        await waitForStableBox(drawer)
        const rightResizer = drawer.locator('.drawer-resizer')
        const rightBox = await rightResizer.boundingBox()
        expect(rightBox).not.toBeNull()
        await page.mouse.move(rightBox.x + rightBox.width / 2, rightBox.y + rightBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(rightBox.x - 80, rightBox.y + rightBox.height / 2, { steps: 8 })
        await page.mouse.up()
        await expect(drawer).toBeVisible()
        await expect(page.getByTestId('model-value')).not.toContainText('width: 360px')

        // Left-side drawer drag resize
        await gotoHydrated(page, '/components/drawer?side=left&width=320&isolated=true')
        await trigger.click()
        await expect(drawer).toBeVisible()
        await waitForStableBox(drawer)
        const leftBox = await drawer.locator('.drawer-resizer').boundingBox()
        expect(leftBox).not.toBeNull()
        await page.mouse.move(leftBox.x + leftBox.width / 2, leftBox.y + leftBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(leftBox.x + 80, leftBox.y + leftBox.height / 2, { steps: 8 })
        await page.mouse.up()
        await expect(drawer).toBeVisible()
        await expect(page.getByTestId('model-value')).not.toContainText('width: 320px')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('supports relative, absolute-left (ESC), and full-height modes including mobile viewport clamping', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        const trigger = page.getByTestId('demo-drawer-trigger')
        const drawer = page.getByTestId('demo-drawer')

        // Relative inline mode
        await gotoHydrated(page, '/components/drawer?preset=relative&isolated=true')
        await trigger.click()
        await expect(drawer).toBeVisible()
        await expect(drawer).toHaveCSS('position', 'relative')
        await drawer.locator('.drawer-title button').click()
        await expect(drawer).toBeHidden()

        // Absolute left mode closes on Escape
        await gotoHydrated(page, '/components/drawer?preset=absolute-left&isolated=true')
        await trigger.click()
        await expect(drawer).toBeVisible()
        await expect(drawer).toHaveCSS('position', 'absolute')
        await page.keyboard.press('Escape')
        await expect(drawer).toBeHidden()

        // Full-height mode on 390px mobile clamps width without horizontal overflow
        await page.setViewportSize({ width: 390, height: 844 })
        await gotoHydrated(page, '/components/drawer?preset=full-height&isolated=true')
        await trigger.click()
        await expect(drawer).toBeVisible()
        await waitForStableBox(drawer)
        const mobileMetrics = await drawer.evaluate(el => ({
          drawerW: Math.round(el.getBoundingClientRect().width),
          vw: window.innerWidth,
          scrollW: document.documentElement.scrollWidth,
        }))
        expect(mobileMetrics.drawerW).toBeLessThanOrEqual(mobileMetrics.vw + 1)
        expect(mobileMetrics.scrollW).toBeLessThanOrEqual(mobileMetrics.vw + 2)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('keeps workspace drawer open while interacting with nested Menu and Selector', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/drawer')
        await page.getByTestId('workspace-drawer-trigger').click()
        const wsDrawer = page.locator('aside.drawer', { hasText: 'Task inspector' })
        await expect(wsDrawer).toBeVisible()
        await waitForStableBox(wsDrawer)

        // Nested Menu inside drawer
        await wsDrawer.getByRole('button', { name: 'More' }).click()
        const taskMenu = page.locator('[data-slot="menu"]', { hasText: 'Task actions' })
        await expect(taskMenu).toBeVisible()
        await taskMenu.getByRole('button', { name: 'Duplicate task' }).click()
        await expect(taskMenu).toBeHidden()
        await expect(wsDrawer).toBeVisible()

        // Nested Selector inside drawer
        await wsDrawer.getByText('Clara Novak').click()
        const selMenu = page.locator('[data-cy="drop-down-list"]:visible, .selector-menu:visible').first()
        await expect(selMenu).toBeVisible()
        await selMenu.getByText('Mina Park').click()
        await expect(selMenu).toBeHidden()
        await expect(wsDrawer).toBeVisible()

        // Save updates summary and closes drawer
        await wsDrawer.getByRole('button', { name: 'Save task' }).click()
        await expect(wsDrawer).toBeHidden()
        await expect(page.locator('#nested-workspace')).toContainText('Mina Park')
        await expect(page.locator('#nested-workspace')).toContainText('Duplicate task')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 3. Menu
  // =========================================================================
  test.describe('Menu', () => {
    test('handles click trigger, contextmenu trigger, persistent mode (outside click vs slot hide), and cover/matchWidth', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu')
        const trigger = page.getByTestId('demo-menu-trigger')
        const menu = page.getByTestId('demo-menu')

        // Default click trigger + item select
        await trigger.click()
        await expect(menu).toBeVisible()
        await menu.getByRole('button', { name: 'Edit item' }).click()
        await expect(menu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('selected: Edit item')

        // Contextmenu right-click trigger
        await page.getByTestId('preset-context').click()
        await trigger.click({ button: 'right' })
        await expect(menu).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()

        // Persistent mode: outside click keeps open, slot hide() closes cleanly
        await page.getByTestId('preset-persistent').click()
        await trigger.click()
        await expect(menu).toBeVisible()
        await waitForStableBox(menu)
        await clickNeutralStage(page)
        await expect(menu).toBeVisible()
        await menu.getByRole('button', { name: 'Duplicate' }).click()
        await expect(menu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('selected: Duplicate')

        // Cover + matchWidth matches trigger width
        await page.getByTestId('preset-cover').click()
        await trigger.click()
        await expect(menu).toBeVisible()
        await waitForStableBox(menu)
        const menuBox = await menu.boundingBox()
        const triggerBox = await trigger.boundingBox()
        expect(Math.abs(menuBox.width - triggerBox.width)).toBeLessThanOrEqual(2)
        await page.keyboard.press('Escape')
        await expect(menu).toBeHidden()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('supports movable & resizable virtual window, context zone, nested submenu, and interactive filter popover', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu')

        // Virtual window: move by header and resize by handle
        await page.getByRole('button', { name: 'Open virtual window' }).click()
        const vMenu = page.locator('[data-slot="menu"]', { hasText: 'Floating inspector' })
        await expect(vMenu).toBeVisible()
        await waitForStableBox(vMenu)

        const initialBox = await vMenu.boundingBox()
        const headerBox = await vMenu.locator('[data-slot="header"]').boundingBox()
        await page.mouse.move(headerBox.x + headerBox.width / 2, headerBox.y + headerBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(headerBox.x + headerBox.width / 2 + 80, headerBox.y + headerBox.height / 2 + 40, { steps: 6 })
        await page.mouse.up()
        const movedBox = await vMenu.boundingBox()
        expect(Math.abs(movedBox.x - initialBox.x)).toBeGreaterThan(30)

        const handle = vMenu.locator('.resize-handles__bottom-right, .resize-handles__top-right').first()
        const handleBox = await handle.boundingBox()
        expect(handleBox).not.toBeNull()
        await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(handleBox.x + 50, handleBox.y + 30, { steps: 6 })
        await page.mouse.up()
        const resizedBox = await vMenu.boundingBox()
        expect(
          Math.abs(resizedBox.width - movedBox.width) > 10 || Math.abs(resizedBox.height - movedBox.height) > 10,
        ).toBe(true)

        await vMenu.getByRole('button', { name: 'Dismiss' }).click()
        await expect(vMenu).toBeHidden()

        // Context zone right-click
        await page.locator('.context-zone').click({ button: 'right' })
        const ctxMenu = page.locator('[data-slot="menu"]', { hasText: 'Canvas actions' })
        await expect(ctxMenu).toBeVisible()
        await ctxMenu.getByRole('button', { name: 'Rename file' }).click()
        await expect(ctxMenu).toBeHidden()
        await expect(page.locator('.context-zone')).toContainText('Rename file')

        // Nested submenu (right-start)
        await page.getByRole('button', { name: 'Open menu with submenu' }).click()
        const parentMenu = page.locator('[data-slot="menu"]', { hasText: 'Document options' })
        await expect(parentMenu).toBeVisible()
        await parentMenu.getByRole('button', { name: 'Move to folder →' }).click()
        const subMenu = page.locator('[data-slot="menu"]', { hasText: 'Select folder' })
        await expect(subMenu).toBeVisible()
        await expect(parentMenu).toBeVisible()
        await subMenu.getByRole('button', { name: 'Q4 Roadmap' }).click()
        await expect(subMenu).toBeHidden()
        await expect(parentMenu).toBeHidden()
        await expect(page.locator('#context-and-nested')).toContainText('Moved to Q4 Roadmap')

        // Interactive filter popover with input + Selector + Apply + Reset
        await page.getByRole('button', { name: 'Filters' }).click()
        const filterMenu = page.locator('[data-slot="menu"]', { hasText: 'Filter issues' })
        await expect(filterMenu).toBeVisible()
        await filterMenu.locator('input').first().fill('latency')
        await filterMenu.getByText('All statuses').click()
        const statusDrop = page.locator('[data-cy="drop-down-list"]:visible, .selector-menu:visible').first()
        await expect(statusDrop).toBeVisible()
        await statusDrop.getByText('In review').click()
        await expect(statusDrop).toBeHidden()
        await expect(filterMenu).toBeVisible()
        await filterMenu.getByRole('button', { name: 'Apply filters' }).click()
        await expect(filterMenu).toBeHidden()
        await expect(page.locator('#filter-popover')).toContainText('query: "latency"')
        await expect(page.locator('#filter-popover')).toContainText('status: review')

        await page.getByRole('button', { name: 'Filters' }).click()
        await expect(filterMenu).toBeVisible()
        await filterMenu.getByRole('button', { name: 'Reset' }).click()
        await expect(filterMenu).toBeHidden()
        await expect(page.locator('#filter-popover')).toContainText('No active filters')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 4. MenuProxy
  // =========================================================================
  test.describe('MenuProxy', () => {
    test('switches cleanly between Menu and Dialog without leaking props onto DOM, and supports persistent & contextmenu Dialog mode', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu-proxy')
        const trigger = page.getByTestId('demo-menu-proxy-trigger')

        // Desktop: renders as floating Menu without leaking Dialog-only attrs
        await trigger.click()
        const desktopMenu = page.locator('[data-slot="menu"]', { hasText: 'Responsive actions' })
        await expect(desktopMenu).toBeVisible()
        const menuAttrNames = await desktopMenu.evaluate(el => Array.from(el.attributes).map(a => a.name))
        expect(menuAttrNames).not.toContain('breakpoint')
        expect(menuAttrNames).not.toContain('position')
        await desktopMenu.getByRole('button', { name: 'Share link' }).click()
        await expect(desktopMenu).toBeHidden()

        // breakpoint="inf": renders as Dialog without leaking Menu-only attrs
        await page.getByTestId('preset-force-dialog').click()
        await trigger.click()
        const forcedDialog = page.locator('[data-slot="dialog"]', { hasText: 'Mobile sheet preview' })
        await expect(forcedDialog).toBeVisible()
        const dialogAttrNames = await forcedDialog.evaluate(el => Array.from(el.attributes).map(a => a.name))
        for (const leaked of ['breakpoint', 'placement', 'noarrow', 'fit', 'matchheight', 'offset', 'reference-target']) {
          expect(dialogAttrNames).not.toContain(leaked)
        }
        await page.keyboard.press('Escape')
        await expect(forcedDialog).toBeHidden()

        // Persistent Dialog mode: backdrop click keeps open, slot hide() closes
        await page.getByTestId('preset-persistent-dialog').click()
        await trigger.click()
        const persistentDialog = page.locator('[data-slot="dialog"]', { hasText: 'Confirm choice' })
        await expect(persistentDialog).toBeVisible()
        await waitForStableBox(persistentDialog)
        await page.mouse.click(20, 20)
        await expect(persistentDialog).toBeVisible()
        await persistentDialog.getByRole('button', { name: 'Rename item' }).click()
        await expect(persistentDialog).toBeHidden()

        // Contextmenu trigger in Dialog mode prevents native default and opens Dialog
        await gotoHydrated(page, '/components/menu-proxy?breakpoint=inf&trigger=contextmenu&isolated=true')
        const defaultPrevented = await trigger.evaluate(el => {
          const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
          el.dispatchEvent(ev)

          return ev.defaultPrevented
        })
        expect(defaultPrevented).toBe(true)
        await expect(page.locator('[data-slot="dialog"]', { hasText: 'Responsive actions' })).toBeVisible()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('renders rich searchable picker panel and exposes accurate isCompact across desktop and mobile', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu-proxy')

        // Desktop: popover mode (isCompact = false)
        await page.getByRole('button', { name: 'Filter teams' }).click()
        const pickerMenu = page.locator('[data-slot="menu"]', { hasText: 'Filter workspace teams' })
        await expect(pickerMenu).toBeVisible()
        await expect(pickerMenu.locator('.picker-mode-pill')).toContainText('Menu (popover)')
        await pickerMenu.locator('input').fill('Mobile')
        await expect(pickerMenu.locator('.picker-item')).toHaveCount(1)
        await pickerMenu.locator('.picker-item', { hasText: 'Mobile Apps' }).click()
        await pickerMenu.getByRole('button', { name: 'Apply' }).click()
        await expect(pickerMenu).toBeHidden()
        await expect(page.locator('#rich-picker-content')).toContainText('Mobile Apps')

        // Mobile viewport: switches automatically to Dialog (isCompact = true)
        await page.setViewportSize({ width: 390, height: 844 })
        await page.getByRole('button', { name: 'Filter teams' }).click()
        const pickerDialog = page.locator('[data-slot="dialog"]', { hasText: 'Filter workspace teams' })
        await expect(pickerDialog).toBeVisible()
        await expect(pickerDialog.locator('.picker-mode-pill')).toContainText('Dialog (compact)')
        await pickerDialog.getByRole('button', { name: 'Reset' }).click()
        await expect(pickerDialog).toBeHidden()
        await expect(page.locator('#rich-picker-content')).toContainText('None · all statuses')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 5. MenuConfirmation
  // =========================================================================
  test.describe('MenuConfirmation', () => {
    test('supports confirm vs cancel, autofocus, with-feedback, persistent confirm/hide, and custom noConfirmBtn slot', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu-confirmation')
        const trigger = page.getByTestId('demo-menu-confirmation-trigger')

        // Cancel via outside click without incrementing ok count
        await trigger.click()
        const basicMenu = page.locator('[data-slot="menu"]', { hasText: 'Confirm deletion' })
        await expect(basicMenu).toBeVisible()
        await expect(basicMenu.locator('[data-slot="confirm-btn"]')).toBeFocused()
        await clickNeutralStage(page)
        await expect(basicMenu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('ok count: 0')

        // Confirm increments ok count and closes
        await trigger.click()
        await expect(basicMenu).toBeVisible()
        await basicMenu.locator('[data-slot="confirm-btn"]').click()
        await expect(basicMenu).toBeHidden()
        await expect(page.getByTestId('model-value')).toContainText('ok count: 1')

        // with-feedback preset keeps popover open for post-confirm step
        await page.getByTestId('preset-with-feedback').click()
        await trigger.click()
        const feedbackMenu = page.locator('[data-slot="menu"]', { hasText: 'Publish release' })
        await expect(feedbackMenu).toBeVisible()
        await feedbackMenu.locator('[data-slot="confirm-btn"]').click()
        await expect(feedbackMenu.getByText('Action confirmed successfully.')).toBeVisible()
        await feedbackMenu.getByRole('button', { name: 'Done' }).click()
        await expect(feedbackMenu).toBeHidden()

        // Persistent mode: outside click keeps open, confirm button closes cleanly
        await page.getByTestId('preset-persistent').click()
        await trigger.click()
        const persistentMenu = page.locator('[data-slot="menu"]', { hasText: 'Confirm reset' })
        await expect(persistentMenu).toBeVisible()
        await waitForStableBox(persistentMenu)
        await clickNeutralStage(page)
        await expect(persistentMenu).toBeVisible()
        await persistentMenu.locator('[data-slot="confirm-btn"]').click()
        await expect(persistentMenu).toBeHidden()

        // Persistent + hasConfirmation: slot hide() on Done closes cleanly
        await gotoHydrated(page, '/components/menu-confirmation?hasConfirmation=true&persistent=true')
        await trigger.click()
        const persistentFeedback = page.locator('[data-slot="menu"]', { hasText: 'Confirm deletion' })
        await expect(persistentFeedback).toBeVisible()
        await persistentFeedback.locator('[data-slot="confirm-btn"]').click()
        await persistentFeedback.getByRole('button', { name: 'Done' }).click()
        await expect(persistentFeedback).toBeHidden()

        // Custom slot (noConfirmBtn) hides default confirm button
        await page.getByTestId('preset-custom-slot').click()
        await trigger.click()
        const customMenu = page.locator('[data-slot="menu"]', { hasText: 'Choose how to proceed' })
        await expect(customMenu).toBeVisible()
        await expect(customMenu.locator('[data-slot="confirm-btn"]')).toHaveCount(0)
        await customMenu.getByRole('button', { name: 'Proceed' }).click()
        await expect(customMenu).toBeHidden()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('completes inline list row Archive, Restore, Delete, and Restore all workflow', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/menu-confirmation')
        const section = page.locator('#inline-list-actions')
        const firstRow = section.locator('.record-row').first()

        // Archive first row
        await firstRow.getByRole('button', { name: 'Archive' }).click()
        const archivePop = page.locator('[data-slot="menu"]', { hasText: 'Archive Production API Key' })
        await expect(archivePop).toBeVisible()
        await archivePop.locator('[data-slot="confirm-btn"]').click()
        await expect(archivePop).toBeHidden()
        await expect(firstRow).toContainText('archived')
        await expect(section).toContainText('Archived: 1')

        // Restore archived row
        await firstRow.getByRole('button', { name: 'Restore' }).click()
        await expect(firstRow).toContainText('active')
        await expect(section).toContainText('Archived: 0')

        // Delete first row
        await firstRow.getByRole('button', { name: 'Delete' }).click()
        const deletePop = page.locator('[data-slot="menu"]', { hasText: 'Delete Production API Key' })
        await expect(deletePop).toBeVisible()
        await deletePop.locator('[data-slot="confirm-btn"]').click()
        await expect(deletePop).toBeHidden()
        await expect(section.locator('.record-row')).toHaveCount(3)
        await expect(section).toContainText('Deleted: 1')

        // Restore all brings back all 4 rows
        await section.getByRole('button', { name: 'Restore all' }).click()
        await expect(section.locator('.record-row')).toHaveCount(4)
        await expect(section).toContainText('Deleted: 0')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 6. Confirmation
  // =========================================================================
  test.describe('Confirmation', () => {
    test('overlays relative container, supports instant and noActions modes, and scales cleanly in compact 180px card', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/confirmation')
        const container = page.getByTestId('demo-confirmation-container')
        const trigger = page.getByTestId('demo-confirmation-trigger')
        const overlay = page.getByTestId('demo-confirmation')

        // Standard animated overlay fills container and closes via Close action
        await trigger.click()
        await expect(overlay).toBeVisible()
        const cBox = await container.boundingBox()
        const oBox = await overlay.boundingBox()
        expect(Math.abs(oBox.height - cBox.height)).toBeLessThanOrEqual(4)
        await overlay.getByRole('button', { name: 'Close' }).click()
        await expect(overlay).toBeHidden()

        // Instant (delay=0) preset
        await page.getByTestId('preset-instant').click()
        await trigger.click()
        await expect(overlay).toContainText('Invoice #4092 approved.')
        await overlay.getByRole('button', { name: 'Close' }).click()
        await expect(overlay).toBeHidden()

        // noActions preset hides actions bar; external Reset dismisses it
        await page.getByTestId('preset-no-actions').click()
        await trigger.click()
        await expect(overlay).toBeVisible()
        await expect(overlay.locator('.confirmation-actions')).toHaveCount(0)
        await page.getByTestId('demo-confirmation-reset').click()
        await expect(overlay).toBeHidden()

        // Custom #actions Undo workflow on Archive card
        const archiveCard = page.locator('.workflow-card').first()
        await archiveCard.getByRole('button', { name: 'Archive profile' }).click()
        const archiveOverlay = archiveCard.locator('.confirmation')
        await expect(archiveOverlay).toBeVisible()
        await archiveOverlay.getByRole('button', { name: 'Undo' }).click()
        await expect(archiveOverlay).toBeHidden()
        await expect(archiveCard).toContainText('Active')

        // Compact 180px card fits without vertical overflow/clipping on mobile & dark mode
        await page.setViewportSize({ width: 390, height: 844 })
        await page.getByTestId('theme-toggle').click()
        const compactCard = page.locator('.workflow-card.is-compact')
        await compactCard.getByRole('button', { name: 'Reset token' }).click()
        const compactOverlay = compactCard.locator('.confirmation')
        await expect(compactOverlay).toBeVisible()
        await waitForStableBox(compactOverlay)

        const compactMetrics = await compactOverlay.evaluate(el => ({
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
          bg: getComputedStyle(el).backgroundColor,
          textColor: getComputedStyle(el.querySelector('.confirmation-text')).color,
        }))
        expect(compactMetrics.scrollH).toBeLessThanOrEqual(compactMetrics.clientH + 2)
        expect(compactMetrics.bg).not.toBe(compactMetrics.textColor)

        await compactOverlay.getByRole('button', { name: 'Restore v1' }).click()
        await expect(compactOverlay).toBeHidden()
        await expect(compactCard).toContainText('v1')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 7. Tooltip
  // =========================================================================
  test.describe('Tooltip', () => {
    test('handles hover, focus/Escape, click mode, rich KeyboardShortcut slot, disabled wrapper, and mobile viewport clamping', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/tooltip')
        const trigger = page.getByTestId('demo-tooltip-trigger')
        const bubble = page.locator('[data-slot="tooltip"]')

        // Hover show + ARIA linkage + mouse leave hide
        await trigger.hover()
        await expect(bubble).toBeVisible()
        await expect(bubble).toHaveAttribute('role', 'tooltip')
        const bubbleId = await bubble.getAttribute('id')
        await expect(trigger).toHaveAttribute('aria-describedby', bubbleId)
        await page.mouse.move(10, 10)
        await expect(bubble).toBeHidden()

        // Focus show + Escape hide
        await trigger.focus()
        await expect(bubble).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(bubble).toBeHidden()

        // Click mode preset
        await page.getByTestId('preset-click-bottom').click()
        await trigger.click()
        await expect(bubble).toBeVisible()
        await expect(bubble).toContainText('Click tooltip')
        await clickNeutralStage(page)
        await expect(bubble).toBeHidden()

        // Rich custom slot with KeyboardShortcut
        await page.getByRole('button', { name: 'Command palette' }).hover()
        await expect(bubble).toBeVisible()
        await expect(bubble).toContainText('Open command palette')
        await expect(bubble.locator('kbd, [data-slot="keyboard-shortcut"]').first()).toBeVisible()
        await page.mouse.move(10, 10)
        await expect(bubble).toBeHidden()

        // Disabled trigger wrapper updates when Checks passed toggled
        const disabledWrap = page.locator('.disabled-trigger-wrap')
        await disabledWrap.hover()
        await expect(bubble).toBeVisible()
        await expect(bubble).toContainText('Deployment blocked')
        await page.mouse.move(10, 10)
        await expect(bubble).toBeHidden()

        await page.getByText('Checks passed').click()
        await disabledWrap.hover()
        await expect(bubble).toBeVisible()
        await expect(bubble).toContainText('Ready to deploy')
        await page.mouse.move(10, 10)
        await expect(bubble).toBeHidden()

        // Mobile viewport clamping across all 4 placements
        await page.setViewportSize({ width: 390, height: 844 })
        for (const placement of ['top', 'bottom', 'left', 'right']) {
          await gotoHydrated(page, `/components/tooltip?placement=${placement}&isolated=true`)
          await page.getByTestId('demo-tooltip-trigger').hover()
          await assertFitsViewport(bubble, `Tooltip (${placement}) on 390px mobile`)
          await page.mouse.move(10, 10)
          await expect(bubble).toBeHidden()
        }

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('a side placement short of room keeps its width, and never flickers over its trigger', async ({ page }) => {
      const title = 'For each place, when cancelled after the cancellation deadline. The guest agrees to it on cancelling.'
      const bubble = page.locator('[data-slot="tooltip"]')
      const trigger = page.getByTestId('demo-tooltip-trigger')

      await page.setViewportSize({ width: 1280, height: 800 })

      // Whether a bubble squeezed to the room left also flips is down to subpixels, so several are tried
      const cases = [
        ...[188, 188.4, 188.8, 188.93, 60.8].map(room => ({ placement: 'right', landed: 'left', room })),
        ...[188, 188.4, 60, 60.25].map(room => ({ placement: 'left', landed: 'right', room })),
      ]

      let shown
      for (const { placement, landed, room } of cases) {
        if (shown !== placement) {
          await gotoHydrated(page, `/components/tooltip?placement=${placement}&description=&title=${encodeURIComponent(title)}`)
          shown = placement
        }

        await page.mouse.move(640, 790)
        await expect(bubble).toBeHidden()

        // A small icon, like a field label's hint
        await trigger.evaluate((el, { placement, room }) => {
          Object.assign(el.style, {
            position: 'fixed',
            top: '400.3px',
            width: '14px',
            minWidth: '0',
            height: '14px',
            minHeight: '0',
            padding: '0',
            overflow: 'hidden',
            zIndex: '999',
            [placement]: `${room}px`,
          })
          window.tooltipEnters = 0
          el.onpointerenter = () => {
            window.tooltipEnters += 1
          }
        }, { placement, room })

        const box = await trigger.boundingBox()
        await page.mouse.move(box.x + 7, box.y + 7)
        await expect(bubble).toBeVisible()
        await expect(bubble).toHaveCSS('pointer-events', 'none')
        // Long enough for the loop (about 30 ms a turn) to show
        await page.waitForTimeout(250)

        const label = `${placement}, ${room}px of room`
        expect(await page.evaluate(() => window.tooltipEnters), label).toBe(1)
        await expect(bubble, label).toHaveAttribute('data-side', landed)
        const bubbleBox = await bubble.boundingBox()
        expect(bubbleBox.width, label).toBeGreaterThan(240)
        expect(bubbleBox.x >= box.x + box.width || bubbleBox.x + bubbleBox.width <= box.x, `${label}: off its trigger`).toBe(true)
      }
    })
  })

  // =========================================================================
  // 8. Notifications
  // =========================================================================
  test.describe('Notifications', () => {
    test('renders via a single active host without duplicates, supports all 6 types with accent-matched counters, and fits mobile top-right', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/notifications?timeout=0')
        const sendBtn = page.getByTestId('demo-notifications-trigger')
        const clearBtn = page.getByTestId('demo-notifications-clear')
        const rows = page.locator('[data-slot="notification"]')

        // Single host rendering even after changing placement preset
        await sendBtn.click()
        await expect(rows).toHaveCount(1)
        await page.getByTestId('preset-warning-top').click()
        await sendBtn.click()
        await expect(rows).toHaveCount(2)
        const activeHosts = await page.locator('[data-slot="notifications"]').evaluateAll(
          els => els.filter(el => el.querySelectorAll('[data-slot="notification"]').length > 0).length,
        )
        expect(activeHosts).toBe(1)
        await clearBtn.click()
        await expect(rows).toHaveCount(0)

        // All 6 types render with counter badge matching accent color in both light & dark modes
        for (const type of ['positive', 'negative', 'warning', 'info', 'primary', 'secondary']) {
          await gotoHydrated(page, `/components/notifications?type=${type}&timeout=0`)
          await sendBtn.click()
          await sendBtn.click()
          const row = rows.first()
          await expect(row).toBeVisible()
          await expect(row).toHaveAttribute('data-type', type)
          const counter = row.locator('[data-slot="counter"]')
          await expect(counter).toHaveText('2')

          const palette = await row.evaluate(el => {
            const badge = el.querySelector('[data-slot="counter"]')

            return {
              accent: getComputedStyle(el).color,
              badgeBg: getComputedStyle(badge).backgroundColor,
              badgeText: getComputedStyle(badge).color,
            }
          })
          expect(palette.badgeBg).toBe(palette.accent)
          expect(palette.badgeText).not.toBe(palette.badgeBg)
        }

        // Mobile 390px top-right placement fits cleanly inside viewport without left clipping
        await page.setViewportSize({ width: 390, height: 844 })
        await gotoHydrated(page, '/components/notifications?placement=top-right&timeout=0&isolated=true')
        await sendBtn.click()
        await assertFitsViewport(rows.first(), 'Notification (top-right) on 390px mobile')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('coalesces duplicates, pauses auto-close on hover, supports manual close, actionable sticky toast, and unmount cleanup', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Hover-pause prevents auto-close past timeout and resumes on mouseleave
        await gotoHydrated(page, '/components/notifications?timeout=1500')
        await page.getByTestId('demo-notifications-trigger').click()
        const firstRow = page.locator('[data-slot="notification"]').first()
        await expect(firstRow).toBeVisible()
        await firstRow.hover({ force: true })
        await page.waitForTimeout(1900)
        await expect(firstRow).toBeVisible()
        await page.mouse.move(10, 10)
        await expect(firstRow).toBeHidden({ timeout: 4000 })

        // Duplicate burst coalesces into single row with counter = 3 + manual close button
        await page.getByRole('button', { name: 'Trigger duplicate ×3' }).click()
        const dedupedRow = page.locator('[data-slot="notification"]', { hasText: 'Autosave synced' })
        await expect(dedupedRow).toHaveCount(1)
        await expect(dedupedRow.locator('[data-slot="counter"]')).toHaveText('3')
        await dedupedRow.locator('[data-slot="close"]').click()
        await expect(dedupedRow).toBeHidden()

        // Persistent (timeout: 0) actionable componentBelow toast
        await page.getByRole('button', { name: 'Send actionable sticky toast' }).click()
        const stickyRow = page.locator('[data-slot="notification"]', { hasText: 'Approval needed' })
        await expect(stickyRow).toBeVisible()
        await expect(stickyRow.locator('[data-slot="progress"]')).toHaveCount(0)
        await stickyRow.getByRole('button', { name: 'Approve rollout' }).click()
        await expect(stickyRow).toBeHidden()
        await expect(page.locator('.callback-log-item').first()).toContainText('Approved')

        // Unmount cleanup clears remaining sticky toasts when navigating away
        await page.getByRole('button', { name: 'Send actionable sticky toast' }).click()
        await expect(stickyRow).toBeVisible()
        await page.getByTestId('sidebar-item-dialog').click()
        await expect(page).toHaveURL(/\/components\/dialog/)
        await expect(page.locator('[data-slot="notification"]')).toHaveCount(0)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })
})

test.describe('AnchoredMenuBtn', () => {
  /** The button's place in the open menu (its copy, or its close button) sits exactly where the button is */
  async function expectCopyOverButton(page, button) {
    const copy = page.locator('[data-slot="anchored-menu-panel"] [data-slot="anchor"]')
    await expect(copy).toBeVisible()

    const [buttonBox, copyBox] = [await button.boundingBox(), await copy.boundingBox()]
    expect(Math.abs(copyBox.x - buttonBox.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(copyBox.y - buttonBox.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(copyBox.width - buttonBox.width)).toBeLessThanOrEqual(1)
    expect(Math.abs(copyBox.height - buttonBox.height)).toBeLessThanOrEqual(1)
  }

  test('opens over its button, selects, closes from the copy and returns the focus', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await gotoHydrated(page, '/components/anchored-menu-btn')

      const button = page.getByTestId('demo-anchored-menu-btn')
      const panel = page.locator('[data-slot="anchored-menu-panel"]')

      await button.click()
      await expect(panel).toHaveAttribute('data-side', 'bottom')
      await expect(panel).toHaveAttribute('data-align', 'start')
      await expectCopyOverButton(page, button)

      await page.locator('[data-slot="menu"]').getByRole('button', { name: 'Table' }).click()
      await expect(panel).toHaveCount(0)
      await expect(page.getByTestId('model-value')).toContainText('view: table')

      // The copy closes the menu
      await button.click()
      await page.locator('[data-slot="anchored-menu-btn-copy"]').click()
      await expect(panel).toHaveCount(0)

      // A labeled button opening leftwards keeps its label, its icon turns into the close icon
      const sort = page.locator('[data-slot="anchored-menu-btn"]', { hasText: 'Priority' })
      await sort.click()
      await expect(panel).toHaveAttribute('data-align', 'end')
      const labeledClose = panel.locator('[data-slot="anchor"] [data-slot="close"]')
      await expect(labeledClose).toHaveAccessibleName('Close Priority')
      await expect(labeledClose).toContainText('Priority')
      await expectCopyOverButton(page, sort)
      await labeledClose.click()
      await expect(panel).toHaveCount(0)

      // From the keyboard the focus moves to the copy, and Escape brings it back
      await button.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('[data-slot="anchored-menu-btn-copy"]')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(button).toBeFocused()

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('flips and realigns at the viewport edges and stays aligned in sticky and transformed containers', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await gotoHydrated(page, '/components/anchored-menu-btn')

      const panel = page.locator('[data-slot="anchored-menu-panel"]')

      // Bottom-right of the box at the bottom of the viewport: upwards, from the button's right corner
      const edge = page.getByTestId('edge-bottom-right')
      await edge.evaluate(el => el.scrollIntoView({ block: 'end' }))
      await edge.click()
      await expect(panel).toHaveAttribute('data-side', 'top')
      await expect(panel).toHaveAttribute('data-align', 'end')
      await expectCopyOverButton(page, edge)

      // Opening from its end corner, the button's place is the close button: no second one in the row
      const closeButtons = panel.locator('[data-slot="close"]')
      await expect(closeButtons).toHaveCount(1)
      await expect(panel.locator('[data-slot="anchor"] [data-slot="close"]')).toBeVisible()
      await expect(panel.locator('[data-slot="anchored-menu-btn-copy"]')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)

      for (const id of ['container-clipped', 'container-transformed', 'container-sticky']) {
        const button = page.getByTestId(id)
        await button.scrollIntoViewIfNeeded()
        await button.click()
        await expectCopyOverButton(page, button)
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
      }

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('a quick close during opening leaves the button usable, and the next opening lines up', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await gotoHydrated(page, '/components/anchored-menu-btn')

      const panel = page.locator('[data-slot="anchored-menu-panel"]')

      for (const [button, align] of [
        [page.getByTestId('demo-anchored-menu-btn'), 'start'],
        [page.locator('[data-slot="anchored-menu-btn"]', { hasText: 'Priority' }), 'end'],
      ]) {
        // Closed between the steps that line the opening menu up: the closed state isn't written over
        for (const ticks of [0, 1, 2, 4, 8, 16]) {
          await button.evaluate(async (el, count) => {
            el.focus()
            el.click()

            // (Escape reaches the menu once its panel is in the page)
            while (!document.querySelector('[data-slot="anchored-menu-panel"]')) {
              await Promise.resolve()
            }

            for (let i = 0; i < count; i++) {
              await Promise.resolve()
            }

            el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
          }, ticks)
          await expect(panel).toHaveCount(0)
          await expect(button).toHaveCSS('visibility', 'visible')
          await expect(button).toHaveAttribute('data-state', 'closed')
        }

        // From the keyboard, the focus stays on the button
        await button.focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
        await expect(button).toHaveCSS('visibility', 'visible')
        await expect(button).toBeFocused()

        await button.click()
        await expect(panel).toHaveAttribute('data-align', align)
        await expectCopyOverButton(page, button)
        await page.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
      }

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('names its panel and grows a label-only close copy instead of truncating it', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await gotoHydrated(page, '/components/anchored-menu-btn')

      const panel = page.locator('[data-slot="anchored-menu-panel"]')

      // The panel is named by its title
      await page.getByTestId('demo-anchored-menu-btn').click()
      await expect(page.getByRole('dialog', { name: 'View' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)

      // A label-only button opening leftwards: its copy keeps the whole label next to the close icon
      const group = page.getByTestId('group-menu-btn')
      await group.click()
      await expect(panel).toHaveAttribute('data-align', 'end')
      await expect(page.getByRole('dialog', { name: 'Group by' })).toBeVisible()

      const close = panel.locator('[data-slot="anchor"] [data-slot="close"]')
      await expect(close).toHaveAccessibleName('Close Group: Status')
      await expect(close).not.toHaveAttribute('aria-expanded')
      await expect(close).toContainText('Group: Status')

      const isTruncated = await close.evaluate(el => {
        return [el, ...el.querySelectorAll('*')].some(node => node.scrollWidth > node.clientWidth + 1)
      })
      expect(isTruncated).toBe(false)

      // (wider than the button, its end still over the button's end)
      const [buttonBox, closeBox] = [await group.boundingBox(), await close.boundingBox()]
      expect(closeBox.width).toBeGreaterThan(buttonBox.width)
      expect(Math.abs((closeBox.x + closeBox.width) - (buttonBox.x + buttonBox.width))).toBeLessThanOrEqual(1)
      expect(Math.abs(closeBox.y - buttonBox.y)).toBeLessThanOrEqual(1)

      await close.click()
      await expect(panel).toHaveCount(0)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('sub-panel swaps the copy for a back button, and a small screen opens a dialog', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await gotoHydrated(page, '/components/anchored-menu-btn')

      const sprint = page.getByTestId('sprint-menu-btn')
      await sprint.click()
      await page.getByTestId('sprint-new').click()
      await expect(page.getByTestId('sprint-back')).toBeVisible()
      await expect(page.locator('[data-slot="anchored-menu-btn-copy"]')).toHaveCount(0)
      await page.getByTestId('sprint-back').click()
      await expect(page.locator('[data-slot="anchored-menu-btn-copy"]')).toBeVisible()
      await page.keyboard.press('Escape')

      // A dialog on a small screen: the button stays visible, no copy, the title in the dialog's header
      await page.setViewportSize({ width: 420, height: 800 })
      const button = page.getByTestId('demo-anchored-menu-btn')
      await button.scrollIntoViewIfNeeded()
      await button.click()
      await expect(page.getByRole('dialog').getByText('View', { exact: true })).toBeVisible()
      await expect(page.locator('[data-slot="anchored-menu-btn-copy"]')).toHaveCount(0)
      await expect(button).toHaveCSS('visibility', 'visible')
      await page.keyboard.press('Escape')

      // noClose hides the dialog's close button too
      await gotoHydrated(page, '/components/anchored-menu-btn?noClose=true')
      await page.getByTestId('demo-anchored-menu-btn').click()
      await expect(page.getByRole('dialog').getByText('View', { exact: true })).toBeVisible()
      await expect(page.getByRole('dialog').getByRole('button', { name: 'Close' })).toHaveCount(0)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })
})
