import { expect, test } from '@playwright/test'
import { gotoHydrated as gotoHydratedPage } from '../navigation.mjs'

test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
})

const PATH = '/components/event-calendar'
// The demo shows 8:00-18:00 at 56px an hour in Europe/Prague, the week of 2026-03-09, weekends left out
const HOUR = 56

function gotoHydrated(page, path = PATH) {
  return gotoHydratedPage(page, path)
}

function attachRuntimeGuards(page) {
  const problems = []

  page.on('pageerror', err => problems.push(`pageerror: ${err.message}`))
  page.on('console', msg => {
    const text = msg.text()

    if (msg.type() === 'error' || (msg.type() === 'warning' && /hydrat|\[Vue warn\]/i.test(text))) {
      problems.push(`${msg.type()}: ${text}`)
    }
  })

  return problems
}

function demo(page) {
  return page.getByTestId('demo-event-calendar')
}

function event(scope, id) {
  return scope.locator(`[data-slot="event"][data-event-id="${id}"]`)
}

async function lastChange(page) {
  return page.getByTestId('last-change')
}

test.describe('EventCalendar', () => {
  test('renders the work week with labelled day groups and events, and hydrates cleanly', async ({ page }) => {
    const problems = attachRuntimeGuards(page)

    await gotoHydrated(page)

    const calendar = demo(page)

    await expect(calendar).toHaveAttribute('data-slot', 'event-calendar')
    await expect(calendar.locator('[data-slot="title"]')).toHaveText('March 9 – March 13, 2026')

    const days = calendar.locator('[data-slot="day"]')

    await expect(days).toHaveCount(5)
    await expect(days.first()).toHaveAttribute('role', 'group')
    await expect(days.first()).toHaveAttribute('aria-label', 'Monday, March 9')
    await expect(days.first()).toHaveAttribute('data-day', '2026-03-09')

    await expect(event(calendar, 'standup')).toHaveAttribute('role', 'button')
    await expect(event(calendar, 'standup')).toHaveAttribute('aria-label', 'Standup, Monday, March 9, 09:00–09:30')
    await expect(event(calendar, 'standup')).toHaveAttribute('data-compact', '')
    await expect(event(calendar, 'focus')).toHaveAttribute('data-variant', 'solid')
    await expect(event(calendar, 'focus')).toContainText('09:30–11:30')

    // The locked flight can be focused but not changed
    await expect(event(calendar, 'flight')).toHaveAttribute('data-disabled', '')
    await expect(event(calendar, 'flight').locator('[data-span-edge]')).toHaveCount(0)
    await expect(event(calendar, 'focus').locator('[data-span-edge]')).toHaveCount(2)

    // Overlapping events share their day: Review and Design sync sit in two lanes
    const review = await event(calendar, 'review').boundingBox()
    const design = await event(calendar, 'design').boundingBox()

    expect(design.x).toBeGreaterThan(review.x + review.width - 2)

    await expect(page.getByTestId('booked-hours')).toHaveText('19.5 h booked')
    expect(problems).toEqual([])
  })

  test('moves, resizes, moves across days and deletes an event from the keyboard', async ({ page }) => {
    await gotoHydrated(page)

    const calendar = demo(page)
    const standup = event(calendar, 'standup')

    await standup.focus()
    await page.keyboard.press('ArrowDown')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Standup 2026-03-09 09:15-09:45 @ana')
    await expect(standup).toBeFocused()

    await page.keyboard.press('Shift+ArrowDown')
    await expect(await lastChange(page)).toHaveText('last change: resize (move-key): Standup 2026-03-09 09:15-10:00 @ana')

    await page.keyboard.press('ArrowRight')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Standup 2026-03-10 09:15-10:00 @ana')
    await expect(calendar.locator('[data-day="2026-03-10"] [data-event-id="standup"]')).toHaveCount(1)
    await expect(standup).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(page.getByTestId('playground-events')).toContainText('eventClick')

    await page.keyboard.press('Delete')
    await expect(page.getByTestId('event-count')).toHaveText('events: 12')
    await expect(standup).toHaveCount(0)

    // A locked event stays where it is
    const flight = event(calendar, 'flight')

    await flight.focus()
    await page.keyboard.press('ArrowDown')
    await expect(flight).toHaveAttribute('aria-label', 'Flight to Berlin, Friday, March 13, 14:00–17:00')
  })

  test('drags an event, pulls its end and draws a new one with the pointer', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1100 })
    await gotoHydrated(page)

    const calendar = demo(page)
    const lunch = event(calendar, 'lunch')

    await lunch.scrollIntoViewIfNeeded()

    // Move Lunch an hour later; it lands on the 15-minute grid
    let box = await lunch.boundingBox()

    await page.mouse.move(box.x + box.width / 2, box.y + 8)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + 8 + HOUR / 2, { steps: 5 })
    await page.mouse.move(box.x + box.width / 2, box.y + 8 + HOUR - 5, { steps: 5 })

    // While dragged it follows the pointer pixel by pixel, and a ghost shows the snapped place it lands on
    await expect.poll(async () => Math.round((await lunch.boundingBox()).y - box.y)).toBe(HOUR - 5)
    await expect(calendar.locator('[data-span-id="lunch"] [data-slot="ghost"]')).toBeVisible()
    await expect(lunch).toContainText('12:45–13:45')

    await page.mouse.move(box.x + box.width / 2, box.y + 8 + HOUR, { steps: 2 })
    await page.mouse.up()
    await expect(calendar.locator('[data-span-id="lunch"] [data-slot="ghost"]')).toBeHidden()
    await expect(await lastChange(page)).toHaveText('last change: move (drag): Lunch 2026-03-10 12:45-13:45')

    // A drag is not a click
    await expect(page.getByTestId('playground-events')).not.toContainText('eventClick')

    // Pull its end half an hour further
    const end = lunch.locator('[data-span-edge="end"]')

    box = await end.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + HOUR / 4, { steps: 5 })
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + HOUR / 2, { steps: 5 })
    await page.mouse.up()
    await expect(await lastChange(page)).toHaveText('last change: resize (drag): Lunch 2026-03-10 12:45-14:15')

    // Drag 1:1 Sam from Wednesday to Thursday
    const sam = event(calendar, 'sam')
    const thursday = await calendar.locator('[data-day="2026-03-12"]').boundingBox()

    box = await sam.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + 10)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 20, box.y + 10, { steps: 5 })
    await page.mouse.move(thursday.x + thursday.width / 2, box.y + 10, { steps: 10 })
    await page.mouse.up()
    await expect(await lastChange(page)).toHaveText('last change: move (drag): 1:1 Sam 2026-03-12 10:15-11:35')
    await expect(calendar.locator('[data-day="2026-03-12"] [data-event-id="sam"]')).toHaveCount(1)

    // A plain click opens it
    await event(calendar, 'pricing').click()
    await expect(page.getByTestId('playground-events')).toContainText('eventClick')

    // Draw on Wednesday afternoon, 15:00 to 16:30
    const wednesday = calendar.locator('[data-day="2026-03-11"]')
    const track = await wednesday.boundingBox()
    const at = hour => track.y + (hour - 8) * HOUR

    await page.mouse.move(track.x + track.width / 2, at(15) + 2)
    await page.mouse.down()
    await page.mouse.move(track.x + track.width / 2, at(15.75), { steps: 5 })
    await page.mouse.move(track.x + track.width / 2, at(16.5) - 2, { steps: 5 })
    await page.mouse.up()
    await expect(await lastChange(page)).toHaveText('last change: draw (drag): New event 1 2026-03-11 15:00-16:30')
    await expect(page.getByTestId('event-count')).toHaveText('events: 14')
    await expect(wednesday.locator('[data-slot="event"]', { hasText: 'New event 1' })).toBeVisible()

    // A click on empty time draws one an hour long; 8:00 sits under the sticky header until the hours scroll back
    await calendar.locator('[data-slot="body"]').evaluate(el => el.scrollTop = 0)

    const top = await wednesday.boundingBox()

    await page.mouse.click(top.x + top.width / 2, top.y + 4)
    await expect(await lastChange(page)).toHaveText('last change: draw (drag): New event 2 2026-03-11 08:00-09:00')
  })

  test('navigates between weeks and changes the shown days and hour format from the props', async ({ page }) => {
    await gotoHydrated(page)

    const calendar = demo(page)

    await calendar.locator('[data-event-calendar-next]').click()
    await expect(calendar.locator('[data-slot="day"]').first()).toHaveAttribute('data-day', '2026-03-16')
    // Only the rest of the vacation, which books no hours
    await expect(calendar.locator('[data-slot="event"]')).toHaveCount(1)
    await expect(event(calendar, 'vacation')).toHaveAttribute('aria-label', 'Vacation, Friday, March 13 – Tuesday, March 17')
    await expect(page.getByTestId('booked-hours')).toHaveText('0.0 h booked')

    await calendar.locator('[data-event-calendar-previous]').click()
    await expect(calendar.locator('[data-slot="day"]').first()).toHaveAttribute('data-day', '2026-03-09')

    // Three days, weekends included, 12h from midnight
    await gotoHydrated(page, `${PATH}?preset=twelve-hour`)
    await expect(event(demo(page), 'standup')).toHaveAttribute('aria-label', 'Standup, Monday, March 9, 9:00–9:30 AM')
    await expect(demo(page).locator('[data-slot="time"]')).toHaveCount(24)

    // An event past midnight is a bar in the all-day lane, moved by whole days
    const deploy = event(demo(page), 'deploy')

    await expect(demo(page).locator('[data-slot="all-day"] [data-event-id="deploy"]')).toHaveCount(1)
    await expect(deploy).toHaveAttribute('aria-label', 'Night deploy, Thursday, March 12 11:00 PM – Friday, March 13 1:00 AM')
    await deploy.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Night deploy 2026-03-11 23:00-2026-03-12 01:00')
    await expect(deploy).toBeFocused()

    // A timed bar keeps its length: no edges, and Shift does not stretch it by days
    await expect(deploy.locator('[data-span-edge]')).toHaveCount(0)
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(deploy).toHaveAttribute('aria-label', 'Night deploy, Wednesday, March 11 11:00 PM – Thursday, March 12 1:00 AM')

    await gotoHydrated(page, `${PATH}?preset=three-days`)
    await expect(demo(page).locator('[data-slot="day"]')).toHaveCount(3)
    await expect(demo(page).locator('[data-slot="title"]')).toHaveText('March 9 – March 11, 2026')
    await demo(page).locator('[data-event-calendar-next]').click()
    await expect(demo(page).locator('[data-slot="day"]').first()).toHaveAttribute('data-day', '2026-03-12')

    // One day at a time with weekends left out: a weekend day still shows rather than nothing
    const problems = attachRuntimeGuards(page)

    await gotoHydrated(page, `${PATH}?view=days&days=1`)

    for (let index = 0; index < 5; index++) {
      await demo(page).locator('[data-event-calendar-next]').click()
    }

    await expect(demo(page).locator('[data-slot="day"]')).toHaveCount(1)
    await expect(demo(page).locator('[data-slot="day"]')).toHaveAttribute('data-day', '2026-03-14')
    expect(problems).toEqual([])
  })

  test('the all-day lane moves, stretches and draws whole-day events', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1100 })
    await gotoHydrated(page)

    const calendar = demo(page)
    const lane = calendar.locator('[data-slot="all-day"]')
    const offsite = event(calendar, 'offsite')

    await expect(lane).toHaveAttribute('role', 'group')
    await expect(offsite).toHaveAttribute('data-all-day', '')
    await expect(offsite).toHaveAttribute('aria-label', 'Team offsite, Wednesday, March 11 – Thursday, March 12')

    // From the keyboard: a day later, then a day longer
    await offsite.focus()
    await page.keyboard.press('ArrowRight')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Team offsite 2026-03-12..2026-03-14 all-day')
    await page.keyboard.press('Shift+ArrowLeft')
    await expect(await lastChange(page)).toHaveText('last change: resize (move-key): Team offsite 2026-03-12..2026-03-13 all-day')
    await expect(offsite).toHaveAttribute('aria-label', 'Team offsite, Thursday, March 12, All day')

    // A click on an empty day of the lane draws a one-day event
    const box = await lane.boundingBox()
    const column = box.width / 5

    await page.mouse.click(box.x + column * 0.5, box.y + box.height - 4)
    await expect(await lastChange(page)).toHaveText('last change: draw (drag): New event 1 2026-03-09..2026-03-10 all-day')
    await expect(lane.locator('[data-slot="event"]', { hasText: 'New event 1' })).toBeVisible()
  })

  test('the view switch shows the day, the month and the resource timeline', async ({ page }) => {
    const problems = attachRuntimeGuards(page)

    await gotoHydrated(page)

    const calendar = demo(page)
    const views = calendar.locator('[data-slot="views"]')

    await expect(calendar).toHaveAttribute('data-view', 'week')
    await views.getByText('Day', { exact: true }).click()
    await expect(calendar).toHaveAttribute('data-view', 'day')
    await expect(calendar.locator('[data-slot="title"]')).toHaveText('Monday, March 9, 2026')
    await expect(calendar.locator('[data-slot="day"]')).toHaveCount(1)
    await expect(page.getByTestId('playground-events')).toContainText('update:view')
    await calendar.locator('[data-event-calendar-next]').click()
    await expect(calendar.locator('[data-slot="day"]')).toHaveAttribute('data-day', '2026-03-10')

    await views.getByText('Month', { exact: true }).click()
    await expect(calendar).toHaveAttribute('data-view', 'month')
    await expect(calendar.locator('[data-slot="title"]')).toHaveText('March 2026')
    await views.getByText('Timeline', { exact: true }).click()
    await expect(calendar).toHaveAttribute('data-view', 'timeline')
    await expect(calendar.locator('[data-slot="timeline-track"]')).toHaveCount(3)
    expect(problems).toEqual([])
  })

  test('the month lays bars over the weeks, moves them between weeks and opens a day', async ({ page }) => {
    const problems = attachRuntimeGuards(page)

    await gotoHydrated(page, `${PATH}?preset=month`)

    const calendar = demo(page)

    await expect(calendar.locator('[data-slot="title"]')).toHaveText('March 2026')
    await expect(calendar.locator('[data-slot="month-week"]')).toHaveCount(6)
    await expect(calendar.locator('[data-slot="month-week"]').nth(2)).toHaveAttribute('aria-label', 'Monday, March 9 – Friday, March 13')
    await expect(calendar.locator('[data-slot="month-day"][data-day="2026-02-23"]')).toHaveAttribute('data-outside', '')

    // The vacation runs over two weeks: a segment in each
    await expect(calendar.locator('[data-span-id^="vacation@"]')).toHaveCount(2)

    // Monday has four timed events and room for three
    await expect(calendar.locator('[data-slot="month-more"][data-day="2026-03-09"]')).toHaveText('+1 more')

    // The offsite moves a week down and keeps the keyboard
    const offsite = calendar.locator('[data-span-id="offsite@week-2"] [data-slot="event"]')

    await offsite.focus()
    await page.keyboard.press('ArrowDown')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Team offsite 2026-03-18..2026-03-20 all-day')
    await expect(calendar.locator('[data-span-id="offsite@week-3"] [data-slot="event"]')).toBeFocused()

    // "+1 more" opens that day
    await calendar.locator('[data-slot="month-more"][data-day="2026-03-09"]').click()
    await expect(calendar).toHaveAttribute('data-view', 'day')
    await expect(calendar.locator('[data-slot="day"]')).toHaveAttribute('data-day', '2026-03-09')

    // And so does a day number
    await gotoHydrated(page, `${PATH}?preset=month`)
    await demo(page).locator('[data-slot="month-day"][data-day="2026-03-12"] [data-slot="month-day-number"]').click()
    await expect(demo(page)).toHaveAttribute('data-view', 'day')
    await expect(demo(page).locator('[data-slot="day"]')).toHaveAttribute('data-day', '2026-03-12')
    expect(problems).toEqual([])
  })

  test('the timeline plans on resources: rows, moves between rows and draws', async ({ page }) => {
    const problems = attachRuntimeGuards(page)

    await page.setViewportSize({ width: 1600, height: 1100 })
    await gotoHydrated(page, `${PATH}?preset=timeline`)

    const calendar = demo(page)
    const rows = calendar.locator('[data-slot="timeline-track"]')

    await expect(calendar.locator('[data-slot="title"]')).toHaveText('Monday, March 9, 2026')
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toHaveAttribute('aria-label', 'Ana')

    const interview = event(calendar, 'interview')

    await expect(interview).toHaveAttribute('aria-label', 'Interview, Monday, March 9, 10:00–12:00, Ben')

    // Later, then onto Room A
    await interview.focus()
    await page.keyboard.press('ArrowRight')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Interview 2026-03-09 10:15-12:15 @ben')
    await page.keyboard.press('ArrowDown')
    await expect(await lastChange(page)).toHaveText('last change: move (move-key): Interview 2026-03-09 10:15-12:15 @room-a')
    await expect(calendar.locator('[data-resource="room-a"] [data-event-id="interview"]')).toHaveCount(1)
    await expect(interview).toBeFocused()

    // A click on Ben's empty 15:00 draws an hour for Ben
    const ben = await calendar.locator('[data-resource="ben"]').boundingBox()
    const hourWidth = ben.width / 10

    await page.mouse.click(ben.x + hourWidth * 7 + 2, ben.y + ben.height / 2)
    await expect(await lastChange(page)).toHaveText('last change: draw (drag): New event 1 2026-03-09 15:00-16:00 @ben')

    // With the pointer, Planning goes from Room A up to Ben; its start lands on the 15-minute grid
    const planning = event(calendar, 'planning')
    const box = await planning.boundingBox()

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 20, { steps: 5 })
    await page.mouse.move(box.x + box.width / 2, ben.y + ben.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect(await lastChange(page)).toHaveText('last change: move (drag): Planning 2026-03-09 13:15-14:45 @ben')
    await expect(calendar.locator('[data-resource="ben"] [data-event-id="planning"]')).toHaveCount(1)

    // Three days: every hour, a day label where each day starts
    await gotoHydrated(page, `${PATH}?preset=timeline&timelineDays=3`)
    await expect(demo(page).locator('[data-slot="title"]')).toHaveText('March 9 – March 11, 2026')
    await expect(demo(page).locator('[data-slot="timeline-hour"]')).toHaveCount(72)
    await expect(demo(page).locator('[data-slot="timeline-hour"][data-day-start]')).toHaveCount(3)
    expect(problems).toEqual([])
  })

  test('a drag past the calendar\'s edge never makes it overflow sideways', async ({ page }) => {
    await page.setViewportSize({ width: 1500, height: 1000 })

    for (const [query, id] of [['view=day', 'planning'], ['view=timeline', 'planning']]) {
      await gotoHydrated(page, `${PATH}?${query}`)

      const calendar = demo(page)
      const body = calendar.locator('[data-slot="body"]')
      const overflow = () => body.evaluate(el => el.scrollWidth - el.clientWidth)
      const before = await overflow()
      const box = await event(calendar, id).boundingBox()
      let worst = 0

      await page.mouse.move(box.x + 30, box.y + 12)
      await page.mouse.down()

      for (const dx of [300, 900, 1400]) {
        await page.mouse.move(box.x + 30 + dx, box.y + 12, { steps: 6 })
        worst = Math.max(worst, await overflow())
      }

      await page.keyboard.press('Escape')
      await page.mouse.up()
      expect(worst, query).toBe(before)
    }
  })

  test('read-only locks every event against the pointer and the keyboard', async ({ page }) => {
    await gotoHydrated(page, `${PATH}?preset=readonly`)

    const calendar = demo(page)

    await expect(calendar).toHaveAttribute('data-readonly', '')
    await expect(calendar.locator('[data-span-edge]')).toHaveCount(0)
    await expect(calendar.locator('[data-slot="day"][data-editable]')).toHaveCount(0)

    const focus = event(calendar, 'focus')

    await expect(focus).toHaveAttribute('data-disabled', '')
    await focus.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Delete')
    await expect(await lastChange(page)).toHaveText('last change: none')
    await expect(page.getByTestId('event-count')).toHaveText('events: 13')
  })

  test('the custom header shows booked hours and switches the hour format', async ({ page }) => {
    await gotoHydrated(page)

    const summary = page.getByTestId('summary-calendar')

    await summary.scrollIntoViewIfNeeded()
    await expect(page.getByTestId('summary-hours')).toHaveText('10.8')
    await expect(summary.locator('[data-slot="header"]')).toHaveCount(0)
    await expect(summary.locator('[data-slot="event"]', { hasText: 'Ship pricing' })).toContainText('13:00–16:00')

    await page.getByTestId('summary-format').getByText('12h').click()
    await expect(summary.locator('[data-slot="event"]', { hasText: 'Ship pricing' })).toContainText('1:00–4:00 PM')
  })

  test('bookings without overlaps refuse a move into a neighbour', async ({ page }) => {
    await gotoHydrated(page)

    const bookings = page.getByTestId('bookings-calendar')
    const interview = event(bookings, 'b-interview')

    await interview.scrollIntoViewIfNeeded()
    await interview.focus()

    // To Monday 9:00-10:00, free
    await page.keyboard.press('ArrowLeft')
    await expect(interview).toHaveAttribute('aria-label', 'Interview, Monday, March 9, 09:00–10:00')

    // The board meeting starts at 10:00, so it can't move down into it
    await page.keyboard.press('ArrowDown')
    await expect(interview).toHaveAttribute('aria-label', 'Interview, Monday, March 9, 09:00–10:00')

    // Up is free
    await page.keyboard.press('Shift+ArrowUp')
    await expect(interview).toHaveAttribute('aria-label', 'Interview, Monday, March 9, 09:00–09:30')
  })

  test('bookings without overlaps drop a dragged event in the free place nearest the pointer', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1100 })
    await gotoHydrated(page)

    const bookings = page.getByTestId('bookings-calendar')
    const retro = event(bookings, 'b-retro')

    await retro.scrollIntoViewIfNeeded()

    // Tuesday shows 9:00-17:00; the interview takes 9:00-10:00
    const tuesday = await bookings.locator('[data-day="2026-03-10"]').boundingBox()
    const hour = tuesday.height / 8
    const box = await retro.boundingBox()

    // Over the interview, Retro (90 minutes) already shows the free place below it, not the last one it passed
    // (grabbed below its top edge, which would resize it)
    await page.mouse.move(box.x + 20, box.y + 16)
    await page.mouse.down()
    await page.mouse.move(box.x + 40, box.y + 16, { steps: 4 })
    await page.mouse.move(tuesday.x + 20, tuesday.y + hour * 0.25 + 16, { steps: 10 })
    await expect(retro).toHaveAttribute('aria-label', 'Retro, Tuesday, March 10, 10:00–11:30')
    await expect(bookings.locator('[data-span-id="b-retro"] [data-slot="ghost"]')).toBeVisible()

    await page.mouse.up()
    await expect(retro).toHaveAttribute('aria-label', 'Retro, Tuesday, March 10, 10:00–11:30')
    await expect(bookings.locator('[data-day="2026-03-10"] [data-event-id="b-retro"]')).toHaveCount(1)
  })
})
