import { expect, test } from '@playwright/test'
import { tabKey } from '../keyboard.mjs'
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

async function setDarkMode(page, dark) {
  const current = await page.evaluate(() => document.documentElement.classList.contains('dark'))
  if (current !== dark) {
    await page.getByTestId('theme-toggle').click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(dark)
  }
}

test.describe('Gentl UI Actions, Feedback & Display Components', () => {
  // =========================================================================
  // 1. Btn (+ BtnConfirmation & CopyBtn)
  // =========================================================================
  test.describe('Btn', () => {
    test('the theme preset changes the demo and copies reusable slot classes', async ({ page }) => {
      await gotoHydrated(page, '/components/btn')
      const button = page.getByTestId('demo-btn')
      const label = button.locator('[data-slot="label"]')
      const originalPadding = await button.evaluate(el => getComputedStyle(el).paddingLeft)
      await page.getByTestId('preset-theme-slots').click()
      await expect(button).toHaveCSS('padding-left', '20px')
      await expect(label).toHaveCSS('text-transform', 'none')
      await expect(button.locator('[data-slot="icon"]')).toHaveCSS('width', '20px')
      await expect(page.getByTestId('playground-code')).toContainText(':ui="{ base:')
      await expect(page.getByTestId('playground-code')).not.toContainText(' themed')
      await page.getByTestId('preset-primary').click()
      await expect(button).toHaveCSS('padding-left', originalPadding)
    })

    test('handles click, keyboard Enter/Space, focus visibility, loading guard, and disabled state', async ({ page, browserName }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/btn')
        const demoBtn = page.getByTestId('demo-btn')
        const eventsPanel = page.getByTestId('playground-events')

        await expect(demoBtn).toBeVisible()
        await expect(demoBtn).toHaveCSS('text-transform', 'none')
        await expect(demoBtn).toHaveAttribute('type', 'button')

        // Click emits event
        await demoBtn.click()
        await expect(eventsPanel).toContainText('@click')

        // Keyboard focus visibility + Enter & Space activation
        await eventsPanel.getByRole('button', { name: 'Clear' }).click()
        await demoBtn.focus()
        await page.keyboard.press('Enter')
        await expect(eventsPanel).toContainText('@click')

        await eventsPanel.getByRole('button', { name: 'Clear' }).click()
        await demoBtn.focus()
        await page.keyboard.press('Space')
        await expect(eventsPanel).toContainText('@click')

        // Focus-visible indicator on keyboard Tab
        await gotoHydrated(page, '/components/btn?isolated=true')
        await page.keyboard.press(tabKey(browserName))
        const focusInfo = await page.getByTestId('demo-btn').evaluate(el => {
          const cs = getComputedStyle(el)

          return {
            focused: document.activeElement === el,
            focusVisible: el.matches(':focus-visible'),
            hasIndicator: cs.outlineStyle !== 'none' || cs.boxShadow !== 'none',
          }
        })
        expect(focusInfo.focused).toBe(true)
        expect(focusInfo.focusVisible).toBe(true)
        expect(focusInfo.hasIndicator).toBe(true)

        // Loading blocks pointer & keyboard activation and displays loader
        await gotoHydrated(page, '/components/btn?loading=true')
        const loadingBtn = page.getByTestId('demo-btn')
        await expect(loadingBtn).toHaveAttribute('aria-busy', 'true')
        await expect(loadingBtn).toHaveAttribute('data-loading', 'true')
        await expect(loadingBtn.locator('[data-slot="loading"]')).toBeVisible()
        await expect(loadingBtn.locator('[data-slot="loader"]')).toBeVisible()

        await loadingBtn.focus()
        await page.keyboard.press('Enter')
        await page.keyboard.press('Space')
        await loadingBtn.click({ force: true })
        await expect(page.getByTestId('playground-events')).toContainText('No events yet')

        // Disabled blocks interaction
        await gotoHydrated(page, '/components/btn?disabled=true')
        const disabledBtn = page.getByTestId('demo-btn')
        await expect(disabledBtn).toBeDisabled()
        await expect(disabledBtn).toHaveAttribute('data-disabled', 'true')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('renders presets, visual modifiers (outlined, round, stacked), links, download, BtnConfirmation, and CopyBtn', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Presets render icons
        for (const preset of ['ADD', 'CLOSE', 'SAVE', 'TRASH', 'EDIT', 'DONE']) {
          await gotoHydrated(page, `/components/btn?preset=${preset}&isolated=true`)
          const btn = page.getByTestId('demo-btn')
          await expect(btn.locator('[data-slot="icon"]'), `Preset ${preset} icon missing`).toBeVisible()
        }

        // Visual modifiers: outlined, round, stacked
        await gotoHydrated(page, '/components/btn?preset=FILTER&outlined=true&round=true&stacked=true&isolated=true')
        const modBtn = page.getByTestId('demo-btn')
        const modStyles = await modBtn.evaluate(el => {
          const cs = getComputedStyle(el)

          return {
            flexDirection: cs.flexDirection,
            borderRadius: cs.borderRadius,
            borderTopWidth: cs.borderTopWidth,
          }
        })
        expect(modStyles.flexDirection).toBe('column')
        expect(Number.parseFloat(modStyles.borderTopWidth)).toBeGreaterThanOrEqual(1)
        expect(Number.parseFloat(modStyles.borderRadius)).toBeGreaterThan(20)

        await gotoHydrated(page, '/components/btn?preset=FILTER&stacked=true&label=Filter&isolated=true')
        const button = await modBtn.boundingBox()
        const icon = await modBtn.locator('[data-slot="icon"]').boundingBox()
        const label = await modBtn.locator('[data-slot="label"]').boundingBox()
        const top = icon.y - button.y
        const bottom = button.y + button.height - label.y - label.height
        expect(top).toBeGreaterThanOrEqual(6)
        expect(Math.abs(top - bottom)).toBeLessThan(1)
        await expect(modBtn.locator('[data-slot="label"]')).toHaveCSS('padding-bottom', '0px')

        // Companion section: BtnConfirmation & CopyBtn
        await gotoHydrated(page, '/components/btn')
        const companionSection = page.locator('#companion-buttons')
        await companionSection.getByRole('button', { name: 'Save preferences' }).click()
        await expect(companionSection.locator('[data-slot="confirmation"]').filter({ hasText: 'Saved' })).toBeVisible()
        await expect(companionSection).toContainText('saves: 1')

        await companionSection.getByRole('button', { name: 'Verify token' }).click()
        await expect(companionSection).toContainText('verify: verified')

        await companionSection.getByRole('button', { name: 'Simulate failure' }).click()
        await expect(companionSection).toContainText('verify: failed')

        await expect(companionSection.locator('[data-slot="copy-btn"]')).toHaveCount(2)

        // Navigation & download section: internal link, external link, valid blob download href, custom slot badge
        const navSection = page.locator('#navigation-and-download')
        const internalLink = navSection.locator('a.btn', { hasText: 'Dialog playground' })
        await expect(internalLink).toHaveAttribute('href', /\/components\/dialog/)

        const externalLink = navSection.locator('a.btn', { hasText: 'Nuxt Docs' })
        await expect(externalLink).toHaveAttribute('href', 'https://nuxt.com')
        await expect(externalLink).toHaveAttribute('target', '_blank')
        await expect(externalLink).toHaveAttribute('rel', /noopener/)

        const downloadLink = navSection.locator('a.btn[download="workspace-config.json"]')
        await expect(downloadLink).toHaveAttribute('href', /^blob:/)

        const alertsBtn = navSection.getByRole('button', { name: /Inbox alerts/ })
        await expect(alertsBtn).toContainText('4')
        await alertsBtn.click()
        await expect(alertsBtn).toContainText('3')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 2. ButtonGroup
  // =========================================================================
  test.describe('ButtonGroup', () => {
    test('switches active option without horizontal width jitter across pill and segmented variants', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        for (const variant of ['pill', 'segmented']) {
          await gotoHydrated(page, `/components/button-group?variant=${variant}`)
          const group = page.getByTestId('demo-button-group')
          const buttons = group.locator('[data-slot="button"]')
          await expect(buttons).toHaveCount(4)

          const initialGroupWidth = await group.evaluate(el => el.getBoundingClientRect().width)
          const initialWidths = await buttons.evaluateAll(els => els.map(el => el.getBoundingClientRect().width))

          for (let i = 0; i < 4; i++) {
            await buttons.nth(i).click()
            await expect(buttons.nth(i)).toHaveAttribute('data-state', 'on')

            const nextGroupWidth = await group.evaluate(el => el.getBoundingClientRect().width)
            const nextWidths = await buttons.evaluateAll(els => els.map(el => el.getBoundingClientRect().width))

            expect(Math.abs(nextGroupWidth - initialGroupWidth), `Group width jittered on ${variant} index ${i}`).toBeLessThan(0.5)
            for (let j = 0; j < 4; j++) {
              expect(Math.abs(nextWidths[j] - initialWidths[j]), `Button ${j} width jittered on ${variant} when activating ${i}`).toBeLessThan(0.5)
            }
          }
        }

        // Keyboard roving tabindex navigation in segmented radiogroup
        await gotoHydrated(page, '/components/button-group?variant=segmented')
        const group = page.getByTestId('demo-button-group')
        await expect(group).toHaveAttribute('role', 'radiogroup')
        const buttons = group.locator('[data-slot="button"]')

        await expect(buttons.nth(1)).toHaveAttribute('aria-checked', 'true')
        await expect(buttons.nth(1)).toHaveAttribute('tabindex', '0')
        await expect(buttons.nth(0)).toHaveAttribute('tabindex', '-1')

        await buttons.nth(1).focus()
        await page.keyboard.press('ArrowRight')
        await expect(page.getByTestId('model-value')).toContainText('"month"')
        await expect(buttons.nth(2)).toBeFocused()

        // Wrap around from Year -> Day
        await page.keyboard.press('ArrowRight')
        await expect(page.getByTestId('model-value')).toContainText('"year"')
        await page.keyboard.press('ArrowRight')
        await expect(page.getByTestId('model-value')).toContainText('"day"')
        await expect(buttons.nth(0)).toBeFocused()

        // Disabled state blocks changes
        await gotoHydrated(page, '/components/button-group?preset=disabled')
        const disabledButtons = page.getByTestId('demo-button-group').locator('[data-slot="button"]')
        await expect(disabledButtons.first()).toBeDisabled()

        // Interactive view switcher & formatting toolbar
        await gotoHydrated(page, '/components/button-group')
        const section = page.locator('#view-switcher-and-toolbar')
        const viewSwitcher = section.locator('[data-slot="button-group"]').first()
        const viewBtns = viewSwitcher.locator('[data-slot="button"]')
        const iconWidthsBefore = await viewBtns.evaluateAll(els => els.map(el => el.getBoundingClientRect().width))

        await viewBtns.nth(1).click()
        await expect(section.locator('.preview-board')).toBeVisible()
        const iconWidthsAfter = await viewBtns.evaluateAll(els => els.map(el => el.getBoundingClientRect().width))
        for (let i = 0; i < iconWidthsBefore.length; i++) {
          expect(Math.abs(iconWidthsAfter[i] - iconWidthsBefore[i])).toBeLessThan(0.5)
        }

        await viewBtns.nth(2).click()
        await expect(section.locator('.preview-calendar')).toBeVisible()

        // Formatting toggles + alignment group
        await section.getByRole('button', { name: 'B', exact: true }).click()
        await section.getByRole('radio', { name: 'Center', exact: true }).click()
        await expect(section).toContainText('bold · align: center')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 3. Crud
  // =========================================================================
  test.describe('Crud', () => {
    test('handles CrudBtns actions, icons-only confirmation titles, loading guard, and mobile collapse', async ({ page }) => {
      const guard = attachRuntimeGuards(page)
      const routerWarnings = []
      const onConsole = msg => {
        if (msg.text().includes('VUE_ROUTER')) {
          routerWarnings.push(msg.text())
        }
      }
      page.on('console', onConsole)

      try {
        await gotoHydrated(page, '/components/crud')
        expect(routerWarnings, 'No Vue Router unmatched warnings on /components/crud').toEqual([])

        const crudBtns = page.getByTestId('demo-crud-btns')
        const eventsPanel = page.getByTestId('playground-events')

        // Add button emits @add and stays on page
        await crudBtns.locator('[data-cy="add-button"]').click()
        await expect(page).toHaveURL(/\/components\/crud/)
        await expect(eventsPanel).toContainText('@add')

        // Save emits @save
        await crudBtns.getByRole('button', { name: 'Save' }).click()
        await expect(eventsPanel).toContainText('@save')

        // Delete opens confirmation popover -> Escape cancels, Confirm emits @delete
        await crudBtns.locator('[data-cy="delete-button"]').click()
        const confirmBtn = page.locator('[data-cy="confirm-delete"]')
        await expect(confirmBtn).toBeVisible()
        await expect(page.locator('[data-slot="delete-icon"]')).toBeVisible()
        await expect(confirmBtn).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(confirmBtn).toBeHidden()
        await expect(eventsPanel).not.toContainText('@delete')

        await crudBtns.locator('[data-cy="delete-button"]').click()
        await expect(confirmBtn).toBeVisible()
        await confirmBtn.click()
        await expect(eventsPanel).toContainText('@delete')

        // Icons-only preset: all buttons keep accessible aria-label AND Archive confirmation keeps its title
        await gotoHydrated(page, '/components/crud?preset=icons-only')
        const iconBtns = page.getByTestId('demo-crud-btns').locator('[data-slot="btn"]')
        await expect(iconBtns).toHaveCount(4)
        await expect(iconBtns.nth(0)).toHaveAttribute('aria-label', 'Add')
        await expect(iconBtns.nth(1)).toHaveAttribute('aria-label', 'Save')
        await expect(iconBtns.nth(2)).toHaveAttribute('aria-label', 'Delete')
        await expect(iconBtns.nth(3)).toHaveAttribute('aria-label', 'Archive')

        await iconBtns.nth(3).click()
        const archiveConfirm = page.locator('[data-cy="confirm-delete"]')
        await expect(archiveConfirm).toBeVisible()
        const archivePopup = archiveConfirm.locator('xpath=ancestor::*[@data-slot="menu" or @role="dialog" or contains(@class, "menu")][1]')
        await expect(archivePopup).toContainText('Archive')
        await expect(page.locator('[data-slot="archive-icon"]')).toBeVisible()
        await expect(archiveConfirm).toBeFocused()
        await archiveConfirm.click()
        await expect(page.getByTestId('playground-events')).toContainText('@archive')

        // Loading blocks interaction
        await gotoHydrated(page, '/components/crud?loading=true')
        const loadingAdd = page.getByTestId('demo-crud-btns').locator('[data-cy="add-button"]')
        await expect(loadingAdd).toHaveAttribute('aria-busy', 'true')
        await expect(loadingAdd.locator('[data-slot="icon"]')).toBeHidden()
        const overlay = await loadingAdd.locator('[data-slot="loading"]').boundingBox()
        const label = await loadingAdd.locator('[data-slot="label"]').boundingBox()
        expect(overlay.x + overlay.width).toBeLessThanOrEqual(label.x)
        await loadingAdd.click({ force: true })
        await expect(page.getByTestId('playground-events')).toContainText('No events yet')

        // Entity detail interactive workflow: Edit -> Cancel -> Edit -> Save -> Archive -> Restore -> Delete -> Restore
        await gotoHydrated(page, '/components/crud')
        const workflow = page.locator('#entity-workflow')
        const editCover = workflow.locator('[data-cy="crud-edit-button"]')
        await expect(editCover).toBeVisible()
        await expect(workflow).toContainText('Read-only')

        // Enter edit mode, modify, cancel -> reverts
        await editCover.click()
        await expect(editCover).toBeHidden()
        await expect(workflow).toContainText('Editing')
        const nameInput = workflow.locator('input').first()
        await nameInput.fill('Temporary Draft')
        await workflow.getByRole('button', { name: 'Cancel' }).click()
        await expect(workflow.locator('.entity-title')).toHaveText('Core Platform EU')
        await expect(editCover).toBeVisible()

        // Enter edit mode, modify, save -> persists
        await editCover.click()
        await expect(editCover).toBeHidden()
        await nameInput.fill('Core Platform US')
        await workflow.getByRole('button', { name: 'Save' }).click()
        await expect(workflow.locator('.entity-title')).toHaveText('Core Platform US')
        await expect(editCover).toBeVisible()

        // Archive -> Restore
        await workflow.getByRole('button', { name: 'Archive' }).click()
        const archiveDialogConfirm = page.locator('[data-cy="confirm-delete"]:visible')
        await expect(archiveDialogConfirm).toBeVisible()
        await archiveDialogConfirm.click()
        await expect(archiveDialogConfirm).toHaveCount(0)
        await expect(workflow).toContainText('Archived')
        await expect(workflow.getByRole('button', { name: 'Restore' })).toBeVisible()

        await workflow.getByRole('button', { name: 'Restore' }).click()
        const restoreDialogConfirm = page.locator('[data-cy="confirm-delete"]:visible')
        await expect(restoreDialogConfirm).toBeVisible()
        await expect(page.locator('[data-slot="restore-icon"]')).toBeVisible()
        await restoreDialogConfirm.click()
        await expect(restoreDialogConfirm).toHaveCount(0)
        await expect(workflow).toContainText('Read-only')

        // Delete -> Restore deleted card
        await workflow.locator('[data-cy="delete-button"]').click()
        await expect(page.getByText('Delete workspace record #ENT-204?')).toBeVisible()
        const deleteDialogConfirm = page.locator('[data-cy="confirm-delete"]:visible')
        await expect(deleteDialogConfirm).toBeVisible()
        await deleteDialogConfirm.click()
        await expect(workflow.locator('.entity-deleted-card')).toBeVisible()

        await workflow.getByRole('button', { name: 'Restore record' }).click()
        await expect(workflow.locator('.entity-card')).toBeVisible()

        // Mobile viewport (< lg) hides CrudBtns labels while preserving accessible button names
        await page.setViewportSize({ width: 390, height: 844 })
        const mobileCrudBtns = page.getByTestId('demo-crud-btns').locator('[data-slot="btn"]')
        await expect(mobileCrudBtns).toHaveCount(4)
        const mobileLabelVisibility = await mobileCrudBtns.evaluateAll(els =>
          els.map(el => ({
            ariaLabel: el.getAttribute('aria-label'),
            labelDisplay: getComputedStyle(el.querySelector('[data-slot="label"]')).display,
          })),
        )
        for (const item of mobileLabelVisibility) {
          expect(item.ariaLabel).toBeTruthy()
          expect(item.labelDisplay).toBe('none')
        }
        await mobileCrudBtns.nth(2).click()
        const sheet = page.getByRole('dialog', { name: 'Delete' })
        await expect(sheet).toBeVisible()
        await sheet.getByRole('button', { name: 'Close' }).click()
        await expect(sheet).toBeHidden()

        guard.assertClean()
      } finally {
        page.off('console', onConsole)
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 4. Banner
  // =========================================================================
  test.describe('Banner', () => {
    test('renders all variants, dismisses & restores, keeps counter clear of dismiss icon on desktop and mobile', async ({ browser, baseURL }) => {
      for (const vp of [
        { name: 'desktop', width: 1280, height: 800 },
        { name: 'mobile', width: 390, height: 844 },
      ]) {
        const context = await browser.newContext({ baseURL, viewport: { width: vp.width, height: vp.height } })
        const page = await context.newPage()
        const guard = attachRuntimeGuards(page)

        try {
          if (vp.name === 'desktop') {
            // Verify all semantic variants including neutral
            for (const preset of ['info', 'success', 'warning', 'error', 'neutral']) {
              await gotoHydrated(page, `/components/banner?preset=${preset}&isolated=true`)
              const expectedVariant = preset === 'neutral' ? 'banner--none' : `banner--${preset}`
              await expect(page.getByTestId('demo-banner')).toHaveClass(new RegExp(expectedVariant))
            }

            // Dismissible primary banner + Restore
            await gotoHydrated(page, '/components/banner?preset=error')
            await page.getByTestId('demo-banner').click()
            await expect(page.getByTestId('demo-banner')).toBeHidden()
            await page.getByRole('button', { name: 'Restore banner' }).click()
            await expect(page.getByTestId('demo-banner')).toBeVisible()
          }

          // Stack geometry: inline counter badge must NOT overlap dismiss X or clip
          await gotoHydrated(page, '/components/banner')
          const stack = page.locator('#dismissible-and-actions')
          const banners = stack.locator('.banner')
          await expect(banners).toHaveCount(4)

          const geometry = await banners.evaluateAll(els => els.map(el => {
            const rect = el.getBoundingClientRect()
            const badge = el.querySelector('[data-slot="badge"]')?.getBoundingClientRect()
            const dismiss = el.querySelector('[class*="i-lucide:x"]')?.getBoundingClientRect()

            return {
              overlaps: Boolean(badge && dismiss && !(badge.right <= dismiss.left || badge.left >= dismiss.right || badge.bottom <= dismiss.top || badge.top >= dismiss.bottom)),
              badgeClipped: Boolean(badge && badge.right > rect.right + 1),
              dismissClipped: Boolean(dismiss && dismiss.right > rect.right + 1),
            }
          }))

          for (const row of geometry) {
            expect(row.overlaps, `${vp.name}: badge overlaps dismiss icon`).toBe(false)
            expect(row.badgeClipped, `${vp.name}: badge clipped`).toBe(false)
            expect(row.dismissClipped, `${vp.name}: dismiss clipped`).toBe(false)
          }

          if (vp.name === 'desktop') {
            // Bump counter (+1)
            await stack.getByRole('button', { name: 'Bump counter (+1)' }).click()
            await expect(banners.first().locator('[data-slot="badge"]')).toHaveText('3')

            // Custom slot action buttons do NOT dismiss banner
            await stack.getByRole('button', { name: 'Retry export' }).click()
            await expect(stack).toContainText('Retried invoice export')
            await expect(banners).toHaveCount(4)

            // Clicking dismissible banner removes it; Restore all brings it back
            await banners.first().click()
            await expect(banners).toHaveCount(3)
            await stack.getByRole('button', { name: 'Restore all' }).click()
            await expect(banners).toHaveCount(4)

            // Dark mode check
            await setDarkMode(page, true)
            await expect(page.getByTestId('demo-banner')).toBeVisible()
            await setDarkMode(page, false)
          }

          guard.assertClean()
        } finally {
          guard.dispose()
          await context.close()
        }
      }
    })
  })

  // =========================================================================
  // 5. Badge
  // =========================================================================
  test.describe('Badge', () => {
    test('renders corner vs inline positioning, all color presets, and interactive attached badge compositions', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Default anchored badge must have visible background fill (not transparent)
        await gotoHydrated(page, '/components/badge')
        const demoBadge = page.getByTestId('demo-badge')
        await expect(demoBadge).toHaveText('5')

        const anchoredMetrics = await demoBadge.evaluate(el => {
          const cs = getComputedStyle(el)

          return { position: cs.position, bg: cs.backgroundColor }
        })
        expect(anchoredMetrics.position).toBe('absolute')
        expect(anchoredMetrics.bg).not.toBe('rgba(0, 0, 0, 0)')

        // Inline preset switches to static flow
        await gotoHydrated(page, '/components/badge?preset=text')
        await expect(demoBadge).toHaveText('NEW')
        await expect(demoBadge).toHaveAttribute('data-inline', 'true')
        const inlinePos = await demoBadge.evaluate(el => getComputedStyle(el).position)
        expect(inlinePos).toBe('static')

        // All 7 color variants render non-transparent fills
        for (const color of ['primary', 'secondary', 'positive', 'warning', 'negative', 'info', 'neutral']) {
          await gotoHydrated(page, `/components/badge?color=${color}&isolated=true`)
          const badge = page.getByTestId('demo-badge')
          await expect(badge).toHaveAttribute('data-color', color)
          const bg = await badge.evaluate(el => getComputedStyle(el).backgroundColor)
          expect(bg, `Badge color=${color} should not be transparent`).not.toBe('rgba(0, 0, 0, 0)')
        }

        // Attached badges interactive section
        await gotoHydrated(page, '/components/badge')
        const attached = page.locator('#attached-badges')
        await expect(attached).toContainText('unread: 3')
        await attached.getByRole('button', { name: '+1 unread' }).click()
        await expect(attached).toContainText('unread: 4')
        await attached.getByRole('button', { name: 'Mark read' }).click()
        await expect(attached).toContainText('unread: 0')

        // Presence cycling
        await expect(attached).toContainText('Online')
        await attached.getByRole('button', { name: 'Cycle status' }).click()
        await expect(attached).toContainText('Away')
        await attached.getByRole('button', { name: 'Cycle status' }).click()
        await expect(attached).toContainText('Offline')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 6. ProgressBar
  // =========================================================================
  test.describe('ProgressBar', () => {
    test('updates bar width, ARIA progressbar attributes, overflow clipping, and upload tint transitions', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        for (const pct of [0, 50, 100]) {
          await gotoHydrated(page, `/components/progress-bar?progress=${pct}&isolated=true`)
          const bar = page.getByTestId('demo-progress-bar')
          await expect(bar).toHaveAttribute('role', 'progressbar')
          await expect(bar).toHaveAttribute('aria-valuenow', String(pct))
          await expect(bar).toHaveAttribute('data-state', pct >= 100 ? 'complete' : 'progressing')
          await expect(bar.locator('[data-slot="label"]')).toHaveText(`${pct}%`)
          await expect(bar.locator('[data-slot="label-fill"]')).toHaveText(`${pct}%`)

          const metrics = await bar.evaluate(el => {
            const track = el.querySelector('[data-slot="track"]')
            const baseRect = track.getBoundingClientRect()
            const fillRect = el.querySelector('[data-slot="bar"]').getBoundingClientRect()
            const labelColor = getComputedStyle(el.querySelector('[data-slot="label"]')).color
            const labelFillColor = getComputedStyle(el.querySelector('[data-slot="label-fill"]')).color

            return {
              overflow: getComputedStyle(track).overflow,
              ratio: baseRect.width > 0 ? fillRect.width / baseRect.width : 0,
              labelColor,
              labelFillColor,
            }
          })
          expect(metrics.overflow).toBe('hidden')
          expect(Math.abs(metrics.ratio - pct / 100)).toBeLessThan(0.02)
          expect(metrics.labelColor).not.toBe(metrics.labelFillColor)
        }

        // Simulated upload workflow: step +20%, Fail uses danger fill, Complete uses positive fill, Reset
        await gotoHydrated(page, '/components/progress-bar')
        const upload = page.locator('#simulated-upload')
        const uploadBar = upload.locator('[data-slot="progress-bar"]')

        await upload.getByRole('button', { name: '+20%' }).click()
        await expect(uploadBar).toHaveAttribute('aria-valuenow', '20')
        await expect(uploadBar.locator('[data-slot="bar"]')).toHaveClass(/bg-primary-ink/)

        await upload.getByRole('button', { name: 'Fail' }).click()
        await expect(uploadBar.locator('[data-slot="bar"]')).toHaveClass(/bg-danger-ink/)

        await upload.getByRole('button', { name: 'Complete' }).click()
        await expect(uploadBar).toHaveAttribute('aria-valuenow', '100')
        await expect(uploadBar).toHaveAttribute('data-state', 'complete')
        await expect(uploadBar.locator('[data-slot="bar"]')).toHaveClass(/bg-positive-ink/)

        await upload.getByRole('button', { name: 'Reset' }).click()
        await expect(uploadBar).toHaveAttribute('aria-valuenow', '0')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('reports real values with max, indeterminate state, segments, label placement and thresholds', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // A value out of a custom max: ARIA keeps the real numbers, the fill and the default text show the percent
        await gotoHydrated(page, '/components/progress-bar?progress=2&max=5&isolated=true')
        const demo = page.getByTestId('demo-progress-bar')
        await expect(demo).toHaveAttribute('aria-valuemin', '0')
        await expect(demo).toHaveAttribute('aria-valuemax', '5')
        await expect(demo).toHaveAttribute('aria-valuenow', '2')
        await expect(demo).toHaveAttribute('aria-valuetext', '40%')
        await expect(demo.locator('[data-slot="label"]')).toHaveText('40%')
        const ratio = await demo.evaluate(el => {
          const track = el.querySelector('[data-slot="track"]').getBoundingClientRect()

          return el.querySelector('[data-slot="bar"]').getBoundingClientRect().width / track.width
        })
        expect(Math.abs(ratio - 0.4)).toBeLessThan(0.02)

        // Out-of-range values clamp to max
        await gotoHydrated(page, '/components/progress-bar?progress=140&isolated=true')
        await expect(demo).toHaveAttribute('aria-valuenow', '100')
        await expect(demo).toHaveAttribute('data-state', 'complete')

        await gotoHydrated(page, '/components/progress-bar')

        // Indeterminate: no valuenow, the label still reads as valuetext, the caption names the bar
        const indeterminate = page.getByTestId('progress-indeterminate')
        await expect(indeterminate).toHaveAttribute('data-state', 'indeterminate')
        await expect(indeterminate).not.toHaveAttribute('aria-valuenow', /.*/)
        await expect(indeterminate).toHaveAttribute('aria-valuetext', 'Waiting for the server…')
        await expect(page.getByRole('progressbar', { name: 'Preparing export' })).toBeVisible()

        // Label placement: thin bars move the value to the caption row, md keeps it inside, end follows the bar
        const sizes = page.getByTestId('progress-sizes')
        const thin = sizes.locator('[data-slot="progress-bar"][data-size="xs"]')
        await expect(thin.locator('[data-slot="header"] [data-slot="caption"]')).toHaveText('xs · caption row')
        await expect(thin.locator('[data-slot="header"] [data-slot="value"]')).toHaveText('75%')
        await expect(thin.locator('[data-slot="label"]')).toHaveCount(0)
        await expect(sizes.locator('[data-slot="progress-bar"][data-size="md"]').first().locator('[data-slot="track"] [data-slot="label"]')).toHaveText('40%')
        const endBar = page.getByRole('progressbar', { name: 'Value at the end' })
        await expect(endBar.locator(':scope > [data-slot="value"]')).toHaveText('33%')

        // Buffer stays ahead of the value
        const buffer = page.getByTestId('progress-buffer')
        const widths = await buffer.evaluate(el => ({
          bar: el.querySelector('[data-slot="bar"]').getBoundingClientRect().width,
          buffer: el.querySelector('[data-slot="buffer"]').getBoundingClientRect().width,
        }))
        expect(widths.buffer).toBeGreaterThan(widths.bar)

        // Steps: one segment per step, filled in turn, ARIA on the step scale
        const steps = page.getByTestId('progress-steps')
        const segments = steps.locator('[data-slot="segment"]')
        await expect(segments).toHaveCount(5)
        await expect(steps).toHaveAttribute('aria-valuemax', '5')
        await expect(steps).toHaveAttribute('aria-valuenow', '2')
        await expect(steps.locator('[data-slot="segment"][data-state="complete"]')).toHaveCount(2)
        await expect(steps.locator('[data-slot="segment"][data-state="pending"]')).toHaveCount(3)
        await page.locator('#steps').getByRole('button', { name: 'Next' }).click()
        await expect(steps).toHaveAttribute('aria-valuenow', '3')
        await expect(steps.locator('[data-slot="segment"][data-state="complete"]')).toHaveCount(3)
        await expect(steps).toHaveAttribute('aria-valuetext', '3 / 5')

        // A buffer on a segmented bar splits across the segments: 85% of ten fills eight and half the ninth
        const segmentBuffer = page.getByTestId('progress-segment-buffer')
        await expect(segmentBuffer.locator('[data-slot="segment"] [data-slot="buffer"]')).toHaveCount(9)
        const ninth = await segmentBuffer.locator('[data-slot="segment"]').nth(8).evaluate(el => {
          return el.querySelector('[data-slot="buffer"]').getBoundingClientRect().width / el.getBoundingClientRect().width
        })
        expect(Math.abs(ninth - 0.5)).toBeLessThan(0.05)

        // Thresholds: the fill colour follows the highest threshold reached
        await expect(page.getByTestId('progress-quota-documents').locator('[data-slot="bar"]')).toHaveClass(/bg-primary-ink/)
        await expect(page.getByTestId('progress-quota-media').locator('[data-slot="bar"]')).toHaveClass(/bg-warning-ink/)
        await expect(page.getByTestId('progress-quota-backups').locator('[data-slot="bar"]')).toHaveClass(/bg-danger-ink/)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 7. CircleProgress
  // =========================================================================
  test.describe('CircleProgress', () => {
    test('clamps values, computes SVG stroke-dasharray, hides 0% dot, sets ARIA, and adapts track in dark mode', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        const cases = [
          { input: 0, expected: 0, dash: '0, 100', opacity: '0' },
          { input: 50, expected: 50, dash: '50, 100', opacity: '1' },
          { input: 100, expected: 100, dash: '100, 100', opacity: '1' },
          { input: -20, expected: 0, dash: '0, 100', opacity: '0' },
          { input: 150, expected: 100, dash: '100, 100', opacity: '1' },
        ]

        for (const c of cases) {
          await gotoHydrated(page, `/components/circle-progress?progress=${c.input}&isolated=true`)
          const cp = page.getByTestId('demo-circle-progress')
          await expect(cp).toHaveAttribute('role', 'progressbar')
          await expect(cp).toHaveAttribute('aria-valuemin', '0')
          await expect(cp).toHaveAttribute('aria-valuemax', '100')
          await expect(cp).toHaveAttribute('aria-valuenow', String(c.expected))
          await expect(cp.locator('[data-slot="label"]')).toHaveText(`${c.expected}%`)

          const svgInfo = await cp.evaluate(el => {
            const paths = el.querySelectorAll('svg path')

            return {
              dasharray: paths[1]?.getAttribute('stroke-dasharray'),
              fgOpacity: paths[1] ? getComputedStyle(paths[1]).opacity : null,
            }
          })
          expect(svgInfo.dasharray).toBe(c.dash)
          expect(svgInfo.fgOpacity).toBe(c.opacity)
        }

        // noProgressText & custom size
        await gotoHydrated(page, '/components/circle-progress?preset=compact&isolated=true')
        const compact = page.getByTestId('demo-circle-progress')
        await expect(compact.locator('[data-slot="label"]')).toHaveCount(0)
        const box = await compact.boundingBox()
        expect(Math.round(box.width)).toBe(48)
        expect(Math.round(box.height)).toBe(48)

        // Track adapts between light and dark mode (not hardcoded #eee)
        await gotoHydrated(page, '/components/circle-progress')
        const lightTrack = await page.getByTestId('demo-circle-progress').locator('svg path').first().evaluate(el => getComputedStyle(el).stroke)
        await setDarkMode(page, true)
        const darkTrack = await page.getByTestId('demo-circle-progress').locator('svg path').first().evaluate(el => getComputedStyle(el).stroke)
        expect(darkTrack).not.toBe(lightTrack)
        await setDarkMode(page, false)

        // Simulated upload workflow
        const upload = page.locator('#simulated-upload')
        const ring = upload.locator('[data-slot="circle-progress"]')
        await upload.getByRole('button', { name: '+20%' }).click()
        await expect(ring).toHaveAttribute('aria-valuenow', '20')
        await upload.getByRole('button', { name: 'Complete' }).click()
        await expect(ring).toHaveAttribute('aria-valuenow', '100')
        await upload.getByRole('button', { name: 'Reset' }).click()
        await expect(ring).toHaveAttribute('aria-valuenow', '0')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 8. Loader
  // =========================================================================
  test.describe('Loader', () => {
    test('renders block and inline variants across sizes and colors plus sibling showcase', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/loader')
        const loader = page.getByTestId('demo-loader')

        await expect(loader).toHaveAttribute('data-variant', 'block')
        const mdBox = await loader.boundingBox()

        await page.getByTestId('preset-large').click()
        const xlBox = await loader.boundingBox()
        expect(xlBox.width).toBeGreaterThan(mdBox.width)

        await page.getByTestId('preset-inline').click()
        await expect(loader).toHaveAttribute('data-variant', 'inline')
        const inlineBox = await loader.boundingBox()
        expect(inlineBox.width).toBeGreaterThan(inlineBox.height)

        await page.getByTestId('preset-emerald').click()
        await expect(loader.locator('[data-slot="indicator"]').first()).toHaveClass(/fill-emerald-500/)

        // Sibling LoaderBlock & LoaderInline showcase
        const siblings = page.locator('#siblings')
        await expect(siblings.locator('[data-variant="block"]')).toHaveCount(4)
        await expect(siblings.locator('[data-variant="inline"]')).toHaveCount(4)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 9. Skeleton
  // =========================================================================
  test.describe('Skeleton', () => {
    test('applies wave, blink, and pulse animations, dimensions, and card composition', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        const expectedAnimations = [
          { variant: 'wave', target: 'after', pattern: /skeleton-wave/ },
          { variant: 'blink', target: 'self', pattern: /skeleton-fade/ },
          { variant: 'pulse', target: 'self', pattern: /skeleton-pulse/ },
        ]

        for (const item of expectedAnimations) {
          await gotoHydrated(page, `/components/skeleton?variant=${item.variant}&animationSpeed=1200&isolated=true`)
          const sk = page.getByTestId('demo-skeleton')
          await expect(sk).toHaveAttribute('data-variant', item.variant)

          const info = await sk.evaluate(el => ({
            speed: el.style.getPropertyValue('--animation-speed'),
            selfAnim: getComputedStyle(el).animationName,
            afterAnim: getComputedStyle(el, '::after').animationName,
          }))
          expect(info.speed).toBe('1200ms')
          if (item.target === 'self') {
            expect(info.selfAnim).toMatch(item.pattern)
          } else {
            expect(info.afterAnim).toMatch(item.pattern)
          }
        }

        // Dimensions & card placeholder composition
        await gotoHydrated(page, '/components/skeleton?width=20rem&height=4rem&rounded=false')
        const sk = page.getByTestId('demo-skeleton')
        const styleInfo = await sk.evaluate(el => ({
          w: Math.round(el.getBoundingClientRect().width),
          h: Math.round(el.getBoundingClientRect().height),
          radius: getComputedStyle(el).borderRadius,
        }))
        expect(styleInfo.w).toBe(320)
        expect(styleInfo.h).toBe(64)
        expect(styleInfo.radius).toBe('0px')

        await expect(page.locator('#composition [data-slot="skeleton"]')).toHaveCount(4)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 10. Chip
  // =========================================================================
  test.describe('Chip', () => {
    test('supports remove, copy, disabled state, truncation, tag editor, and filter chips', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Removable & copyable
        await gotoHydrated(page, '/components/chip?preset=full')
        const chip = page.getByTestId('demo-chip')
        await expect(chip).toContainText('tag-alpha')
        await expect(chip.locator('[data-slot="copy-btn"]')).toBeVisible()
        await chip.getByRole('button', { name: 'Remove' }).click()
        await expect(page.getByTestId('playground-events')).toContainText('@remove')

        // Disabled chip disables inner buttons & prevents remove
        await gotoHydrated(page, '/components/chip?preset=full&disabled=true')
        const disabledChip = page.getByTestId('demo-chip')
        await expect(disabledChip).toHaveAttribute('data-disabled', 'true')
        await expect(disabledChip).toHaveAttribute('aria-disabled', 'true')
        await expect(disabledChip.getByRole('button', { name: 'Remove' })).toBeDisabled()
        await expect(disabledChip.locator('[data-slot="copy-btn"]')).toBeDisabled()

        // Truncation inside constrained width
        await gotoHydrated(page, '/components/chip?label=Very+long+enterprise+workspace+tag+label&hasRemove=true&isolated=true')
        const truncInfo = await page.getByTestId('demo-chip').evaluate(el => {
          el.style.maxWidth = '140px'
          const label = el.querySelector('[data-slot="label"]')
          const cs = getComputedStyle(label)

          return {
            overflow: cs.overflow,
            textOverflow: cs.textOverflow,
            scrollWidth: label.scrollWidth,
            clientWidth: label.clientWidth,
          }
        })
        expect(truncInfo.overflow).toBe('hidden')
        expect(truncInfo.textOverflow).toBe('ellipsis')
        expect(truncInfo.scrollWidth).toBeGreaterThan(truncInfo.clientWidth)

        // Interactive tag editor & live filter chips
        await gotoHydrated(page, '/components/chip')
        const section = page.locator('#interactive-tags-and-filters')
        const tagPanel = section.locator('.chip-panel').first()
        const filterPanel = section.locator('.chip-panel').nth(1)

        await expect(tagPanel.locator('[data-slot="chip"]')).toHaveCount(4)
        await tagPanel.locator('input').fill('Enterprise')
        await tagPanel.getByRole('button', { name: 'Add' }).click()
        await expect(tagPanel.locator('[data-slot="chip"]')).toHaveCount(5)

        await tagPanel.locator('[data-slot="chip"]').first().getByRole('button', { name: 'Remove' }).click()
        await expect(tagPanel.locator('[data-slot="chip"]')).toHaveCount(4)

        await tagPanel.getByRole('button', { name: 'Reset' }).click()
        await expect(tagPanel.locator('[data-slot="chip"]')).toHaveCount(4)

        // Filter chips update task list count
        await expect(filterPanel).toContainText('showing 4 / 6')
        await filterPanel.locator('[data-slot="chip"]', { hasText: 'All' }).click()
        await expect(filterPanel).toContainText('showing 6 / 6')
        await filterPanel.locator('[data-slot="chip"]', { hasText: 'Design' }).click()
        await expect(filterPanel).toContainText('showing 1 / 6')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 11. ValueFormatter
  // =========================================================================
  test.describe('ValueFormatter', () => {
    test('formats all dataTypes, previousValue diff, custom formatter, and empty fallback without hydration errors', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/value-formatter')

        // Static samples grid
        const samples = await page.locator('#types .vf-sample').evaluateAll(els =>
          Object.fromEntries(els.map(el => [
            el.querySelector('.vf-sample-label').textContent.trim(),
            el.querySelector('.vf-sample-value').textContent.trim(),
          ])),
        )
        expect(samples.currency).toBe('12,450.50')
        expect(samples.number).toBe('984,210')
        expect(samples['duration (ms)']).toContain('1.5')
        expect(samples.date).toMatch(/2026/)
        expect(samples.datetime).toMatch(/2026/)
        expect(samples.time).toMatch(/2:30|14:30/)
        expect(samples.boolean).toBe('Yes')
        expect(samples.empty).toBe('N/A')

        // Previous value diff rendering with strikethrough styling
        await gotoHydrated(page, '/components/value-formatter?preset=currency')
        const preview = page.getByTestId('demo-value-formatter')
        await expect(preview.locator('[data-slot="value"]')).toHaveText('12,450.50')
        const prev = preview.locator('[data-slot="previous-value"]')
        await expect(prev).toHaveText('9,800.00')
        const prevDecoration = await prev.evaluate(el => getComputedStyle(el).textDecorationLine)
        expect(prevDecoration).toContain('line-through')

        // Empty fallback & custom formatter
        await gotoHydrated(page, '/components/value-formatter?preset=empty')
        await expect(page.getByTestId('demo-value-formatter')).toHaveText('N/A')

        await gotoHydrated(page, '/components/value-formatter?useCustomFormat=true')
        await expect(page.getByTestId('demo-value-formatter')).toContainText('[Formatted]')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 12. Heading
  // =========================================================================
  test.describe('Heading', () => {
    test('renders semantic h1-h6 levels with descending hierarchy, highlighted accent, and filled surface', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/heading')

        const levelMetrics = await page.locator('#levels [data-slot="heading"]').evaluateAll(els =>
          els.map(el => ({
            tag: el.tagName,
            fontSize: Number.parseFloat(getComputedStyle(el).fontSize),
          })),
        )
        expect(levelMetrics.map(m => m.tag)).toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
        for (let i = 1; i < levelMetrics.length; i++) {
          expect(levelMetrics[i - 1].fontSize).toBeGreaterThan(levelMetrics[i].fontSize)
        }

        // Highlighted draws ::before accent line
        await gotoHydrated(page, '/components/heading?preset=highlighted&isolated=true')
        const highlighted = page.getByTestId('demo-heading')
        await expect(highlighted).toHaveAttribute('data-highlighted', 'true')
        const accentHeight = await highlighted.evaluate(el => Number.parseFloat(getComputedStyle(el, '::before').height))
        expect(accentHeight).toBeGreaterThan(0)

        // Filled suppresses highlight even when highlighted=true
        await gotoHydrated(page, '/components/heading?filled=true&highlighted=true&isolated=true')
        const filled = page.getByTestId('demo-heading')
        await expect(filled).toHaveAttribute('data-filled', 'true')
        await expect(filled).not.toHaveAttribute('data-highlighted')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 13. Marquee
  // =========================================================================
  test.describe('Marquee', () => {
    test('scrolls horizontally, pauses on hover when enabled, supports reverse and vertical layouts', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Horizontal + pauseOnHover=true
        await gotoHydrated(page, '/components/marquee')
        const marquee = page.getByTestId('demo-marquee')
        const tracks = marquee.locator('> div')
        await expect(tracks).toHaveCount(4)

        const initial = await tracks.first().evaluate(el => {
          const cs = getComputedStyle(el)

          return {
            animName: cs.animationName,
            animDir: cs.animationDirection,
            playState: cs.animationPlayState,
          }
        })
        expect(initial.animName).toMatch(/marquee/)
        expect(initial.animDir).toBe('normal')
        expect(initial.playState).toBe('running')

        await marquee.hover()
        await expect
          .poll(() => tracks.first().evaluate(el => getComputedStyle(el).animationPlayState))
          .toBe('paused')

        // pauseOnHover=false stays running on hover
        await gotoHydrated(page, '/components/marquee?pauseOnHover=false')
        const noPauseMarquee = page.getByTestId('demo-marquee')
        await noPauseMarquee.hover()
        const playState = await noPauseMarquee.locator('> div').first().evaluate(el => getComputedStyle(el).animationPlayState)
        expect(playState).toBe('running')

        // Reverse direction
        await gotoHydrated(page, '/components/marquee?preset=reverse&isolated=true')
        const revDir = await page.getByTestId('demo-marquee').locator('> div').first().evaluate(el => getComputedStyle(el).animationDirection)
        expect(revDir).toBe('reverse')

        // Vertical layout
        await gotoHydrated(page, '/components/marquee?preset=vertical&isolated=true')
        const vert = await page.getByTestId('demo-marquee').evaluate(el => ({
          flexDir: getComputedStyle(el).flexDirection,
          animName: getComputedStyle(el.firstElementChild).animationName,
        }))
        expect(vert.flexDir).toBe('column')
        expect(vert.animName).toMatch(/marquee-vertical/)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 14. Item
  // =========================================================================
  test.describe('Item', () => {
    test('handles interactive clicks, button tag semantics, readonly, disabled, and noHoverEffect states', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        // Default interactive div
        await gotoHydrated(page, '/components/item')
        const item = page.getByTestId('demo-item')
        await expect(item).toHaveAttribute('data-slot', 'item')
        await expect(item.locator('.focus-helper')).toHaveCount(1)

        await item.click()
        await expect(page.getByTestId('model-value')).toContainText('clicks: 1')

        // Button tag gets default type="button" and native disabled when disabled=true
        await gotoHydrated(page, '/components/item?tag=button')
        await expect(item).toHaveAttribute('type', 'button')
        await item.click()
        await expect(page.getByTestId('model-value')).toContainText('clicks: 1 | tag: button')

        await gotoHydrated(page, '/components/item?tag=button&disabled=true')
        await expect(item).toBeDisabled()
        await expect(item).toHaveAttribute('aria-disabled', 'true')
        await expect(item).toHaveAttribute('data-disabled', 'true')
        await expect(item.locator('.focus-helper')).toHaveCount(0)

        // Readonly removes focus-helper & uses default cursor
        await gotoHydrated(page, '/components/item?preset=readonly')
        await expect(item).toHaveAttribute('data-readonly', 'true')
        await expect(item.locator('.focus-helper')).toHaveCount(0)
        const roCursor = await item.evaluate(el => getComputedStyle(el).cursor)
        expect(roCursor).toBe('default')

        // noHoverEffect removes focus-helper while remaining clickable
        await gotoHydrated(page, '/components/item?noHoverEffect=true')
        await expect(item.locator('.focus-helper')).toHaveCount(0)
        await item.click()
        await expect(page.getByTestId('model-value')).toContainText('clicks: 1')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })
})
