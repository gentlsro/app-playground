<script setup lang="ts">
type IProps = {
  id?: string
  title: string
  description?: string
  /** Reserve this height and mount the example near the viewport on client navigation. */
  deferHeight?: string
}

const props = defineProps<IProps>()
const sectionEl = useTemplateRef<HTMLElement>('sectionEl')
const fallbackId = useId()
const headingId = computed(() => (props.id ? `${props.id}-title` : `${fallbackId}-title`))

// Hydrate the complete server HTML. Only new sections on client navigation can defer.
const nuxtApp = useNuxtApp()
const isHydrating = nuxtApp.isHydrating && nuxtApp.payload.serverRendered
const isContentMounted = ref(!props.deferHeight || import.meta.server || isHydrating)

if (!isContentMounted.value) {
  const route = useRoute()
  const { stop, isSupported } = useIntersectionObserver(sectionEl, entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      isContentMounted.value = true
    }
  }, { rootMargin: '200px 0px' })

  watchEffect(() => {
    const canDefer = props.deferHeight && isSupported.value
    const isTarget = props.id && route.hash === `#${props.id}`

    if (isContentMounted.value || !canDefer || isTarget) {
      isContentMounted.value = true
      stop()
    }
  })
}
</script>

<template>
  <section
    :id="id"
    ref="sectionEl"
    class="playground-section"
    :aria-labelledby="headingId"
    :data-testid="id ? `section-${id}` : undefined"
  >
    <div class="playground-section-head">
      <h2
        :id="headingId"
        class="playground-section-title"
      >
        <a
          v-if="id"
          :href="`#${id}`"
          class="playground-section-anchor"
          @focus="isContentMounted = true"
        >
          {{ title }}
          <span
            class="playground-section-hash"
            aria-hidden="true"
          >#</span>
        </a>
        <template v-else>
          {{ title }}
        </template>
      </h2>
      <p
        v-if="description"
        class="playground-section-desc"
      >
        {{ description }}
      </p>
    </div>

    <div
      class="playground-section-body"
      :style="isContentMounted ? undefined : { minHeight: deferHeight }"
    >
      <slot v-if="isContentMounted" />
    </div>
  </section>
</template>

<style scoped lang="scss">
.playground-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  scroll-margin-top: 4.5rem;
}

.playground-section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.playground-section-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-ink);
}

.playground-section-anchor {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: inherit;
  text-decoration: none;

  &:hover .playground-section-hash,
  &:focus-visible .playground-section-hash {
    opacity: 1;
  }
}

.playground-section-hash {
  font-weight: 400;
  color: var(--color-primary-ink);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.playground-section-desc {
  font-size: 0.75rem;
  color: var(--color-subtle);
}

.playground-section-body {
  border-radius: 0.75rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface);
  padding: 1.25rem;
}
</style>
