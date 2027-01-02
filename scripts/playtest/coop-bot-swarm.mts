#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Multi-Bot Co-op Driver (Phase 2) for OpenArcanum.
 *
 * Spawns a real 4-player authoritative server (`createAuthorityServer`) and
 * connects 4 autonomous local WebSocket bot players (`Host-Bot`, `Coop-Bot-2`,
 * `Coop-Bot-3`, `Coop-Bot-4`) to verify:
 *   1. Multi-player join & distinct actor presence sync
 *   2. Simultaneous movement & party chat latency (< 50ms p95 gate)
 *   3. Co-op dialogue major-branch voting across all party members
 *   4. Shared quest progression & party XP distribution
 *   5. Round-robin co-op loot distribution across all 4 bots
 *   6. Independent cross-map travel & co-op checkpoint save/reload
 *
 * Usage:
 *   npm run playtest:coop-bots
 *   node scripts/with-local-tmp.mts node scripts/playtest/coop-bot-swarm.mts --rounds 10
 */
import assert from 'node:assert/strict'
import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { io as _rawSocketIo } from 'socket.io-client'
import hostServicesPkg from '../../@openarcanum/agate/dist/host-services.cjs'
const { installSocketDeltaDecoder } = hostServicesPkg as typeof import('../../@openarcanum/agate/src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo

import { AUTHORITY_PROTOCOL_VERSION as PROTOCOL } from '../../@openarcanum/agate/src/shared/AuthorityProtocol.ts'
import type { UdpClientSocket } from '../../@openarcanum/agate/src/shared/network/UdpAuthorityTransport.ts'
import type {
  NetworkImpairmentConfig,
  NetworkImpairmentPresetName,
  NetworkImpairmentStats,
} from '../../@openarcanum/agate/src/shared/network/NetworkImpairment.ts'
import { ArcanumBotBrain } from './arcanum-bot-brain.mts'
import { ArcanumBotNavGrid } from './bot-nav-grid.mts'

const REPO_ROOT = path.resolve(import.meta.dirname, '../..')
const require = createRequire(import.meta.url)
const {
  createUdpAuthoritySocket,
  createNetworkImpairmentPreset,
  isNetworkImpairmentPreset,
  NETWORK_IMPAIRMENT_PRESET_NAMES,
} = require('../../@openarcanum/agate/dist/host-services.cjs') as {
  createUdpAuthoritySocket: (
    url: string,
    options?: {
      auth?: Record<string, unknown>
      timeout?: number
      impairment?: NetworkImpairmentConfig | NetworkImpairmentPresetName | null
    },
  ) => UdpClientSocket
  createNetworkImpairmentPreset: (preset: NetworkImpairmentPresetName, seed?: number) => NetworkImpairmentConfig
  isNetworkImpairmentPreset: (value: string) => value is NetworkImpairmentPresetName
  NETWORK_IMPAIRMENT_PRESET_NAMES: readonly NetworkImpairmentPresetName[]
}
const travelData = path.join(REPO_ROOT, 'examples/travel-workshop/data')
const { CAMP_MAP, CAMP_EXIT_ID, RETURN_EXIT_ID } = require('../../examples/travel-workshop/generate.cts') as {
  CAMP_MAP: string
  CAMP_EXIT_ID: string
  RETURN_EXIT_ID: string
}

type BotSocket = ReturnType<typeof io> | UdpClientSocket

interface BotClient {
  readonly name: string
  readonly isHost: boolean
  readonly socket: BotSocket
  readonly brain: ArcanumBotBrain
  actorId: string
  tile: [number, number]
  nextCmdId: number
}

interface SwarmStepRecord {
  readonly step: number
  readonly goal: string
  readonly ok: boolean
  readonly detail: string
  readonly durationMs: number
}

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Number((sorted[idx] ?? 0).toFixed(2))
}

async function emitAck<T = Record<string, unknown>>(
  socket: BotSocket,
  event: string,
  payload: Record<string, unknown>,
): Promise<{ reply: T; ms: number }> {
  const t0 = performance.now()
  const reply = await new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 8000)
    ;(socket as ReturnType<typeof io>).emit(event, payload, (res: T) => {
      clearTimeout(timer)
      resolve(res)
    })
  })
  return { reply, ms: performance.now() - t0 }
}

async function sendCmd<T = { ok: boolean; result?: Record<string, unknown>; message?: string }>(
  bot: BotClient,
  type: string,
  extra: Record<string, unknown> = {},
  latencies?: number[],
): Promise<T> {
  const { reply, ms } = await emitAck<T>(bot.socket, 'authority:command', {
    version: PROTOCOL,
    id: bot.nextCmdId++,
    actorId: bot.actorId,
    mapEpoch: 1,
    type,
    ...extra,
  })
  if (latencies) latencies.push(ms)
  return reply
}

async function loadCreateAuthorityServer() {
  const { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: REPO_ROOT,
    stdin: {
      contents: `export { createAuthorityServer } from './@openarcanum/agate/src/server/authority/AuthorityServer.ts';`,
      resolveDir: REPO_ROOT,
      sourcefile: 'coop-swarm-entry.ts',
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
  const mod = new ModuleCtor(path.join(REPO_ROOT, 'local-tmp/coop-swarm.cjs'))
  mod.filename = path.join(REPO_ROOT, 'local-tmp/coop-swarm.cjs')
  mod.paths = ModuleCtor._nodeModulePaths(REPO_ROOT)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  return mod.exports.createAuthorityServer as (opts: Record<string, unknown>) => {
    start: () => Promise<{ url: string; udpUrl?: string; udpPort?: number; ownerToken: string; observerToken: string }>
    stop: () => Promise<void>
    readonly revision: number
  }
}

async function runCoopSwarm(): Promise<void> {
  const { values } = parseArgs({
    options: {
      bots: { type: 'string', default: '4' },
      rounds: { type: 'string', default: '8' },
      transport: { type: 'string', default: 'udp' },
      autonomous: { type: 'boolean', default: false },
      'max-anomalies': { type: 'string' },
      'net-profile': { type: 'string' },
      'net-latency-ms': { type: 'string' },
      'net-jitter-ms': { type: 'string' },
      'net-loss-pct': { type: 'string' },
      'net-bandwidth-kbps': { type: 'string' },
      'net-seed': { type: 'string' },
      out: { type: 'string' },
    },
    strict: false,
  })

  const botCount = Math.max(2, Math.min(32, Number(values.bots ?? '4')))
  const rounds = Math.max(3, Math.min(30, Number(values.rounds ?? '8')))
  const transportMode = values.transport === 'ws' ? 'ws' : 'udp'
  const autonomousMode = Boolean(values.autonomous)
  const maxAnomalies = values['max-anomalies'] !== undefined ? Math.max(0, Number(values['max-anomalies'])) : null

  let netImpairmentBase: NetworkImpairmentConfig | null = null
  const netProfileRaw = typeof values['net-profile'] === 'string' ? values['net-profile'].trim().toLowerCase() : ''
  const hasNetOverride =
    values['net-latency-ms'] !== undefined ||
    values['net-jitter-ms'] !== undefined ||
    values['net-loss-pct'] !== undefined ||
    values['net-bandwidth-kbps'] !== undefined
  if (netProfileRaw || hasNetOverride) {
    const seed = values['net-seed'] !== undefined ? Number(values['net-seed']) : 42
    const validSeed = Number.isFinite(seed) ? seed : 42
    if (netProfileRaw) {
      if (!isNetworkImpairmentPreset(netProfileRaw)) {
        throw new Error(
          `Unknown --net-profile '${netProfileRaw}' (expected one of: ${NETWORK_IMPAIRMENT_PRESET_NAMES.join(', ')})`,
        )
      }
      netImpairmentBase = createNetworkImpairmentPreset(netProfileRaw, validSeed)
    } else {
      netImpairmentBase = createNetworkImpairmentPreset('lan', validSeed)
      netImpairmentBase.enabled = true
      netImpairmentBase.preset = undefined
    }
    if (values['net-latency-ms'] !== undefined) {
      const v = Math.max(0, Number(values['net-latency-ms']) || 0)
      netImpairmentBase.uplink.latencyMs = v
      netImpairmentBase.downlink.latencyMs = v
      if (v > 0) netImpairmentBase.enabled = true
    }
    if (values['net-jitter-ms'] !== undefined) {
      const v = Math.max(0, Number(values['net-jitter-ms']) || 0)
      netImpairmentBase.uplink.jitterMs = v
      netImpairmentBase.downlink.jitterMs = v
      if (v > 0) netImpairmentBase.enabled = true
    }
    if (values['net-loss-pct'] !== undefined) {
      const v = Math.max(0, Math.min(1, (Number(values['net-loss-pct']) || 0) / 100))
      netImpairmentBase.uplink.lossRate = v
      netImpairmentBase.downlink.lossRate = v
      if (v > 0) netImpairmentBase.enabled = true
    }
    if (values['net-bandwidth-kbps'] !== undefined) {
      const bps = Math.round(Math.max(0, Number(values['net-bandwidth-kbps']) || 0) * 1000)
      netImpairmentBase.uplink.bandwidthBytesPerSec = bps > 0 ? bps : undefined
      netImpairmentBase.downlink.bandwidthBytesPerSec = bps > 0 ? bps : undefined
      if (bps > 0) netImpairmentBase.enabled = true
    }
  }
  const cpuStart = process.cpuUsage()
  const wallStartMs = performance.now()
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = path.join(REPO_ROOT, 'local-data', 'research', 'bot-runs', `${stamp}-coop-swarm`)
  await fs.mkdir(outDir, { recursive: true })
  const reportPath = values.out ? path.resolve(REPO_ROOT, String(values.out)) : path.join(outDir, 'coop-swarm-report.json')

  const createAuthorityServer = await loadCreateAuthorityServer()
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-coop-swarm-'))
  await fs.cp(travelData, dataPath, { recursive: true, mode: fsConstants.COPYFILE_FICLONE })
  const savesDir = path.join(dataPath, 'saves')

  const server = createAuthorityServer({
    dataPath,
    mapId: CAMP_MAP,
    tickMs: 50,
    savesDir,
    dedicated: { maxPlayers: botCount, serverName: 'OpenArcanum Co-op Bot Swarm', saveOnShutdown: true },
  })

  const bots: BotClient[] = []
  const latenciesMs: number[] = []
  const steps: SwarmStepRecord[] = []
  const startedAt = new Date().toISOString()
  let udpStatsSummary: {
    totalSentPackets: number
    totalRecvPackets: number
    totalRetransmits: number
    avgRttMs: number
    flatbuffersPackets: number
    jsonFallbackPackets: number
  } | null = null
  let impairmentSummary: {
    preset: NetworkImpairmentPresetName | 'custom'
    sent: number
    sentDropped: number
    sentReordered: number
    sentDuplicated: number
    received: number
    receivedDropped: number
    receivedReordered: number
    receivedDuplicated: number
    avgDelayMs: number
  } | null = null

  const recordStep = async (goal: string, fn: () => Promise<{ ok: boolean; detail: string }>): Promise<void> => {
    const t0 = Date.now()
    try {
      const res = await fn()
      steps.push({ step: steps.length + 1, goal, ok: res.ok, detail: res.detail, durationMs: Date.now() - t0 })
    } catch (err) {
      steps.push({
        step: steps.length + 1,
        goal,
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - t0,
      })
    }
  }

  try {
    const ready = await server.start()

    // Goal 1: Connect and join all N local co-op bots
    await recordStep('party-join-and-sync', async () => {
      let peerSeedIndex = 0
      const connectSocket = async (auth: Record<string, unknown>): Promise<BotSocket> => {
        if (transportMode === 'udp' && ready.udpUrl) {
          const peerIdx = peerSeedIndex++
          const peerImpairment: NetworkImpairmentConfig | undefined = netImpairmentBase
            ? {
                ...netImpairmentBase,
                seed: (netImpairmentBase.seed ?? 42) + peerIdx * 97,
                uplink: { ...netImpairmentBase.uplink },
                downlink: { ...netImpairmentBase.downlink },
              }
            : undefined
          const socket = createUdpAuthoritySocket(ready.udpUrl, {
            auth,
            timeout: 12000,
            ...(peerImpairment ? { impairment: peerImpairment } : {}),
          })
          await new Promise<void>((resolve, reject) => {
            socket.once('connect', () => resolve())
            socket.once('connect_error', err => reject(err))
            socket.connect()
          })
          return socket
        }
        const socket = io(ready.url, { transports: ['websocket'], reconnection: false, auth })
        await new Promise<void>((resolve, reject) => {
          socket.once('connect', () => resolve())
          socket.once('connect_error', err => reject(err))
        })
        return socket
      }

      const hostSock = await connectSocket({ version: PROTOCOL, token: ready.ownerToken, displayName: 'Host-Bot' })
      const hostJoin = await emitAck<{ ok: boolean; actorId?: string }>(hostSock, 'authority:join', { version: PROTOCOL })
      assert.equal(hostJoin.reply.ok, true)
      bots.push({
        name: 'Host-Bot',
        isHost: true,
        socket: hostSock,
        brain: new ArcanumBotBrain({ mode: 'coop' }),
        actorId: hostJoin.reply.actorId ?? '0',
        tile: [4, 4],
        nextCmdId: 1,
      })

      const guestIndices = Array.from({ length: botCount - 1 }, (_, idx) => idx + 2)
      const joinedGuests = await Promise.all(
        guestIndices.map(async i => {
          const name = `Dummy-Player-${i}`
          const sock = await connectSocket({ version: PROTOCOL, role: 'player', displayName: name })
          const joinRes = await emitAck<{ ok: boolean; actorId?: string }>(sock, 'authority:join', { version: PROTOCOL })
          assert.equal(joinRes.reply.ok, true, `Join failed for ${name}: ${JSON.stringify(joinRes.reply)}`)
          return {
            name,
            isHost: false,
            socket: sock,
            brain: new ArcanumBotBrain({
              mode: 'coop',
              navGrid: new ArcanumBotNavGrid({ minX: 4, minY: 4, width: 2, height: 3 }),
            }),
            actorId: joinRes.reply.actorId ?? String(i - 1),
            tile: [4 + (i % 2), 4 + (i % 3)] as [number, number],
            nextCmdId: 1,
          }
        }),
      )
      bots.push(...joinedGuests)
      const uniqueIds = new Set(bots.map(b => b.actorId))
      return {
        ok: uniqueIds.size === botCount,
        detail: `Connected ${bots.length} co-op bots via ${transportMode.toUpperCase()} with distinct actorIds: [${[...uniqueIds].join(', ')}]`,
      }
    })

    const host = bots[0]!
    const guests = bots.slice(1)

    // Goal 2: Concurrent movement & party chat across all bots (autonomous BT/NavGrid when --autonomous)
    await recordStep('concurrent-movement-and-chat', async () => {
      let totalCommands = 0
      for (let r = 0; r < rounds; r++) {
        const nowMs = Date.now()
        const replies = await Promise.all([
          sendCmd(host, 'chat', { channel: 'party', text: `Co-op sync round ${r + 1}` }, latenciesMs),
          ...guests.map(g => {
            if (autonomousMode) {
              const teammates = bots
                .filter(other => other.actorId !== g.actorId)
                .map(other => ({
                  id: other.actorId,
                  name: other.name,
                  type: 'Player',
                  tile: other.tile as readonly [number, number],
                  distance: Math.hypot(other.tile[0] - g.tile[0], other.tile[1] - g.tile[1]),
                  dead: false,
                  category: 'teammate' as const,
                }))
              const { action } = g.brain.decide({
                nowMs,
                mapId: CAMP_MAP,
                activeWindow: 'none',
                heroTile: g.tile,
                hp: 24,
                maxHp: 24,
                fatigue: 24,
                maxFatigue: 24,
                gold: 100,
                unspentPoints: 0,
                knownSpells: [],
                inventory: [],
                activeDialogue: null,
                openLoot: null,
                openBarter: false,
                entities: teammates,
                errorCount: 0,
                failedRequestCount: 0,
              })
              let nextX =
                action.kind === 'walk-delta'
                  ? Math.max(4, Math.min(5, g.tile[0] + Math.sign(action.dx)))
                  : action.kind === 'walk-to'
                    ? Math.max(4, Math.min(5, action.x))
                    : 4 + (r % 2)
              let nextY =
                action.kind === 'walk-delta'
                  ? Math.max(4, Math.min(6, g.tile[1] + Math.sign(action.dy)))
                  : action.kind === 'walk-to'
                    ? Math.max(4, Math.min(6, action.y))
                    : 4 + (r % 3)
              if (nextX === g.tile[0] && nextY === g.tile[1]) {
                nextX = g.tile[0] === 4 ? 5 : 4
                nextY = 4 + ((g.tile[1] - 4 + 1) % 3)
              }
              g.tile = [nextX, nextY]
              return sendCmd(g, 'move', { target: [nextX, nextY] }, latenciesMs)
            }
            const tx = r % 2 === 0 ? 5 : 4
            const ty = 4 + (r % 3)
            g.tile = [tx, ty]
            return sendCmd(g, 'move', { target: [tx, ty] }, latenciesMs)
          }),
        ])
        for (const rep of replies) {
          assert.equal(rep.ok, true, `Movement/chat command failed: ${JSON.stringify(rep)}`)
          totalCommands += 1
        }
      }
      const p95 = percentile(latenciesMs, 95)
      const totalAnomalies = bots.reduce((sum, b) => sum + b.brain.anomalies.length, 0)
      const anomalyOk = maxAnomalies === null || totalAnomalies <= maxAnomalies
      const latencyGateMs = netImpairmentBase?.enabled
        ? 50 +
          (netImpairmentBase.uplink.latencyMs +
            netImpairmentBase.downlink.latencyMs +
            netImpairmentBase.uplink.jitterMs +
            netImpairmentBase.downlink.jitterMs) *
            4 +
          (netImpairmentBase.uplink.blackoutDurationMs ?? 0) +
          (netImpairmentBase.downlink.blackoutDurationMs ?? 0)
        : 50
      return {
        ok: p95 <= latencyGateMs && anomalyOk,
        detail: `Executed ${totalCommands} concurrent ${autonomousMode ? 'autonomous BT/NavGrid ' : ''}movement/chat commands across ${rounds} rounds (p50=${percentile(latenciesMs, 50)}ms, p95=${p95}ms, gate=${latencyGateMs}ms, anomalies=${totalAnomalies})`,
      }
    })

    // Goal 2b: Concurrent mid-stride movement retargeting & interruption across host + co-op guests
    await recordStep('mid-stride-action-interruption', async () => {
      const firstMove = await sendCmd<{ ok: boolean; status?: string; message?: string }>(
        host,
        'move',
        { target: [5, 6] },
        latenciesMs,
      )
      assert.equal(firstMove.ok, true, `Host initial move failed: ${JSON.stringify(firstMove)}`)
      await new Promise(resolve => setTimeout(resolve, 40))
      const retargetReplies = await Promise.all([
        sendCmd<{ ok: boolean; status?: string; path?: [number, number][]; message?: string }>(
          host,
          'move',
          { target: [4, 6] },
          latenciesMs,
        ),
        ...guests.map((g, idx) => {
          const rx = idx % 2 === 0 ? 4 : 5
          const ry = 4 + ((idx + 1) % 3)
          g.tile = [rx, ry]
          return sendCmd<{ ok: boolean; message?: string }>(g, 'move', { target: [rx, ry] }, latenciesMs)
        }),
      ])
      for (const rep of retargetReplies) {
        assert.equal(rep.ok, true, `Mid-stride retarget failed: ${JSON.stringify(rep)}`)
      }
      // Return host to [4, 4] mid-stride as well and let movement settle so checkpoint/travel steps see stationary idle state
      await new Promise(resolve => setTimeout(resolve, 40))
      const returnHome = await sendCmd<{ ok: boolean; status?: string; message?: string }>(
        host,
        'move',
        { target: [4, 4] },
        latenciesMs,
      )
      assert.equal(returnHome.ok, true, `Host mid-stride return failed: ${JSON.stringify(returnHome)}`)
      host.tile = [4, 4]
      await new Promise(resolve => setTimeout(resolve, 2400))
      return {
        ok: true,
        detail: `Host + ${guests.length} co-op guest bots executed concurrent mid-stride movement retargets without BUSY rejection`,
      }
    })

    // Goal 3: Co-op major-branch dialogue voting across all party members
    await recordStep('coop-dialogue-voting', async () => {
      const npcId = 'npc:constable-owens'
      const openRes = await sendCmd(
        host,
        'coop-dialogue-open',
        {
          npcId,
          branchId: 'bridge-decision',
          prompt: 'How should the party cross the Shrouded Hills bridge?',
          options: ['negotiate', 'bribe', 'fight'],
        },
        latenciesMs,
      )
      assert.equal(openRes.ok, true, `coop-dialogue-open failed: ${JSON.stringify(openRes)}`)

      let resolved = false
      let winningChoice: string | null = null
      for (const bot of bots) {
        const choiceId = bot.isHost || bot.name === 'Coop-Bot-2' ? 'negotiate' : 'bribe'
        const voteRes = await sendCmd(bot, 'coop-dialogue-vote', { npcId, choiceId }, latenciesMs)
        assert.equal(voteRes.ok, true, `coop-dialogue-vote failed for ${bot.name}: ${JSON.stringify(voteRes)}`)
        if (voteRes.result?.resolved) {
          resolved = true
          winningChoice = String(voteRes.result.winningChoice ?? choiceId)
          break
        }
      }
      const closeRes = await sendCmd(host, 'coop-dialogue-close', { npcId }, latenciesMs)
      assert.equal(closeRes.ok, true)
      return {
        ok: resolved,
        detail: `Party voted on ${npcId}: resolved=${resolved}, winningChoice=${winningChoice ?? 'none'}`,
      }
    })

    // Goal 4: Shared quest completion & party XP distribution
    await recordStep('shared-quest-and-party-xp', async () => {
      const qStart = await sendCmd(
        host,
        'update-shared-quest',
        { questId: 'q:shrouded-bridge', title: 'Clear the Shrouded Hills Bridge', status: 'active' },
        latenciesMs,
      )
      assert.equal(qStart.ok, true)
      const qDone = await sendCmd(
        host,
        'update-shared-quest',
        { questId: 'q:shrouded-bridge', title: 'Clear the Shrouded Hills Bridge', status: 'completed', rewardXp: 600 },
        latenciesMs,
      )
      assert.equal(qDone.ok, true)
      const xpRes = await sendCmd(
        host,
        'grant-party-xp',
        { totalXp: 800, partySize: bots.length },
        latenciesMs,
      )
      assert.equal(xpRes.ok, true)
      return {
        ok: true,
        detail: `Completed shared quest "Clear the Shrouded Hills Bridge" and granted 800 party XP across ${bots.length} bots`,
      }
    })

    // Goal 5: Round-robin co-op loot distribution across all bots
    await recordStep('coop-loot-turn-rotation', async () => {
      const recipients: string[] = []
      const partyMembers = bots.map(b => b.name)
      const items = ['Balanced Sword', 'Fine Revolver', 'Arcane Ring', 'Healing Salve']
      for (let i = 0; i < bots.length; i++) {
        const res = await sendCmd(
          host,
          'distribute-coop-loot',
          { mode: 'round-robin', itemName: items[i % items.length], members: partyMembers },
          latenciesMs,
        )
        assert.equal(res.ok, true)
        const recipient = String(res.result?.assignedTo ?? res.result?.recipient ?? 'unknown')
        recipients.push(recipient)
      }
      const uniqueRecipients = new Set(recipients)
      return {
        ok: uniqueRecipients.size === bots.length,
        detail: `Round-robin loot assigned fairly across all ${uniqueRecipients.size} players: [${recipients.join(' -> ')}]`,
      }
    })

    // Goal 6: Independent cross-map travel + co-op checkpoint save
    await recordStep('independent-travel-and-save', async () => {
      const traveler = guests[0]!
      const outRes = await sendCmd(
        traveler,
        'travel',
        { targetId: CAMP_EXIT_ID, expectedRevision: server.revision },
        latenciesMs,
      )
      assert.equal(outRes.ok, true, `Guest travel out failed: ${JSON.stringify(outRes)}`)
      const backRes = await sendCmd(
        traveler,
        'travel',
        { targetId: RETURN_EXIT_ID, expectedRevision: server.revision },
        latenciesMs,
      )
      assert.equal(backRes.ok, true, `Guest travel return failed: ${JSON.stringify(backRes)}`)
      const saveRes = await sendCmd(host, 'save', { slot: 'coop-swarm-autosave' }, latenciesMs)
      assert.equal(saveRes.ok, true, `Co-op save failed: ${JSON.stringify(saveRes)}`)
      return {
        ok: true,
        detail: `${traveler.name} completed cross-map round-trip while party stayed active; saved checkpoint "coop-swarm-autosave"`,
      }
    })
  } finally {
    if (transportMode === 'udp' && bots.length > 0) {
      let totalSentPackets = 0
      let totalRecvPackets = 0
      let totalRetransmits = 0
      let totalRtt = 0
      let rttCount = 0
      let flatbuffersPackets = 0
      let jsonFallbackPackets = 0
      for (const b of bots) {
        const stats = (b.socket as UdpClientSocket).getStats?.()
        if (!stats) continue
        totalSentPackets += stats.sentPackets
        totalRecvPackets += stats.recvPackets
        totalRetransmits += stats.retransmits
        flatbuffersPackets += stats.flatbuffersPackets
        jsonFallbackPackets += stats.jsonFallbackPackets
        totalRtt += stats.rttMs
        rttCount++
      }
      udpStatsSummary = {
        totalSentPackets,
        totalRecvPackets,
        totalRetransmits,
        avgRttMs: rttCount > 0 ? Number((totalRtt / rttCount).toFixed(2)) : 0,
        flatbuffersPackets,
        jsonFallbackPackets,
      }
      if (netImpairmentBase?.enabled) {
        const allStats: NetworkImpairmentStats[] = bots
          .map(b => (b.socket as UdpClientSocket).getNetworkImpairmentStats?.())
          .filter((s): s is NetworkImpairmentStats => Boolean(s))
        if (allStats.length > 0) {
          const delayAvg =
            allStats.reduce((acc, s) => acc + s.avgDelayMs, 0) / allStats.length
          impairmentSummary = {
            preset: netImpairmentBase.preset ?? 'custom',
            sent: allStats.reduce((acc, s) => acc + s.sent, 0),
            sentDropped: allStats.reduce((acc, s) => acc + s.sentDropped, 0),
            sentReordered: allStats.reduce((acc, s) => acc + s.sentReordered, 0),
            sentDuplicated: allStats.reduce((acc, s) => acc + s.sentDuplicated, 0),
            received: allStats.reduce((acc, s) => acc + s.received, 0),
            receivedDropped: allStats.reduce((acc, s) => acc + s.receivedDropped, 0),
            receivedReordered: allStats.reduce((acc, s) => acc + s.receivedReordered, 0),
            receivedDuplicated: allStats.reduce((acc, s) => acc + s.receivedDuplicated, 0),
            avgDelayMs: Number(delayAvg.toFixed(2)),
          }
        }
      }
    }
    for (const b of bots) b.socket.disconnect()
    await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  }

  const cpuDelta = process.cpuUsage(cpuStart)
  const wallMs = Math.max(1, performance.now() - wallStartMs)
  const mem = process.memoryUsage()
  const passedSteps = steps.filter(s => s.ok).length
  const failedSteps = steps.length - passedSteps
  const report = {
    format: 'openarcanum-coop-bot-swarm',
    version: 1,
    startedAt,
    finishedAt: new Date().toISOString(),
    ok: failedSteps === 0,
    transport: transportMode,
    botCount,
    rounds,
    commandsMeasured: latenciesMs.length,
    commandsPerSec: Number(((latenciesMs.length / wallMs) * 1000).toFixed(1)),
    p50Ms: percentile(latenciesMs, 50),
    p95Ms: percentile(latenciesMs, 95),
    maxMs: percentile(latenciesMs, 100),
    passed50msGate: percentile(latenciesMs, 95) <= 50,
    performance: {
      wallMs: Math.round(wallMs),
      userCpuMs: Number((cpuDelta.user / 1000).toFixed(1)),
      systemCpuMs: Number((cpuDelta.system / 1000).toFixed(1)),
      heapUsedMiB: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
      rssMiB: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      ...(udpStatsSummary ? { udp: udpStatsSummary } : {}),
      ...(impairmentSummary ? { networkImpairment: impairmentSummary } : {}),
    },
    totalSteps: steps.length,
    passedSteps,
    failedSteps,
    reportPath,
    steps,
  }
  await fs.mkdir(path.dirname(reportPath), { recursive: true })
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify(report, null, 2))
  if (!report.ok) {
    process.exitCode = 1
  }
}

runCoopSwarm().catch(err => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err))
  process.exitCode = 1
})
