import { expect, test } from '@playwright/test'
import { gotoHydrated } from '../navigation.mjs'

test('Kanban keeps repeated top drops in order when another column changes', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 })
  await gotoHydrated(page, '/components/kanban?isolated=true')
  const board = page.getByTestId('demo-kanban')
  const todo = board.locator('.kanban__column').first()
  const cards = todo.locator('.kanban-card')
  const ids = cards.locator('.font-mono')
  await expect(ids).toHaveText(['GEN-1', 'GEN-2', 'GEN-3'])

  async function move(source, target, edge) {
    await source.scrollIntoViewIfNeeded()
    const id = await source.locator('.font-mono').textContent()
    const start = await source.boundingBox()
    const end = await target.boundingBox()
    await page.mouse.move(start.x + 60, start.y + 40)
    await page.mouse.down()
    await page.mouse.move(end.x + 55, end.y + (edge === 'top' ? 8 : end.height - 6), { steps: 24 })
    const destination = edge === 'top' ? ids.first() : ids.last()
    await expect(destination).toHaveText(id)
    await page.mouse.up()
  }

  // Integer positions starting at 1000 run out of space after ten halvings.
  for (const id of [3, 2, 1, 3, 2, 1, 3, 2, 1, 3, 2, 1, 3]) {
    const card = board.locator(`[data-id="${id}"] > .kanban-card`)
    await move(card, cards.first(), 'top')
    await expect(ids.first()).toHaveText(`GEN-${id}`)
    await expect.poll(() => todo.locator('.dnd-item').evaluateAll(rows =>
      rows.every(row => !row.getAnimations().length))).toBe(true)
  }

  // Sortable can look correct until Vue reconciles a new item with the stored order.
  await move(board.locator('[data-id="4"] > .kanban-card'), cards.last(), 'bottom')
  await expect(ids).toHaveText(['GEN-3', 'GEN-1', 'GEN-2', 'GEN-4'])
  await todo.getByRole('checkbox').click()
  await expect(todo.locator('.dnd-item--selected')).toHaveCount(4)
})

test.describe('a drag that is called off', () => {
  async function openBoard(page) {
    await page.setViewportSize({ width: 1500, height: 900 })
    await gotoHydrated(page, '/components/kanban?isolated=true')
    const board = page.getByTestId('demo-kanban')
    const columns = board.locator('.kanban__column')

    return {
      columns,
      ids: index => columns.nth(index).locator('.kanban-card .font-mono'),
      card: id => board.locator(`[data-id="${id}"] > .kanban-card`),
    }
  }

  /** Drags the first card of the first column over the second column, without the release */
  async function dragToSecondColumn(page, { card, ids }) {
    const start = await card(1).boundingBox()
    const target = await card(4).boundingBox()
    await page.mouse.move(start.x + 60, start.y + 40)
    await page.mouse.down()
    await page.mouse.move(target.x + 60, target.y + 8, { steps: 24 })
    await expect(ids(0)).toHaveText(['GEN-2', 'GEN-3'])
    await expect(ids(1)).toContainText(['GEN-1'])
  }

  async function expectUntouched(page, { card, ids }) {
    await expect(ids(0)).toHaveText(['GEN-1', 'GEN-2', 'GEN-3'])
    await expect(ids(1)).toHaveText(['GEN-4', 'GEN-5'])
    await expect(page.locator('.sortable-fallback, .ghost')).toHaveCount(0)
    await expect.poll(() => page.locator('.dnd-item').evaluateAll(els => els.every(el => !el.getAnimations().length))).toBe(true)

    // The next drag works as usual
    await dragToSecondColumn(page, { card, ids })
    await page.mouse.up()
    await expect(ids(0)).toHaveText(['GEN-2', 'GEN-3'])
    await expect(ids(1)).toHaveText(['GEN-1', 'GEN-4', 'GEN-5'])
  }

  test('puts a card released outside the board back', async ({ page }) => {
    const board = await openBoard(page)
    await dragToSecondColumn(page, board)
    await page.mouse.move(1490, 890, { steps: 8 })
    await page.mouse.up()
    await expectUntouched(page, board)
  })

  test('puts a card back on Escape and does not click it on the release', async ({ page }) => {
    const board = await openBoard(page)
    await page.evaluate(() => {
      window.cardClicks = 0
      document.querySelector('.kanban').addEventListener('click', () => window.cardClicks++)
    })
    await dragToSecondColumn(page, board)
    await page.keyboard.press('Escape')
    await expect(board.ids(0)).toHaveText(['GEN-1', 'GEN-2', 'GEN-3'])

    // The pointer is still down: moving on drags nothing, and the release drops nothing
    const start = await board.card(1).boundingBox()
    await page.mouse.move(start.x + 60, start.y + 40, { steps: 8 })
    await page.mouse.up()
    expect(await page.evaluate(() => window.cardClicks)).toBe(0)
    await expectUntouched(page, board)
  })

  test('puts a column back on Escape', async ({ page }) => {
    const { columns } = await openBoard(page)
    const titles = () => columns.evaluateAll(els => els.map(el => el.textContent.match(/To do|In progress|Review|Done/)[0]))
    const start = await columns.first().locator('.handle').boundingBox()
    const target = await columns.nth(1).boundingBox()
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await page.mouse.down()
    await page.mouse.move(target.x + target.width - 20, start.y + start.height / 2, { steps: 24 })
    await expect.poll(titles).toEqual(['In progress', 'To do', 'Review', 'Done'])
    await page.keyboard.press('Escape')
    await expect.poll(titles).toEqual(['To do', 'In progress', 'Review', 'Done'])
    await page.mouse.up()
    await expect.poll(titles).toEqual(['To do', 'In progress', 'Review', 'Done'])
  })
})
