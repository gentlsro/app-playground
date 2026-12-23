import { execFile, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, join, resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

import { packageNames } from '../tooling/layers/pack.mjs'
import { copyLayers } from './layer-fixtures.mjs'

const exec = promisify(execFile)

// Fixtures run side by side, so a command's output is only shown when it fails.
export async function run(command, args, options) {
  try {
    await exec(command, args, { ...options, maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    throw new Error(`${error.message}\n${error.stdout}`)
  }
}

// Exercise giget itself with unpublished sources. Only the two expected tarball
// URLs are served, on loopback, and the download cache lives inside the fixture.
function candidateServer(cwd, pins) {
  const stage = join(cwd, 'archives')
  copyLayers(stage, 'UI')
  const archives = new Map()
  for (const [layer, revision] of Object.entries(pins)) {
    const tar = execFileSync('tar', ['-czf', '-', '-C', join(stage, 'libs'), layer], {
      maxBuffer: 32 * 1024 * 1024,
      env: { ...process.env, COPYFILE_DISABLE: '1' },
    })
    archives.set(`/repos/gentlsro/${layer}/tarball/${revision}`, tar)
  }

  // The host must only see the downloaded parent copies.
  rmSync(stage, { recursive: true })

  return createServer((request, response) => {
    const archive = archives.get(request.url)
    if (!archive) {
      response.writeHead(404).end()

      return
    }
    response.writeHead(200, { 'Content-Type': 'application/gzip' }).end(archive)
  })
}

export async function prepareConsumer(options, { mode, pins }) {
  const { cwd, env } = options
  const server = mode === '--candidate' ? candidateServer(cwd, pins) : undefined
  try {
    if (server) {
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      env.GIGET_GITHUB_URL = `http://127.0.0.1:${server.address().port}`
      delete env.GIGET_AUTH
    } else if (mode === '--remote') {
      delete env.GIGET_GITHUB_URL
    }
    env.XDG_CACHE_HOME = join(cwd, '.cache')
    await run(process.execPath, ['node_modules/nuxt/bin/nuxt.mjs', 'prepare'], options)
  } finally {
    server?.close()
  }
}

// Nuxt only warns when it cannot find a parent, then builds the app without it.
export function checkPackages(cwd, expected) {
  const build = join(cwd, '.nuxt')
  const { compilerOptions: { paths } } = JSON.parse(readFileSync(join(build, 'tsconfig.app.json'), 'utf8'))
  const dirs = expected.map(name => {
    const { gentl } = JSON.parse(readFileSync(`packages/${name}/package.json`, 'utf8'))
    const path = paths[`#layers/${gentl.nuxtLayer.name}`]?.[0]
    if (!path?.endsWith(`node_modules/${packageNames[name]}`)) {
      throw new Error(`Expected ${name} from ${packageNames[name]}, resolved ${path}.`)
    }

    return resolve(build, path)
  })

  return join(dirs[0], 'scripts/catalog.mjs')
}

export function checkDownloads(cwd, { layer, pins }) {
  const build = join(cwd, '.nuxt')
  const { dependencies } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))
  const { compilerOptions: { paths } } = JSON.parse(readFileSync(join(build, 'tsconfig.app.json'), 'utf8'))
  const issues = []
  for (const name of layer === 'UI' ? ['Utilities'] : ['UI', 'Utilities']) {
    const id = name.toLowerCase()
    const path = paths[`#layers/${id}`]?.[0]
    if (!path) {
      throw new Error(`Nuxt did not register the downloaded ${name} layer.`)
    }
    const dir = resolve(build, path)
    const revision = pins[name]
    if (basename(dir) !== `${id}-${revision}`) {
      issues.push(`Expected ${name} at ${revision}, resolved ${path}`)
    }
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    if (manifest.gentl?.nuxtLayer?.name !== id) {
      issues.push(`${name} at ${path} lacks the catalog metadata gentl.nuxtLayer.name`)
    }
    for (const [dependency, version] of Object.entries(manifest.dependencies)) {
      if (dependencies[dependency] !== version) {
        issues.push(`Downloaded ${name} requires ${dependency}@${version}, host declares ${dependencies[dependency] ?? '(missing)'}`)
      }
    }
    if (name === 'Utilities' && !existsSync(join(dir, 'scripts/catalog.mjs'))) {
      issues.push('Downloaded Utilities does not provide scripts/catalog.mjs')
    }
  }
  if (existsSync(join(cwd, 'eslint.config.mjs'))) {
    issues.push('A downloaded layer created eslint.config.mjs in the host')
  }
  if (issues.length) {
    throw new Error(issues.join('\n'))
  }

  return resolve(build, paths['#layers/utilities'][0], 'scripts/catalog.mjs')
}
