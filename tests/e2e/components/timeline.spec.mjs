import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

const path = '/components/timeline'

function attachRuntimeGuards(page) {
  const pageErrors = []
  const consoleErrors = []

  page.on('pageerror', err => pageErrors.push(err.message))
  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })

  return {
    assertClean() {
      expect(pageErrors, 'Unexpected pageerror(s)').toEqual([])
      expect(consoleErrors, 'Unexpected console.error(s)').toEqual([])
    },
  }
}

test.describe('Timeline', () => {
  test('arrow keys move one tab stop between events, starting at the current step', async ({ page }) => {
    const guard = attachRuntimeGuards(page)
    await gotoHydrated(page, path)

    const timeline = page.getByRole('list', { name: 'Order history' })
    const events = timeline.getByRole('listitem')
    await expect(events).toHaveCount(5)

    // The current step carries aria-current and takes the tab stop
    const current = timeline.locator('[aria-current="step"]')
    await expect(current).toHaveCount(1)
    await expect(current).toHaveAccessibleName('Shipped')
    await expect(current).toHaveAttribute('data-state', 'current')
    await expect(current).toHaveAttribute('tabindex', '0')
    await expect(timeline.locator('[tabindex="0"]')).toHaveCount(1)

    await current.focus()
    await page.keyboard.press('ArrowDown')
    await expect(events.nth(4)).toBeFocused()
    await expect(events.nth(4)).toHaveAccessibleName('Delivered')

    // `loop` wraps from the last event to the first and back
    await page.keyboard.press('ArrowDown')
    await expect(events.nth(0)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(events.nth(4)).toBeFocused()
    await expect(events.nth(4)).toHaveAttribute('tabindex', '0')
    await expect(current).toHaveAttribute('tabindex', '-1')

    // A horizontal timeline answers the left and right arrows
    const roadmap = page.getByRole('list', { name: 'Roadmap' })
    const milestones = roadmap.getByRole('listitem')
    await roadmap.locator('[aria-current="step"]').focus()
    await expect(milestones.nth(2)).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(milestones.nth(3)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect(milestones.nth(1)).toBeFocused()

    // The exposed focus(id) moves focus from outside
    await page.getByRole('button', { name: 'Jump to current step' }).click()
    const steps = page.getByRole('list', { name: 'Contract approval' })
    await expect(steps.getByRole('listitem', { name: 'Legal check' })).toBeFocused()
    await expect(steps.getByRole('listitem', { name: 'Legal check' })).toHaveAttribute('aria-current', 'step')

    guard.assertClean()
  })

  test('feed loads more articles, busy while loading, and Page Down moves between them', async ({ page }) => {
    const guard = attachRuntimeGuards(page)
    await gotoHydrated(page, path)

    const feed = page.getByRole('feed', { name: 'Project activity' })
    const articles = feed.getByRole('article')
    await expect(articles).toHaveCount(4)
    await expect(articles.first()).toHaveAttribute('aria-posinset', '1')
    await expect(articles.first()).toHaveAttribute('aria-setsize', '4')
    // Titles are headings at the given level
    await expect(feed.getByRole('heading', { level: 3 })).toHaveCount(4)

    await articles.first().focus()
    await page.keyboard.press('PageDown')
    await expect(articles.nth(1)).toBeFocused()
    await page.keyboard.press('PageUp')
    await expect(articles.nth(0)).toBeFocused()

    const loadMore = page.getByRole('button', { name: 'Load more' })
    await loadMore.click()
    await expect(feed).toHaveAttribute('aria-busy', 'true')
    await expect(loadMore).toBeDisabled()
    await expect(articles).toHaveCount(6)
    await expect(feed).not.toHaveAttribute('aria-busy', 'true')
    await expect(articles.last()).toHaveAttribute('aria-setsize', '6')

    await loadMore.click()
    await expect(articles).toHaveCount(7)
    // No more pages: the button goes away
    await expect(loadMore).toHaveCount(0)

    guard.assertClean()
  })

  test('a custom heading keeps the title as the event\'s accessible name', async ({ page }) => {
    const guard = attachRuntimeGuards(page)
    await gotoHydrated(page, path)

    const first = page.getByRole('list', { name: 'Recent actions' }).getByRole('listitem').first()
    // The slot draws only the author and the action; the fuller title names the event
    await expect(first).toHaveAccessibleName('Jana Nováková renamed the board to Sprint 46 – Timeline')
    await expect(first.locator('[data-slot="timeline-body"]')).toContainText('Jana Nováková renamed the board')

    guard.assertClean()
  })

  test('the sidebar item opens the localized page', async ({ page }) => {
    const guard = attachRuntimeGuards(page)
    await gotoHydrated(page, '/cs-CZ/components/list')

    await page.getByTestId('sidebar-item-timeline').click()
    await expect(page).toHaveURL(/\/cs-CZ\/components\/timeline$/)
    // Czech status text and labels come from the UI layer's messages
    const timeline = page.getByRole('list', { name: 'Order history' })
    await expect(timeline.locator('[aria-current="step"] [data-slot="timeline-description"]')).toContainText('Probíhá')
    await expect(page.getByRole('button', { name: 'Načíst další' })).toBeVisible()

    guard.assertClean()
  })

  test('server HTML shows the events, their times and statuses without scripts', async ({ browser, baseURL }) => {
    const page = await browser.newPage({ javaScriptEnabled: false, baseURL })

    try {
      await page.goto(path)

      const timeline = page.getByRole('list', { name: 'Order history' })
      await expect(timeline.getByRole('listitem')).toHaveCount(5)
      await expect(timeline.locator('[aria-current="step"]')).toHaveAccessibleName('Shipped')
      await expect(timeline.locator('time[datetime="2026-11-10T08:05:00Z"]')).toHaveText('Today, 9:05 AM')
      await expect(timeline.locator('time[datetime="2026-11-12"]')).toHaveText('In 2 days')
      // The status reads to screen readers as part of the event's description
      await expect(timeline.locator('[aria-current="step"] [data-slot="timeline-description"]')).toContainText('Current')

      await expect(page.getByRole('feed', { name: 'Project activity' }).getByRole('article')).toHaveCount(4)
      await expect(page.getByRole('button', { name: 'Load more' })).toBeVisible()
    } finally {
      await page.close()
    }
  })
})
