import { relative } from 'node:path'
import process from 'node:process'

import { syncDependencies } from '../tooling/layers/dependencies.mjs'
import { packLayers } from '../tooling/layers/pack.mjs'

const [version, ...rest] = process.argv.slice(2)
if (!version || rest.length) {
  throw new Error('Expected one version for all layers, for example 3.0.0-alpha.0.')
}
syncDependencies('.')
const tarballs = await packLayers('.', { version, destination: 'generated/packages' })
// npm ignores a tag set inside a tarball, and `latest` is what `bun add` installs by default.
const tag = version.includes('-') ? 'next' : 'latest'
console.log('Publish the parents first:')
for (const tarball of Object.values(tarballs)) {
  console.log(`npm publish ${relative('.', tarball)} --access public --tag ${tag}`)
}
