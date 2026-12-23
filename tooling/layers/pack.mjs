import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { parseSync } from 'oxc-parser'

import { layers } from './dependencies.mjs'

// The repositories keep their `@gentl/ui`… names, which workspaces link to. On npm, `@gentl/ui` is another library.
export const packageNames = {
  Utilities: '@gentl/nuxt-utilities',
  UI: '@gentl/nuxt-ui',
  ExtendedUI: '@gentl/nuxt-extended-ui',
}

// An allowlist, so a new file at a layer's root is not published by accident
const contents = new Set([
  'AGENTS.md',
  'CHANGELOG.md',
  'LICENSE',
  'README.md',
  'app',
  'catalog.json',
  'docs',
  'i18n',
  'i18n.config.ts',
  'modules',
  'nuxt.config.ts',
  'package.json',
  'prepare-layers.ts',
  'recipes',
  'runtime',
  'scripts',
  'server',
  'shared',
  'shims.d.ts',
])
const TEXT_FILE = /\.(?:md|vue|[cm]?[jt]s)$/
const TEST_FILE = /\.(?:spec|test|bench)\.[cm]?[jt]s$/
// Node loads these before any bundler runs, and it does not strip types under `node_modules`
const NODE_FILE = /^(?:nuxt\.config|prepare-layers|modules\/.+)\.ts$/

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' })
}

/** Docs and codemods name the packages, and an app can only import the name it installed */
export function renamePackages(text) {
  return text.replace(/@gentl\/(?:utilities|ui|extended-ui)(?![\w-])/g, name => name.replace('/', '/nuxt-'))
}

/** An installed layer extends its parent by package name instead of a sibling folder or a Git commit */
export function extendPackage(source, parent) {
  const { program, errors } = parseSync('nuxt.config.ts', source)
  const config = program.body.find(node => node.type === 'ExportDefaultDeclaration')?.declaration.arguments?.[0]
  const property = config?.properties?.find(node => node.key?.name === 'extends')
  if (errors.length || !property) {
    throw new Error('Expected `export default defineNuxtConfig({ extends: … })`.')
  }

  return `${source.slice(0, property.value.start)}['${parent}']${source.slice(property.value.end)}`
}

export function packageManifest(manifest, { name, parent, version, commit }) {
  const { name: _name, private: _private, scripts: _scripts, devDependencies: _devDependencies, dependencies, ...rest } = manifest

  return {
    name,
    version,
    ...rest,
    ...commit && { gitHead: commit },
    main: './nuxt.config.mjs',
    dependencies: { ...parent && { [parent]: version }, ...dependencies },
  }
}

// One output per source file, so modules that share state still share it
async function compile(stage, files) {
  await build({
    absWorkingDir: stage,
    entryPoints: files,
    outbase: '.',
    outdir: '.',
    outExtension: { '.js': '.mjs' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    packages: 'external',
    logLevel: 'silent',
    plugins: [{
      name: 'relative-imports',
      setup({ onResolve }) {
        onResolve({ filter: /^\./ }, ({ path, resolveDir, kind }) => {
          if (kind === 'entry-point') {
            return
          }
          const file = resolve(resolveDir, path)
          if (!files.some(item => resolve(stage, item) === file)) {
            return { errors: [{ text: `${path} is not compiled for the package. Import it with its .ts extension from the config or a module.` }] }
          }

          return { path: path.replace(/\.ts$/, '.mjs'), external: true }
        })
      },
    }],
  })
  files.forEach(file => rmSync(join(stage, file)))
}

async function stageLayer(source, stage, options) {
  // Includes uncommitted work, but nothing Git ignores
  const files = [...new Set(git(source, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))]
    .filter(file => contents.has(file.split('/')[0]) && !TEST_FILE.test(file) && existsSync(join(source, file)))
  for (const file of files) {
    cpSync(join(source, file), join(stage, file))
    if (TEXT_FILE.test(file)) {
      const text = readFileSync(join(stage, file), 'utf8')
      writeFileSync(join(stage, file), renamePackages(text))
    }
  }

  if (options.parent) {
    const config = join(stage, 'nuxt.config.ts')
    writeFileSync(config, extendPackage(readFileSync(config, 'utf8'), options.parent))
  }
  await compile(stage, files.filter(file => NODE_FILE.test(file)))

  const manifest = join(stage, 'package.json')
  writeFileSync(manifest, `${JSON.stringify(packageManifest(JSON.parse(readFileSync(manifest, 'utf8')), options), null, 2)}\n`)
}

/** Packs every layer at the same version and returns the tarball of each */
export async function packLayers(root, { version, destination }) {
  if (!/^\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/.test(version)) {
    throw new Error(`Expected a version such as 3.0.0 or 3.0.0-alpha.0, got ${version}.`)
  }
  const tarballs = {}
  const temporary = mkdtempSync(join(realpathSync(tmpdir()), 'gentl-pack-'))
  mkdirSync(destination, { recursive: true })
  try {
    for (const [index, layer] of layers.entries()) {
      const source = join(root, 'packages', layer)
      const stage = join(temporary, layer)
      const name = packageNames[layer]
      // Uncommitted changes match no commit
      const commit = git(source, 'status', '--porcelain') ? undefined : git(source, 'rev-parse', 'HEAD').trim()
      await stageLayer(source, stage, { name, parent: packageNames[layers[index - 1]], version, commit })

      tarballs[layer] = resolve(destination, `${name.slice(1).replace('/', '-')}-${version}.tgz`)
      execFileSync('bun', ['pm', 'pack', '--ignore-scripts', '--filename', tarballs[layer]], { cwd: stage, stdio: 'pipe' })
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }

  return tarballs
}
