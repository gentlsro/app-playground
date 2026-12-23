import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

import { layers, syncDependencies } from '../tooling/layers/dependencies.mjs'
import { readPins } from '../tooling/layers/pins.mjs'
import { checkDownloads, prepareConsumer } from './consumer-downloads.mjs'
import { copyLayers } from './layer-fixtures.mjs'

const root = JSON.parse(readFileSync('package.json', 'utf8'))

const { giget, nitro, nuxt, vue } = root.dependencies
const hostDependencies = { giget, nitro, nuxt, vue }

const [mode, ...rest] = process.argv.slice(2)
if (rest.length || (mode && !['--candidate', '--remote'].includes(mode))) {
  throw new Error('Expected --candidate, --remote or no arguments for local siblings.')
}
syncDependencies('.')
const pins = readPins('.')
const failures = []

// Resolve packages outside the playground's module resolution tree.
for (const [index, layer] of layers.entries()) {
  if (mode && layer === 'Utilities') {
    continue
  }
  const cwd = mkdtempSync(join(tmpdir(), 'gentl-consumer-'))
  const read = path => readFileSync(join(cwd, path), 'utf8')
  const write = (path, content) => writeFileSync(join(cwd, path), content)
  try {
    console.log(`Testing consumer of ${layer} (${mode ?? 'local siblings'})`)
    copyLayers(cwd, layer, { topOnly: !!mode })
    const { dependencies } = JSON.parse(read(`libs/${layer}/package.json`))
    const devDependencies = dependencies['typescript-browser']
      ? {}
      : { 'typescript-browser': root.devDependencies['typescript-browser'] }
    write('package.json', JSON.stringify({
      private: true,
      type: 'module',
      // The layers leave the framework to their host.
      dependencies: { ...dependencies, ...hostDependencies },
      devDependencies,
      overrides: root.overrides,
    }))
    write('nuxt.config.ts', `export default defineNuxtConfig({
      extends: ['./libs/${layer}'],
      compatibilityDate: '2026-07-06',
    })`)
    mkdirSync(join(cwd, 'app'))
    write('app/utilities-config.ts', `
      export default extendUtilitiesConfig({})
      export type DataType = 'amount|net';
      export enum ComparatorEnum { MATCH = 'match}' }
    `)

    if (index >= 1) {
      mkdirSync(join(cwd, 'layers/brand/app/components'), { recursive: true })
      write('layers/brand/package.json', JSON.stringify({
        name: '@example/brand',
        type: 'module',
        gentl: { nuxtLayer: { name: 'brand', extends: ['ui'] } },
      }))
      write('layers/brand/app/components/BrandButton.vue', `
        <script setup lang="ts">
        const props = withDefaults(defineProps<{ size?: string, noUppercase?: boolean }>(), {
          ...getComponentProps('button', ['size', 'noUppercase']),
        })
        </script>
        <template><button :data-size="props.size"><slot /></button></template>
      `)
      write('layers/brand/nuxt.config.ts', 'export default defineNuxtConfig({})')
      mkdirSync(join(cwd, 'layers/brand/recipes'))
      write('layers/brand/recipes/index.json', JSON.stringify({
        'remote-list': { description: 'Brand example', apis: ['BrandButton'] },
      }))
      write('layers/brand/recipes/remote-list.vue', '<template><BrandButton>Find customers</BrandButton></template>')
      write('layers/brand/app/ui-config.ts', `
        export default {
          button: { props: { size: 'lg', ui: { base: 'brand', label: 'brand-label' } } },
          tooltip: { props: { delay: [450, 50] } },
        }
      `)
      write('app/ui-config.ts', `
        import { extendUIConfig } from '#layers/ui/app/utils/extend-ui-config'
        declare module '#layers/ui/app/types/ui-config.type' {
          interface UIComponentRegistry {
            rating: { max?: number, ui?: { star?: string } }
          }
        }
        // @ts-expect-error Unknown nested theme slot
        extendUIConfig({ rating: { props: { ui: { star: 'text-muted', str: 'red' } } } })
        export default extendUIConfig({
          rating: { props: { max: 5, ui: { star: 'text-muted' } }, merge: ['ui'] },
          list: { props: { itemLabel: row => row.name } },
          button: { props: { size: 'sm', ui: { base: 'host' } } },
          tooltip: { props: { delay: [100, 10] } },
        })
      `)
    }

    const options = { cwd, stdio: 'inherit', env: { ...process.env, NUXT_TELEMETRY_DISABLED: '1' } }
    execFileSync('bun', ['install', '--ignore-scripts'], options)
    await prepareConsumer(options, { mode, pins })

    const catalogScript = mode ? checkDownloads(cwd, { layer, pins }) : 'libs/Utilities/scripts/catalog.mjs'
    execFileSync('bun', [catalogScript], options)
    const catalog = JSON.parse(read('generated/components.json'))
    const recipeIds = catalog.recipes.map(recipe => recipe.id)
    assert.ok(recipeIds.includes('utilities/indexed-search'))
    assert.equal(recipeIds.includes('ui/remote-list'), index >= 1)
    assert.equal(recipeIds.includes('brand/remote-list'), index >= 1)
    assert.equal(recipeIds.includes('extended-ui/kanban-fields'), index >= 2)
    // Typecheck the examples in the host app, where users paste them.
    for (const recipe of catalog.recipes) {
      copyFileSync(join(cwd, recipe.source), join(cwd, 'app', `${recipe.id.replace('/', '-')}.vue`))
    }
    const matches = catalog.utilities.filter(entry => entry.name === 'useSearching')
    assert.equal(matches.length, 1, 'Nested layers must not duplicate Utilities exports')
    const [search] = matches
    assert.equal(search.importFrom, '#layers/utilities/app/composables/useSearching')
    assert.ok(search.autoImport)
    assert.match(search.signatures[0], /createSearchIndex/)
    assert.equal(catalog.components.some(entry => entry.name === 'Btn'), index >= 1)
    assert.equal(catalog.components.some(entry => entry.name === 'Kanban'), index >= 2)
    if (index >= 1) {
      const button = catalog.components.find(entry => entry.name === 'Btn')
      assert.equal(button.propDetails.size.defaultExpression, "'md'")
      assert.equal(button.example, undefined)
      assert.match(button.usage, /<Btn /)
      const brand = catalog.components.find(entry => entry.name === 'BrandButton')
      assert.equal(brand.package, '@example/brand')
      assert.equal(brand.propDetails.size.defaultExpression, "'lg'")
      assert.equal(brand.propDetails.noUppercase.defaultExpression, 'true')
      assert.equal(catalog.utilities.find(entry => entry.name === 'notify').autoImport, true)
    }

    assert.equal(existsSync(join(cwd, 'eslint.config.mjs')), false)
    assert.equal(existsSync(join(cwd, '.nuxt/eslint.config.mjs')), false)
    assert.doesNotMatch(read('.nuxt/imports.d.ts'), /@nuxt\/scripts\//)
    const components = read('.nuxt/components.d.ts')
    assert.match(read('.nuxt/imports.d.ts'), /\buseSearching\b/)
    assert.equal(components.includes('export const Checkbox:'), index >= 1)
    assert.equal(components.includes('export const Wysiwyg:'), index >= 2)
    assert.doesNotMatch(components, /export const (CheckboxPropsType|BadgeTheme):/)
    if (index >= 1) {
      write('check-config.ts', `
        import assert from 'node:assert/strict'
        import { uiConfig } from './.nuxt/uiConfig'
        const { button, tooltip } = uiConfig
        const ui = button.props.ui()
        assert.equal(button.props.size, 'sm')
        assert.equal(ui.base, 'host')
        assert.equal(ui.label, 'brand-label')
        assert.equal(typeof ui.iconClass, 'function')
        assert.deepEqual(tooltip.props.delay(), [100, 10])
        assert.equal('kanban' in uiConfig, ${index >= 2})
      `)
      write('app/ConfigProbe.vue', `
        <script setup lang="ts">
        import type { ITooltipProps } from '#layers/ui/app/components/Tooltip/types/tooltip-props.type'
        import { getComponentProps, getComponentMergedProps } from '#layers/ui/app/utils/get-component-props'
        const props = withDefaults(defineProps<ITooltipProps>(), { ...getComponentProps('tooltip') })
        const delay: [number, number] = props.delay
        const label: string = getComponentProps('list').itemLabel({ name: 'Alpha' })
        const star: string | undefined = getComponentMergedProps('rating', {}).ui?.star
        </script>
        <template><span :class="star">{{ label }} {{ delay[0] }}</span></template>
      `)
      execFileSync('bun', ['--tsconfig-override', '.nuxt/tsconfig.app.json', 'check-config.ts'], options)
    }
    execFileSync(resolve('node_modules/.bin/vue-tsc'), ['--noEmit', '-p', '.nuxt/tsconfig.app.json'], options)

    write('contract.ts', `
      import type { ExtendedDataType } from './.nuxt/data-type.type'
      import { ComparatorEnum } from './.nuxt/comparator-enum'

      const types: ExtendedDataType[] = ['string', 'amount|net', 'amount|netSimple']
      const comparator: 'match}' = ComparatorEnum.MATCH
      // @ts-expect-error The pipe belongs to the literal value.
      const invalid: ExtendedDataType = 'amount'
    `)
    execFileSync(resolve('node_modules/.bin/tsc'), [
      '--ignoreConfig',
      '--noEmit',
      '--skipLibCheck',
      '--module',
      'preserve',
      'contract.ts',
    ], options)
  } catch (error) {
    failures.push(`${layer}\n${error.message}`)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

if (failures.length) {
  console.error(failures.join('\n\n'))
  process.exitCode = 1
}
