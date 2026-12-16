<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import type {
  EventCalendarView,
  IEventCalendarChange,
  IEventCalendarEvent,
  IEventCalendarRange,
  IEventCalendarResource,
} from '#layers/ui/app/components/EventCalendar/types/event-calendar-event.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type EventCalendarState = {
  view: EventCalendarView
  days: number
  timelineDays: number
  weekends: boolean
  startHour: number
  endHour: number
  step: number
  hourHeight: number
  hourFormat: '24h' | '12h'
  creatable: boolean
  deletable: boolean
  readonly: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'event-calendar')!

useHead({ title: meta.name })

// A fixed week and zone, so the server and the browser draw the same grid
const TIME_ZONE = 'Europe/Prague'
const WEEK = '2026-03-09'

const defaults: EventCalendarState = {
  view: 'week',
  days: 3,
  timelineDays: 1,
  weekends: false,
  startHour: 8,
  endHour: 18,
  step: 15,
  hourHeight: 56,
  hourFormat: '24h',
  creatable: true,
  deletable: true,
  readonly: false,
}

const presets: PlaygroundPreset<EventCalendarState>[] = [
  { id: 'default', label: 'Work week', props: { ...defaults } },
  { id: 'day', label: 'Day', props: { ...defaults, view: 'day' } },
  { id: 'month', label: 'Month', props: { ...defaults, view: 'month' } },
  { id: 'timeline', label: 'Timeline', props: { ...defaults, view: 'timeline' } },
  { id: 'readonly', label: 'Read-only', props: { ...defaults, readonly: true } },
  { id: 'twelve-hour', label: '12h, full day', props: { ...defaults, hourFormat: '12h', startHour: 0, endHour: 24 } },
  { id: 'three-days', label: 'Three days', props: { ...defaults, view: 'days', days: 3, weekends: true } },
]

const controls: PlaygroundControl<EventCalendarState>[] = [
  {
    key: 'view',
    type: 'select',
    options: [
      { label: 'day', value: 'day' },
      { label: 'week', value: 'week' },
      { label: 'days', value: 'days' },
      { label: 'month', value: 'month' },
      { label: 'timeline', value: 'timeline' },
    ],
  },
  { key: 'days', type: 'number', min: 1 },
  { key: 'timelineDays', type: 'number', min: 1 },
  { key: 'weekends', type: 'boolean' },
  { key: 'startHour', type: 'number', min: 0, max: 23 },
  { key: 'endHour', type: 'number', min: 1, max: 24 },
  {
    key: 'step',
    type: 'select',
    options: [
      { label: '5', value: 5 },
      { label: '15', value: 15 },
      { label: '30', value: 30 },
      { label: '60', value: 60 },
    ],
  },
  { key: 'hourHeight', type: 'number', min: 1, step: 4 },
  {
    key: 'hourFormat',
    type: 'select',
    options: [
      { label: '24h', value: '24h' },
      { label: '12h', value: '12h' },
    ],
  },
  { key: 'creatable', type: 'boolean' },
  { key: 'deletable', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events: playgroundEvents,
  codeSnippet,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'EventCalendar',
  defaults,
  presets,
  controls,
})

// Wall-clock times in TIME_ZONE
function week(events: Array<Omit<IEventCalendarEvent, 'start' | 'end'> & { day: number, from: string, to: string }>) {
  return events.map(({ day, from, to, ...event }) => {
    const date = Temporal.PlainDate.from(WEEK).add({ days: day }).toString()

    return { ...event, start: `${date}T${from}`, end: `${date}T${to}` } as IEventCalendarEvent
  })
}

const resources: IEventCalendarResource[] = [
  { id: 'ana', label: 'Ana' },
  { id: 'ben', label: 'Ben', color: 'secondary' },
  { id: 'room-a', label: 'Room A', color: 'positive' },
]

const calendarEvents = ref<IEventCalendarEvent[]>([
  ...week([
    { id: 'standup', title: 'Standup', day: 0, from: '09:00', to: '09:30', variant: 'outline', resourceId: 'ana' },
    { id: 'focus', title: 'Focus time', day: 0, from: '09:30', to: '11:30', variant: 'solid', resourceId: 'ana' },
    { id: 'planning', title: 'Planning', day: 0, from: '13:10', to: '14:40', variant: 'outline', resourceId: 'room-a' },
    { id: 'lunch', title: 'Lunch', day: 1, from: '11:50', to: '12:50', color: 'positive' },
    { id: 'review', title: 'Review', day: 1, from: '12:50', to: '15:00', variant: 'outline' },
    { id: 'design', title: 'Design sync', day: 1, from: '13:30', to: '14:30', color: 'secondary' },
    { id: 'sam', title: '1:1 Sam', day: 2, from: '10:20', to: '11:40', variant: 'outline' },
    { id: 'pricing', title: 'Ship pricing', day: 3, from: '10:30', to: '13:30', variant: 'solid' },
    { id: 'flight', title: 'Flight to Berlin', day: 4, from: '14:00', to: '17:00', variant: 'striped', color: 'neutral', disabled: true },
  ]),
  { id: 'interview', title: 'Interview', start: '2026-03-09T10:00', end: '2026-03-09T12:00', resourceId: 'ben' },
  // Whole days, and an event past midnight: both show as bars in the all-day lane and the month
  { id: 'offsite', title: 'Team offsite', allDay: true, start: '2026-03-11', end: '2026-03-13', color: 'info' },
  { id: 'vacation', title: 'Vacation', allDay: true, start: '2026-03-13', end: '2026-03-18', variant: 'striped', color: 'neutral' },
  { id: 'deploy', title: 'Night deploy', start: '2026-03-12T23:00', end: '2026-03-13T01:00', color: 'warning' },
])

const calendarDate = ref<Datetime>(WEEK)
const lastChange = ref('none')

function describe(event: IEventCalendarEvent) {
  if (event.allDay) {
    return `${event.title} ${toPlainDate(event.start)!.toString()}..${toPlainDate(event.end)!.toString()} all-day`
  }

  const start = toZonedDateTime(event.start, { timeZone: TIME_ZONE })!
  const end = toZonedDateTime(event.end, { timeZone: TIME_ZONE })!
  const time = (date: Temporal.ZonedDateTime) => date.toPlainTime().toString({ smallestUnit: 'minute' })
  const endDay = end.toPlainDate().equals(start.toPlainDate()) ? '' : `${end.toPlainDate().toString()} `
  const resource = event.resourceId ? ` @${event.resourceId}` : ''

  return `${event.title} ${start.toPlainDate().toString()} ${time(start)}-${endDay}${time(end)}${resource}`
}

function handleChange(change: IEventCalendarChange) {
  lastChange.value = `${change.action} (${change.reason}): ${describe(change.event)}`
  logEvent('change', lastChange.value)
}

function handleEventClick(event: IEventCalendarEvent) {
  logEvent('eventClick', event.title)
}

function handleDateUpdate(value: Datetime) {
  calendarDate.value = value
  logEvent('update:date', isTemporalDate(value) ? value.toString() : String(value))
}

function handleViewUpdate(value: EventCalendarView) {
  setProp('view', value)
  logEvent('update:view', value)
}

let created = 0

function createEvent(range: IEventCalendarRange): IEventCalendarEvent {
  created += 1

  const event: IEventCalendarEvent = range.allDay
    ? { id: range.id, title: `New event ${created}`, allDay: true, start: range.start.toPlainDate(), end: range.end.toPlainDate() }
    : { id: range.id, title: `New event ${created}`, start: range.start, end: range.end, color: 'info' }

  if (!isNil(range.resourceId)) {
    event.resourceId = range.resourceId
  }

  return event
}

function hoursLabel(minutes: number) {
  return (minutes / 60).toFixed(1)
}

// Section: a weekly summary with its own header
const summaryFormat = ref<'24h' | '12h'>('24h')
const summaryEvents = ref<IEventCalendarEvent[]>(week([
  { id: 's-standup', title: 'Standup', day: 0, from: '09:00', to: '09:30', variant: 'outline' },
  { id: 's-focus', title: 'Focus time', day: 0, from: '09:30', to: '11:30', variant: 'solid' },
  { id: 's-lunch', title: 'Lunch', day: 1, from: '12:00', to: '13:00', variant: 'outline' },
  { id: 's-sam', title: '1:1 Sam', day: 2, from: '10:20', to: '11:40', variant: 'outline' },
  { id: 's-pricing', title: 'Ship pricing', day: 3, from: '13:00', to: '16:00', variant: 'solid' },
  { id: 's-flight', title: 'Flight to Berlin', day: 4, from: '14:00', to: '17:00', variant: 'striped', color: 'neutral' },
]))

// Section: room bookings that can't overlap
const bookings = ref<IEventCalendarEvent[]>(week([
  { id: 'b-board', title: 'Board meeting', day: 0, from: '10:00', to: '12:00', disabled: true, color: 'warning' },
  { id: 'b-interview', title: 'Interview', day: 1, from: '09:00', to: '10:00' },
  { id: 'b-retro', title: 'Retro', day: 2, from: '14:00', to: '15:30' },
]))

// Section: clinic appointments with a three-line #event slot that drops to one line when compact
const appointments = ref<IEventCalendarEvent[]>(week([
  { id: 'a-massage', title: 'Back and neck massage', client: 'Martin Black', day: 0, from: '09:30', to: '10:00' },
  { id: 'a-massage-2', title: 'Back and neck massage', client: 'Eva Cook', day: 0, from: '10:00', to: '10:45' },
  { id: 'a-call', title: 'Follow-up call', client: 'Tom Gray', day: 1, from: '08:15', to: '08:30', color: 'secondary' },
  { id: 'a-taping', title: 'Kinesio taping', client: 'Kate Hall', day: 1, from: '09:00', to: '09:30', color: 'secondary' },
  { id: 'a-physio', title: 'Physiotherapy, first exam', client: 'Ann Lee', day: 2, from: '08:00', to: '09:00', color: 'positive' },
  { id: 'a-physio-2', title: 'Physiotherapy, first exam', client: 'Paul Moss', day: 2, from: '09:00', to: '10:00', color: 'positive' },
  { id: 'a-group', title: 'Group exercise', client: 'Sue Park', day: 2, from: '10:00', to: '11:00', color: 'positive', variant: 'outline' },
]))
</script>

<template>
  <ComponentPlayground
    :meta
    :state
    :controls="controls as any"
    :presets="presets as any"
    :active-preset-id
    :is-isolated
    :code-snippet
    :synced-url
    :events="playgroundEvents"
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof EventCalendarState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="stage-stack">
      <EventCalendar
        v-model="calendarEvents"
        data-testid="demo-event-calendar"
        :date="calendarDate"
        :view="state.view"
        :resources
        :time-zone="TIME_ZONE"
        :days="Number(state.days)"
        :timeline-days="Number(state.timelineDays)"
        :excluded-days="state.weekends ? [] : [0, 6]"
        :start-hour="Number(state.startHour)"
        :end-hour="Number(state.endHour)"
        :step="Number(state.step)"
        :hour-height="Number(state.hourHeight)"
        :hour-format="state.hourFormat"
        :creatable="state.creatable"
        :deletable="state.deletable"
        :readonly="state.readonly"
        :create-event="createEvent"
        no-now-indicator
        @update:date="handleDateUpdate"
        @update:view="handleViewUpdate"
        @change="handleChange"
        @event-click="handleEventClick"
      >
        <template #footer="{ bookedMinutes }">
          <span data-testid="booked-hours">{{ hoursLabel(bookedMinutes) }} h booked</span>
          <span class="legend">
            <span class="legend-swatch legend-swatch--outline" /> Meeting
          </span>
          <span class="legend">
            <span class="legend-swatch legend-swatch--solid" /> Focus
          </span>
          <span class="legend">
            <span class="legend-swatch legend-swatch--striped" /> Away (locked)
          </span>
        </template>
      </EventCalendar>

      <span
        class="model-readout"
        data-testid="last-change"
      >
        last change: {{ lastChange }}
      </span>
      <span
        class="model-readout"
        data-testid="event-count"
      >
        events: {{ calendarEvents.length }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="summary"
        title="Weekly summary with a custom header"
        description="The #header slot gets the range, the booked minutes and the navigation; #event draws each event. The 24h / 12h switch is the hourFormat prop."
      >
        <EventCalendar
          v-model="summaryEvents"
          data-testid="summary-calendar"
          :date="WEEK"
          :time-zone="TIME_ZONE"
          :excluded-days="[0, 6]"
          :start-hour="9"
          :end-hour="17"
          :hour-height="64"
          :hour-format="summaryFormat"
          no-now-indicator
          readonly
        >
          <template #header="{ bookedMinutes }">
            <div class="summary-header">
              <span
                class="summary-hours"
                data-testid="summary-hours"
              >{{ hoursLabel(bookedMinutes) }}</span>
              <span class="summary-caption">hours booked</span>
              <ButtonGroup
                v-model="summaryFormat"
                data-testid="summary-format"
                class="ml-auto"
                variant="segmented"
                :buttons="[{ label: '24h', value: '24h' }, { label: '12h', value: '12h' }]"
              />
            </div>
          </template>

          <template #event="{ event, timeLabel }">
            <span class="summary-event-title">{{ event?.title }}</span>
            <span class="summary-event-time">{{ timeLabel }}</span>
          </template>
        </EventCalendar>
      </PlaygroundSection>

      <PlaygroundSection
        id="bookings"
        title="Room bookings without overlaps"
        description="overlap=false stops a drag at its neighbour; step=30 snaps to half hours; the board meeting is locked (disabled)."
      >
        <EventCalendar
          v-model="bookings"
          data-testid="bookings-calendar"
          :date="WEEK"
          :time-zone="TIME_ZONE"
          view="days"
          :views="[]"
          :days="3"
          :start-hour="9"
          :end-hour="17"
          :step="30"
          :overlap="false"
          :max-duration="180"
          hour-format="24h"
          creatable
          deletable
          no-now-indicator
        />
      </PlaygroundSection>

      <PlaygroundSection
        id="appointments"
        title="Appointments with a three-line event"
        description="The #event slot shows time, service and client; compact tells it the event is too short for more than one line."
      >
        <EventCalendar
          v-model="appointments"
          data-testid="appointments-calendar"
          :date="WEEK"
          :time-zone="TIME_ZONE"
          view="days"
          :views="[]"
          :days="3"
          :start-hour="8"
          :end-hour="12"
          :hour-height="60"
          hour-format="24h"
          no-header
          no-now-indicator
          readonly
        >
          <template #event="{ event, timeLabel, compact }">
            <span
              class="appointment"
              :class="{ 'appointment--compact': compact }"
            >
              <span class="font-semibold">{{ timeLabel }}</span>
              <span class="truncate">{{ event?.title }}</span>
              <span
                v-if="!compact"
                class="truncate opacity-80"
              >{{ event?.client }}</span>
            </span>
          </template>
        </EventCalendar>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.appointment {
  display: flex;
  min-width: 0;
  flex-direction: column;
  font-size: calc(11.5 / 16 * 1rem);
  line-height: 1.3;

  &--compact {
    flex-direction: row;
    gap: 0.375rem;
    white-space: nowrap;
  }
}

.stage-stack {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 0.75rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.legend {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

.legend-swatch {
  width: 0.75rem;
  height: 0.75rem;
  border: 1px solid var(--color-primary-ink);
  border-radius: 0.1875rem;

  &--solid {
    background: var(--color-primary-ink);
  }

  &--striped {
    border-color: var(--color-neutral-ink);
    background: repeating-linear-gradient(135deg, var(--color-neutral-ink) 0 1px, transparent 1px 4px);
  }
}

.summary-header {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-line);
}

.summary-hours {
  font-size: 2.25rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
}

.summary-caption {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  text-transform: uppercase;
  color: var(--color-subtle);
}

.summary-event-title {
  font-size: 0.8125rem;
  font-weight: 500;
}

.summary-event-time {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.6875rem;
  opacity: 0.75;
}
</style>
