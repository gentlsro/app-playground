import { existsSync } from 'node:fs'
import process from 'node:process'
import { connectLibs } from './connect-libs.ts'
import { createResolver } from 'nuxt/kit'

const connectedLibs = connectLibs()

const { resolve } = createResolver(import.meta.url)
const uiRevision = 'f54b4aed4c2dac72da6952f8727ad7f5c494deb6'
const hasLocalLayers = ['UI', 'Utilities'].every(name => existsSync(resolve(`./packages/${name}/nuxt.config.ts`)))
const hasExtendedUI = existsSync(resolve('./packages/ExtendedUI/nuxt.config.ts'))

export default defineNuxtConfig({
  // The deployed image is built with its commit as the id, and the deploy workflow waits until the site serves it
  buildId: process.env.BUILD_ID || undefined,

  extends: hasExtendedUI || hasLocalLayers
    ? [
        ...(hasExtendedUI ? ['./packages/ExtendedUI'] : []),
        ...(hasLocalLayers ? ['./packages/UI', './packages/Utilities'] : []),
      ]
    : [[
        `github:gentlsro/UI#${uiRevision}`,
        { giget: { dir: resolve(`./.cache/gentl/ui-${uiRevision}`), force: true } },
      ]],

  ssr: true,

  components: {
    dirs: [
      { path: './components', pathPrefix: false },
      ...connectedLibs.componentDirs,
    ],
  },

  imports: {
    dirs: [
      ...connectedLibs.importDirs,
    ],
  },

  future: {
    compatibilityVersion: 5,
  },

  experimental: {
    // @nuxt/fonts shares pending font lookups between concurrent builds. Without cached fonts (e.g. in Docker),
    // one build can get the other's asset reference and fail with "Unable to get file name for unknown file".
    parallelBuild: false,
  },

  compatibilityDate: '2026-07-06',

  nitro: {
    scanDirs: [
      ...connectedLibs.serverDirs,
    ],
  },

  vite: {
    server: {
      // The dev server is previewed from other devices over Tailscale
      allowedHosts: ['.ts.net'],
    },
    optimizeDeps: {
      // Nuxt autoimports and lazy components expose these after the initial scan.
      // Pre-bundle the observed imports so cold navigation keeps one client graph.
      include: [
        '@floating-ui/dom',
        '@floating-ui/vue',
        '@iconify/utils/lib/css/icon',
        '@iconify/vue',
        '@tanstack/vue-virtual',
        '@vue/devtools-core',
        '@vue/devtools-kit',
        'arktype',
        'axios',
        'change-case',
        'error-stack-parser-es',
        'errx',
        'fuse.js',
        'nostics',
        'nostics/formatters/ansi',
        'nostics/reporters/dev',
        'valibot',
        'vite-plugin-vue-tracer/client/overlay',
        'write-excel-file/browser',
        'zod',
        'zod/v4/core',
      ],
    },
    resolve: {
      // Both renderers compare shared sentinels by identity (e.g. template refs).
      dedupe: ['vue', '@vue/shared', '@vue/reactivity', '@vue/runtime-core', '@vue/runtime-dom', '@vue/runtime-vapor'],
    },
  },

  hooks: {
    'prepare:types': ({ tsConfig, sharedTsConfig }) => {
      tsConfig.include ??= []
      tsConfig.include.push(...connectedLibs.appTypeIncludes)

      sharedTsConfig.include ??= []
      sharedTsConfig.include.push(...connectedLibs.sharedTypeIncludes)
    },

    'nitro:config': nitroConfig => {
      nitroConfig.typescript ??= {}
      nitroConfig.typescript.tsConfig ??= {}
      nitroConfig.typescript.tsConfig.include ??= []
      nitroConfig.typescript.tsConfig.include.push(...connectedLibs.serverTypeIncludes)
    },
  },

  fonts: {
    defaults: {
      // (500 for `font-medium` labels: Btn, Chip, ButtonGroup)
      weights: [400, 500, 600, 700],
      styles: ['normal', 'italic'],
    },
  },

  i18n: {
    compilation: {
      strictMessage: false,
      escapeHtml: false,
    },
  },

  // Build-time icons keep hashed assets; bundle only our runtime datasets.
  icon: {
    serverBundle: { collections: ['lucide', 'material-symbols'] },
    customCollections: [{ prefix: 'playground', dir: resolve('./app/assets/testing-icons') }],
    aliases: { nativeAlias: 'playground:runtime-mark' },
    clientBundle: { scan: false, includeCustomCollections: false },
  },
})
