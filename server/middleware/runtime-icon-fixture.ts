import { createError, defineHandler, getQuery } from 'nuxt/server'

export default defineHandler(async event => {
  if (event.url.pathname === '/api/_nuxt_icon/playground'
    && getQuery(event).icons === 'runtime-failed') {
    throw createError({ status: 503, statusText: 'Example icon provider unavailable' })
  }
  // A real delayed local provider response exercises stale-result/disposal
  // handling without replacing fetch or intercepting requests in the browser.
  if (event.url.pathname === '/api/runtime-icon'
    && getQuery(event).name === 'playground:runtime-slow') {
    await new Promise(resolve => setTimeout(resolve, 700))
  }
})
