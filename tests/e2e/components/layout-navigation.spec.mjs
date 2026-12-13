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

test.describe('Gentl UI Layout & Navigation Components', () => {
  test('Tabs: click & keyboard navigation, no-nav, dynamic close skips disabled, overflow jump scrolls active tab', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/tabs')

      const demoTabs = page.getByTestId('demo-tabs')
      await expect(demoTabs).toBeVisible()
      await expect(page.getByTestId('model-value')).toContainText('overview')

      // Tablist sits above panels visually and in DOM order
      const listRect = await demoTabs.getByRole('tablist').boundingBox()
      const panelRect = await demoTabs.getByRole('tabpanel').boundingBox()
      expect(listRect.y + listRect.height).toBeLessThanOrEqual(panelRect.y + 1)

      // Click switching
      await demoTabs.getByRole('tab', { name: 'Members' }).click()
      await expect(page.getByTestId('model-value')).toContainText('members')
      await expect(demoTabs.getByRole('tabpanel')).toContainText('Manage roles, invitations, and permissions.')

      // Keyboard roving focus + Enter activation
      await demoTabs.getByRole('tab', { name: 'Members' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(demoTabs.getByRole('tab', { name: 'Billing' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('model-value')).toContainText('billing')

      await page.keyboard.press('Home')
      await expect(demoTabs.getByRole('tab', { name: 'Overview' })).toBeFocused()
      await page.keyboard.press('End')
      await expect(demoTabs.getByRole('tab', { name: 'Billing' })).toBeFocused()

      // Hidden nav preset
      await page.getByTestId('preset-no-nav').click()
      await expect(demoTabs.getByRole('tablist')).toHaveCount(0)
      await page.getByTestId('preset-default').click()
      await expect(demoTabs.getByRole('tablist')).toBeVisible()
      await expect(demoTabs).toHaveAttribute('data-variant', 'underline')

      // Variants keep the same tablist semantics
      for (const variant of ['segmented', 'pills']) {
        await page.getByTestId(`preset-${variant}`).click()
        await expect(demoTabs).toHaveAttribute('data-variant', variant)
        await demoTabs.getByRole('tab', { name: 'Members' }).click()
        await expect(demoTabs.getByRole('tab', { name: 'Members' })).toHaveAttribute('aria-selected', 'true')
        await expect(demoTabs.getByRole('tab', { name: 'Members' })).toHaveAttribute('data-state', 'active')
      }
      await page.getByTestId('preset-default').click()

      // Dynamic & disabled tabs section
      const dynamicSection = page.locator('#dynamic-tabs')
      await dynamicSection.scrollIntoViewIfNeeded()

      const archiveTab = dynamicSection.getByRole('tab', { name: /Archive/ })
      await expect(archiveTab).toBeDisabled()

      // Add View #1 (inserted after disabled Archive) then close it -> must skip Archive and pick Drafts
      await dynamicSection.getByRole('button', { name: 'Add tab' }).click()
      await expect(dynamicSection.locator('.model-readout')).toContainText('open: 4 · active: "custom-1"')

      await dynamicSection.getByRole('button', { name: 'Close View #1' }).click()
      await expect(dynamicSection.locator('.model-readout')).toContainText('open: 3 · active: "drafts"')
      await expect(archiveTab).toHaveAttribute('aria-selected', 'false')

      // Close Drafts -> falls back to Inbox
      await dynamicSection.getByRole('button', { name: 'Close Drafts' }).click()
      await expect(dynamicSection.locator('.model-readout')).toContainText('open: 2 · active: "inbox"')

      // Reset restores 3 tabs
      await dynamicSection.getByRole('button', { name: 'Reset tabs' }).click()
      await expect(dynamicSection.locator('.model-readout')).toContainText('open: 3 · active: "inbox"')

      // Overflowing 14-tab strip: programmatic jumps scroll active tab into view
      const overflowSection = page.locator('#overflow-tabs')
      await overflowSection.scrollIntoViewIfNeeded()
      const overflowContent = overflowSection.locator('.scroller-horizontal .content')

      await overflowSection.getByRole('button', { name: 'Last (#14)' }).click()
      await expect(overflowSection.locator('.model-readout')).toContainText('tab-14')
      await expect.poll(async () => {
        return overflowContent.evaluate(el => {
          const active = el.querySelector('[aria-selected="true"]')
          if (!active) {
            return false
          }
          const cr = el.getBoundingClientRect()
          const tr = active.getBoundingClientRect()

          return el.scrollLeft > 0 && tr.left >= cr.left - 1 && tr.right <= cr.right + 1
        })
      }).toBe(true)

      await overflowSection.getByRole('button', { name: 'Middle (#7)' }).click()
      await expect(overflowSection.locator('.model-readout')).toContainText('tab-7')
      await expect.poll(async () => {
        return overflowContent.evaluate(el => {
          const active = el.querySelector('[aria-selected="true"]')
          if (!active) {
            return false
          }
          const cr = el.getBoundingClientRect()
          const tr = active.getBoundingClientRect()

          return tr.left >= cr.left - 1 && tr.right <= cr.right + 1
        })
      }).toBe(true)

      await overflowSection.getByRole('button', { name: 'First (#1)' }).click()
      await expect(overflowSection.locator('.model-readout')).toContainText('tab-1')
      await expect.poll(() => overflowContent.evaluate(el => Math.round(el.scrollLeft))).toBe(0)

      // HorizontalScroller right arrow advances strip
      await overflowSection.locator('button[name="scroll-right"]').click()
      await expect.poll(() => overflowContent.evaluate(el => el.scrollLeft)).toBeGreaterThan(0)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Collapse: open/close, keyboard, loading/no-icon presets, accordion header actions, nested auto-adjust-height', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/collapse')

      const demoCollapse = page.getByTestId('demo-collapse')
      const header = demoCollapse.locator('[data-slot="header"]')
      const content = demoCollapse.locator('[data-slot="content"]')

      await expect(demoCollapse).toHaveAttribute('data-state', 'open')
      await expect(header).toHaveAttribute('aria-expanded', 'true')

      // Click toggle closed & keyboard Enter reopen
      await header.click()
      await expect(demoCollapse).toHaveAttribute('data-state', 'closed')
      await expect(content).toHaveAttribute('hidden', 'until-found')

      await header.focus()
      await page.keyboard.press('Enter')
      await expect(demoCollapse).toHaveAttribute('data-state', 'open')

      // Loading and no-expand-icon presets
      const headerHeight = (await header.boundingBox()).height
      await page.getByTestId('preset-loading').click()
      await expect(header.locator('[data-slot="loader"]')).toBeVisible()
      expect((await header.boundingBox()).height).toBe(headerHeight)

      await page.getByTestId('preset-no-icon').click()
      await expect(demoCollapse.locator('[data-slot="expand-icon"]')).toHaveCount(0)

      // Controlled single-open accordion with non-collapsing header actions
      const accordionSection = page.locator('#accordion-and-nested')
      await accordionSection.scrollIntoViewIfNeeded()

      const accordionGroup = accordionSection.locator('.collapse-group').first()
      const accordionReadout = accordionGroup.locator('.model-readout')
      await expect(accordionReadout).toContainText('open: routing')

      // Click Test button on closed 2nd panel: increments counter without opening panel
      const secondTestBtn = accordionGroup.getByRole('button', { name: /^Test/ }).nth(1)
      await secondTestBtn.click()
      await expect(secondTestBtn).toContainText('Tested (1)')
      await expect(accordionReadout).toContainText('open: routing')

      // Click 2nd panel header: switches open panel from routing -> webhooks
      await accordionGroup.locator('[data-slot="header"]').nth(1).click()
      await expect(accordionReadout).toContainText('open: webhooks')
      await expect(accordionGroup.locator('[data-slot="collapse"]').first()).toHaveAttribute('data-state', 'closed')
      await expect(accordionGroup.locator('[data-slot="collapse"]').nth(1)).toHaveAttribute('data-state', 'open')

      // Nested auto-adjust-height collapse expands & shrinks outer cleanly back to auto
      const nestedGroup = accordionSection.locator('.collapse-group').nth(1)
      const outerContent = nestedGroup.locator('[data-slot="collapse"]').first().locator('> [data-slot="content"]')
      const innerCollapse = nestedGroup.locator('[data-slot="collapse"]').nth(1)
      const innerHeader = innerCollapse.locator('[data-slot="header"]')

      // Every frame of a nested toggle, the outer panel holds the whole nested Collapse (it follows the
      // nested animation instead of animating each step of it from a stale height)
      const toggleNested = async () => {
        await outerContent.evaluate(outer => {
          const inner = outer.querySelector('[data-slot="collapse"]')
          window.__nestedOverflow = new Promise(resolve => {
            let worst = 0
            const start = performance.now()
            const frame = () => {
              worst = Math.max(worst, inner.getBoundingClientRect().bottom - outer.getBoundingClientRect().bottom)
              if (performance.now() - start < 500) {
                requestAnimationFrame(frame)
              } else {
                resolve(Math.round(worst))
              }
            }
            requestAnimationFrame(frame)
          })
        })
        await innerHeader.click()

        return page.evaluate(() => window.__nestedOverflow)
      }

      const heightBefore = await outerContent.evaluate(el => Math.round(el.getBoundingClientRect().height))
      expect(await toggleNested()).toBeLessThanOrEqual(0)
      await expect(innerCollapse).toHaveAttribute('data-state', 'open')
      await expect.poll(async () => {
        return outerContent.evaluate(el => ({
          grown: el.getBoundingClientRect().height > 190,
          auto: el.style.getPropertyValue('--collapse-height') === 'auto',
        }))
      }).toEqual({ grown: true, auto: true })

      expect(await toggleNested()).toBeLessThanOrEqual(0)
      await expect(innerCollapse).toHaveAttribute('data-state', 'closed')
      await expect.poll(async () => {
        return outerContent.evaluate(el => ({
          height: Math.round(el.getBoundingClientRect().height),
          auto: el.style.getPropertyValue('--collapse-height') === 'auto',
        }))
      }).toEqual({ height: heightBefore, auto: true })

      // (the reopen of the bug report: expand, collapse, expand again)
      expect(await toggleNested()).toBeLessThanOrEqual(0)
      await expect(innerCollapse).toHaveAttribute('data-state', 'open')
      await innerHeader.click()
      await expect(innerCollapse).toHaveAttribute('data-state', 'closed')

      // A content change animates the outer panel to the new height, clipped (no scrollbar) until it ends
      await expect(innerCollapse.locator('[data-slot="content"]')).toHaveAttribute('hidden', 'until-found')
      await expect(innerCollapse.locator('[data-slot="content"]')).not.toHaveAttribute('data-ending-style')
      const resizeOverflow = await outerContent.evaluate(outer => new Promise(resolve => {
        const seen = new Set()
        const added = document.createElement('div')
        added.style.blockSize = '120px'
        outer.querySelector('.nested-body').append(added)
        const start = performance.now()
        const frame = () => {
          if (outer.style.getPropertyValue('--collapse-height') !== 'auto') {
            seen.add(getComputedStyle(outer).overflowY)
          }
          if (performance.now() - start < 500) {
            requestAnimationFrame(frame)
          } else {
            added.remove()
            resolve([...seen])
          }
        }
        requestAnimationFrame(frame)
      }))
      expect(resizeOverflow).toEqual(['clip'])

      // With no transition (reduced motion) no `transitionend` comes: the outer panel follows its content
      // after each change instead of keeping a stale height
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const state of ['open', 'closed']) {
        await innerHeader.click()
        await expect(innerCollapse).toHaveAttribute('data-state', state)
        await expect.poll(async () => {
          return outerContent.evaluate(el => el.style.getPropertyValue('--collapse-height'))
        }).toBe('auto')
      }
      await expect.poll(async () => {
        return outerContent.evaluate(el => Math.round(el.getBoundingClientRect().height))
      }).toBe(heightBefore)
      await page.emulateMedia({ reducedMotion: null })

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Stepper: orientations, labelPlacement, linear, error, disabled, and validated wizard', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/stepper')

      const demoStepper = page.getByTestId('demo-stepper')
      await expect(page.getByTestId('model-value')).toContainText('account')
      await expect(page.getByTestId('stepper-prev')).toBeDisabled()

      // Step progression via Next and step header click
      await page.getByTestId('stepper-next').click()
      await expect(page.getByTestId('model-value')).toContainText('billing')
      await expect(demoStepper.locator('[data-slot="item"]').first()).toHaveAttribute('data-state', 'completed')

      // Layout presets
      await page.getByTestId('preset-bottom-labels').click()
      await expect(demoStepper).toHaveAttribute('data-layout', 'horizontalBottom')

      await page.getByTestId('preset-vertical').click()
      await expect(demoStepper).toHaveAttribute('data-layout', 'vertical')

      await page.getByTestId('preset-error').click()
      await expect(demoStepper.locator('[data-slot="item"]').nth(1)).toHaveAttribute('data-state', 'error')

      // Linear mode locks unreached Review step
      await page.getByTestId('preset-linear').click()
      await expect(demoStepper.locator('[data-slot="trigger"]').nth(2)).toBeDisabled()

      // Disabled prop locks all triggers & actions
      await gotoHydrated(page, '/components/stepper?disabled=true')
      for (let i = 0; i < 3; i++) {
        await expect(page.getByTestId('demo-stepper').locator('[data-slot="trigger"]').nth(i)).toBeDisabled()
      }
      await expect(page.getByTestId('stepper-next')).toBeDisabled()

      // Validated linear wizard section
      const wizard = page.locator('#validated-wizard')
      await wizard.scrollIntoViewIfNeeded()

      const projectInput = wizard.locator('input').first()
      const wizardNext = wizard.getByRole('button', { name: 'Next' })
      await expect(wizardNext).toBeDisabled()

      // Typing & clearing to empty string does not crash and re-disables Next
      await projectInput.fill('Gentl Launch')
      await expect(wizardNext).toBeEnabled()
      await projectInput.fill('')
      await expect(wizardNext).toBeDisabled()

      // Advance to Step 2, return to Step 1, clear name -> Step 2 header trigger must also be disabled
      await projectInput.fill('Gentl Launch')
      await wizardNext.click()
      await expect(wizard.locator('.model-readout')).toContainText('step: "checks"')

      await wizard.getByRole('button', { name: 'Back' }).click()
      await expect(wizard.locator('.model-readout')).toContainText('step: "project"')
      await projectInput.fill('')
      await expect(wizard.locator('[data-slot="trigger"]').nth(1)).toBeDisabled()

      // Complete full wizard flow with error block & summary reset
      await projectInput.fill('Gentl Launch')
      await wizardNext.click()
      await expect(wizard.locator('.model-readout')).toContainText('step: "checks"')

      await wizard.getByText('Simulate policy validation error').click()
      await expect(wizard.locator('[data-slot="item"]').nth(1)).toHaveAttribute('data-state', 'error')
      await expect(wizardNext).toBeDisabled()
      await expect(wizard.getByText('Policy check failed')).toBeVisible()

      await wizard.getByText('Simulate policy validation error').click()
      await expect(wizardNext).toBeEnabled()
      await wizardNext.click()
      await expect(wizard.locator('.model-readout')).toContainText('step: "summary"')
      await expect(wizard.locator('.wizard-summary')).toContainText('Gentl Launch')

      await wizard.getByRole('button', { name: 'Confirm & provision' }).click()
      await expect(wizard.getByText('Workspace provisioned')).toBeVisible()

      await wizard.getByRole('button', { name: 'Reset wizard' }).click()
      await expect(wizard.locator('.model-readout')).toContainText('step: "project" · valid: false')
      await expect(wizardNext).toBeDisabled()

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Breadcrumbs: localized links, deep scrollable trail, and #append/#right toolbar composition', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/breadcrumbs')

      const demoBreadcrumbs = page.getByTestId('demo-breadcrumbs')
      await expect(demoBreadcrumbs.locator('a[aria-label="Home"]')).toHaveAttribute('href', '/')
      await expect(demoBreadcrumbs.locator('a', { hasText: 'Components' })).toHaveAttribute('href', '/components/tabs')
      await expect(demoBreadcrumbs.locator('[aria-current="page"]')).toContainText('Layout & Navigation')

      // Deep trail overflows horizontally inside HorizontalScroller
      await page.getByTestId('preset-deep-trail').click()
      await expect.poll(async () => {
        return demoBreadcrumbs.locator('.scroller-horizontal .content').evaluate(el => el.scrollWidth > el.clientWidth)
      }).toBe(true)

      // Slots preset renders #append and #right
      await page.getByTestId('preset-with-slots').click()
      await expect(demoBreadcrumbs.getByText('v2.3')).toBeVisible()
      await expect(page.getByTestId('breadcrumbs-right-slot')).toContainText('3 levels')

      // Single crumb preset
      await page.getByTestId('preset-single-crumb').click()
      await expect(page.getByTestId('model-value')).toContainText('crumbs: 1 (+ home = 2)')

      // Toolbar composition section
      const toolbarSection = page.locator('#toolbar-composition')
      await toolbarSection.scrollIntoViewIfNeeded()
      await expect(toolbarSection.locator('.model-readout')).toContainText('status: Published')

      await toolbarSection.getByRole('button', { name: 'Unpublish' }).click()
      await expect(toolbarSection.locator('.model-readout')).toContainText('status: Draft · last action: Status set to Draft')

      await toolbarSection.getByRole('button', { name: 'Share' }).click()
      await expect(toolbarSection.locator('.model-readout')).toContainText('Shared spec link')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('ScrollArea: vertical scroll, overlay scrollbars, Both axes preset, stickToEnd, dynamic content sync, scrollToBottom', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/scroll-area')

      const demoScrollArea = page.getByTestId('demo-scroll-area')
      const viewport = demoScrollArea.locator('[data-slot="scroll-area-viewport"]')
      const scrollbar = axis => demoScrollArea.locator(`[data-slot="scroll-area-scrollbar"][data-orientation="${axis}"]`)
      await expect(demoScrollArea).toHaveAttribute('data-overflow-y', '')
      await expect(demoScrollArea).not.toHaveAttribute('data-overflow-x', '')
      await expect(scrollbar('horizontal')).toHaveCount(0)

      // The scrollbar overlays the content (no layout width) and shows while hovering
      await expect.poll(() => viewport.evaluate(el => el.offsetWidth - el.clientWidth)).toBe(0)
      await expect(scrollbar('vertical')).not.toHaveAttribute('data-visible', '')
      await viewport.hover()
      await expect(scrollbar('vertical')).toHaveAttribute('data-visible', '')

      // scrollToBottom() scrolls cleanly
      await page.getByTestId('scroll-to-bottom-btn').click()
      await expect.poll(() => viewport.evaluate(el => el.scrollTop)).toBeGreaterThan(200)
      await expect(demoScrollArea).toHaveAttribute('data-at-end', '')

      // The thumb follows the scroll position: at the bottom it touches the track's end
      await expect.poll(() => scrollbar('vertical').evaluate(bar => {
        const track = bar.getBoundingClientRect()
        const thumb = bar.querySelector('[data-slot="scroll-area-thumb"]').getBoundingClientRect()

        return Math.round(track.bottom - thumb.bottom)
      })).toBeLessThanOrEqual(3)

      // Switching to Both axes adds the horizontal scrollbar
      await page.getByTestId('preset-both-axes').click()
      await expect(demoScrollArea).toHaveAttribute('data-overflow-x', '')
      await expect(demoScrollArea).toHaveAttribute('data-overflow-y', '')
      await expect.poll(() => scrollbar('horizontal').evaluate(bar => {
        return bar.querySelector('[data-slot="scroll-area-thumb"]').getBoundingClientRect().width
      })).toBeGreaterThan(20)

      // Always visible preset shows the scrollbar without hovering
      await page.getByTestId('preset-always').click()
      await page.mouse.move(0, 0)
      await expect(scrollbar('vertical')).toHaveAttribute('data-visible', '')

      // Compact preset removes vertical overflow
      await page.getByTestId('preset-compact').click()
      await expect(demoScrollArea).not.toHaveAttribute('data-overflow-y', '')

      // Dynamic content sync & wide grid section
      const dynSection = page.locator('#dynamic-and-wide')
      await dynSection.scrollIntoViewIfNeeded()

      const liveArea = dynSection.locator('[data-slot="scroll-area"]').first()
      const liveViewport = liveArea.locator('[data-slot="scroll-area-viewport"]')
      const wideArea = dynSection.locator('[data-slot="scroll-area"]').nth(1)

      const initialScrollHeight = await liveViewport.evaluate(el => el.scrollHeight)
      await dynSection.getByRole('button', { name: 'Add 5' }).click()
      await expect.poll(() => liveViewport.evaluate(el => el.scrollHeight)).toBeGreaterThan(initialScrollHeight)
      await expect(liveArea).toHaveAttribute('data-overflow-y', '')

      await dynSection.getByRole('button', { name: 'Scroll to bottom' }).click()
      await expect.poll(() => liveViewport.evaluate(el => el.scrollTop)).toBeGreaterThan(100)

      // Remove rows until content fits: the overflow (and its scrollbar) goes away
      await dynSection.getByRole('button', { name: 'Remove 5' }).click()
      await dynSection.getByRole('button', { name: 'Remove 5' }).click()
      await expect(liveArea).not.toHaveAttribute('data-overflow-y', '')
      await expect(liveArea.locator('[data-slot="scroll-area-scrollbar"]')).toBeHidden()

      // Wide grid overflows on both axes
      await expect(wideArea).toHaveAttribute('data-overflow-x', '')
      await expect(wideArea).toHaveAttribute('data-overflow-y', '')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('ScrollArea: stickToEnd keeps the end in view as content grows', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/scroll-area?preset=stick-to-end')

      const demoScrollArea = page.getByTestId('demo-scroll-area')
      const viewport = demoScrollArea.locator('[data-slot="scroll-area-viewport"]')
      await expect(demoScrollArea).toHaveAttribute('data-sticking', '')
      await expect.poll(() => viewport.evaluate(el => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThanOrEqual(1)

      // More rows: still at the end
      const itemCount = page.getByTestId('control-itemCount').locator('input')
      await itemCount.fill('30')
      await itemCount.press('Enter')
      await expect(page.getByTestId('model-value')).toContainText('items: 30')
      await expect.poll(() => viewport.evaluate(el => Math.round(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThanOrEqual(1)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('HorizontalScroller: arrow click, wheel scrolling, noWheelScroll, centered outside arrows, disabled when fitting', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/horizontal-scroller')

      const demoScroller = page.getByTestId('demo-horizontal-scroller')
      await expect(demoScroller).toHaveClass(/is-overflown/)

      // Fast single click on right arrow scrolls immediately
      await demoScroller.locator('button[name="scroll-right"]').click()
      await expect.poll(() => demoScroller.locator('.content').evaluate(el => el.scrollLeft)).toBeGreaterThan(0)
      await expect(page.getByTestId('model-value')).not.toContainText('scrollPosition: 0px')

      // Wheel scroll converts vertical deltaY to horizontal scroll
      const beforeWheel = await demoScroller.locator('.content').evaluate(el => el.scrollLeft)
      const box = await demoScroller.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.wheel(0, 120)
      await expect.poll(() => demoScroller.locator('.content').evaluate(el => el.scrollLeft)).toBeGreaterThan(beforeWheel)

      // Outside arrows are vertically centered relative to the container
      await page.getByTestId('preset-outside').click()
      const alignment = await demoScroller.evaluate(el => {
        const cr = el.getBoundingClientRect()
        const cMidY = cr.top + cr.height / 2
        const lRect = el.querySelector('.arrow--left button').getBoundingClientRect()
        const rRect = el.querySelector('.arrow--right button').getBoundingClientRect()

        return {
          leftOffset: Math.abs((lRect.top + lRect.height / 2) - cMidY),
          rightOffset: Math.abs((rRect.top + rRect.height / 2) - cMidY),
        }
      })
      expect(alignment.leftOffset).toBeLessThanOrEqual(1)
      expect(alignment.rightOffset).toBeLessThanOrEqual(1)

      // noWheelScroll prevents vertical wheel conversion
      await page.getByTestId('preset-no-wheel').click()
      await demoScroller.locator('.content').evaluate(el => {
        el.scrollLeft = 0
      })
      await expect(page.getByTestId('model-value')).toContainText('scrollPosition: 0px')
      const box2 = await demoScroller.boundingBox()
      await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2)
      await page.mouse.wheel(0, 140)
      await page.waitForTimeout(150)
      await expect(page.getByTestId('model-value')).toContainText('scrollPosition: 0px')

      // Fits (no overflow) disables outside arrows
      await page.getByTestId('preset-fits').click()
      await expect(demoScroller.locator('button[name="scroll-left"]')).toBeDisabled()
      await expect(demoScroller.locator('button[name="scroll-right"]')).toBeDisabled()

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('VerticalScroller: arrow click, keyboard scroll, centered outside arrows, disabled when fitting', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/vertical-scroller')

      const demoScroller = page.getByTestId('demo-vertical-scroller')
      await expect(demoScroller).toHaveClass(/is-overflown/)

      // Fast click on bottom arrow scrolls immediately & syncs v-model:scroll-position
      await demoScroller.locator('button[name="scroll-bottom"]').click()
      await expect.poll(() => demoScroller.locator('.content').evaluate(el => el.scrollTop)).toBeGreaterThan(0)
      await expect(page.getByTestId('model-value')).not.toContainText('scrollPosition: 0px')

      // Outside arrows are horizontally centered
      await page.getByTestId('preset-outside').click()
      const alignment = await demoScroller.evaluate(el => {
        const cr = el.getBoundingClientRect()
        const cMidX = cr.left + cr.width / 2
        const tRect = el.querySelector('.arrow--top button').getBoundingClientRect()
        const bRect = el.querySelector('.arrow--bottom button').getBoundingClientRect()

        return {
          topOffset: Math.abs((tRect.left + tRect.width / 2) - cMidX),
          bottomOffset: Math.abs((bRect.left + bRect.width / 2) - cMidX),
        }
      })
      expect(alignment.topOffset).toBeLessThanOrEqual(1)
      expect(alignment.bottomOffset).toBeLessThanOrEqual(1)

      // Keyboard Enter on bottom arrow advances scroll
      const beforeKey = await demoScroller.locator('.content').evaluate(el => el.scrollTop)
      const bottomBtn = demoScroller.locator('button[name="scroll-bottom"]')
      await bottomBtn.focus()
      await page.keyboard.press('Enter')
      await expect.poll(() => demoScroller.locator('.content').evaluate(el => el.scrollTop)).toBeGreaterThan(beforeKey)

      // Fits (no overflow) disables outside arrows
      await page.getByTestId('preset-fits').click()
      await expect(demoScroller.locator('button[name="scroll-top"]')).toBeDisabled()
      await expect(demoScroller.locator('button[name="scroll-bottom"]')).toBeDisabled()

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Section: 0px title/subtitle alignment, titleElement, dense, loading, fieldset, and settings composition', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/section')

      const demoSection = page.getByTestId('demo-section')
      const align = await demoSection.evaluate(el => {
        const title = el.querySelector('[data-slot="heading"], [data-slot="title"]')
        const subtitle = el.querySelector('[data-slot="subtitle"]')
        const content = el.querySelector('[data-slot="content"]')

        return {
          titleVsSubtitle: Math.abs(Math.round(title.getBoundingClientRect().left - subtitle.getBoundingClientRect().left)),
          titleVsContent: Math.abs(Math.round(title.getBoundingClientRect().left - content.getBoundingClientRect().left)),
        }
      })
      expect(align).toEqual({ titleVsSubtitle: 0, titleVsContent: 0 })

      // Fieldset preset renders semantic <fieldset> + <legend> + <h3>
      await page.getByTestId('preset-fieldset').click()
      await expect.poll(() => demoSection.evaluate(el => ({
        tag: el.tagName,
        hasLegend: !!el.querySelector('legend'),
        hasH3: !!el.querySelector('legend h3[data-slot="title"]'),
      }))).toEqual({ tag: 'FIELDSET', hasLegend: true, hasH3: true })

      // Dense preset applies zero padding
      await page.getByTestId('preset-dense').click()
      await expect(demoSection).toHaveAttribute('data-dense', 'true')
      await expect.poll(() => demoSection.evaluate(el => getComputedStyle(el).paddingTop)).toBe('0px')

      // Loading preset sets aria-busy and displays skeleton overlay
      await page.getByTestId('preset-loading').click()
      await expect(demoSection).toHaveAttribute('aria-busy', 'true')
      await expect(demoSection.locator('[data-slot="skeleton"]')).toBeVisible()

      // Settings composition section async save + reset
      const settingsSection = page.locator('#settings-composition')
      await settingsSection.scrollIntoViewIfNeeded()
      const workspaceInput = settingsSection.locator('input').first()
      await workspaceInput.fill('Updated HQ')

      await settingsSection.getByRole('button', { name: 'Save changes' }).click()
      await expect(settingsSection.locator('.model-readout')).toContainText('saving...')
      await expect(settingsSection.locator('[data-slot="section"]').first()).toHaveAttribute('aria-busy', 'true')
      await expect(settingsSection.locator('.model-readout')).toContainText('saved (rev 1)')

      await settingsSection.getByRole('button', { name: 'Reset' }).click()
      await expect(workspaceInput).toHaveValue('Gentl Europe HQ')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('MiniCard: formatted types, history popover, emptyValueString, linked modified history does not navigate, summary grid', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/mini-card')

      const demoCard = page.getByTestId('demo-mini-card')
      await expect(demoCard).toContainText('Monthly revenue')
      await expect(demoCard.locator('[data-slot="value"]')).toContainText('24,850.50')

      // Modified & previous value history menu
      await page.getByTestId('preset-modified').click()
      await expect(demoCard).toHaveAttribute('data-modified', 'true')
      await expect(demoCard.locator('[data-slot="previous-value"]')).toContainText('129.00')

      await demoCard.locator('[data-slot="history"] button').click()
      const historyPopover = page.locator('.menu, [data-slot="menu"]').filter({ hasText: '119.00' }).first()
      await expect(historyPopover).toBeVisible()
      await page.keyboard.press('Escape')

      // Date link preset renders UILink
      await page.getByTestId('preset-date-link').click()
      const linkVal = demoCard.locator('a[data-slot="value"]')
      await expect(linkVal).toHaveAttribute('href', '/components/section')
      await expect(linkVal).toContainText('12/09/2026')

      // Empty fallback via direct preset URL
      await gotoHydrated(page, '/components/mini-card?preset=empty')
      await expect(page.getByTestId('demo-mini-card').locator('[data-slot="value"]')).toContainText('No data')

      // Regression: linked + modified MiniCard history button opens menu without navigating away
      await gotoHydrated(page, '/components/mini-card?label=Price&value=149.9&dataType=currency&originalValue=119.0&withLink=true')
      const linkedCard = page.getByTestId('demo-mini-card')
      await expect(linkedCard.locator('a[data-slot="value"]')).toHaveAttribute('href', '/components/section')
      await linkedCard.locator('[data-slot="history"] button').click()
      await expect(page).toHaveURL(/\/components\/mini-card/)
      await expect(page.locator('.menu, [data-slot="menu"]').filter({ hasText: '119.00' }).first()).toBeVisible()
      await page.keyboard.press('Escape')

      // Record summary grid section
      const summarySection = page.locator('#record-summary-grid')
      await summarySection.scrollIntoViewIfNeeded()
      await expect(summarySection.locator('[data-slot="mini-card"]')).toHaveCount(5)
      await expect(summarySection.locator('[data-slot="mini-card"]').nth(0)).toContainText('54,600.00')
      await expect(summarySection.locator('[data-slot="mini-card"]').nth(4)).toContainText('Alex Novak')

      // Toggle off Edit & diff mode -> shows baseline + empty fallback "Unassigned"
      await summarySection.getByText('Edit & diff mode').click()
      await expect(summarySection.locator('[data-slot="mini-card"]').nth(0)).toContainText('48,200.00')
      await expect(summarySection.locator('[data-slot="mini-card"]').nth(4)).toContainText('Unassigned')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Separator: horizontal, inset, vertical stretch, decorative, and labeled divider height', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/separator')

      const demoSep = page.getByTestId('demo-separator')
      await expect(demoSep).toHaveAttribute('role', 'separator')
      await expect(demoSep).toHaveAttribute('aria-orientation', 'horizontal')
      const hBox = await demoSep.boundingBox()
      expect(hBox.width).toBeGreaterThan(200)
      expect(hBox.height).toBeLessThanOrEqual(2)

      // Horizontal inset + spaced
      await page.getByTestId('preset-inset').click()
      await expect(demoSep).toHaveAttribute('data-inset', 'true')
      await expect(demoSep).toHaveAttribute('data-spaced', 'true')

      // Vertical flex-stretch
      await page.getByTestId('preset-vertical').click()
      await expect(demoSep).toHaveAttribute('aria-orientation', 'vertical')
      const vBox = await demoSep.boundingBox()
      expect(vBox.height).toBeGreaterThan(24)
      expect(await demoSep.evaluate(el => getComputedStyle(el).borderRightWidth)).toBe('1px')

      // Decorative removes separator role & aria-orientation
      await page.getByTestId('preset-vertical-inset').click()
      await expect(demoSep).toHaveAttribute('role', 'none')
      await expect(demoSep).not.toHaveAttribute('aria-orientation', /.+/)

      // Labeled OR divider keeps real height & draws ::before/::after border lines
      const labeledMetrics = await page.locator('#compositions .labeled-divider-demo').evaluate(el => {
        const sep = el.querySelector('[data-slot="separator"]')
        const badge = el.querySelector('.divider-badge')
        const before = getComputedStyle(sep, '::before')
        const after = getComputedStyle(sep, '::after')

        return {
          sepHeight: Math.round(sep.getBoundingClientRect().height),
          badgeHeight: Math.round(badge.getBoundingClientRect().height),
          beforeBorder: before.borderBottomWidth,
          afterBorder: after.borderBottomWidth,
        }
      })
      expect(labeledMetrics.badgeHeight).toBeGreaterThanOrEqual(14)
      expect(labeledMetrics.sepHeight).toBeGreaterThanOrEqual(labeledMetrics.badgeHeight)
      expect(labeledMetrics.beforeBorder).toBe('1px')
      expect(labeledMetrics.afterBorder).toBe('1px')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Burger: v-model open/close, keyboard toggle, a11y attributes, and sizes xs-lg', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/burger')

      const demoBurger = page.getByTestId('demo-burger')
      await expect(demoBurger).toHaveAttribute('aria-expanded', 'false')
      await expect(demoBurger).toHaveAttribute('aria-label', 'Menu')

      const pathBurger = await demoBurger.locator('path').getAttribute('d')
      await demoBurger.click()
      await expect(demoBurger).toHaveAttribute('aria-expanded', 'true')
      await expect(page.getByTestId('model-value')).toContainText('v-model: true')
      const pathX = await demoBurger.locator('path').getAttribute('d')
      expect(pathX).not.toBe(pathBurger)

      // Keyboard Space toggles back to closed
      await demoBurger.focus()
      await page.keyboard.press('Space')
      await expect(demoBurger).toHaveAttribute('aria-expanded', 'false')

      // Sizes scale monotonically across xs -> sm -> md -> lg
      const widths = {}
      for (const size of ['xs', 'sm', 'md', 'lg']) {
        await gotoHydrated(page, `/components/burger?size=${size}`)
        widths[size] = Math.round((await page.getByTestId('demo-burger').boundingBox()).width)
      }
      expect(widths.xs).toBeLessThan(widths.sm)
      expect(widths.sm).toBeLessThan(widths.md)
      expect(widths.md).toBeLessThan(widths.lg)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('MainBar: title/subtitle, breadcrumbs, CRUD actions, loading preset, and custom slots', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/main-bar')

      const demoMainBar = page.getByTestId('demo-main-bar')
      await expect(demoMainBar).toContainText('Project Settings')
      await expect(demoMainBar).toContainText('Manage workspace permissions and billing metadata')
      await expect(demoMainBar.locator('[data-slot="breadcrumbs"]')).toBeVisible()

      // Save emits @save
      await demoMainBar.getByRole('button', { name: 'Save' }).click()
      await expect(page.getByTestId('playground-events')).toContainText('@save')

      // Delete opens confirmation popover
      await demoMainBar.getByRole('button', { name: 'Delete' }).click()
      await expect(page.locator('.menu, [role="dialog"]').filter({ hasText: /Delete|Confirm|Yes/i }).first()).toBeVisible()
      await page.keyboard.press('Escape')

      // Archive, restore, and loading presets
      await page.getByTestId('preset-archive').click()
      await expect(demoMainBar.getByRole('button', { name: 'Archive' })).toBeVisible()

      await page.getByTestId('preset-restore').click()
      await expect(demoMainBar.getByRole('button', { name: 'Restore' })).toBeVisible()

      await page.getByTestId('preset-loading').click()
      await expect(demoMainBar.locator('[data-slot="breadcrumbs"]')).toHaveCount(0)

      // Custom slots section
      const slotsSection = page.locator('#slots')
      await slotsSection.scrollIntoViewIfNeeded()
      await expect(slotsSection).toContainText('Release v4.2')
      await expect(slotsSection).toContainText('Live')
      await expect(slotsSection).toContainText('Env: eu-central-1')
      await expect(slotsSection).toContainText('Last saved 2m ago')

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Navigation, PageWrapper, PageTitle, and PageDrawer stay contained and clean up shell on route leave', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      // 1. Navigation containment & sticky scroll
      await gotoHydrated(page, '/components/navigation')
      const assertNavContained = async () => {
        const result = await page.evaluate(() => {
          const frame = document.querySelector('.nav-containment-frame')?.getBoundingClientRect()
          const nav = document.querySelector('[data-testid="demo-navigation"]')?.getBoundingClientRect()

          return Boolean(
            frame
            && nav
            && nav.left >= frame.left - 1
            && nav.right <= frame.right + 1
            && nav.top >= frame.top - 1
            && nav.bottom <= frame.bottom + 1,
          )
        })
        expect(result).toBe(true)
      }

      await assertNavContained()
      await page.locator('.nav-scroll-viewport').evaluate(el => {
        el.scrollTop = 180
      })
      await assertNavContained()

      await page.getByTestId('preset-fixed').click()
      await assertNavContained()

      await page.getByTestId('preset-flat').click()
      await expect(page.getByTestId('demo-navigation')).not.toHaveClass(/(?:^|\s)has-shadow(?:\s|$)/)

      // 2. PageWrapper: breadcrumbs, sibling drawer margin/moveContent, pad, loading
      await gotoHydrated(page, '/components/page-wrapper')
      const demoWrapper = page.getByTestId('demo-page-wrapper')
      await expect(demoWrapper.locator('[data-slot="breadcrumbs"]')).toBeVisible()
      await expect(demoWrapper.locator('[data-slot="page-title"]')).toContainText('Customer Overview')

      // Open sibling drawer -> default mode applies marginLeft: 200px
      await page.getByTestId('demo-page-wrapper-drawer-toggle').click()
      await expect.poll(() => demoWrapper.evaluate(el => getComputedStyle(el).marginLeft)).toBe('200px')

      // moveContent preset switches from marginLeft to translateX(200px)
      await page.getByTestId('preset-move-content').click()
      await expect.poll(() => demoWrapper.evaluate(el => ({
        marginLeft: getComputedStyle(el).marginLeft,
        transform: getComputedStyle(el).transform,
      }))).toEqual({
        marginLeft: '0px',
        transform: 'matrix(1, 0, 0, 1, 200, 0)',
      })

      // Nav padded preset applies top margin
      await page.getByTestId('preset-padded').click()
      await expect.poll(() => demoWrapper.evaluate(el => Number.parseFloat(getComputedStyle(el).marginTop))).toBeGreaterThan(0)

      // Loading preset renders loading state
      await page.getByTestId('preset-loading').click()
      await expect(demoWrapper.locator('[data-slot="loading"]')).toBeVisible()

      // 3. PageTitle: full slots, simple, actions, prepend/append
      await gotoHydrated(page, '/components/page-title')
      const demoTitle = page.getByTestId('demo-page-title')
      await expect(demoTitle).toContainText('Billing & Invoices')
      await expect(demoTitle).toContainText('Review monthly charges')
      await demoTitle.getByRole('button', { name: 'New Invoice' }).click()
      await expect(page.getByTestId('playground-events')).toContainText('@add')

      await page.getByTestId('preset-simple').click()
      await expect(demoTitle.locator('button')).toHaveCount(0)

      const prependSection = page.locator('#prepend-append')
      await prependSection.scrollIntoViewIfNeeded()
      await expect(prependSection).toContainText('Security Policy')
      await expect(prependSection).toContainText('Enforced')

      // 4. PageDrawer: containment, toggle, mini, resize drag left & right, filler, click outside
      await gotoHydrated(page, '/components/page-drawer')
      const demoDrawer = page.getByTestId('demo-page-drawer')
      await expect.poll(() => demoDrawer.boundingBox().then(b => Math.round(b.width))).toBe(240)

      // Toggle mini mode via toolbar & expand via bottom drawer toggle
      await page.getByTestId('demo-page-drawer-mini-toggle').click()
      await expect.poll(() => demoDrawer.boundingBox().then(b => Math.round(b.width))).toBe(64)

      await demoDrawer.locator('.page-drawer-bottom button').click()
      await expect.poll(() => demoDrawer.boundingBox().then(b => Math.round(b.width))).toBe(240)

      // Drag resize handle +40px
      const resizerBox = await demoDrawer.locator('.drawer-resizer').boundingBox()
      await page.mouse.move(resizerBox.x + resizerBox.width / 2, resizerBox.y + resizerBox.height / 2)
      await page.mouse.down()
      await page.mouse.move(resizerBox.x + resizerBox.width / 2 + 40, resizerBox.y + resizerBox.height / 2, { steps: 6 })
      await page.mouse.up()
      await expect.poll(() => demoDrawer.boundingBox().then(b => Math.round(b.width))).toBe(280)

      // Right sidebar preset + filler + closeOnClickOutside
      await page.getByTestId('preset-right').click()
      await expect(demoDrawer).toHaveClass(/page-drawer--right/)

      await page.getByTestId('preset-with-filler').click()
      await expect(demoDrawer.locator('.page-drawer-filler')).toBeVisible()

      await page.getByTestId('preset-no-bottom').click()
      await expect(demoDrawer.locator('.page-drawer-bottom')).toHaveCount(0)
      await page.locator('.drawer-preview-body').click()
      await expect(page.getByTestId('model-value')).toContainText('open: false')

      // Route leave check: navigating to home keeps playground shell intact with no stray drawer
      // (the layout's own changelog PageDrawer stays, closed)
      await page.getByTestId('playground-brand').click()
      await expect(page).toHaveURL(/\/$/)
      await expect(page.getByTestId('playground-sidebar')).toBeVisible()
      await expect(page.getByTestId('playground-home')).toBeVisible()
      await expect(page.locator('.page-drawer:not([data-testid="changelog-drawer"])')).toHaveCount(0)
      await expect(page.getByTestId('changelog-drawer')).not.toHaveClass(/is-open/)

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('UILink: internal navigation, active/exact-active, external attrs, disabled blocks click, noActiveLink', async ({ page }) => {
    const guard = attachRuntimeGuards(page)

    try {
      await gotoHydrated(page, '/components/ui-link')
      const demoLink = page.getByTestId('demo-ui-link')
      await expect(demoLink).toHaveAttribute('href', '/components/btn')

      // Active exact preset
      await page.getByTestId('preset-active').click()
      await expect(demoLink).toHaveAttribute('data-state', 'exact-active')
      await expect(demoLink).toHaveAttribute('aria-current', 'page')
      await expect(demoLink).toHaveClass(/router-link-exact-active/)

      // No active state preset
      await page.getByTestId('preset-no-active').click()
      await expect(demoLink).not.toHaveAttribute('data-state', /.+/)
      await expect(demoLink).not.toHaveAttribute('aria-current', /.+/)

      // External preset (direct URL to verify pure UILink contract)
      await gotoHydrated(page, '/components/ui-link?preset=external')
      const extLink = page.getByTestId('demo-ui-link')
      await expect(extLink).toHaveAttribute('href', 'https://nuxt.com')
      await expect(extLink).toHaveAttribute('target', '_blank')
      await expect(extLink).toHaveAttribute('rel', 'noopener noreferrer')

      // Disabled preset omits href, sets aria-disabled/data-disabled/tabindex, and blocks click emit
      await gotoHydrated(page, '/components/ui-link?preset=disabled')
      const disLink = page.getByTestId('demo-ui-link')
      await expect(disLink).not.toHaveAttribute('href', /.+/)
      await expect(disLink).toHaveAttribute('aria-disabled', 'true')
      await expect(disLink).toHaveAttribute('data-disabled', 'true')
      await expect(disLink).toHaveAttribute('tabindex', '-1')
      await disLink.dispatchEvent('click')
      await expect(page.getByTestId('playground-events')).toContainText('No events yet')
      await expect(page).toHaveURL(/\/components\/ui-link/)

      // States comparison section
      const statesSection = page.locator('#states')
      await statesSection.scrollIntoViewIfNeeded()
      await expect(statesSection.locator('a[data-state="exact-active"]')).toContainText('Active exact link')
      await expect(statesSection.locator('a[target="_blank"]')).toHaveAttribute('href', 'https://nuxt.com')
      await expect(statesSection.locator('a[data-disabled="true"]')).toHaveAttribute('aria-disabled', 'true')

      // Internal link actually navigates on click
      await gotoHydrated(page, '/components/ui-link')
      await page.getByTestId('demo-ui-link').click()
      await expect(page).toHaveURL(/\/components\/btn/)
      await expect(page.getByTestId('demo-btn')).toBeVisible()

      guard.assertClean()
    } finally {
      guard.dispose()
    }
  })

  test('Mobile (390x844) & dark mode render layout/navigation components cleanly without horizontal overflow', async ({ browser, baseURL }) => {
    const mobileContext = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })

    try {
      const page = await mobileContext.newPage()
      const guard = attachRuntimeGuards(page)

      const slugs = [
        'tabs',
        'collapse',
        'stepper',
        'breadcrumbs',
        'scroll-area',
        'horizontal-scroller',
        'vertical-scroller',
        'section',
        'mini-card',
        'separator',
        'burger',
        'main-bar',
        'navigation',
        'page-wrapper',
        'page-title',
        'page-drawer',
        'ui-link',
      ]

      for (const slug of slugs) {
        await gotoHydrated(page, `/components/${slug}`)
        await expect(page.getByTestId('playground-stage'), `Stage missing on ${slug}`).toBeVisible()

        const lightOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(lightOverflow, `Light-mode horizontal overflow on ${slug}`).toBeLessThanOrEqual(1)
      }

      // Toggle dark mode via UI toggle and verify representative pages
      await gotoHydrated(page, '/components/tabs')
      const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
      await page.getByTestId('theme-toggle').click()
      await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!initialDark)

      for (const slug of ['tabs', 'stepper', 'horizontal-scroller', 'section', 'page-drawer']) {
        await gotoHydrated(page, `/components/${slug}`)
        await expect(page.getByTestId('playground-stage')).toBeVisible()
        const darkOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(darkOverflow, `Dark-mode horizontal overflow on ${slug}`).toBeLessThanOrEqual(1)
      }

      guard.assertClean()
      guard.dispose()
    } finally {
      await mobileContext.close()
    }
  })
})
