import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'

import ButtonExample from 'catalog-example:UI/Btn'
import CheckboxExample from 'catalog-example:UI/Checkbox'
import DialogExample from 'catalog-example:UI/Dialog'
import FileExample from 'catalog-example:UI/FileInput'
import BoardExample from 'catalog-example:ExtendedUI/Kanban'
import UtilitiesExample from 'catalog-example:Utilities'

it('renders the advertised button example with its outlined variant', async ({ onTestFinished }) => {
  const example = await mountSuspended(ButtonExample)
  onTestFinished(() => example.unmount())
  const button = example.get('button')
  expect(button.text()).toBe('Save')
  expect(button.classes()).toContain('border-line')
})

it('binds the checkbox to the example model', async ({ onTestFinished }) => {
  const example = await mountSuspended(CheckboxExample)
  onTestFinished(() => example.unmount())
  const checkbox = example.get('[role="checkbox"]')
  expect(checkbox.text()).toContain('Accept terms')
  expect(checkbox.attributes('aria-checked')).toBe('false')
  await checkbox.trigger('click')
  expect(checkbox.attributes('aria-checked')).toBe('true')
})

it('shows the attachment label and previews a selected file', async ({ onTestFinished }) => {
  const example = await mountSuspended(FileExample)
  onTestFinished(() => example.unmount())
  expect(example.text()).toContain('Attachments')
  const picker = example.get<HTMLInputElement>('input[type="file"]')
  const transfer = new DataTransfer()
  transfer.items.add(new File(['Hello'], 'notes.txt', { type: 'text/plain' }))
  picker.element.files = transfer.files
  await picker.trigger('change')
  expect(example.text()).toContain('notes.txt')
})

it('resolves the default Kanban column title and renders its card slot', async ({ onTestFinished }) => {
  const example = await mountSuspended(BoardExample)
  onTestFinished(() => example.unmount())
  const column = example.get('.kanban__column')
  expect(column.get('h6').text()).toBe('To do')
  expect(column.get('[data-id="a"]').text()).toBe('Review')
})

it('runs the utility examples with the Nuxt host auto-imports', async ({ onTestFinished }) => {
  const example = await mountSuspended(UtilitiesExample)
  onTestFinished(() => example.unmount())
  expect(example.text()).toMatch(/^[a-f0-9-]{36} Praha$/)
})

it('opens and closes the controlled Dialog example', async ({ onTestFinished }) => {
  const example = await mountSuspended(DialogExample)
  onTestFinished(() => example.unmount())
  ;(example.vm as unknown as { open: boolean }).open = true
  await nextTick()
  const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')
  expect(dialog?.getAttribute('aria-label')).toBe('New supplier')
  ;(example.vm as unknown as { open: boolean }).open = false
  await nextTick()
  expect(dialog?.open).toBe(false)
})
