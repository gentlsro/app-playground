import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

/** Waits until the scroll picker's list has stopped scrolling (a smooth scroll or a settle can still be running) */
async function waitForPickerRest(scroller) {
  let last
  await expect.poll(async () => {
    const top = await scroller.evaluate(el => new Promise(resolve => setTimeout(resolve, 150)).then(() => el.scrollTop))
    const rested = top === last
    last = top

    return rested
  }).toBe(true)
}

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

async function dragBy(page, locator, dx, dy, steps = 10) {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()

  const startX = box.x + box.width / 2
  const startY = box.y + box.height / 2

  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + dx, startY + dy, { steps })
  await page.mouse.up()
}

async function dragToPoint(page, locator, targetX, targetY, steps = 12) {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(targetX, targetY, { steps })
  await page.mouse.up()
}

test.describe('Gentl UI Utility Components', () => {
  // =========================================================================
  // 1. DraggableContainer
  // =========================================================================
  test.describe('DraggableContainer', () => {
    test('supports vertical reorder, Escape cancel, Reset order, horizontal auto-scroll, and noDrop', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/draggable-container')
        const container = page.getByTestId('demo-draggable-container')
        const items = container.locator('[data-draggable-item]')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('task-1 → task-2 → task-3 → task-4')

        // Vertical drag: move task-1 below task-3
        const targetBox = await items.nth(2).boundingBox()
        expect(targetBox).not.toBeNull()
        await dragToPoint(page, items.nth(0), targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height - 2)
        await expect(readout).toContainText('task-2 → task-3 → task-1 → task-4')

        // Escape cancels drag mid-flight without changing order or leaving data-dragged
        const firstBox = await items.nth(0).boundingBox()
        const lastBox = await items.nth(3).boundingBox()
        expect(firstBox).not.toBeNull()
        expect(lastBox).not.toBeNull()
        await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(lastBox.x + lastBox.width / 2, lastBox.y + lastBox.height - 2, { steps: 10 })
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await expect(readout).toContainText('task-2 → task-3 → task-1 → task-4')
        await expect(container.locator('[data-dragged]')).toHaveCount(0)

        // Reset order button restores original order
        await page.getByRole('button', { name: 'Reset order' }).click()
        await expect(readout).toContainText('task-1 → task-2 → task-3 → task-4')

        // Horizontal preset + horizontal edge auto-scroll past container right edge
        await page.getByTestId('preset-horizontal').click()
        await expect(container).toHaveAttribute('data-orientation', 'horizontal')
        await expect.poll(() => container.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)

        const horizItem0 = await items.nth(0).boundingBox()
        const containerBox = await container.boundingBox()
        expect(horizItem0).not.toBeNull()
        expect(containerBox).not.toBeNull()

        await page.mouse.move(horizItem0.x + horizItem0.width / 2, horizItem0.y + horizItem0.height / 2)
        await page.mouse.down()
        await page.mouse.move(containerBox.x + containerBox.width + 20, horizItem0.y + horizItem0.height / 2, { steps: 10 })
        await expect.poll(() => container.evaluate(el => el.scrollLeft)).toBeGreaterThan(20)
        // Drop just inside the edge: past it there is no container under the pointer, and whether the last target
        // survives the auto-scroll's re-hit-test depends on the frame timing
        await page.mouse.move(containerBox.x + containerBox.width - 8, horizItem0.y + horizItem0.height / 2, { steps: 2 })
        await page.mouse.up()
        await expect(readout).not.toContainText('task-1 → task-2 → task-3 → task-4')

        // Drop disabled (noDrop) preset blocks reordering and cleans up data-dragged immediately
        await page.getByTestId('preset-locked').click()
        await expect(container).toHaveAttribute('data-no-drop', 'true')
        const orderBeforeLocked = await readout.textContent()
        const lockedTarget = await items.nth(2).boundingBox()
        expect(lockedTarget).not.toBeNull()
        await dragToPoint(page, items.nth(0), lockedTarget.x + lockedTarget.width / 2, lockedTarget.y + lockedTarget.height - 2)
        await expect(readout).toHaveText(orderBeforeLocked)
        await expect(container.locator('[data-dragged]')).toHaveCount(0)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('moves cards between columns sharing a group and blocks cross-group leaks', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/draggable-container')
        const primary = page.getByTestId('demo-draggable-container')
        const board = page.locator('#cross-container')
        await board.scrollIntoViewIfNeeded()

        const cols = board.locator('[data-draggable-container]')
        const backlogCol = cols.nth(0)
        const activeCol = cols.nth(1)

        await expect(backlogCol).toHaveAttribute('data-drag-group', 'sprint')
        await expect(activeCol).toHaveAttribute('data-drag-group', 'sprint')
        await expect(backlogCol.locator('[data-draggable-item]')).toHaveCount(2)
        await expect(activeCol.locator('[data-draggable-item]')).toHaveCount(2)

        // Drag first card from Backlog into In progress
        const activeBox = await activeCol.boundingBox()
        expect(activeBox).not.toBeNull()
        await dragToPoint(
          page,
          backlogCol.locator('[data-draggable-item]').first(),
          activeBox.x + activeBox.width / 2,
          activeBox.y + activeBox.height - 10,
        )

        await expect(backlogCol.locator('[data-draggable-item]')).toHaveCount(1)
        await expect(activeCol.locator('[data-draggable-item]')).toHaveCount(3)
        await expect(board.locator('.board-title').nth(0)).toContainText('Backlog (1)')
        await expect(board.locator('.board-title').nth(1)).toContainText('In progress (3)')

        // Regression: dragging from ungrouped primary container onto group="sprint" board must not leak
        await page.evaluate(() => window.scrollTo(0, 120))
        const backlogBox = await backlogCol.boundingBox()
        expect(backlogBox).not.toBeNull()
        await dragToPoint(
          page,
          primary.locator('[data-draggable-item]').first(),
          backlogBox.x + backlogBox.width / 2,
          backlogBox.y + 24,
        )

        await expect(primary.locator('[data-draggable-item]')).toHaveCount(4)
        await expect(backlogCol.locator('[data-draggable-item]')).toHaveCount(1)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 2. ElementMovement (ElementMove + ElementResize merged)
  // =========================================================================
  test.describe('ElementMovement', () => {
    test('drags smoothly inside bounded arena, clamps readout and position on overdrag, resets, and cancels on Escape', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/element-movement')
        const box = page.getByTestId('demo-element-movement')
        const handle = box.locator('.move-handle')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('x: 32px, y: 28px')

        // Smooth drag by +60, +30
        await dragBy(page, handle, 60, 30)
        await expect(readout).toContainText('x: 92px, y: 58px')

        // Overdrag past arena edges: box & readout both clamp cleanly to arena bounds
        await dragBy(page, handle, 900, 420)
        const bounds = await page.evaluate(() => {
          const arenaEl = document.querySelector('.movement-arena')
          const boxEl = document.querySelector('[data-testid="demo-element-movement"]')
          const arenaRect = arenaEl.getBoundingClientRect()
          const boxRect = boxEl.getBoundingClientRect()

          return {
            maxX: Math.floor(arenaEl.clientWidth - boxEl.offsetWidth),
            maxY: Math.floor(arenaEl.clientHeight - boxEl.offsetHeight),
            fitsRight: boxRect.right <= arenaRect.right + 1,
            fitsBottom: boxRect.bottom <= arenaRect.bottom + 1,
          }
        })

        expect(bounds.fitsRight).toBe(true)
        expect(bounds.fitsBottom).toBe(true)
        await expect(readout).toContainText(`x: ${bounds.maxX}px, y: ${bounds.maxY}px`)

        // Dragging left immediately moves the box (no dead zone from uncapped coordinates)
        await dragBy(page, handle, -40, -20)
        await expect(readout).toContainText(`x: ${bounds.maxX - 40}px, y: ${bounds.maxY - 20}px`)

        // Escape cancels drag cleanly and restores document selection
        const hBox = await handle.boundingBox()
        expect(hBox).not.toBeNull()
        await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2)
        await page.mouse.down()
        await page.mouse.move(hBox.x + hBox.width / 2 - 30, hBox.y + hBox.height / 2 - 10, { steps: 6 })
        await page.keyboard.press('Escape')
        const afterEscape = await readout.textContent()
        await page.mouse.move(hBox.x + hBox.width / 2 - 120, hBox.y + hBox.height / 2 - 60, { steps: 6 })
        await page.mouse.up()
        await expect(readout).toHaveText(afterEscape)
        await expect.poll(() => page.evaluate(() => document.body.style.userSelect)).toBe('')

        // Reset restores defaults
        await page.getByRole('button', { name: 'Reset box' }).click()
        await expect(readout).toContainText('x: 32px, y: 28px · 240 × 140 px')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('stays within arena bounds on mobile touch viewport and applies touch-action: none to slotted handle', async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await context.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/element-movement?preset=offset')
        const box = page.getByTestId('demo-element-movement')
        const handle = box.locator('.move-handle')

        const touchAction = await handle.evaluate(el => getComputedStyle(el).touchAction)
        expect(touchAction).toBe('none')

        const metrics = await page.evaluate(() => {
          const arenaRect = document.querySelector('.movement-arena').getBoundingClientRect()
          const boxRect = document.querySelector('[data-testid="demo-element-movement"]').getBoundingClientRect()

          return {
            left: boxRect.left >= arenaRect.left - 1,
            right: boxRect.right <= arenaRect.right + 1,
            top: boxRect.top >= arenaRect.top - 1,
            bottom: boxRect.bottom <= arenaRect.bottom + 1,
          }
        })

        expect(metrics).toEqual({ left: true, right: true, top: true, bottom: true })
        guard.assertClean()
        guard.dispose()
      } finally {
        await context.close()
      }
    })

    test('resizes across all edges/corners including west & north under constrainToPage, clamps limits, and switches handle presets', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/element-movement?preset=offset')
        const box = page.getByTestId('demo-element-movement')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('240 × 140 px')
        await expect(box.locator('[data-resize-corner]')).toHaveCount(8)

        // East handle grows width
        await dragBy(page, box.locator('[data-resize-corner="e"]'), 50, 0)
        await expect(readout).toContainText('290 × 140 px')

        // Regression: West and North handles grow cleanly even when constrainToPage=true
        await dragBy(page, box.locator('[data-resize-corner="w"]'), -50, 0)
        await expect(readout).toContainText('340 × 140 px')

        await dragBy(page, box.locator('[data-resize-corner="n"]'), 0, -40)
        await expect(readout).toContainText('340 × 180 px')

        // SE handle clamps to maxW (420) and maxH (240)
        await dragBy(page, box.locator('[data-resize-corner="se"]'), 240, 200)
        await expect(readout).toContainText('420 × 240 px')

        // SE handle clamps to minW (160) and minH (100)
        await dragBy(page, box.locator('[data-resize-corner="se"]'), -380, -280)
        await expect(readout).toContainText('160 × 100 px')

        // Reactive limits update without remounting: change maxW control to 300
        const maxWInput = page.getByTestId('control-maxW').locator('input')
        await maxWInput.fill('300')
        await maxWInput.press('Enter')
        // The control commits its value asynchronously; a drag before that still clamps to the previous limits.
        // Dragging further than the new limit is idempotent, so retry until the new maxW applies.
        await expect(async () => {
          await dragBy(page, box.locator('[data-resize-corner="e"]'), 300, 0)
          await expect(readout).toContainText('300 × 100 px', { timeout: 1000 })
        }).toPass({ timeout: 10000 })

        // Reset restores initial dimensions
        await page.getByRole('button', { name: 'Reset box' }).click()
        await expect(readout).toContainText('240 × 140 px')

        // Presets render exact handle subsets
        await page.getByTestId('preset-corners').click()
        await expect(box.locator('[data-resize-corner]')).toHaveCount(4)
        await box.scrollIntoViewIfNeeded()
        const cornerTargets = await box.evaluate(el => {
          const { left, right, top, bottom } = el.getBoundingClientRect()

          return [
            [left + 12, top + 12],
            [right - 12, top + 12],
            [left + 12, bottom - 12],
            [right - 12, bottom - 12],
          ].map(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-resize-corner]')?.dataset.resizeCorner)
        })
        expect(cornerTargets).toEqual(['nw', 'ne', 'sw', 'se'])

        await page.getByTestId('preset-edges').click()
        await expect(box.locator('[data-resize-corner]')).toHaveCount(4)

        await page.getByTestId('preset-east-south').click()
        await expect(box.locator('[data-resize-corner]')).toHaveCount(3)

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })

    test('resizable workspace preview pane updates layout mode, clamp badges, and resets cleanly', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/element-movement')
        const section = page.locator('#resizable-workspace-card')
        await section.scrollIntoViewIfNeeded()

        const card = section.locator('.workspace-card')
        const dims = section.locator('.workspace-card-dims')
        const badges = section.locator('.workspace-badges')

        await expect(dims).toHaveText('320 × 196')
        await expect(badges).toContainText('Within bounds')
        await expect(card).toContainText('Compact')

        // Drag SE to hit both max bounds (480 x 300)
        await dragBy(page, card.locator('[data-resize-corner="se"]'), 220, 160)
        await expect(dims).toHaveText('480 × 300')
        await expect(badges).toContainText('Max width')
        await expect(badges).toContainText('Max height')
        await expect(card).toContainText('Two-column')
        await expect(card).toContainText('Expanded')

        // Reset size restores initial bounds
        await section.getByRole('button', { name: 'Reset size' }).click()
        await expect(dims).toHaveText('320 × 196')
        await expect(badges).toContainText('Within bounds')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 4. CornerResize
  // =========================================================================
  test.describe('CornerResize', () => {
    test('updates corner values and border-radius with step snapping, min/max clamping, inverted mode, and key subsets', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/corner-resize')
        const box = page.getByTestId('demo-corner-resize')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('nw:16  ne:16  sw:16  se:16')
        await expect(box.locator('[data-adjust-corner]')).toHaveCount(4)

        // Drag SE right +24px -> 16 + 24 = 40 (step 4)
        await dragBy(page, box.locator('[data-adjust-corner="se"]'), 24, 0)
        await expect(readout).toContainText('se:40')
        await expect(box).toHaveCSS('border-bottom-right-radius', '40px')

        // Clamp to max (64) and min (0)
        await dragBy(page, box.locator('[data-adjust-corner="se"]'), 120, 0)
        await expect(readout).toContainText('se:64')
        await dragBy(page, box.locator('[data-adjust-corner="se"]'), -160, 0)
        await expect(readout).toContainText('se:0')

        // Reset values
        await page.getByRole('button', { name: 'Reset values' }).click()
        await expect(readout).toContainText('nw:16  ne:16  sw:16  se:16')

        // Inverted preset reverses drag direction (SE right +12 decreases from 16 to 4)
        await page.getByTestId('preset-inverted').click()
        await dragBy(page, box.locator('[data-adjust-corner="se"]'), 12, 0)
        await expect(readout).toContainText('se:4')

        // Stepped preset (step 12, max 60): +10 snaps 4+10=14 -> 12
        await page.getByTestId('preset-stepped').click()
        await dragBy(page, box.locator('[data-adjust-corner="se"]'), 10, 0)
        await expect(readout).toContainText('se:12')

        // All 8 handles preset
        await page.getByTestId('preset-all').click()
        await expect(box.locator('[data-adjust-corner]')).toHaveCount(8)

        // Workspace preview card section (e and s channels with 4px stepping)
        const section = page.locator('#resizable-workspace-card')
        await section.scrollIntoViewIfNeeded()
        const wsCard = section.locator('.workspace-card')
        const wsDims = section.locator('.workspace-card-dims')
        await expect(wsDims).toHaveText('320 × 196')

        await dragBy(page, wsCard.locator('[data-adjust-corner="e"]'), 40, 0)
        await dragBy(page, wsCard.locator('[data-adjust-corner="s"]'), 0, 24)
        await expect(wsDims).toHaveText('360 × 220')
        await expect(wsCard).toContainText('2-up')

        await section.getByRole('button', { name: 'Reset size' }).click()
        await expect(wsDims).toHaveText('320 × 196')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 5. VerticalScrollPicker
  // =========================================================================
  test.describe('VerticalScrollPicker', () => {
    test('renders unclipped title, supports click/keyboard/wheel/drag, preserves selection across geometry changes, and works in light & dark mode', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/vertical-scroll-picker')
        const picker = page.getByTestId('demo-vertical-scroll-picker')
        const scroller = picker.locator('[role="listbox"]')
        const readout = page.getByTestId('model-value')

        await expect(readout).toContainText('Selected: 09')

        // Verify title is completely visible above the frame (not clipped)
        const titleMetrics = await picker.evaluate(el => {
          const title = el.querySelector('.scroll-picker__title')
          const frame = el.querySelector('.scroll-picker__frame')
          const tRect = title.getBoundingClientRect()
          const fRect = frame.getBoundingClientRect()

          return {
            titleHeight: Math.round(tRect.height),
            notClippedVertically: title.scrollHeight <= title.clientHeight + 1,
            aboveFrame: tRect.bottom <= fRect.top + 1,
            frameHeight: Math.round(fRect.height),
          }
        })
        expect(titleMetrics).toEqual({
          titleHeight: 32,
          notClippedVertically: true,
          aboveFrame: true,
          frameHeight: 200,
        })

        // Click selection
        await picker.locator('[role="option"]', { hasText: '11' }).click()
        await expect(readout).toContainText('Selected: 11')

        // Keyboard navigation (ArrowDown, ArrowUp, Home, End)
        await scroller.focus()
        await page.keyboard.press('ArrowDown')
        await expect(readout).toContainText('Selected: 12')
        await page.keyboard.press('ArrowUp')
        await expect(readout).toContainText('Selected: 11')
        await page.keyboard.press('Home')
        await expect(readout).toContainText('Selected: 00')
        await page.keyboard.press('End')
        await expect(readout).toContainText('Selected: 23')

        // Wheel scroll down from settled 09
        await picker.locator('[role="option"]', { hasText: '09' }).click()
        await expect(readout).toContainText('Selected: 09')
        await expect.poll(() => picker.evaluate(el => {
          const f = el.querySelector('.scroll-picker__frame').getBoundingClientRect()
          const s = el.querySelector('[aria-selected="true"]')?.getBoundingClientRect()

          return s ? Math.abs(Math.round((s.top + s.height / 2) - (f.top + f.height / 2))) : 999
        })).toBeLessThanOrEqual(2)

        await waitForPickerRest(scroller)
        const sBox = await scroller.boundingBox()
        expect(sBox).not.toBeNull()
        await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2)
        await page.mouse.wheel(0, 160)
        await expect.poll(async () => Number((await readout.textContent()).replace(/\D/g, ''))).toBeGreaterThan(9)

        // Pointer drag upwards scrolls further down the list
        await waitForPickerRest(scroller)
        const afterWheelNum = Number((await readout.textContent()).replace(/\D/g, ''))
        await dragBy(page, scroller, 0, -120)
        await expect.poll(async () => Number((await readout.textContent()).replace(/\D/g, ''))).toBeGreaterThan(afterWheelNum)

        // Regression: dynamically changing itemHeight and maxVisible preserves selected value and keeps it centered
        await waitForPickerRest(scroller)
        const valueBeforeResize = (await readout.textContent()).trim()
        const itemHeightInput = page.getByTestId('control-itemHeight').locator('input')
        await itemHeightInput.fill('56')
        await itemHeightInput.press('Enter')

        await expect(readout).toHaveText(valueBeforeResize)
        await expect.poll(() => picker.evaluate(el => {
          const f = el.querySelector('.scroll-picker__frame').getBoundingClientRect()
          const s = el.querySelector('[aria-selected="true"]')?.getBoundingClientRect()

          return s ? Math.abs(Math.round((s.top + s.height / 2) - (f.top + f.height / 2))) : 999
        })).toBeLessThanOrEqual(2)

        // Dataset presets: months and compact priorities
        await waitForPickerRest(scroller)
        // Under a loaded run the preset can land while the picker still settles from the resize; apply it again then
        await expect(async () => {
          await page.getByTestId('preset-months').click()
          await expect(picker.locator('.scroll-picker__title')).toHaveText('Month', { timeout: 2000 })
          await expect(readout).toContainText('Selected: June', { timeout: 2000 })
        }).toPass()

        await page.getByTestId('preset-compact').click()
        await expect(readout).toContainText('Selected: Medium')

        // Synchronized 3-column time drum picker section
        const drum = page.locator('#time-drum-picker')
        await drum.scrollIntoViewIfNeeded()
        const pill = drum.locator('.time-readout-pill')
        await expect(pill).toContainText('09:30 AM (09:30)')

        await drum.getByRole('button', { name: '01:30 PM' }).click()
        await expect(pill).toContainText('01:30 PM (13:30)')

        await drum.locator('.time-drum-col').nth(2).locator('[role="option"]', { hasText: 'AM' }).click()
        await expect(pill).toContainText('01:30 AM (01:30)')

        // The wheel is transparent: the selected option stands out by its text colour, which follows the theme
        const optionColors = () => picker.evaluate(el => ({
          selected: getComputedStyle(el.querySelector('[role="option"][aria-selected="true"]')).color,
          other: getComputedStyle(el.querySelector('[role="option"]:not([aria-selected="true"])')).color,
        }))
        const light = await optionColors()
        expect(light.selected).not.toBe(light.other)
        await page.getByTestId('theme-toggle').click()
        await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true)
        const dark = await optionColors()
        expect(dark.selected).not.toBe(dark.other)
        expect(dark.selected).not.toBe(light.selected)
        await page.getByTestId('theme-toggle').click()

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })

  // =========================================================================
  // 6. KeyboardShortcut
  // =========================================================================
  test.describe('KeyboardShortcut', () => {
    test('renders keycaps across presets, platform formatting, and light/dark contrast', async ({ browser, baseURL }) => {
      // Non-Apple desktop
      const linuxContext = await browser.newContext({
        baseURL,
        viewport: { width: 1280, height: 800 },
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      })

      try {
        const page = await linuxContext.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/keyboard-shortcut')
        const demo = page.getByTestId('demo-keyboard-shortcut')
        const shortcut = demo.locator('[data-slot="keyboard-shortcut"]')

        await expect(shortcut).toBeVisible()
        await expect(shortcut.locator('kbd[data-key="ctrl"]')).toHaveAttribute('title', 'Ctrl')
        await expect(shortcut.locator('[data-slot="separator"]')).toHaveText('+')
        await expect(shortcut.locator('kbd').last()).toHaveText('K')

        // Save as preset (mod+shift+s)
        await page.getByTestId('preset-save-as').click()
        await expect(shortcut.locator('kbd[data-key="ctrl"]')).toBeVisible()
        await expect(shortcut.locator('kbd[data-key="shift"]')).toBeVisible()
        await expect(shortcut.locator('kbd').last()).toHaveText('S')

        // Manual modifiers preset (withCtrl + withAlt + Enter)
        await page.getByTestId('preset-manual').click()
        await expect(shortcut.locator('kbd[data-key="ctrl"]')).toBeVisible()
        await expect(shortcut.locator('kbd[data-key="alt"]')).toHaveAttribute('title', 'Alt')
        await expect(shortcut.locator('kbd').last()).toHaveText('Enter')

        // Compact preset hides '+' separator
        await page.getByTestId('preset-compact').click()
        await expect(shortcut.locator('[data-slot="separator"]')).toHaveCount(0)

        // Contrast check in light and dark modes
        const lightColors = await shortcut.locator('kbd').last().evaluate(el => {
          const cs = getComputedStyle(el)

          return { color: cs.color, bg: cs.backgroundColor }
        })
        expect(lightColors.color).not.toBe(lightColors.bg)

        await page.getByTestId('theme-toggle').click()
        await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true)
        const darkColors = await shortcut.locator('kbd').last().evaluate(el => {
          const cs = getComputedStyle(el)

          return { color: cs.color, bg: cs.backgroundColor }
        })
        expect(darkColors.color).not.toBe(darkColors.bg)
        expect(darkColors.bg).not.toBe(lightColors.bg)
        await page.getByTestId('theme-toggle').click()

        guard.assertClean()
        guard.dispose()
      } finally {
        await linuxContext.close()
      }

      // Apple desktop: mod -> Command, alt -> Option, enter -> ↩, explicit ctrl+k preserves Ctrl keycap
      const macContext = await browser.newContext({
        baseURL,
        viewport: { width: 1280, height: 800 },
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      })

      try {
        const page = await macContext.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/keyboard-shortcut')
        const shortcut = page.getByTestId('demo-keyboard-shortcut').locator('[data-slot="keyboard-shortcut"]')

        await expect(shortcut.locator('kbd[data-key="meta"]')).toHaveAttribute('title', 'Command')
        await expect(shortcut.locator('kbd').last()).toHaveText('K')

        const enterRow = page.locator('#gallery .gallery-row').nth(3)
        await expect(enterRow.locator('kbd[data-key="alt"]')).toHaveAttribute('title', 'Option')
        await expect(enterRow.locator('kbd').last()).toHaveText('↩')

        // Regression: explicit ctrl+k on macOS renders Ctrl keycap instead of dropping it
        await gotoHydrated(page, '/components/keyboard-shortcut?shortcut=ctrl%2Bk')
        await expect(shortcut.locator('kbd[data-key="ctrl"]')).toHaveAttribute('title', 'Ctrl')
        await expect(shortcut.locator('kbd').last()).toHaveText('K')

        guard.assertClean()
        guard.dispose()
      } finally {
        await macContext.close()
      }
    })

    test('preserves forceVisibility after touch taps on mobile while hiding when forceVisibility is false', async ({ browser, baseURL }) => {
      const mobileContext = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })

      try {
        const page = await mobileContext.newPage()
        const guard = attachRuntimeGuards(page)

        await gotoHydrated(page, '/components/keyboard-shortcut')
        const demo = page.getByTestId('demo-keyboard-shortcut')

        await expect(demo.locator('[data-slot="keyboard-shortcut"]')).toHaveCount(1)
        await expect(page.locator('#gallery [data-slot="keyboard-shortcut"]')).toHaveCount(5)

        // Tap on mobile switches lastPointerDownType to 'touch' — forceVisibility must keep keycaps visible
        await demo.locator('.shortcut-action').tap()
        await expect(demo.locator('[data-slot="keyboard-shortcut"]')).toHaveCount(1)
        await expect(page.locator('#gallery [data-slot="keyboard-shortcut"]')).toHaveCount(5)

        // With forceVisibility=false and default keyboardShortcuts preference off, shortcut stays hidden
        await gotoHydrated(page, '/components/keyboard-shortcut?forceVisibility=false')
        await expect(demo.locator('[data-slot="keyboard-shortcut"]')).toHaveCount(0)

        guard.assertClean()
        guard.dispose()
      } finally {
        await mobileContext.close()
      }
    })
  })

  // =========================================================================
  // 7. IconRenderer
  // =========================================================================
  test.describe('IconRenderer', () => {
    test('renders Lucide, Material Symbols, and canonical icons with proper sizing, color inheritance, gallery selection, and fallback handling', async ({ page }) => {
      const guard = attachRuntimeGuards(page)

      try {
        await gotoHydrated(page, '/components/icon-renderer')
        const icon = page.getByTestId('demo-icon-renderer')
        const readout = page.getByTestId('model-value')

        // Default Lucide icon (lg = 32x32)
        await expect(icon).toHaveAttribute('data-icon', 'lucide:sparkles')
        await expect(icon).toHaveAttribute('data-icon-status', 'ready')
        await expect(icon).toHaveAttribute('data-icon-mode', 'mask')
        await expect(readout).toHaveText('i-lucide:sparkles')

        const defaultMetrics = await icon.evaluate(el => {
          const cs = getComputedStyle(el)
          const rect = el.getBoundingClientRect()

          return {
            w: Math.round(rect.width),
            h: Math.round(rect.height),
            // Dev inlines the SVG as a data URI; production builds serve it from /_icons/
            hasMask: /url\("(?:data:image\/svg\+xml|[^"]*\/_icons\/[^"]+\.svg)/.test(cs.maskImage || cs.webkitMaskImage),
            inheritsColor: cs.backgroundColor === cs.color,
          }
        })
        expect(defaultMetrics).toEqual({ w: 32, h: 32, hasMask: true, inheritsColor: true })

        // Material Symbols preset
        await page.getByTestId('preset-material').click()
        await expect(icon).toHaveAttribute('data-icon', 'material-symbols:rocket-launch-outline')
        await expect(icon).toHaveAttribute('data-icon-status', 'ready')

        // Canonical name preset
        await page.getByTestId('preset-canonical').click()
        await expect(icon).toHaveAttribute('data-icon', 'lucide:compass')
        await expect(icon).toHaveAttribute('data-icon-status', 'ready')

        // Large (xl = 48x48) preset
        await page.getByTestId('preset-large').click()
        await expect(icon).toHaveAttribute('data-icon', 'lucide:circle-check')
        await expect(icon).toHaveAttribute('data-icon-status', 'ready')
        const largeBox = await icon.boundingBox()
        expect(Math.round(largeBox.width)).toBe(48)
        expect(Math.round(largeBox.height)).toBe(48)

        // Gallery: all 8 icons render ready at undistorted 24x24, clicking updates stage
        const galleryIcons = page.locator('#gallery .icon-tile [aria-hidden="true"]')
        await expect(galleryIcons).toHaveCount(8)
        const gallerySizes = await galleryIcons.evaluateAll(els =>
          els.map(el => ({
            status: el.getAttribute('data-icon-status'),
            w: Math.round(el.getBoundingClientRect().width),
            h: Math.round(el.getBoundingClientRect().height),
          })),
        )
        for (const entry of gallerySizes) {
          expect(entry).toEqual({ status: 'ready', w: 24, h: 24 })
        }

        await page.locator('#gallery .icon-tile').nth(3).click()
        await expect(readout).toHaveText('i-lucide:terminal')
        await expect(icon).toHaveAttribute('data-icon', 'lucide:terminal')

        // Dark mode color inheritance updates cleanly
        await page.getByTestId('theme-toggle').click()
        await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true)
        const darkInherits = await icon.evaluate(el => {
          const cs = getComputedStyle(el)

          return cs.backgroundColor === cs.color
        })
        expect(darkInherits).toBe(true)
        await page.getByTestId('theme-toggle').click()

        // Regression: empty name (?name=) must not 500 or throw runtime errors
        await gotoHydrated(page, '/components/icon-renderer?name=')
        await expect(readout).toHaveText('(empty)')
        await expect(icon).not.toHaveAttribute('data-icon-mode', 'mask')

        // Missing icon degrades cleanly to status="missing" with zero errors
        await gotoHydrated(page, '/components/icon-renderer?name=i-lucide:nonexistent-icon-xyz')
        await expect(icon).toHaveAttribute('data-icon-status', 'missing')
        await expect(icon).not.toHaveAttribute('data-icon-mode', 'mask')

        guard.assertClean()
      } finally {
        guard.dispose()
      }
    })
  })
})
