import { defineVitestProject } from '@nuxt/test-utils/config'
import { configDefaults, defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// These specs call `vi.resetModules()`, which also resets inlined packages: the component under test would get
// a second Vue and Pinia next to the mounted app's. They run with Node's own copies, which a reset leaves alone.
const MODULE_RESET_SPECS = 'packages/UI/test/nuxt/lazy/**/*.test.ts'

const nuxtEnvironment = {
  environment: 'nuxt',
  environmentOptions: {
    nuxt: {
      dotenv: {
        fileName: '.env',
      },
    },
  },
  // A cold Nuxt app compiles the layer/plugin graph before the tests run.
  // Its beforeAll bootstrap can exceed 30s; assertions keep their normal timeout.
  hookTimeout: 60000,
} as const

const mainProject = defineVitestProject({
  // Let Nuxt and Vue compile the actual catalog snippets as consumer SFCs.
  plugins: [{
    name: 'catalog-examples',
    enforce: 'pre',
    resolveId(id) {
      if (id.startsWith('catalog-example:')) {
        return fileURLToPath(new URL(`./tests/nuxt/examples/${id.slice('catalog-example:'.length)}.vue`, import.meta.url))
      }
    },
    load(id) {
      const match = id.match(/\/tests\/nuxt\/examples\/(\w+)(?:\/(\w+))?\.vue$/)
      if (!match) {
        return
      }
      const [, layer, name] = match
      const file = fileURLToPath(new URL(`./packages/${layer}/catalog.json`, import.meta.url))
      this.addWatchFile(file)
      const catalog = JSON.parse(readFileSync(file, 'utf8'))
      if (layer === 'Utilities') {
        return `<script setup lang="ts">
${catalog.generateUUID.usage}
${catalog.useSearching.usage}
</script>
          <template><span>{{ id }} {{ matches[0].item.name }}</span></template>`
      }
      const usage = catalog[name].usage

      if (usage.startsWith('<script')) {
        return usage
      }

      return `<script setup lang="ts">
const saving = ref(false)
const save = () => {}
const accepted = ref(false)
const open = ref(false)
const files = ref([])
defineExpose({ open })
</script>
<template>${usage}</template>`
    },
  }],
  // happy-dom uses Nuxt's client environment, which otherwise selects production branches.
  environments: {
    client: { define: { 'process.env.NODE_ENV': JSON.stringify('test') } },
  },
  resolve: {
    // Vue 3.6 RC's Node/CJS entry omits Vapor. Keep one ESM runtime graph,
    // including test-utils and SSR, so both renderers share refs and sentinels.
    alias: {
      'vue/compiler-sfc': fileURLToPath(import.meta.resolve('vue/compiler-sfc')),
      ...Object.fromEntries([
        ['vue/server-renderer', '@vue/server-renderer/dist/server-renderer.esm-bundler.js'],
        ['vue', 'vue/dist/vue.esm-bundler.js'],
        ...['shared', 'reactivity', 'runtime-core', 'runtime-dom', 'runtime-vapor', 'server-renderer']
          .map(name => [`@vue/${name}`, `@vue/${name}/dist/${name}.esm-bundler.js`]),
        ['@vue/test-utils', '@vue/test-utils/dist/vue-test-utils.esm-bundler.mjs'],
      ].map(([name, path]) => {
        const packageName = path.startsWith('@') ? path.split('/').slice(0, 2).join('/') : path.split('/')[0]

        return [name, fileURLToPath(new URL(path.slice(packageName.length + 1), import.meta.resolve(`${packageName}/package.json`)))]
      })),
    },
  },
  test: {
    ...nuxtEnvironment,
    name: 'main',
    // Inline Vue consumers so Node/CJS cannot create a second reactivity graph.
    server: {
      deps: { inline: [/\/(?:vue|vue-demi|pinia|@vue|@vueuse|@tiptap\/vue-3)\//] },
    },
    exclude: [...configDefaults.exclude, '.cache/**', 'tests/e2e/**', 'tooling/**', MODULE_RESET_SPECS],
  },
})

const moduleResetProject = defineVitestProject({
  test: {
    ...nuxtEnvironment,
    name: 'module-reset',
    include: [MODULE_RESET_SPECS],
  },
})

export default defineConfig(async () => ({
  test: {
    maxWorkers: 2,
    projects: await Promise.all([mainProject, moduleResetProject]),
  },
}))
