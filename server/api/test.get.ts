import { defineHandler } from 'nuxt/server'

export default defineHandler(async () => {
  return {
    message: 'Hello World',
  }
})
