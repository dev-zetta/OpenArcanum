// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export async function startAlphaDisplay(root: string, work: string) {
  const slot = Array.from({ length: 100 }, (_, index) => 90 + index).find(
    number => !existsSync(`/tmp/.X11-unix/X${number}`) && !existsSync(`/tmp/.X${number}-lock`),
  )
  assert.ok(slot, 'No private X11 display available')
  const display = ':' + slot,
    auth = path.join(work, 'Xauthority')
  await writeFile(auth, '', { mode: 0o600 })
  const add = spawnSync('xauth', ['-f', auth, 'add', display, '.', randomBytes(16).toString('hex')], {
    stdio: 'inherit',
  })
  assert.equal(add.status, 0, 'Could not prepare private display authorization')
  const server = spawn(
    path.join(root, 'scripts/oracle/xvfb.sh'),
    [display, '-screen', '0', '1280x900x24', '-nolisten', 'tcp', '-auth', auth, '-noreset'],
    { stdio: 'inherit' },
  )
  let failed = false
  server.once('error', () => {
    failed = true
  })
  const env = { ...process.env, DISPLAY: display, XAUTHORITY: auth }
  for (let attempt = 0; attempt < 50 && !failed && server.exitCode === null; attempt++) {
    if (spawnSync('xdpyinfo', ['-display', display], { env, stdio: 'ignore' }).status === 0) return { server, env }
    await delay(100)
  }
  server.kill()
  throw new Error('Private Xvfb display was unavailable')
}
