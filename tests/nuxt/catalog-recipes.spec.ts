import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'

import IndexedSearch from '../../packages/Utilities/recipes/indexed-search.vue'
import RemoteList from '../../packages/UI/recipes/remote-list.vue'
import ArkForm from '../../packages/UI/recipes/ark-form.vue'
import ValidatedForm from '../../packages/UI/recipes/validated-form.vue'
import KanbanFields from '../../packages/ExtendedUI/recipes/kanban-fields.vue'

type CustomerResponse = { data: { id: string, label: string }[] }
type RequestOptions = { query: { search: string }, signal: AbortSignal }
const fetchCustomers = vi.hoisted(() => vi.fn<(options: RequestOptions) => Promise<CustomerResponse>>())
mockNuxtImport('$fetch', (original: typeof $fetch) => ((url: string, options: RequestOptions) => {
  return url === '/api/customers' ? fetchCustomers(options) : original(url, options)
}) as typeof $fetch)

it('queries the same local dataset and restores all rows on clear', async ({ onTestFinished }) => {
  const example = await mountSuspended(IndexedSearch)
  onTestFinished(() => example.unmount())
  const search = example.get('input')
  await search.setValue('brno')
  expect(example.findAll('li').map(row => row.text())).toEqual(['Brno'])
  await search.setValue('')
  expect(example.findAll('li').map(row => row.text())).toEqual(['Praha', 'Brno'])
})

it('cancels a superseded request and keeps server matches outside the label', async ({ onTestFinished }) => {
  const pending = Promise.withResolvers<CustomerResponse>()
  fetchCustomers.mockImplementation(({ query }) => {
    return query.search === 'old'
      ? pending.promise
      : Promise.resolve({ data: [{ id: 'a', label: 'Alice' }] })
  })
  onTestFinished(() => {
    pending.resolve({ data: [] })
    fetchCustomers.mockReset()
  })
  const example = await mountSuspended(RemoteList, { attachTo: document.body })
  onTestFinished(() => example.unmount())
  const search = example.get('input[role="combobox"]')
  await search.trigger('focus')
  await search.setValue('old')
  await vi.waitFor(() => expect(fetchCustomers).toHaveBeenCalledTimes(1))
  const [request] = fetchCustomers.mock.calls[0]!
  expect(request.query.search).toBe('old')
  expect(request.signal.aborted).toBe(false)
  await search.setValue('customer-42')
  await vi.waitFor(() => expect(example.get('[data-slot="label"]').text()).toBe('Alice'))
  expect(request.signal.aborted).toBe(true)
  pending.resolve({ data: [{ id: 'b', label: 'Bob' }] })
  await search.setValue('a')
  await vi.waitFor(() => expect(example.find('[data-slot="label"]').exists()).toBe(false))
  expect(fetchCustomers).toHaveBeenCalledTimes(2)
})

it('groups cards by custom fields and uses the configured column titles', async ({ onTestFinished }) => {
  const example = await mountSuspended(KanbanFields)
  onTestFinished(() => example.unmount())
  const columns = example.findAll('.kanban__column')
  expect(columns.map(column => column.get('h6').text())).toEqual(['To do', 'Done'])
  expect(columns.map(column => column.get('[data-id]').text())).toEqual(['Review', 'Draft'])
})

it('infers required labels, reveals errors on submit and clears them on edit or reset', async ({ onTestFinished }) => {
  const example = await mountSuspended(ValidatedForm, { attachTo: document.body })
  onTestFinished(() => example.unmount())
  const invalid = '[aria-invalid="true"]'
  const name = example.get('input[name="name"]')
  expect(example.findAll(invalid)).toHaveLength(0)
  expect(example.findAll('[data-slot="input-wrapper"][data-required]')).toHaveLength(3)
  await example.get('form').trigger('submit')
  await vi.waitFor(() => expect(document.activeElement).toBe(name.element))
  expect(example.findAll(invalid)).toHaveLength(3)
  for (const control of example.findAll(invalid)) {
    const id = control.attributes('aria-describedby')
    expect(example.get(`[id="${id}"]`).attributes('role')).toBe('alert')
  }
  await name.setValue('Ada')
  await vi.waitFor(() => expect(example.findAll(invalid)).toHaveLength(2))
  const reset = example.findAll('button').find(button => button.text().includes('Start over'))
  await reset!.trigger('click')
  expect(example.findAll(invalid)).toHaveLength(0)
  expect(example.findAll('[role="alert"]')).toHaveLength(0)
})

it('validates a named ArkType scope with nested fields and reacts to edits', async ({ onTestFinished }) => {
  const example = await mountSuspended(ArkForm, { attachTo: document.body })
  onTestFinished(() => example.unmount())
  const form = example.get('form')
  const city = example.get('input[name="address.city"]')
  const zip = example.get('input[name="address.zip"]')
  expect(example.findAll('[role="alert"]')).toHaveLength(0)
  await form.trigger('submit')
  await vi.waitFor(() => expect(document.activeElement).toBe(city.element))
  expect(example.findAll('[aria-invalid="true"]')).toHaveLength(2)
  await city.setValue('Brno')
  await vi.waitFor(() => expect(example.findAll('[aria-invalid="true"]')).toHaveLength(1))
  await form.trigger('submit')
  await vi.waitFor(() => expect(document.activeElement).toBe(zip.element))
  await zip.setValue('60200')
  await vi.waitFor(() => expect(example.findAll('[aria-invalid="true"]')).toHaveLength(0))
  await form.trigger('submit')
  await vi.waitFor(() => expect(example.text()).toContain('Address is valid.'))
})
