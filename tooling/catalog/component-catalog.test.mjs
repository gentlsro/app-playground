import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import process from 'node:process'
import { test } from 'node:test'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'

execFileSync('bun', ['scripts/component-catalog.mjs'])
const { components, utilities, recipes } = JSON.parse(readFileSync('generated/components.json', 'utf8'))
const byName = new Map(components.map(item => [item.name, item]))

test('catalog entries have unique names and portable, existing links', () => {
  assert.equal(components.length, byName.size)
  for (const component of components) {
    for (const file of [component.source, component.example, ...component.declarations].filter(Boolean)) {
      assert.ok(!isAbsolute(file) && existsSync(file), file)
    }
  }
})

test('Vue models, imported types and named slots are discoverable across layers', () => {
  const checkbox = byName.get('Checkbox')
  assert.deepEqual(checkbox.models, ['modelValue'])
  assert.ok(checkbox.props.includes('checkValue'))
  assert.ok(checkbox.events.includes('update:modelValue'))
  assert.ok(checkbox.slots.includes('append'))
  assert.ok(checkbox.exposed.includes('focus'))
  assert.equal(checkbox.ui.box, 'string')

  const board = byName.get('Kanban')
  assert.equal(board.package, '@gentl/extended-ui')
  assert.deepEqual(board.models, ['columns', 'items', 'selection'])
  assert.ok(board.slots.includes('column-header'))
  assert.ok(board.events.includes('drag:end'))
  assert.equal(byName.get('WysiwygField').ui.control, 'string')
})

test('component lookup prints one JSON record matching the full catalog', () => {
  const output = execFileSync('bun', ['scripts/component-catalog.mjs', 'btn'], { encoding: 'utf8' })
  const button = JSON.parse(output)
  assert.deepEqual(button, byName.get('Btn'))
  for (const slot of ['base', 'icon', 'label', 'focusHelper', 'loading', 'loader']) {
    assert.equal(button.ui[slot], 'string')
  }
  assert.equal(button.ui.containerClass, 'callback')
  assert.equal(button.configKey, 'button')
  assert.equal(button.example, 'app/pages/components/btn.vue')
})

test('prop declarations, selected defaults and callbacks are readable without evaluating config', () => {
  const button = byName.get('Btn')
  assert.equal(button.propDetails.size.defaultExpression, "'md'")
  assert.match(button.propDetails.size.type, /'sm'/)
  assert.equal(button.propDetails.size.required, false)
  assert.match(button.uiCallbacks.containerClass, /payload:.*defaults:.*=> ClassType/s)
  assert.equal(button.propDetails.prefetch.defaultExpression, 'undefined')
  assert.equal(byName.get('Checkbox').propDetails.checkValue.defaultExpression, 'true')
  assert.equal(byName.get('Kanban').propDetails.items.required, true)
  assert.equal(byName.get('Kanban').propDetails.columns.type, 'IItem[]')
  assert.equal(byName.get('FileInput').propDetails.modelValue.defaultExpression, '() => []')
  // These two SFCs have identically named local props types and no imports.
  assert.equal(byName.get('DraggableItem').propDetails.item.required, true)
  assert.equal(byName.get('DrawerResizer').propDetails.side.defaultExpression, "'right'")
})

function lookup(...args) {
  return JSON.parse(execFileSync('bun', ['packages/Utilities/scripts/catalog.mjs', ...args], { encoding: 'utf8' }))
}

test('standalone search returns both components and utilities without the registry', () => {
  const results = lookup('--search', 'file upload')
  assert.ok(results.some(item => item.name === 'FileInput'))
  assert.ok(results.some(item => item.name === 'uploadFile'))
})

test('task searches connect layer recipes to the live API catalog', () => {
  const [list] = lookup('--recipes', 'REMOTE list')
  assert.equal(list.id, 'ui/remote-list')
  assert.deepEqual(lookup('--recipes', 'unknown task'), [])
  const results = lookup('--search', 'remote list')
  assert.ok(results.find(entry => entry.name === 'List').recipes.includes(list.id))
  assert.deepEqual(lookup('--recipes'), recipes.map(({ id, description, apis }) => ({ id, description, apis })))
  const code = execFileSync('bun', ['scripts/component-catalog.mjs', '--recipe', list.id, '--code'], { encoding: 'utf8' })
  assert.equal(code, lookup('--recipe', list.id).usage)
  assert.equal(new Set(recipes.map(recipe => recipe.id)).size, recipes.length)
  for (const recipe of recipes) {
    const result = lookup('--recipe', recipe.id)
    assert.ok(!isAbsolute(recipe.source))
    assert.deepEqual(result, { ...recipe, usage: readFileSync(recipe.source, 'utf8') })
    for (const name of recipe.apis) {
      assert.ok([...components, ...utilities].some(entry => entry.name === name), `${recipe.id} references ${name}`)
    }
  }
})

test('callable exports include signatures, explicit imports and distinct homonyms', () => {
  const search = lookup('useSearching')
  assert.equal(search.autoImport, true)
  assert.match(search.signatures[0], /createSearchIndex/)
  assert.match(search.usage, /index.query/)
  assert.equal(search.importFrom, '#layers/utilities/app/composables/useSearching')
  assert.deepEqual(search, utilities.find(entry => entry.name === 'useSearching'))
  assert.equal(lookup('$t').source, 'packages/Utilities/app/utils/$t.ts')
  assert.equal(lookup('shared/utils/$t#$t').source, 'packages/Utilities/shared/utils/$t.ts')
  assert.equal(new Set(utilities.map(entry => entry.lookup)).size, utilities.length)
  for (const entry of utilities) {
    assert.ok(existsSync(entry.source), entry.source)
    assert.ok(entry.signatures.length)
  }
})

test('batch lookups preserve order and support qualified names across layers', () => {
  const names = ['notify', 'TableColumn', 'useBreadcrumbs', 'useUIStore', 'extendUIConfig', 'useKanbanContainer', 'GroupItem']
  const entries = names.map(name => utilities.find(entry => entry.name === name))
  for (const entry of entries) {
    assert.ok(entry.autoImport, entry.name)
    assert.ok(entry.importFrom.startsWith(`#layers/${entry.package.split('/')[1]}/`))
  }
  assert.match(entries[1].signatures[0], /^new /)
  const button = byName.get('Btn')
  const args = [button.source, entries[0].lookup, ...names.slice(1)]
  const [standalone, ...helpers] = lookup(...args)
  assert.equal(standalone.name, button.name)
  assert.deepEqual(helpers, entries)
})

test('the catalog has portable signatures and no compiler truncation', () => {
  for (const entry of [...components, ...utilities]) {
    const serialized = JSON.stringify(entry)
    assert.ok(!serialized.includes(process.cwd()), entry.name)
    assert.doesNotMatch(serialized, /\.\.\. \d+ more \.\.\./, entry.name)
  }
  for (const entry of components) {
    for (const event of entry.events) {
      assert.ok(entry.eventSignatures[event]?.length, `${entry.name}.${event}`)
    }
  }
})

test('packaged Vue examples compile and bind the declared required props and models', () => {
  for (const entry of components.filter(component => component.usage)) {
    const source = entry.usage.startsWith('<script') ? entry.usage : `<template>${entry.usage}</template>`
    const { descriptor, errors } = parse(source)
    assert.deepEqual(errors, [])
    if (descriptor.scriptSetup) {
      compileScript(descriptor, { id: entry.name })
    }
    const template = descriptor.template
    const compiled = compileTemplate({ source: template.content, id: entry.name, filename: entry.source })
    assert.deepEqual(compiled.errors, [])
    const tag = template.ast.children.find(child => child.tag === entry.name)
    assert.ok(tag, entry.name)
    const camelCase = value => value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
    const bound = tag.props.flatMap(prop => {
      if (prop.name === 'model') {
        const name = camelCase(prop.arg?.content ?? 'modelValue')
        assert.ok(entry.models.includes(name), name)

        return [name]
      }
      if (prop.type === 7 && prop.name !== 'bind') {
        return []
      }
      const raw = prop.arg?.content ?? prop.name
      if (raw === 'class' || raw === 'style' || raw.startsWith('aria-') || raw.startsWith('data-')) {
        return []
      }

      return [camelCase(raw)]
    })
    for (const name of bound) {
      assert.ok(entry.props.includes(name), `${entry.name}.${name}`)
    }
    for (const [name, detail] of Object.entries(entry.propDetails)) {
      if (detail.required) {
        assert.ok(bound.includes(name), `${entry.name} requires ${name}`)
      }
    }
  }
})

test('editable inputs publish the shared contract and their own configuration key', () => {
  const inputs = [
    'TextInput',
    'SearchInput',
    'TextArea',
    'NumberInput',
    'DurationInput',
    'CurrencyInput',
    'DateInput',
    'TimeInput',
    'DateTimeFullInput',
    'ColorInput',
    'ChipInput',
    'IconInput',
  ]
  for (const name of inputs) {
    const entry = byName.get(name)
    assert.equal(entry.configKey, name === 'ChipInput' ? 'field' : name[0].toLowerCase() + name.slice(1))
    assert.deepEqual(entry.models, ['modelValue'])
    for (const [section, keys] of Object.entries({
      slots: ['label', 'hint', 'prepend', 'append'],
      events: ['focus', 'blur', 'clear', 'update:modelValue'],
      exposed: ['focus', 'blur', 'select', 'clear', 'isTouched', 'getInputElement'],
    })) {
      for (const key of keys) {
        assert.ok(entry[section].includes(key), `${name} is missing ${section}.${key}`)
      }
    }
  }
})

test('validation lookups expose both submit shapes and rank above incidental recipe matches', () => {
  const [options, result, error, path] = lookup('ValidationOptions', 'SchemaValidation', 'ExtendedError', 'ValidationPath')
  const [key, depth, schema, structure, meta] = lookup(
    'FieldKey',
    'PreviousDepth',
    'SchemaType',
    'ValidationErrorsStructure',
    'ValidationMeta',
  )
  assert.match(key.declaration, /keyof T/)
  assert.match(depth.declaration, /never, 0/)
  assert.match(schema.declaration, /Type \| z.ZodType/)
  assert.match(structure.declaration, /byScopeByPath:/)
  assert.match(result.declaration, /Ref<ValidationErrorsStructure>/)
  assert.match(meta.declaration, /isRequired: boolean/)
  assert.match(error.declaration, /\$path: string/)
  assert.match(path.declaration, /ValidationPath<Item/)
  const api = utilities.find(item => item.name === 'useValidation')
  assert.equal(api.contracts.ValidationOptions, options.declaration)
  assert.equal(api.contracts.SchemaValidation, result.declaration)
  assert.match(api.usage, /validation.getMeta/)
  assert.match(options.declaration, /immediate\?: boolean/)
  assert.match(result.declaration, /errors: ExtendedError\[\]/)
  assert.match(result.declaration, /errors: string\[\]/)
  assert.ok(!utilities.some(item => ['isFieldGetter', 'useArk', 'useZod', 'useValidationResult'].includes(item.name)))
  for (const query of ['form validation', 'required field']) {
    const names = lookup('--search', query).slice(0, 5).map(item => item.name)
    assert.ok(names.includes('useValidation'))
  }
})
