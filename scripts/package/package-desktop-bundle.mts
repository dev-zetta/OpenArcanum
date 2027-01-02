// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs } from 'node:util'

const root = path.dirname(import.meta.dirname)
const load = createRequire(import.meta.url)
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'

async function hashFile(filename: string): Promise<string> {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(filename)) digest.update(chunk)
  return digest.digest('hex')
}

async function run(command: string, args: string[], cwd: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' })
    child.once('error', reject)
    child.once('close', (code, signal) =>
      code === 0 ? resolve() : reject(new Error(`${command} failed (${signal ?? code})`)),
    )
  })
}

async function copyTree(from: string, to: string): Promise<void> {
  await mkdir(path.dirname(to), { recursive: true })
  await cp(from, to, {
    recursive: true,
    dereference: true,
    mode: constants.COPYFILE_FICLONE,
    filter: source => !source.endsWith('.map'),
  })
}

const { values } = parseArgs({ options: { out: { type: 'string' }, help: { type: 'boolean' } } })
if (values.help || !values.out) {
  console.info('Usage: node scripts/package/package-desktop-bundle.mts --out <output directory>')
  process.exit(values.help ? 0 : 1)
}

const project = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')) as {
  version: string
  devDependencies: { electron: string }
}
const electronExe = load('electron') as string
const electronDist = path.dirname(electronExe)
const outDir = path.resolve(values.out)
await mkdir(outDir, { recursive: true })
const scratchBase = path.join(root, 'local-tmp')
await mkdir(scratchBase, { recursive: true })
const work = await mkdtemp(path.join(scratchBase, 'openarcanum-desktop-pkg-'))

try {
  const bundleName = `OpenArcanum-${project.version}-rc.1-${process.platform}-${process.arch}`
  const stage = path.join(work, bundleName)
  await mkdir(stage, { recursive: true })

  let appDir: string
  if (process.platform === 'darwin') {
    const appBundle = path.resolve(electronExe, '..', '..', '..')
    assert.equal(path.basename(appBundle), 'Electron.app', `Expected Electron.app bundle at ${appBundle}`)
    const targetApp = path.join(stage, 'OpenArcanum.app')
    await cp(appBundle, targetApp, { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
    await rm(path.join(targetApp, 'Contents', 'Resources', 'default_app.asar'), { force: true })
    appDir = path.join(targetApp, 'Contents', 'Resources', 'app')
  } else {
    for (const entry of await readdir(electronDist)) {
      if (entry === 'resources') continue
      await copyTree(path.join(electronDist, entry), path.join(stage, entry))
    }
    const resDir = path.join(electronDist, 'resources')
    for (const entry of await readdir(resDir)) {
      if (entry === 'default_app.asar') continue
      await copyTree(path.join(resDir, entry), path.join(stage, 'resources', entry))
    }
    appDir = path.join(stage, 'resources', 'app')
  }

  await mkdir(appDir, { recursive: true })
  for (const rel of [
    'config.json',
    'config/project.js',
    'data',
    'dist',
    'dist-electron',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    '@openarcanum/agate/package.json',
    '@openarcanum/agate/dist',
    'examples/inventory-workshop/module.json',
    'examples/inventory-workshop/data',
  ]) {
    await copyTree(path.join(root, rel), path.join(appDir, rel))
  }
  await writeFile(
    path.join(appDir, 'package.json'),
    json({
      name: 'openarcanum',
      productName: 'OpenArcanum',
      version: project.version,
      license: 'GPL-3.0-or-later',
      main: 'dist-electron/main.cjs',
    }),
  )

  const mainSha = await hashFile(path.join(appDir, 'dist-electron/main.cjs'))
  const preloadSha = await hashFile(path.join(appDir, 'dist-electron/preload.cjs'))
  const uiSha = await hashFile(path.join(appDir, 'dist/index.html'))
  const authoritySha = await hashFile(path.join(appDir, '@openarcanum/agate/dist/authority.cjs'))
  const lockSha = await hashFile(path.join(root, 'package-lock.json'))

  let archiveName: string
  let archivePath: string
  if (process.platform === 'win32') {
    archiveName = `${bundleName}.zip`
    archivePath = path.join(outDir, archiveName)
    await run(
      'powershell',
      ['-NoProfile', '-Command', `Compress-Archive -Path '${stage}' -DestinationPath '${archivePath}' -Force`],
      work,
    )
  } else {
    archiveName = `${bundleName}.tar.gz`
    archivePath = path.join(outDir, archiveName)
    await run('tar', ['-czf', archivePath, bundleName], work)
  }

  const archiveSha = await hashFile(archivePath)
  assert.match(archiveSha, /^[a-f0-9]{64}$/)
  await writeFile(path.join(outDir, 'SHA256SUMS'), `${archiveSha}  ${archiveName}\n`)
  await writeFile(
    path.join(outDir, 'build.json'),
    json({
      format: 'openarcanum-desktop-rc',
      version: 1,
      releaseVersion: `${project.version}-rc.1`,
      platform: process.platform,
      arch: process.arch,
      electron: project.devDependencies.electron,
      archive: archiveName,
      packageLockSha256: lockSha,
      hashes: {
        archive: archiveSha,
        main: mainSha,
        preload: preloadSha,
        ui: uiSha,
        authority: authoritySha,
      },
    }),
  )
  console.info(JSON.stringify({ archive: archiveName, sha256: archiveSha }, null, 2))
} finally {
  await rm(work, { recursive: true, force: true })
}
