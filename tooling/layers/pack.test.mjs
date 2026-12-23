import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { extendPackage, packLayers, renamePackages } from './pack.mjs'

const version = '3.0.0-alpha.1'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gentl-pack-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const write = (file, value) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), value)
  }
  for (const [layer, name, extend] of [
    ['Utilities', 'utilities', ''],
    ['UI', 'ui', 'extends: sibling ? [\'../Utilities\'] : [\'github:example/Utilities\'],'],
    ['ExtendedUI', 'extended-ui', 'extends: [\'../UI\'],'],
  ]) {
    write(`packages/${layer}/package.json`, JSON.stringify({
      name: `@gentl/${name}`,
      private: true,
      main: './nuxt.config.ts',
      gentl: { nuxtLayer: { name } },
      scripts: { postinstall: 'nuxt prepare' },
      dependencies: { zod: '4.0.0' },
      devDependencies: { nuxt: '5.0.0' },
    }))
    write(`packages/${layer}/nuxt.config.ts`, `const sibling: boolean = true\nexport default defineNuxtConfig({ ${extend} $meta: { name: '${name}' } })\n`)
    write(`packages/${layer}/.gitignore`, 'app/generated.json\n')
    execFileSync('git', ['init', '-q'], { cwd: join(root, 'packages', layer) })
  }
  const pack = async layer => {
    const tarballs = await packLayers(root, { version, destination: join(root, 'out') })
    const tar = (...args) => execFileSync('tar', [...args], { encoding: 'utf8' })

    return {
      files: tar('-tzf', tarballs[layer]).trim().split('\n').map(file => file.replace('package/', '')).sort(),
      read: file => tar('-xzOf', tarballs[layer], `package/${file}`),
    }
  }

  return { write, pack }
}

test('a package depends on its parent layer and leaves development fields out', async t => {
  const { pack } = fixture(t)
  const { read } = await pack('UI')
  const manifest = JSON.parse(read('package.json'))
  assert.deepEqual(manifest, {
    name: '@gentl/nuxt-ui',
    version,
    main: './nuxt.config.mjs',
    gentl: { nuxtLayer: { name: 'ui' } },
    dependencies: { '@gentl/nuxt-utilities': version, 'zod': '4.0.0' },
  })
  assert.match(read('nuxt.config.mjs'), /extends: \["@gentl\/nuxt-utilities"\]/)
  assert.doesNotMatch(read('nuxt.config.mjs'), /github:/)
})

test('only layer sources ship, with the config and modules as JavaScript', async t => {
  const { write, pack } = fixture(t)
  write('packages/UI/modules/colors/index.ts', 'import type { Theme } from \'../../app/theme.ts\'\nimport { read } from \'./read.ts\'\nexport default (theme: Theme) => read(theme)\n')
  write('packages/UI/modules/colors/read.ts', 'export const read = (value: unknown) => value\n')
  write('packages/UI/modules/colors/read.spec.ts', '')
  write('packages/UI/app/theme.ts', 'export type Theme = string\n')
  write('packages/UI/app/generated.json', '{}')
  write('packages/UI/.env', 'SECRET=1')
  write('packages/UI/notes.md', '')
  const { files, read } = await pack('UI')
  assert.deepEqual(files, [
    'app/theme.ts',
    'modules/colors/index.mjs',
    'modules/colors/read.mjs',
    'nuxt.config.mjs',
    'package.json',
  ])
  assert.match(read('modules/colors/index.mjs'), /from "\.\/read\.mjs"/)
})

test('packed docs and codemods use the published names', () => {
  assert.equal(
    renamePackages('`@gentl/ui`, @gentl/utilities/shared/utils/date, @gentl/extended-ui, @gentl/nuxt-ui, @gentl/ui-host'),
    '`@gentl/nuxt-ui`, @gentl/nuxt-utilities/shared/utils/date, @gentl/nuxt-extended-ui, @gentl/nuxt-ui, @gentl/ui-host',
  )
})

test('packing stops on input it cannot publish correctly', async t => {
  const { write, pack } = fixture(t)
  assert.throws(() => extendPackage('export default defineNuxtConfig({})', '@gentl/nuxt-ui'), /Expected `export default/)
  await assert.rejects(packLayers('.', { version: 'next', destination: 'out' }), /Expected a version/)
  write('packages/UI/modules/colors.ts', 'import { colors } from \'../app/colors.ts\'\nexport default colors\n')
  write('packages/UI/app/colors.ts', 'export const colors = {}\n')
  await assert.rejects(pack('UI'), /is not compiled for the package/)
})
