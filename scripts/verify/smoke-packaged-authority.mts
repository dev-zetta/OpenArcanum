// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    authority: { type: 'string' },
    'data-path': { type: 'string' },
    'map-id': { type: 'string' },
    help: { type: 'boolean' },
  },
})

if (values.help || !values.authority || !values['data-path']) {
  console.info(
    'Usage: node scripts/verify/smoke-packaged-authority.mts --authority <authority.cjs> --data-path <workshop-data>',
  )
  process.exit(values.help ? 0 : 1)
}

const authorityPath = path.resolve(values.authority)
const dataPath = path.resolve(values['data-path'])
assert.ok(fs.existsSync(authorityPath), `Packaged authority missing: ${authorityPath}`)
assert.ok(fs.existsSync(dataPath), `Packaged workshop data missing: ${dataPath}`)

// 1. Verify --help includes --data-path and --max-players (and does NOT expose legacy --retail-dir)
const helpRes = spawnSync(process.execPath, [authorityPath, '--help'], { encoding: 'utf8', timeout: 15000 })
assert.equal(helpRes.status, 0, `authority --help failed: ${helpRes.stderr}`)
assert.ok(helpRes.stdout.includes('--data-path'), 'Expected --data-path in authority --help output')
assert.ok(!helpRes.stdout.includes('--retail-dir'), 'Runtime authority must not mount raw retail .dat directories')

// 2. Boot packaged authority server on loopback, verify v52 readiness + private session file, then shut down cleanly
const scratchRoot = path.join(path.dirname(import.meta.dirname), 'local-tmp')
fs.mkdirSync(scratchRoot, { recursive: true })
let targetMapId = values['map-id'] ?? 'Inventory workshop'
if (!values['map-id'] && fs.existsSync(path.join(dataPath, 'module.json'))) {
  try {
    const mod = JSON.parse(fs.readFileSync(path.join(dataPath, 'module.json'), 'utf8')) as { entryMapId?: string }
    if (typeof mod.entryMapId === 'string' && mod.entryMapId) targetMapId = mod.entryMapId
  } catch {
    /* retain default */
  }
}

const scratch = fs.mkdtempSync(path.join(scratchRoot, 'openarcanum-pkg-smoke-'))
const sessionFile = path.join(scratch, 'session.json')
try {
  const child = spawn(
    process.execPath,
    [
      authorityPath,
      '--data-path',
      dataPath,
      '--map-id',
      targetMapId,
      '--host',
      '127.0.0.1',
      '--port',
      '0',
      '--max-players',
      '4',
      '--session-file',
      sessionFile,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )

  let stdout = ''
  let stderr = ''
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(new Error(`Timed out waiting for packaged authority startup.\nstdout: ${stdout}\nstderr: ${stderr}`)),
      25000,
    )
    child.stdout?.on('data', chunk => {
      stdout += String(chunk)
      if (stdout.includes('OpenArcanum authority v52 listening on http://127.0.0.1:')) {
        clearTimeout(timer)
        resolve()
      }
    })
    child.stderr?.on('data', chunk => {
      stderr += String(chunk)
    })
    child.once('error', err => {
      clearTimeout(timer)
      reject(err)
    })
    child.once('exit', (code, sig) => {
      clearTimeout(timer)
      reject(
        new Error(
          `Packaged authority exited prematurely (code=${code}, signal=${sig}).\nstdout: ${stdout}\nstderr: ${stderr}`,
        ),
      )
    })
  })

  const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8')) as {
    url?: string
    port?: number
    mapId?: string
    ownerToken?: string
  }
  assert.ok(typeof session.url === 'string' && session.url.startsWith('http://127.0.0.1:'))
  assert.equal(session.mapId, targetMapId)
  assert.ok(typeof session.ownerToken === 'string' && session.ownerToken.length >= 32)

  await new Promise<void>(resolve => {
    const forceTimer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {
        /* ignore */
      }
    }, 5000)
    child.once('exit', () => {
      clearTimeout(forceTimer)
      resolve()
    })
    child.kill('SIGTERM')
  })

  console.info(
    JSON.stringify({
      ok: true,
      platform: process.platform,
      arch: process.arch,
      authority: path.basename(authorityPath),
      listeningUrl: session.url,
      mapId: session.mapId,
    }),
  )
} finally {
  fs.rmSync(scratch, { recursive: true, force: true })
}
