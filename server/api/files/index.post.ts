import { useStorage } from 'nitro/storage'
import { createError, defineHandler } from 'nuxt/server'

// A stand-in for the files server the UI layers upload to (`runtimeConfig.public.filesHost`, `/api/files`).
// Files live in memory for as long as the dev server runs; the Wysiwyg playground uses it to show uploads end to end.
export default defineHandler(async event => {
  const formData = await event.req.formData()
  const files = formData.getAll('files').filter(file => file instanceof File)

  if (!files.length) {
    throw createError({ status: 400, statusText: 'No files' })
  }

  // Slow enough to see a file's upload state in the editor
  await new Promise(resolve => setTimeout(resolve, 900))

  const storage = useStorage('playground-files')
  const uploadedFiles = await Promise.all(files.map(async file => {
    const path = `${crypto.randomUUID()}/${file.name.replace(/[^\w.-]+/g, '-')}`

    await storage.setItemRaw(path, new Uint8Array(await file.arrayBuffer()))
    await storage.setItem(`${path}.meta`, { type: file.type || 'application/octet-stream' })

    return {
      id: path,
      name: file.name,
      path,
      size: file.size,
      type: file.type,
    }
  }))

  return { uploadedFiles }
})
