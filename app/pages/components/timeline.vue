<script setup lang="ts">
import type { ITimelineItem, ITimelineProps } from '#layers/ui/app/components/Timeline/types/timeline-props.type'
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type TimelineState = {
  orientation: NonNullable<ITimelineProps['orientation']>
  align: NonNullable<ITimelineProps['align']>
  timePlacement: NonNullable<ITimelineProps['timePlacement']>
  variant: NonNullable<ITimelineProps['variant']>
  size: NonNullable<ITimelineProps['size']>
  relative: boolean
  loop: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'timeline')!

useHead({ title: meta.name })

// A fixed "today" so the relative labels match between the server and the browser, and in screenshots
const TODAY = '2026-11-10'

const defaults: TimelineState = {
  orientation: 'vertical',
  align: 'start',
  timePlacement: 'stacked',
  variant: 'outline',
  size: 'md',
  relative: true,
  loop: true,
}

const presets: PlaygroundPreset<TimelineState>[] = [
  { id: 'order', label: 'Order history', props: { ...defaults } },
  { id: 'opposite', label: 'Time opposite', props: { ...defaults, timePlacement: 'opposite', relative: false } },
  { id: 'alternate', label: 'Alternate', props: { ...defaults, align: 'alternate', variant: 'solid' } },
  {
    id: 'horizontal',
    label: 'Horizontal',
    props: { ...defaults, orientation: 'horizontal', size: 'sm', relative: false },
  },
]

const controls: PlaygroundControl<TimelineState>[] = [
  {
    key: 'orientation',
    type: 'select',
    options: [
      { label: 'vertical', value: 'vertical' },
      { label: 'horizontal', value: 'horizontal' },
    ],
  },
  {
    key: 'align',
    type: 'select',
    options: [
      { label: 'start', value: 'start' },
      { label: 'end', value: 'end' },
      { label: 'alternate', value: 'alternate' },
    ],
  },
  {
    key: 'timePlacement',
    type: 'select',
    options: [
      { label: 'stacked', value: 'stacked' },
      { label: 'opposite', value: 'opposite' },
    ],
  },
  {
    key: 'variant',
    type: 'select',
    options: [
      { label: 'outline', value: 'outline' },
      { label: 'solid', value: 'solid' },
    ],
  },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  { key: 'relative', label: 'Relative labels', type: 'boolean', snippetAttribute: `relative-to="${TODAY}"` },
  { key: 'loop', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  codeSnippet,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'Timeline',
  defaults,
  presets,
  controls,
})

const orderItems: ITimelineItem[] = [
  { id: 'placed', title: 'Order placed', time: '2026-11-04T09:12:00Z', description: 'Order #4821 · 3 items', status: 'complete' },
  { id: 'paid', title: 'Payment received', time: '2026-11-04T09:14:00Z', description: 'Card ending 4242', status: 'complete' },
  { id: 'packed', title: 'Packed', time: '2026-11-09T15:40:00Z', description: 'Warehouse Prague 2', status: 'complete' },
  { id: 'shipped', title: 'Shipped', time: '2026-11-10T08:05:00Z', description: 'Tracking CZ 0042 1187', status: 'current', icon: 'i-lucide:truck' },
  { id: 'delivered', title: 'Delivered', time: '2026-11-12', description: 'Estimated delivery', status: 'upcoming' },
]

// Section: activity feed with load more
const FEED_PAGES: ITimelineItem[][] = [
  [
    { id: 'f1', title: 'Jana merged “Pivot touch regression”', time: '2026-11-10T09:30:00Z', description: 'packages/UI · 4 files changed' },
    { id: 'f2', title: 'Release 3.0.0-rc.4 published', time: '2026-11-10T07:02:00Z', icon: 'i-lucide:tag', color: 'positive' },
    { id: 'f3', title: 'Build failed on master', time: '2026-11-09T18:44:00Z', description: 'Type check · 2 errors', icon: 'i-lucide:x', color: 'negative' },
    { id: 'f4', title: 'Petr opened “Timeline component”', time: '2026-11-09T11:20:00Z', description: 'Port from gentl-solid' },
  ],
  [
    { id: 'f5', title: 'Dependency audit finished', time: '2026-11-07T16:10:00Z', description: '0 critical · 2 moderate', color: 'warning' },
    { id: 'f6', title: 'Martin commented on “Skeleton loading page”', time: '2026-11-05T10:00:00Z', description: '“Looks great in dark mode.”', color: 'secondary' },
  ],
  [
    { id: 'f7', title: 'Project created', time: '2026-10-20T08:00:00Z', icon: 'i-lucide:sparkles', color: 'info' },
  ],
]

const feedItems = ref<ITimelineItem[]>([...FEED_PAGES[0]!])
const feedPage = ref(1)
const isFeedBusy = ref(false)
const hasMoreFeed = computed(() => feedPage.value < FEED_PAGES.length)

function handleLoadMore() {
  isFeedBusy.value = true
  logEvent('loadMore', { page: feedPage.value + 1 })

  setTimeout(() => {
    feedItems.value = [...feedItems.value, ...FEED_PAGES[feedPage.value]!]
    feedPage.value += 1
    isFeedBusy.value = false
  }, 600)
}

function resetFeed() {
  feedItems.value = [...FEED_PAGES[0]!]
  feedPage.value = 1
}

// Section: process steps
const processItems: ITimelineItem[] = [
  { id: 'draft', title: 'Draft', description: 'Request filled in by the applicant', status: 'complete', color: 'positive' },
  { id: 'review', title: 'Manager review', description: 'Approved with a note', status: 'complete', color: 'positive' },
  { id: 'legal', title: 'Legal check', description: 'Waiting for the contract template', status: 'current', color: 'warning' },
  { id: 'sign', title: 'Signature', description: 'Both parties sign', status: 'upcoming' },
  { id: 'archive', title: 'Archived', description: 'Stored in DMS', status: 'upcoming' },
]

const processTimeline = useTemplateRef<{ focus: (id?: string) => void }>('processTimeline')

// Section: horizontal roadmap
const roadmapItems: ITimelineItem[] = [
  { id: 'q1', title: 'Tailwind 4', time: '2026-03-31', description: 'Theme tokens and tv() themes', status: 'complete' },
  { id: 'q2', title: 'Temporal dates', time: '2026-06-30', description: 'dayjs removed', status: 'complete' },
  { id: 'q3', title: 'ui-sdk primitives', time: '2026-09-30', description: 'Combobox, scroll area, timeline', status: 'current' },
  { id: 'q4', title: 'Vapor', time: '2026-12-31', description: 'Vapor-ready packages', status: 'upcoming' },
  { id: 'q5', title: '3.0 release', time: '2027-02-15', status: 'upcoming' },
]

// A custom label: the month and year a milestone is due
function formatQuarter(time: string, { locale }: { locale: string }) {
  return Temporal.PlainDate.from(time).toLocaleString(locale, { month: 'short', year: 'numeric' })
}

// Section: custom slots
type IActivityAuthor = { name: string, initials: string, action: string }

const AUTHORS: Record<string, IActivityAuthor> = {
  a1: { name: 'Jana Nováková', initials: 'JN', action: 'renamed the board' },
  a2: { name: 'Petr Svoboda', initials: 'PS', action: 'moved 3 tasks to Done' },
  a3: { name: 'Martin Dvořák', initials: 'MD', action: 'deleted the column “Later”' },
}

const activityItems: ITimelineItem[] = [
  { id: 'a1', title: 'Jana Nováková renamed the board to Sprint 46 – Timeline', time: '2026-11-10T10:15:00Z', description: '“Sprint 46” → “Sprint 46 – Timeline”' },
  { id: 'a2', title: 'Petr Svoboda moved 3 tasks to Done', time: '2026-11-10T08:40:00Z' },
  { id: 'a3', title: 'Martin Dvořák deleted the column “Later”', time: '2026-11-09T17:05:00Z', description: '2 tasks moved to Backlog', color: 'negative' },
]

const undone = ref(new Set<string>())

function handleUndo(item: ITimelineItem) {
  undone.value = new Set([...undone.value, item.id])
  logEvent('undo', item.id)
}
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
    :events
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof TimelineState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="w-full max-w-2xl">
      <Timeline
        data-testid="demo-timeline"
        aria-label="Order history"
        :items="orderItems"
        :orientation="state.orientation"
        :align="state.align"
        :time-placement="state.timePlacement"
        :variant="state.variant"
        :size="state.size"
        :loop="state.loop"
        :relative-to="state.relative ? TODAY : undefined"
        time-zone="Europe/Prague"
      />
    </div>

    <template #sections>
      <PlaygroundSection
        id="activity-feed"
        title="Activity feed with load more"
        description="feed makes each event an article (Page Up / Page Down move between them); has-more shows the load button, busy sets aria-busy while the next page loads."
      >
        <div class="flex flex-col gap-3">
          <Timeline
            data-testid="feed-timeline"
            aria-label="Project activity"
            :items="feedItems"
            feed
            :busy="isFeedBusy"
            :has-more="hasMoreFeed"
            :heading-level="3"
            size="sm"
            :relative-to="TODAY"
            time-zone="Europe/Prague"
            @load-more="handleLoadMore"
          />
          <div class="flex items-center gap-3 text-xs text-subtle">
            <span data-testid="feed-count">{{ feedItems.length }} events</span>
            <Btn
              label="Reset feed"
              size="xs"
              outlined
              no-uppercase
              :disabled="feedPage === 1"
              @click="resetFeed"
            />
          </div>
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="process-steps"
        title="Process steps with status and colour"
        description="status draws a check, the current ring or a grey upcoming marker, sets aria-current=&quot;step&quot; and is announced to screen readers. The exposed focus(id) moves the tab stop."
      >
        <div class="flex flex-col items-start gap-3">
          <Btn
            label="Jump to current step"
            icon="i-lucide:locate-fixed"
            size="sm"
            outlined
            no-uppercase
            @click="processTimeline?.focus('legal')"
          />
          <Timeline
            ref="processTimeline"
            data-testid="process-timeline"
            aria-label="Contract approval"
            :items="processItems"
            variant="solid"
          />
        </div>
      </PlaygroundSection>

      <PlaygroundSection
        id="horizontal-roadmap"
        title="Horizontal roadmap"
        description="orientation=&quot;horizontal&quot; lines the markers up across events (left / right arrows); time-placement=&quot;opposite&quot; puts the dates above the rail."
      >
        <Timeline
          data-testid="roadmap-timeline"
          aria-label="Roadmap"
          :items="roadmapItems"
          orientation="horizontal"
          time-placement="opposite"
          :format-time="formatQuarter"
        />
      </PlaygroundSection>

      <PlaygroundSection
        id="custom-slots"
        title="Custom slots: avatar heading and actions"
        description="The heading slot renders an avatar and the author while the title stays the event's accessible name; the actions slot adds an undo button to each event."
      >
        <Timeline
          data-testid="slots-timeline"
          aria-label="Recent actions"
          :items="activityItems"
          size="sm"
          :ui="{ base: '[--timeline-marker:1.75rem]' }"
          :relative-to="TODAY"
          time-zone="Europe/Prague"
        >
          <template #marker="{ item }">
            <span class="text-[0.625rem] font-semibold">{{ AUTHORS[item.id]?.initials }}</span>
          </template>

          <template #heading="{ item }">
            <span class="inline-flex flex-wrap gap-x-1">
              <span class="font-semibold">{{ AUTHORS[item.id]?.name }}</span>
              <span class="font-normal text-muted">{{ AUTHORS[item.id]?.action }}</span>
            </span>
          </template>

          <template #actions="{ item }">
            <span
              v-if="undone.has(item.id)"
              class="text-xs text-subtle"
            >Undone</span>
            <Btn
              v-else
              label="Undo"
              icon="i-lucide:undo-2"
              size="xs"
              outlined
              no-uppercase
              @click="handleUndo(item)"
            />
          </template>
        </Timeline>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>
