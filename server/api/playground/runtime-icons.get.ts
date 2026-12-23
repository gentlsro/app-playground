import { defineHandler } from 'nuxt/server'

export default defineHandler(() => {
  // These values arrive over HTTP and are intentionally outside the client
  // scan. Runtime rendering must work without adding icon names to a safelist.
  return {
    mask: 'lucide:telescope',
    background: 'playground:runtime-color',
    custom: 'playground:runtime-mark',
    alias: 'nativeAlias',
    legacy: 'i-lucide-telescope',
    missing: 'lucide:playground-icon-does-not-exist',
    alternate: 'material-symbols:planet-rounded',
    slow: 'playground:runtime-slow',
    failed: 'playground:runtime-failed',
  }
})
