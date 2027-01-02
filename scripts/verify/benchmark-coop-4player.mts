// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { io as _rawSocketIo } from 'socket.io-client'
import hostServicesPkg from '../../@openarcanum/agate/dist/host-services.cjs'
const { installSocketDeltaDecoder } = hostServicesPkg as typeof import('../../@openarcanum/agate/src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
import { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from '../../@openarcanum/agate/src/shared/AuthorityProtocol.ts'

const root = path.dirname(import.meta.dirname)
const require = createRequire(import.meta.url)
const travelData = path.join(root, 'examples/travel-workshop/data')
const { CAMP_MAP, CAMP_EXIT_ID, RETURN_EXIT_ID } = require('../../examples/travel-workshop/generate.cts')

function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Number((sorted[idx] ?? 0).toFixed(2))
}

async function emitAck<T = Record<string, unknown>>(
  socket: ReturnType<typeof io>,
  event: string,
  payload: Record<string, unknown>,
): Promise<{ reply: T; ms: number }> {
  const t0 = performance.now()
  const reply = await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out on ${event}`)), 5000)
    socket.emit(event, payload, (res: T) => {
      clearTimeout(timer)
      resolve(res)
    })
  })
  return { reply, ms: performance.now() - t0 }
}

const { values } = parseArgs({ options: { out: { type: 'string' }, help: { type: 'boolean' } } })
if (values.help) {
  console.info('Usage: node scripts/verify/benchmark-coop-4player.mts [--out receipt.json]')
  process.exit(0)
}

const { build } = await import('esbuild')
const built = await build({
  absWorkingDir: root,
  stdin: {
    contents: `export { createAuthorityServer } from '../@openarcanum/agate/src/server/authority/AuthorityServer.ts';`,
    resolveDir: root,
    sourcefile: 'coop-bench-entry.ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  write: false,
  external: ['electron', 'workerpool'],
  loader: { '.glsl': 'text' },
})
const ModuleCtor = require('node:module')
const mod = new ModuleCtor(path.join(root, 'local-tmp/coop-bench.cjs'))
mod.filename = path.join(root, 'local-tmp/coop-bench.cjs')
mod.paths = ModuleCtor._nodeModulePaths(root)
mod._compile(built.outputFiles[0]!.text, mod.filename)
const { createAuthorityServer } = mod.exports

const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-coop-bench-'))
await fs.cp(travelData, dataPath, { recursive: true, mode: fsConstants.COPYFILE_FICLONE })
const savesDir = path.join(dataPath, 'saves')
const server = createAuthorityServer({
  dataPath,
  mapId: CAMP_MAP,
  tickMs: 50,
  savesDir,
  dedicated: { maxPlayers: 4, serverName: '4P Co-op Benchmark', saveOnShutdown: true },
})

const sockets: ReturnType<typeof io>[] = []
try {
  const ready = await server.start()
  const connect = async (auth: Record<string, unknown>) => {
    const socket = io(ready.url, { transports: ['websocket'], reconnection: false, auth })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve())
      socket.once('connect_error', err => reject(err))
    })
    return socket
  }

  const owner = await connect({ version: PROTOCOL, token: ready.ownerToken, displayName: 'Host' })
  const guests = await Promise.all([
    connect({ version: PROTOCOL, role: 'player', displayName: 'Guest2' }),
    connect({ version: PROTOCOL, role: 'player', displayName: 'Guest3' }),
    connect({ version: PROTOCOL, role: 'player', displayName: 'Guest4' }),
  ])
  const observer = await connect({ version: PROTOCOL, token: ready.observerToken })

  await emitAck(owner, 'authority:join', { version: PROTOCOL })
  const guestIds: string[] = []
  for (const g of guests) {
    const { reply } = await emitAck<{ ok: boolean; actorId: string }>(g, 'authority:join', { version: PROTOCOL })
    assert.equal(reply.ok, true)
    guestIds.push(reply.actorId)
  }
  await emitAck(observer, 'authority:join', { version: PROTOCOL })

  const latenciesMs: number[] = []
  const cmdIds = [1, 1, 1, 1]

  // Move guests across maps concurrently and submit 60 total movement + chat + travel + save commands.
  for (let round = 0; round < 15; round++) {
    const targetX = round % 2 === 0 ? 5 : 4
    const targetY = 4 + (round % 3)
    const batch = await Promise.all([
      emitAck<{ ok: boolean }>(owner, 'authority:command', {
        version: PROTOCOL,
        id: cmdIds[0]++,
        actorId: '0',
        mapEpoch: 1,
        type: 'chat',
        channel: 'party',
        text: `Round ${round}`,
      }),
      ...guests.map((g, idx) =>
        emitAck<{ ok: boolean }>(g, 'authority:command', {
          version: PROTOCOL,
          id: cmdIds[idx + 1]++,
          actorId: guestIds[idx]!,
          mapEpoch: 1,
          type: 'move',
          target: [targetX, targetY],
        }),
      ),
    ])
    for (const { reply, ms } of batch) {
      assert.equal(reply.ok, true)
      latenciesMs.push(ms)
    }
    if (round === 5) {
      const { reply, ms } = await emitAck<{ ok: boolean }>(guests[0]!, 'authority:command', {
        version: PROTOCOL,
        id: cmdIds[1]++,
        actorId: guestIds[0]!,
        mapEpoch: 1,
        type: 'travel',
        targetId: CAMP_EXIT_ID,
        expectedRevision: server.revision,
      })
      assert.equal(reply.ok, true)
      latenciesMs.push(ms)
    }
    if (round === 10) {
      const { reply, ms } = await emitAck<{ ok: boolean }>(guests[0]!, 'authority:command', {
        version: PROTOCOL,
        id: cmdIds[1]++,
        actorId: guestIds[0]!,
        mapEpoch: 1,
        type: 'travel',
        targetId: RETURN_EXIT_ID,
        expectedRevision: server.revision,
      })
      assert.equal(reply.ok, true)
      latenciesMs.push(ms)
    }
  }

  const saveRes = await emitAck<{ ok: boolean }>(owner, 'authority:command', {
    version: PROTOCOL,
    id: cmdIds[0]++,
    actorId: '0',
    mapEpoch: 1,
    type: 'save',
    slot: 'coop-4p-bench',
  })
  assert.equal(saveRes.reply.ok, true)

  const report = {
    format: 'openarcanum-coop-4player-benchmark',
    version: 1,
    players: 4,
    observers: 1,
    commandsMeasured: latenciesMs.length,
    p50Ms: percentile(latenciesMs, 50),
    p95Ms: percentile(latenciesMs, 95),
    maxMs: percentile(latenciesMs, 100),
    saveSlotMs: Number(saveRes.ms.toFixed(2)),
    passed50msGate: percentile(latenciesMs, 95) <= 50,
    rssMiB: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
  }
  assert.equal(report.passed50msGate, true, `4-player co-op p95 (${report.p95Ms} ms) exceeded 50 ms`)
  if (values.out) {
    await fs.mkdir(path.dirname(path.resolve(values.out)), { recursive: true })
    await fs.writeFile(path.resolve(values.out), JSON.stringify(report, null, 2) + '\n')
  }
  console.info(JSON.stringify(report, null, 2))
} finally {
  for (const s of sockets) s.disconnect()
  await server.stop()
  await fs.rm(dataPath, { recursive: true, force: true })
}
