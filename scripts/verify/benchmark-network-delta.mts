#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Network Protocol v53 Benchmark (`scripts/verify/benchmark-network-delta.mts`)
 *
 * Measures before/after wire bandwidth (KB/s), packet counts, `deflateRawSync` /
 * serialization CPU time, and reliable command RTT across 4-player and 16-player
 * UDP sessions under 0% and 10% simulated packet loss:
 *   - Baseline A (Legacy Full-Snapshot JSON + per-packet deflateRawSync)
 *   - Protocol v53 (Keyed Structural Delta + ±192 AOI Culling + Binary FlatBuffers "OANP" Fast-Tick)
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'
import zlib from 'node:zlib'

const require = createRequire(import.meta.url)
const {
  AUTHORITY_PROTOCOL_VERSION,
  SnapshotDeltaEncoder,
  BetaSnapshotDeltaEncoder,
  filterWorldSnapshotByAoi,
  filterGameplaySnapshotByAoi,
  UdpAuthorityServer,
  createUdpAuthoritySocket,
  encodeFlatBufferEnvelope,
} =
  require('../../@openarcanum/agate/dist/host-services.cjs') as typeof import('../../@openarcanum/agate/src/shared/host/index')

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Number((sorted[idx] ?? 0).toFixed(3))
}

function avg(values: readonly number[]): number {
  if (values.length === 0) return 0
  return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(3))
}

function buildTownWorldSnapshot(playerCount: number, tick: number): Record<string, unknown> {
  const catalogDefinitions = Array.from({ length: 64 }, (_, idx) => ({
    id: 900 + idx,
    scalePercent: 100,
    frameCount: 16,
    layers: [
      { artId: `vfx-layer-${idx}-a`, blend: 'add', fps: 15 },
      { artId: `vfx-layer-${idx}-b`, blend: 'alpha', fps: 15 },
    ],
  }))
  const npcCount = 96
  const npcs = Array.from({ length: npcCount }, (_, idx) => {
    const active = idx < 6
    const x = 80 + (idx % 16) * 45 + (active ? tick % 5 : 0)
    const y = 80 + Math.floor(idx / 16) * 45
    return {
      id: `npc-${idx}`,
      location: [x, y],
      movement: active ? { index: tick % 4, progress: (tick % 4) + 0.5 } : null,
      sourcePose: active ? { screenOffset: [(tick * 3) % 12, -2], direction: idx % 8, animation: null } : null,
    }
  })
  const actors = Array.from({ length: playerCount }, (_, pIdx) => ({
    id: pIdx === 0 ? '0' : `pc-${pIdx}`,
    playerId: pIdx === 0 ? 'owner' : `guest-${pIdx}`,
    displayName: `Player-${pIdx + 1}`,
    location: [100 + (pIdx % 4) * 180 + (tick % 6), 100 + Math.floor(pIdx / 4) * 180],
    movement: { commandId: tick, index: tick % 4, progress: (tick % 4) + 0.25 },
    lastCommand: { id: tick, status: 'running' },
  }))
  return {
    version: AUTHORITY_PROTOCOL_VERSION,
    mapId: 'Tarant-City-024',
    mapEpoch: 1,
    scriptEpoch: 1,
    revision: tick,
    mutationRevision: Math.max(1, Math.floor(tick / 5)),
    serverTime: 1798420000000 + tick * 50,
    travel: {
      mapId: 'Tarant-City-024',
      mapIds: Array.from({ length: 48 }, (_, i) => `Arcanum-Map-${i}`),
      exits: Array.from({ length: 12 }, (_, i) => ({ id: `exit-${i}`, location: [90 + i * 50, 90] })),
    },
    scriptEyeCandy: {
      version: 1,
      catalog: { identity: 'script-eye-v1', definitions: catalogDefinitions },
      animationMs: tick * 50,
      actors: [],
    },
    spellEyeCandy: {
      version: 1,
      catalog: { identity: 'spell-eye-v1', definitions: catalogDefinitions },
      animationMs: tick * 50,
      actors: [],
    },
    originalFloatingSpeech: {
      sessionId: 'speech-bench',
      font: { glyphs: Array.from({ length: 95 }, (_, i) => ({ code: 32 + i, width: 7, height: 12, adv: 8 })) },
      actors: [],
    },
    resources: {
      epoch: 1,
      clockMs: tick * 50,
      sequence: tick,
      actors: [
        ...actors.map(a => ({
          id: a.id,
          hitPoints: 50,
          maxHitPoints: 50,
          fatiguePoints: 40,
          maxFatigue: 40,
          life: 'alive',
        })),
        ...npcs.map(n => ({
          id: n.id,
          hitPoints: 35,
          maxHitPoints: 35,
          fatiguePoints: 25,
          maxFatigue: 25,
          life: 'alive',
        })),
      ],
    },
    critterTerrain: {
      version: 1,
      objects: [...actors.map(a => ({ id: a.id, wading: false })), ...npcs.map(n => ({ id: n.id, wading: false }))],
    },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    managedNpcs: {
      version: 1,
      objects: npcs.map(n => ({ id: n.id, mapId: 'Tarant-City-024', location: n.location })),
    },
    npcs,
    doors: Array.from({ length: 64 }, (_, i) => ({
      id: `door-${i}`,
      location: [80 + (i % 8) * 90, 80 + Math.floor(i / 8) * 90],
      open: i === tick % 64,
    })),
    containers: Array.from({ length: 48 }, (_, i) => ({
      id: `chest-${i}`,
      location: [85 + (i % 8) * 90, 85 + Math.floor(i / 8) * 90],
      open: false,
    })),
    conversationTargets: npcs.slice(0, 32).map(n => ({ id: n.id, location: n.location })),
    groundItems: Array.from({ length: 40 }, (_, i) => ({
      id: `ground-${i}`,
      label: `Item ${i}`,
      location: [90 + (i % 8) * 85, 90 + Math.floor(i / 8) * 85],
      prototypeId: 6049,
    })),
    scriptObjects: Array.from({ length: 120 }, (_, i) => ({ id: `so-${i}`, off: false })),
    scriptTargets: [],
    nativeItems: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    objectLights: {
      epoch: 1,
      mapId: 'Tarant-City-024',
      revision: tick,
      lights: Array.from({ length: 40 }, (_, i) => ({
        id: `streetlamp-${i}`,
        location: [80 + (i % 8) * 90, 80 + Math.floor(i / 8) * 90],
        radius: 9,
      })),
    },
    pause: { supported: true, paused: false },
    checkpoint: { saving: false, loading: false },
    actors,
  }
}

function buildBetaGameplaySnapshot(actorId: string, playerCount: number, tick: number) {
  return {
    actor: {
      actorId,
      name: `Hero-${actorId}`,
      hitPoints: 48 + (tick % 3),
      maxHitPoints: 50,
      fatiguePoints: 39,
      maxFatigue: 40,
      alive: true,
      prowling: false,
      inventory: Array.from({ length: 24 }, (_, i) => ({
        id: `inv-${actorId}-${i}`,
        label: `Gear ${i}`,
        slot: i,
        quantity: i === 0 ? 1 + (tick % 5) : 1,
      })),
      knownSpells: ['heal-1', 'harm-1', 'shield-1', 'fireflash-3'],
    },
    sharedQuests: Array.from({ length: 18 }, (_, i) => ({ questId: `quest-${i}`, state: 'accepted' })),
    visibleTraps: Array.from({ length: 16 }, (_, i) => ({
      id: `trap-${i}`,
      mapId: 'Tarant-City-024',
      location: [90 + i * 45, 90 + i * 35],
    })),
    partyActors: Array.from({ length: playerCount }, (_, pIdx) => ({
      actorId: pIdx === 0 ? '0' : `pc-${pIdx}`,
      displayName: `Player-${pIdx + 1}`,
      mapId: 'Tarant-City-024',
      location: [100 + (pIdx % 4) * 180 + (tick % 6), 100 + Math.floor(pIdx / 4) * 180] as const,
      hp: 50,
      maxHp: 50,
      alive: true,
      inCombat: false,
      prowling: false,
    })),
    worldNpcs: Array.from({ length: 96 }, (_, idx) => ({
      id: `npc-${idx}`,
      name: `Citizen ${idx}`,
      mapId: 'Tarant-City-024',
      location: [80 + (idx % 16) * 45, 80 + Math.floor(idx / 16) * 45] as const,
      hp: 35,
      maxHp: 35,
      alive: true,
    })),
    overland: {
      inOverland: false,
      availableLocations: Array.from({ length: 42 }, (_, i) => ({
        id: `loc-${i}`,
        name: `Location ${i}`,
        x: i * 12,
        y: i * 9,
      })),
    },
    fastTravel: {
      routes: Array.from({ length: 24 }, (_, i) => ({ id: ` carriage-${i}`, cost: 50 + i * 5 })),
    },
  } as unknown as import('../../@openarcanum/agate/src/shared/AuthorityProtocol.ts').GameplaySnapshot
}

interface ScenarioResult {
  readonly label: string
  readonly players: number
  readonly dropRate: number
  readonly ticks: number
  readonly totalWireKB: number
  readonly wireKBPerSecAt20Hz: number
  readonly totalDatagrams: number
  readonly datagramsPerSecAt20Hz: number
  readonly publishCpuAvgMs: number
  readonly publishCpuP95Ms: number
  readonly commandRttAvgMs: number
  readonly commandRttP95Ms: number
}

function measureLegacyFullSnapshotFanout(
  players: number,
  ticks: number,
): {
  totalWireKB: number
  wireKBPerSecAt20Hz: number
  totalDatagrams: number
  datagramsPerSecAt20Hz: number
  publishCpuAvgMs: number
  publishCpuP95Ms: number
} {
  let totalBytes = 0
  let totalDatagrams = 0
  const cpuSamples: number[] = []
  const mtu = 1150

  for (let tick = 2; tick <= ticks + 1; tick++) {
    const t0 = performance.now()
    const fullWorld = buildTownWorldSnapshot(players, tick)
    for (let p = 0; p < players; p++) {
      const actorId = p === 0 ? '0' : `pc-${p}`
      const rawWorld = Buffer.from(JSON.stringify({ k: 'e', n: 'authority:snapshot', d: fullWorld }), 'utf8')
      const compWorld = zlib.deflateRawSync(rawWorld, { level: 1 })
      const worldFrags = Math.ceil(compWorld.length / mtu)
      totalBytes += compWorld.length + worldFrags * 24
      totalDatagrams += worldFrags

      const fullBeta = buildBetaGameplaySnapshot(actorId, players, tick)
      const rawBeta = Buffer.from(
        JSON.stringify({
          k: 'e',
          n: 'authority:beta-snapshot',
          d: { version: AUTHORITY_PROTOCOL_VERSION, actorId, snapshot: fullBeta },
        }),
        'utf8',
      )
      const compBeta = zlib.deflateRawSync(rawBeta, { level: 1 })
      const betaFrags = Math.ceil(compBeta.length / mtu)
      totalBytes += compBeta.length + betaFrags * 24
      totalDatagrams += betaFrags
    }
    cpuSamples.push(performance.now() - t0)
  }

  const durationSec = ticks / 20
  return {
    totalWireKB: Number((totalBytes / 1024).toFixed(2)),
    wireKBPerSecAt20Hz: Number((totalBytes / 1024 / durationSec).toFixed(2)),
    totalDatagrams,
    datagramsPerSecAt20Hz: Math.round(totalDatagrams / durationSec),
    publishCpuAvgMs: avg(cpuSamples),
    publishCpuP95Ms: percentile(cpuSamples, 95),
  }
}

async function runLiveV53UdpBenchmark(players: number, dropRate: number, ticks: number): Promise<ScenarioResult> {
  const server = new UdpAuthorityServer({ simulateDropRate: dropRate })
  const peers: import('../../@openarcanum/agate/src/shared/host/index').UdpPeerSocket[] = []
  const worldEncoders = new Map<string, InstanceType<typeof SnapshotDeltaEncoder>>()
  const betaEncoders = new Map<string, InstanceType<typeof BetaSnapshotDeltaEncoder>>()

  server.on('connection', peer => {
    const idx = peers.length
    peers.push(peer)
    peer.join('authority:joined')
    const actorId = idx === 0 ? '0' : `pc-${idx}`
    peer.data.actorId = actorId
    peer.data.role = idx === 0 ? 'owner' : 'player'

    const wEnc = new SnapshotDeltaEncoder()
    const bEnc = new BetaSnapshotDeltaEncoder()
    worldEncoders.set(peer.id, wEnc)
    betaEncoders.set(peer.id, bEnc)

    peer.on('authority:join', (_req: unknown, ack?: (res: unknown) => void) => {
      const baseWorld = buildTownWorldSnapshot(players, 1)
      const playerLoc = (baseWorld.actors as { location: [number, number] }[])[idx]!.location
      const filteredWorld = idx === 0 ? baseWorld : filterWorldSnapshotByAoi(baseWorld, playerLoc, 192)
      wEnc.seedBaseline(filteredWorld)
      ack?.({ ok: true, version: AUTHORITY_PROTOCOL_VERSION, actorId, snapshot: filteredWorld })
      const baseBeta = buildBetaGameplaySnapshot(actorId, players, 1)
      const filteredBeta =
        idx === 0 ? baseBeta : filterGameplaySnapshotByAoi(baseBeta, 'Tarant-City-024', playerLoc, 192)
      peer.emit('authority:beta-snapshot', bEnc.encode(actorId, filteredBeta))
    })

    peer.on('authority:command', (cmd: { id: number; actorId: string }, ack?: (res: unknown) => void) => {
      ack?.({
        ok: true,
        version: AUTHORITY_PROTOCOL_VERSION,
        id: cmd.id,
        actorId: cmd.actorId,
        status: 'completed',
        path: [
          [100, 100],
          [101, 100],
        ],
        revision: 1,
      })
    })
  })

  const ready = await server.listen(0, '127.0.0.1')
  const clients = Array.from({ length: players }, (_, idx) =>
    createUdpAuthoritySocket(ready.url, {
      auth: { version: AUTHORITY_PROTOCOL_VERSION, name: `Player-${idx + 1}` },
      simulateDropRate: dropRate,
      timeout: 8000,
    }),
  )

  const receivedSnapshots = new Array<number>(players).fill(0)
  clients.forEach((c, idx) => {
    c.on('authority:snapshot', () => {
      receivedSnapshots[idx] = (receivedSnapshots[idx] ?? 0) + 1
    })
  })

  try {
    await Promise.all(
      clients.map(
        c =>
          new Promise<void>((resolve, reject) => {
            c.once('connect', () => resolve())
            c.once('connect_error', reject)
            c.connect()
          }),
      ),
    )
    await Promise.all(
      clients.map(c => c.timeout(8000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })),
    )

    // Capture baseline post-join stats so steady-state ticks are measured cleanly
    const baseBytes = peers.reduce((sum, p) => sum + p.getStats().wireBytesSent, 0)
    const basePkts = peers.reduce((sum, p) => sum + p.getStats().sentPackets, 0)

    const cpuSamples: number[] = []
    const rttSamples: number[] = []

    for (let step = 0; step < ticks; step++) {
      const rev = step + 2
      const t0 = performance.now()
      const world = buildTownWorldSnapshot(players, rev)
      const worldActors = world.actors as { id: string; location: [number, number] }[]

      for (let pIdx = 0; pIdx < peers.length; pIdx++) {
        const peer = peers[pIdx]!
        const actorId = peer.data.actorId as string
        const playerLoc = worldActors[pIdx]!.location
        const viewWorld = pIdx === 0 ? world : filterWorldSnapshotByAoi(world, playerLoc, 192)
        const deltaWorld = worldEncoders.get(peer.id)!.encode(viewWorld)
        peer.emit('authority:snapshot', deltaWorld)

        // Emit beta-snapshot delta on every 2nd tick (realistic HUD vitals/inventory cadence)
        if (step % 2 === 0) {
          const beta = buildBetaGameplaySnapshot(actorId, players, rev)
          const viewBeta = pIdx === 0 ? beta : filterGameplaySnapshotByAoi(beta, 'Tarant-City-024', playerLoc, 192)
          const deltaBeta = betaEncoders.get(peer.id)!.encode(actorId, viewBeta)
          peer.emit('authority:beta-snapshot', deltaBeta)
        }
      }

      // Broadcast binary FlatBuffers "OANP" WorldFastTick (<1150B single datagram, unreliable latest-wins)
      const fastTick = {
        version: AUTHORITY_PROTOCOL_VERSION,
        mapId: 'Tarant-City-024',
        mapEpoch: 1,
        revision: rev,
        serverTimeMs: 1798420000000 + rev * 50,
        entries: [
          ...worldActors.map(a => ({
            id: a.id,
            x: a.location[0],
            y: a.location[1],
            progressQ8: 128,
            facing: 3,
            flags: 3,
            hp: 50,
            maxHp: 50,
            fatigue: 40,
            maxFatigue: 40,
          })),
          ...(world.npcs as { id: string; location: [number, number] }[]).slice(0, 6).map(n => ({
            id: n.id,
            x: n.location[0],
            y: n.location[1],
            progressQ8: 64,
            facing: 2,
            flags: 3,
            hp: 35,
            maxHp: 35,
            fatigue: 25,
            maxFatigue: 25,
          })),
        ],
      }
      server.to('authority:joined').emit('authority:fast-tick', fastTick)
      cpuSamples.push(performance.now() - t0)

      // Sample live binary FlatBuffers MoveCommand RTT from a rotating client
      if (step % 4 === 0) {
        const cIdx = (step / 4) % players
        const cmdStart = performance.now()
        const ack = (await clients[cIdx]!.timeout(5000).emitWithAck('authority:command', {
          version: AUTHORITY_PROTOCOL_VERSION,
          id: step + 1,
          actorId: cIdx === 0 ? '0' : `pc-${cIdx}`,
          mapEpoch: 1,
          type: 'move',
          target: [110, 110],
        })) as { ok: boolean }
        assert.equal(ack.ok, true)
        rttSamples.push(performance.now() - cmdStart)
      }
    }

    // Wait for reliable delta convergence across all clients
    const deadline = Date.now() + 6000
    while (receivedSnapshots.some(count => count < ticks) && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 20))
    }
    assert.equal(
      receivedSnapshots.every(count => count === ticks),
      true,
      `All ${players} UDP peers must reconstruct all ${ticks} v53 delta ticks (got ${receivedSnapshots.join(',')})`,
    )

    const endBytes = peers.reduce((sum, p) => sum + p.getStats().wireBytesSent, 0) - baseBytes
    const endPkts = peers.reduce((sum, p) => sum + p.getStats().sentPackets, 0) - basePkts
    const durationSec = ticks / 20

    return {
      label: `v53 Delta+AOI+OANP (${players}P, ${Math.round(dropRate * 100)}% loss)`,
      players,
      dropRate,
      ticks,
      totalWireKB: Number((endBytes / 1024).toFixed(2)),
      wireKBPerSecAt20Hz: Number((endBytes / 1024 / durationSec).toFixed(2)),
      totalDatagrams: endPkts,
      datagramsPerSecAt20Hz: Math.round(endPkts / durationSec),
      publishCpuAvgMs: avg(cpuSamples),
      publishCpuP95Ms: percentile(cpuSamples, 95),
      commandRttAvgMs: avg(rttSamples),
      commandRttP95Ms: percentile(rttSamples, 95),
    }
  } finally {
    for (const c of clients) c.disconnect()
    await server.close()
  }
}

async function main() {
  const ticks = 40 // 2.0 seconds of 20 Hz steady-state town gameplay
  const fastSample = encodeFlatBufferEnvelope({
    k: 'e',
    n: 'authority:fast-tick',
    d: {
      version: AUTHORITY_PROTOCOL_VERSION,
      mapId: 'Tarant-City-024',
      mapEpoch: 1,
      revision: 10,
      serverTimeMs: 1798420000500,
      entries: Array.from({ length: 22 }, (_, i) => ({
        id: i < 16 ? `pc-${i}` : `npc-${i}`,
        x: 200 + i,
        y: 200 + i,
        progressQ8: i * 16,
        facing: i % 8,
        flags: 3,
        hp: 50,
        maxHp: 50,
        fatigue: 40,
        maxFatigue: 40,
      })),
    },
  })

  const legacy4P = measureLegacyFullSnapshotFanout(4, ticks)
  const legacy16P = measureLegacyFullSnapshotFanout(16, ticks)

  const v53_4P_0 = await runLiveV53UdpBenchmark(4, 0, ticks)
  const v53_4P_10 = await runLiveV53UdpBenchmark(4, 0.1, ticks)
  const v53_16P_0 = await runLiveV53UdpBenchmark(16, 0, ticks)
  const v53_16P_10 = await runLiveV53UdpBenchmark(16, 0.1, ticks)

  const report = {
    protocolVersion: AUTHORITY_PROTOCOL_VERSION,
    fastTick22ActorSingleDatagramBytes: fastSample.buffer.byteLength,
    comparison4P: {
      legacyWireKBps: legacy4P.wireKBPerSecAt20Hz,
      v53WireKBps: v53_4P_0.wireKBPerSecAt20Hz,
      bandwidthReductionPct: Number(
        (((legacy4P.wireKBPerSecAt20Hz - v53_4P_0.wireKBPerSecAt20Hz) / legacy4P.wireKBPerSecAt20Hz) * 100).toFixed(1),
      ),
      legacyPublishAvgMs: legacy4P.publishCpuAvgMs,
      v53PublishAvgMs: v53_4P_0.publishCpuAvgMs,
    },
    comparison16P: {
      legacyWireKBps: legacy16P.wireKBPerSecAt20Hz,
      v53WireKBps: v53_16P_0.wireKBPerSecAt20Hz,
      bandwidthReductionPct: Number(
        (((legacy16P.wireKBPerSecAt20Hz - v53_16P_0.wireKBPerSecAt20Hz) / legacy16P.wireKBPerSecAt20Hz) * 100).toFixed(
          1,
        ),
      ),
      legacyDatagramsPerSec: legacy16P.datagramsPerSecAt20Hz,
      v53DatagramsPerSec: v53_16P_0.datagramsPerSecAt20Hz,
      legacyPublishAvgMs: legacy16P.publishCpuAvgMs,
      v53PublishAvgMs: v53_16P_0.publishCpuAvgMs,
    },
    liveRuns: [v53_4P_0, v53_4P_10, v53_16P_0, v53_16P_10],
  }

  console.log(JSON.stringify(report, null, 2))
}

await main()
