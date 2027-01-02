// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { fork, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setImmediate as nextJob } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { io as _rawSocketIo, type Socket } from 'socket.io-client'
import hostServicesPkg from '../../@openarcanum/agate/dist/host-services.cjs'
const { installSocketDeltaDecoder } = hostServicesPkg as typeof import('../../@openarcanum/agate/src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
import type { AuthorityProtocolVersion as Version } from '../../@openarcanum/agate/src/shared/AuthorityProtocol'
import { alphaRegions, alphaSourceProfile } from '../import/alpha-source-profile.mts'

const { town, temple } = alphaRegions
const tickMs = 50
const script = fileURLToPath(import.meta.url)
const root = path.resolve(path.dirname(script), '..')
const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')
const round = (ms: number) => Number(ms.toFixed(3))
const townEntranceId = sha256(JSON.stringify([town.name, 1409, 1315, 83]))
const routes = [
  {
    name: 'town-entrance',
    target: `${town.name}/Sector/1315/1409/Scenery/static-${townEntranceId}.json`,
    map: temple.name,
    position: temple.start,
    sound: [0, 0],
    steps: 61,
  },
  {
    name: 'temple-return',
    target: `${temple.name}/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json`,
    map: town.name,
    position: [84178, 90220],
    sound: [4, 30],
    steps: 4,
  },
] as const

type Snapshot = {
  mapId: string
  mapEpoch: number
  soundScheme: { music: number; ambient: number } | null
  actors: {
    id: string
    location: readonly number[]
    lastCommand: { id: number; status: string; code?: string; message?: string } | null
    movement: { commandId: number; index: number } | null
  }[]
}
type Ready = { url: string; ownerToken: string; version: Version }
type BenchmarkAuthority = {
  start(): Promise<Ready>
  stop(): Promise<void>
  advanceSimulationAsync(now: number): Promise<void>
  loadWorld(): Promise<void>
  player: { base: { location: TileLocation } }
  applyPlayerStep(from: TileLocation, to: TileLocation): void
}
type AuthorityFactory = (options: { dataPath: string; mapId: string; tickMs: number }) => BenchmarkAuthority
type CommandContext = { version: Version; epoch: number; next: number }
type TickActivity = { sameSectorSteps: number; sectorCrossings: number; completedUses: number }
type TickSample = TickActivity & { index: number; durationMs: number }
type SectorLocation = { sectorX: number; sectorY: number }
type TileLocation = SectorLocation & { x: number; y: number }

function tickGroup(tick: TickActivity) {
  if (tick.completedUses) return 'scriptedTravel'
  if (tick.sectorCrossings) return 'sectorCrossing'
  return tick.sameSectorSteps ? 'sameSectorMove' : 'withoutTileStep'
}

function summarize(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  assert.ok(sorted.length > 0, 'No samples for an expected operation')
  return {
    count: sorted.length,
    p50Ms: round(sorted[Math.ceil(sorted.length * 0.5) - 1]),
    p95Ms: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    maxMs: round(sorted[sorted.length - 1]),
  }
}

function loadAuthority(bundle: string, data: string): BenchmarkAuthority {
  const load = createRequire(import.meta.url)
  const { createAuthorityServer: createServer } = load(bundle) as { createAuthorityServer: AuthorityFactory }
  return createServer({ dataPath: data, mapId: town.name, tickMs })
}

async function replayTileCpu(bundle: string, data: string) {
  const server = loadAuthority(bundle, data)
  const [x, y] = town.start
  const endpoints = [town.start, [x, y - 1]] as const
  const warmupSteps = 10,
    measuredSteps = 20
  const samples: { cpuMs: number; wallMs: number }[] = []
  try {
    // Load the real authority world without scheduling live frames.
    await server.loadWorld()
    const position = () => {
      const at = server.player.base.location
      return [at.x, at.y]
    }
    assert.deepEqual(position(), endpoints[0])
    const Location = server.player.base.location.constructor as new (x: number, y: number) => TileLocation
    const locations = endpoints.map(([x, y]) => new Location(x, y))
    assert.equal(locations[0].sectorX, locations[1].sectorX)
    assert.equal(locations[0].sectorY, locations[1].sectorY)
    for (let index = 0; index < warmupSteps + measuredSteps; index++) {
      const from = locations[index % 2],
        to = locations[(index + 1) % 2]
      assert.deepEqual(position(), [from.x, from.y])
      // Release WeakRef keep-alives between placement transactions.
      await nextJob()
      const began = performance.now(),
        before = process.cpuUsage()
      server.applyPlayerStep(from, to)
      const cpu = process.cpuUsage(before),
        wallMs = performance.now() - began
      assert.deepEqual(position(), [to.x, to.y])
      if (index >= warmupSteps) samples.push({ cpuMs: (cpu.user + cpu.system) / 1000, wallMs })
    }
    return {
      map: town.name,
      endpoints,
      warmupSteps,
      cpu: summarize(samples.map(sample => sample.cpuMs)),
      wall: summarize(samples.map(sample => sample.wallMs)),
      samples: samples.map(({ cpuMs, wallMs }) => ({ cpuMs: round(cpuMs), wallMs: round(wallMs) })),
    }
  } finally {
    await server.stop()
  }
}

async function runAuthority(bundle: string, data: string) {
  const server = loadAuthority(bundle, data)
  const ticks: TickSample[] = [],
    intervals: number[] = []
  const work: Record<
    'useTarget' | 'applyPlayerStep' | 'prepareMovementCommit' | 'publish' | 'completePendingUse',
    number[]
  > = {
    useTarget: [],
    applyPlayerStep: [],
    prepareMovementCommit: [],
    publish: [],
    completePendingUse: [],
  }
  let recording = false,
    overlap = 0,
    activity: TickActivity | undefined
  let previousTick: number | undefined
  // These methods use TypeScript private visibility. The hooks time the real
  // operation in this disposable authority process without changing its inputs.
  const target = server as unknown as Record<keyof typeof work, (...args: unknown[]) => unknown>
  for (const name of Object.keys(work) as (keyof typeof work)[]) {
    const original = target[name]
    assert.equal(typeof original, 'function', name)
    target[name] = function (...args) {
      if (!recording) return original.apply(this, args)
      const start = performance.now()
      try {
        return original.apply(this, args)
      } finally {
        work[name].push(performance.now() - start)
        if (activity && name === 'applyPlayerStep') {
          const [from, to] = args as [SectorLocation, SectorLocation]
          if (from.sectorX !== to.sectorX || from.sectorY !== to.sectorY) activity.sectorCrossings++
          else activity.sameSectorSteps++
        }
        if (activity && name === 'completePendingUse') activity.completedUses++
      }
    }
  }
  const advance = server.advanceSimulationAsync
  server.advanceSimulationAsync = async function (now) {
    if (!recording) return advance.call(this, now)
    if (activity) {
      overlap++
      return advance.call(this, now)
    }
    if (previousTick !== undefined) intervals.push(now - previousTick)
    previousTick = now
    const start = performance.now()
    activity = { sameSectorSteps: 0, sectorCrossings: 0, completedUses: 0 }
    try {
      await advance.call(this, now)
    } finally {
      ticks.push({ index: ticks.length + 1, durationMs: performance.now() - start, ...activity })
      activity = undefined
    }
  }
  const boot = performance.now()
  const ready = await server.start()
  process.once('disconnect', () => {
    void server.stop()
  })
  process.on('message', message => {
    void (async () => {
      if (message === 'record') {
        recording = true
        process.send?.({ type: 'recording' })
      }
      if (message === 'finish') {
        recording = false
        const crossings = routes.reduce((count, route) => count + route.steps, 0)
        assert.equal(work.applyPlayerStep.length, crossings)
        assert.equal(
          ticks.reduce((count, tick) => count + tick.sameSectorSteps + tick.sectorCrossings, 0),
          crossings,
        )
        assert.equal(work.completePendingUse.length, routes.length)
        assert.equal(
          ticks.reduce((count, tick) => count + tick.completedUses, 0),
          routes.length,
        )
        const groups: Record<ReturnType<typeof tickGroup>, number[]> = {
          withoutTileStep: [],
          sameSectorMove: [],
          sectorCrossing: [],
          scriptedTravel: [],
        }
        for (const tick of ticks) groups[tickGroup(tick)].push(tick.durationMs)
        const ticksByActivity = Object.fromEntries(
          Object.entries(groups).map(([group, samples]) => [
            group,
            {
              ...(samples.length ? summarize(samples) : { count: 0 }),
              overBudget: samples.filter(duration => duration > tickMs).length,
            },
          ]),
        )
        const slowestTicks = [...ticks]
          .sort((a, b) => b.durationMs - a.durationMs)
          .slice(0, 5)
          .map(tick => ({ ...tick, group: tickGroup(tick), durationMs: round(tick.durationMs) }))
        process.send?.({
          type: 'measurements',
          ticks: summarize(ticks.map(tick => tick.durationMs)),
          ticksByActivity,
          slowestTicks,
          intervals: summarize(intervals),
          overlap,
          work: Object.fromEntries(Object.entries(work).map(([name, values]) => [name, summarize(values)])),
          rssMiB: round(process.memoryUsage().rss / 1048576),
        })
      }
      if (message === 'stop') {
        await server.stop()
        if (process.connected) process.disconnect?.()
      }
    })().catch(async error => {
      console.error(error)
      process.exitCode = 1
      try {
        await server.stop()
      } finally {
        if (process.connected) process.disconnect?.()
      }
    })
  })
  process.send?.({ type: 'ready', ready, bootMs: round(performance.now() - boot) })
}

async function receive<T>(child: ChildProcess, type: string, action?: string): Promise<T> {
  const pending = new AbortController()
  let listen: (message: { type?: string }) => void
  const response = new Promise<T>(resolve => {
    listen = message => {
      if (message.type === type) resolve(message as T)
    }
    child.on('message', listen)
  })
  const timeout = setTimeout(() => pending.abort(new Error(`Timed out waiting for authority ${type}`)), 30_000)
  try {
    const exited = once(child, 'exit', { signal: pending.signal })
      .then(([code, signal]) => {
        throw new Error(`Authority exited (${code ?? signal}) while waiting for ${type}`)
      })
      .catch(error => {
        throw pending.signal.reason ?? error
      })
    if (action) child.send(action)
    return await Promise.race([response, exited])
  } finally {
    clearTimeout(timeout)
    pending.abort()
    child.off('message', listen!)
  }
}

async function travel(socket: Socket, context: CommandContext, route: (typeof routes)[number]) {
  const start = performance.now()
  const trace: { index: number; position: readonly number[]; ms: number }[] = []
  let onSnapshot: (snapshot: Snapshot) => void
  let onDisconnect: (reason: string) => void
  const abort = AbortSignal.timeout(80_000)
  let onTimeout: () => void
  const landing = new Promise<{ snapshot: Snapshot; ms: number }>((resolve, reject) => {
    onTimeout = () => reject(new Error(`Timed out approaching ${route.name}`))
    onDisconnect = reason => reject(new Error(`Disconnected during ${route.name} (${reason})`))
    onSnapshot = snapshot => {
      const actor = snapshot.actors.find(row => row.id === '0')
      if (!actor) return
      const command = actor.lastCommand
      if (command?.id === context.next && command.status === 'interrupted') {
        reject(new Error(`${command.code} ${command.message}`))
      }
      if (snapshot.mapId === route.map && snapshot.mapEpoch > context.epoch) {
        resolve({ snapshot, ms: round(performance.now() - start) })
      } else if (actor.movement?.commandId === context.next && trace.at(-1)?.index !== actor.movement.index) {
        trace.push({ index: actor.movement.index, position: actor.location, ms: round(performance.now() - start) })
      }
    }
    socket.on('authority:snapshot', onSnapshot)
    socket.on('disconnect', onDisconnect)
    abort.addEventListener('abort', onTimeout, { once: true })
  })
  try {
    const acknowledgement = socket
      .timeout(10_000)
      .emitWithAck('authority:command', {
        version: context.version,
        id: context.next,
        type: 'use',
        mapEpoch: context.epoch,
        actorId: '0',
        targetId: route.target,
      })
      .then(ack => {
        const ms = round(performance.now() - start)
        assert.equal(ack.ok, true, `${ack.code} ${ack.reason}`)
        assert.equal(ack.status, 'accepted')
        assert.equal(ack.path.length - 1, route.steps)
        return { ms, pathSha256: sha256(JSON.stringify(ack.path)) }
      })
    const [ack, arrived] = await Promise.all([acknowledgement, landing])
    const player = arrived.snapshot.actors.find(row => row.id === '0')
    assert.deepEqual(player?.location, route.position)
    assert.equal(player.lastCommand?.id, context.next)
    assert.equal(player.lastCommand?.status, 'completed')
    assert.equal(arrived.snapshot.mapEpoch, context.epoch + 1)
    const sound = arrived.snapshot.soundScheme
    assert.deepEqual([sound?.music, sound?.ambient], route.sound)
    context.epoch = arrived.snapshot.mapEpoch
    context.next++
    return {
      route: route.name,
      map: route.map,
      position: route.position,
      mapEpoch: context.epoch,
      sound: route.sound,
      steps: route.steps,
      pathSha256: ack.pathSha256,
      ackMs: ack.ms,
      totalMs: arrived.ms,
      trace,
    }
  } finally {
    socket.off('authority:snapshot', onSnapshot!)
    socket.off('disconnect', onDisconnect!)
    abort.removeEventListener('abort', onTimeout!)
  }
}

async function replay(bundle: string, data: string) {
  const child = fork(script, ['--authority-worker', bundle, data], {
    execArgv: ['--max-old-space-size=512', '--max-semi-space-size=8'],
    stdio: ['ignore', 'inherit', 'pipe', 'ipc'],
  })
  let loggedError = false
  child.stderr!.on('data', (bytes: Buffer) => {
    loggedError = true
    process.stderr.write(bytes)
  })
  const closed = once(child, 'close')
  void closed.catch(() => {}) // The active IPC request also observes spawn failures.
  let socket: Socket | undefined
  const stop = () => {
    child.kill()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  try {
    const { ready, bootMs } = await receive<{ ready: Ready; bootMs: number }>(child, 'ready')
    const client = (socket = io(ready.url, {
      autoConnect: false,
      transports: ['websocket'],
      reconnection: false,
      timeout: 10_000,
      auth: { token: ready.ownerToken, version: ready.version },
    }))
    const connected = new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
    })
    client.connect()
    await connected
    const joined = await client.timeout(10_000).emitWithAck('authority:join', { version: ready.version })
    assert.equal(joined.ok, true)
    const initial: Snapshot = joined.snapshot
    assert.equal(initial.mapId, town.name)
    assert.deepEqual(initial.actors.find(row => row.id === '0')?.location, town.start)
    const context = { version: ready.version, epoch: initial.mapEpoch, next: joined.nextCommandId }
    await receive(child, 'recording', 'record')
    const roundTrip = [await travel(client, context, routes[0]), await travel(client, context, routes[1])]
    const { type, ...measurements } = await receive<{ type: string } & Record<string, unknown>>(
      child,
      'measurements',
      'finish',
    )
    client.disconnect()
    const killTimer = setTimeout(() => child.kill('SIGKILL'), 4_000)
    try {
      child.send('stop')
      const [code] = await closed
      assert.equal(code, 0, 'Authority shutdown failed')
    } finally {
      clearTimeout(killTimer)
    }
    assert.equal(loggedError, false, 'Authority wrote to stderr')
    return {
      bootMs,
      protocol: context.version,
      initial: { map: initial.mapId, position: town.start, mapEpoch: initial.mapEpoch },
      routes: roundTrip,
      measurements,
    }
  } finally {
    socket?.disconnect()
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL')
      await closed.catch(() => {})
    }
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      data: { type: 'string' },
      out: { type: 'string' },
      'tile-cpu': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })
  const usage = 'npm run benchmark:alpha -- --data <assembled-alpha-world> --out <new-receipt.json> [--tile-cpu]'
  if (values.help) {
    console.info(usage)
    return
  }
  assert.ok(values.data && values.out, usage)
  const data = path.resolve(values.data)
  const manifest = await readFile(path.join(data, 'alpha-world-manifest.json'))
  const header = JSON.parse(manifest.toString())
  assert.equal(header.format, 'openarcanum-alpha-world')
  assert.equal(header.sourceProfile, alphaSourceProfile)
  const temp = await mkdtemp(path.join(tmpdir(), 'alpha-route-'))
  try {
    const bundle = path.join(temp, 'authority.cjs')
    await build({
      absWorkingDir: root,
      entryPoints: ['@openarcanum/agate/src/server/authority/AuthorityServer.ts'],
      outfile: bundle,
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      loader: { '.glsl': 'text' },
      external: ['electron', 'workerpool'],
    })
    const metadata = {
      version: 1,
      node: process.version,
      worldSha256: sha256(manifest),
      authoritySha256: sha256(await readFile(bundle)),
    }
    if (values['tile-cpu']) {
      const report = { format: 'openarcanum-alpha-tile-benchmark', ...metadata, ...(await replayTileCpu(bundle, data)) }
      await writeFile(values.out, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
      console.info(`Measured ${report.cpu.count} same-sector placements. Receipt saved to ${values.out}`)
      return
    }
    const report = { format: 'openarcanum-alpha-route-benchmark', ...metadata, tickMs, ...(await replay(bundle, data)) }
    await writeFile(values.out, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    console.info(
      `Verified ${report.routes.reduce((total, route) => total + route.steps, 0)} crossings. Receipt saved to ${values.out}`,
    )
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

const [, , mode, bundle, data] = process.argv
try {
  if (mode === '--authority-worker') await runAuthority(bundle, data)
  else await main()
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
