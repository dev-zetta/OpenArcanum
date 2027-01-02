// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { chmod, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'

const root = path.dirname(import.meta.dirname)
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

const { values } = parseArgs({ options: { out: { type: 'string' }, help: { type: 'boolean' } } })
if (values.help || !values.out) {
  console.info('Usage: node scripts/package/package-dedicated-server.mts --out <output directory>')
  process.exit(values.help ? 0 : 1)
}

const project = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')) as { version: string }
const outDir = path.resolve(values.out)
await mkdir(outDir, { recursive: true })
const scratchBase = path.join(root, 'local-tmp')
await mkdir(scratchBase, { recursive: true })
const work = await mkdtemp(path.join(scratchBase, 'openarcanum-dedicated-pkg-'))

try {
  const bundleName = `openarcanum-server-${project.version}-rc.1-${process.platform}-${process.arch}`
  const stage = path.join(work, bundleName)
  await mkdir(stage, { recursive: true })

  for (const rel of [
    '@openarcanum/agate/dist/authority.cjs',
    '@openarcanum/agate/package.json',
    'data',
    'examples/inventory-workshop/module.json',
    'examples/inventory-workshop/data',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
  ]) {
    const dest = path.join(stage, rel)
    await mkdir(path.dirname(dest), { recursive: true })
    await cp(path.join(root, rel), dest, { recursive: true, dereference: true, mode: constants.COPYFILE_FICLONE })
  }

  const launcher = path.join(stage, 'openarcanum-server.sh')
  await writeFile(
    launcher,
    [
      '#!/usr/bin/env bash',
      'set -euo pipefail',
      'DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"',
      'exec node --max-old-space-size=512 --max-semi-space-size=8 "$DIR/@openarcanum/agate/dist/authority.cjs" "$@"',
      '',
    ].join('\n'),
  )
  await chmod(launcher, 0o755)

  const authorityHash = await hashFile(path.join(stage, '@openarcanum/agate/dist/authority.cjs'))
  const lockHash = await hashFile(path.join(root, 'package-lock.json'))
  const archiveName = `${bundleName}.tar.gz`
  const archivePath = path.join(outDir, archiveName)

  await writeFile(
    path.join(stage, 'server-build.json'),
    json({
      format: 'openarcanum-dedicated-server',
      version: 1,
      releaseVersion: `${project.version}-rc.1`,
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      electronRequired: false,
      displayRequired: false,
      packageLockSha256: lockHash,
      hashes: { authority: authorityHash },
    }),
  )

  await run('tar', ['-czf', archivePath, bundleName], work)
  const archiveSha = await hashFile(archivePath)
  await writeFile(path.join(outDir, 'SHA256SUMS'), `${archiveSha}  ${archiveName}\n`)
  await writeFile(
    path.join(outDir, 'server-build.json'),
    json({
      format: 'openarcanum-dedicated-server',
      version: 1,
      releaseVersion: `${project.version}-rc.1`,
      archive: archiveName,
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      electronRequired: false,
      displayRequired: false,
      packageLockSha256: lockHash,
      hashes: { archive: archiveSha, authority: authorityHash },
    }),
  )
  assert.match(archiveSha, /^[a-f0-9]{64}$/)
  console.info(JSON.stringify({ archive: archiveName, sha256: archiveSha, authoritySha256: authorityHash }, null, 2))
} finally {
  await rm(work, { recursive: true, force: true })
}
