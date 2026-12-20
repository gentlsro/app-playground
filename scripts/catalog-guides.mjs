import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'

const { components, utilities, recipes } = JSON.parse(readFileSync('generated/components.json', 'utf8'))
const start = '<!-- gentl-catalog:start -->'
const end = '<!-- gentl-catalog:end -->'

for (const layer of ['Utilities', 'UI', 'ExtendedUI']) {
  const dir = `packages/${layer}`
  const { name } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'))
  const metadata = JSON.parse(readFileSync(`${dir}/catalog.json`, 'utf8'))
  const entries = [...components, ...utilities].filter(entry => entry.package === name)
  const layerRecipes = recipes.filter(recipe => recipe.package === name)
  const examples = Object.entries(metadata).map(([key, meta]) => {
    const entry = entries.find(item => item.name === key)
    if (!entry || (meta?.usage && !entry.usage)) {
      throw new Error(`Check ${dir}/catalog.json for a stale example named ${key}`)
    }

    return entry
  })

  // Only fingerprint the layer contract. Host paths, playground links and auto-import precedence can vary.
  const contracts = entries.map(entry => ([
    entry.name,
    entry.configKey,
    entry.propDetails,
    entry.ui,
    entry.uiCallbacks,
    entry.models,
    entry.events,
    entry.eventSignatures,
    entry.slots,
    entry.exposed,
    entry.signatures,
    ...entry.contracts ? [entry.contracts] : [],
    entry.importFrom,
    entry.usage,
  ]))
  const hash = createHash('sha256').update(JSON.stringify(contracts))
  for (const { source, ...recipe } of layerRecipes) {
    hash.update(JSON.stringify(recipe)).update(readFileSync(source))
  }
  const digest = hash.digest('hex')
  const componentCount = components.filter(entry => entry.package === name).length
  const utilityCount = entries.length - componentCount
  const counts = [componentCount && `${componentCount} components (including internal files)`, `${utilityCount} callable or constructable exports`].filter(Boolean)
  const guidance = layer === 'Utilities'
    ? 'Read `signatures` and check `autoImport` before using a helper. When names overlap, use `exportName` and `importFrom` for an explicit import.'
    : 'Check `propDetails`, `models`, `eventSignatures`, `slots` and `uiCallbacks` before composing a component. Defaults are source expressions before host overrides. Inspect the source for any `unresolved` entries.'
  const lines = [
    start,
    '## API lookup',
    '',
    `From a prepared Nuxt host, run \`bun run catalog ${examples[0]?.name ?? entries[0]?.name ?? 'useSearching'}\` or \`bun run catalog --search "keywords"\`.`,
    'If the host has no catalog script, run `bun <Utilities directory>/scripts/catalog.mjs` with the same arguments.',
    guidance,
    '',
    `This layer has ${counts.join(' and ')}. Pass several names in one command to share compiler work.`,
    '',
    ...examples.map(entry => {
      const required = Object.keys(entry.propDetails ?? {}).filter(key => entry.propDetails[key].required)
      const details = required.length ? ` requires ${required.map(key => `\`${key}\``).join(', ')}` : ''

      return `- \`${entry.name}\`${details} ([source](${entry.source.slice(dir.length + 1)}))`
    }),
    '',
    ...layerRecipes.map(recipe => `- \`bun run catalog --recipe ${recipe.id}\` — ${recipe.description}`),
    '',
    `<!-- API digest ${digest} -->`,
    end,
  ]
  const path = `${dir}/AGENTS.md`
  const original = readFileSync(path, 'utf8')
  const from = original.indexOf(start)
  const to = original.indexOf(end)
  if ((from === -1) !== (to === -1) || to < from) {
    throw new Error(`Invalid generated section in ${path}`)
  }
  const block = lines.join('\n')
  const updated = from === -1
    ? `${original.trimEnd()}\n\n${block}\n`
    : original.slice(0, from) + block + original.slice(to + end.length)
  if (updated !== original) {
    if (process.argv[2] !== '--write') {
      throw new Error(`API drift in ${path}. Review the changes and run bun run catalog:guides.`)
    }
    writeFileSync(path, updated)
  }
}
