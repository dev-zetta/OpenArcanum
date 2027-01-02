// SPDX-License-Identifier: GPL-3.0-or-later
import { Session } from 'node:inspector/promises'
import { getHeapStatistics } from 'node:v8'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

type CampaignState = {
  scripts: { engine: { shared: { flags: Record<string, number> }; attachments: Record<string, { flags: number }> } }
  originalSocial: {
    reaction: unknown
    party?: {
      members: readonly { id: string; leaderId: string | null; state: string; waitDeadlineGameMs: number | null }[]
      leaders: readonly { id: string; followers: readonly string[] }[]
    }
    flags?: readonly { id: string; npcFlags: number }[]
  } | null
  equipment: { slots: readonly { slot: string; itemId: string | null }[] } | null
  character?: {
    attributes: { charisma: number }
    unspentPoints: number
    history: readonly { kind: string; statId?: string }[]
  } | null
}

export function readAlphaCampaignCheckpoint(state: CampaignState, actor: string, follower?: string) {
  const member = follower ? state.originalSocial?.party?.members.find(row => row.id === follower) : undefined
  const followers = follower ? state.originalSocial?.party?.leaders.find(row => row.id === '0')?.followers : undefined
  const flags = follower ? state.originalSocial?.flags?.find(row => row.id === follower)?.npcFlags : undefined
  return {
    completedDialogue: state.scripts.engine.shared.flags['arcanum:2132'] ?? 0,
    dialogueAttachment: state.scripts.engine.attachments[actor + '#9'],
    reaction: state.originalSocial?.reaction,
    equipment: state.equipment,
    ...(follower
      ? {
          party: {
            member,
            listed: followers?.includes(follower) ?? false,
            flags,
            charisma: state.character?.attributes.charisma,
            points: state.character?.unspentPoints,
            charismaPurchases: state.character?.history.filter(
              row => row.kind === 'attribute' && row.statId === 'charisma',
            ).length,
          },
        }
      : {}),
  }
}

type Tick = {
  ms: number
  map: string
  nativeMovement: boolean
  sameSector: number
  crossing: number
  travel: number
  melee: boolean
  nativeMotionDrafts: number
  versionedOffsetDrafts: number
  versionedWordDrafts: number
  versionedTileDrafts: number
  startIntervalMs?: number
  startDelayMs?: number
  missedStartSlots: number
  profileOffsetMs?: number
  profilePart?: string
}
type Position = { sectorX: number; sectorY: number }
type Tile = readonly [number, number]
type MeasuredAuthority = {
  mapId: string
  revision: number
  movement?: { native?: boolean } | null
  options: { tickMs: number }
  advanceSimulationAsync(now: number): Promise<void>
  applyPlayerStep(from: Position, to: Position): void
  nativePcArrival(movement: unknown, from: Tile, to: Tile): void
  completePendingUse(...args: unknown[]): unknown
  preparePcMotionWorldCommit(...args: unknown[]): unknown
  checkpoint(command: { type: string }): Promise<{ ok: boolean; code?: string }>
  checkpointFailure: readonly string[]
  paused: boolean
  resources: { snapshot(): { clockMs: number; actors: readonly { id: string }[] } }
  originalSocial: { snapshot(): CampaignState['originalSocial'] }
  scripts: { snapshot(): CampaignState['scripts'] }
  equipment: { checkpointState(): CampaignState['equipment'] }
  progression: { checkpointState(): CampaignState['character'] }
  sourceSpellWorld?: { animationSchedulerView(): { cells: readonly { lane: string; subject: string }[] } }
}
const ticks: Tick[] = []
const placements: number[] = []
const profileParts: string[] = []
const phase = process.env.ALPHA_BENCH_TRAVEL_RESTART
const profileFolder = phase === 'save' || phase === 'load' ? process.env.ALPHA_BENCH_WORK : undefined
let recording = false
let unmeasuredTick = false
let overlap = 0
let active: Tick | undefined
let profiler: Session | undefined
let profileStartMs: number | undefined
let tickIntervalMs: number | undefined
let stoppingProfile: Promise<void> | undefined
let previousTickAt: number | undefined

async function startProfilePart() {
  const beforeStart = performance.now()
  await profiler!.post('Profiler.start')
  profileStartMs = (beforeStart + performance.now()) / 2
}

function stopProfilePart() {
  if (stoppingProfile) return stoppingProfile
  stoppingProfile = (async () => {
    const { profile } = await profiler!.post('Profiler.stop')
    const filename = `${phase}-${profileParts.length}.cpuprofile`
    writeFileSync(path.join(profileFolder!, filename), JSON.stringify(profile), { flag: 'wx', mode: 0o600 })
    profileParts.push(filename)
    profileStartMs = undefined
    if (recording) await startProfilePart()
  })().finally(() => {
    stoppingProfile = undefined
  })
  return stoppingProfile
}

export function instrumentAlphaDesktopAuthority(
  server: { prototype: unknown },
  attackPending?: (authority: unknown) => boolean,
  seedWindup?: (authority: unknown) => boolean,
  checkpointActorId?: string,
  campaign?: boolean,
  lightOwner?: { prototype: unknown },
) {
  const prototype = server.prototype as MeasuredAuthority
  const sogg = process.env.ALPHA_BENCH_SOGG
  let windupSeeded = false,
    seededAttacks = 0
  let observeDialogue = false
  const checkpointResources: {
    action: string
    clockMs: number
    actor: { id: string }
    campaign?: ReturnType<typeof readAlphaCampaignCheckpoint>
  }[] = []
  const advance = prototype.advanceSimulationAsync
  prototype.advanceSimulationAsync = async function (now) {
    if (active || unmeasuredTick) {
      if (recording) overlap++
      return advance.call(this, now)
    }
    if (!recording) {
      unmeasuredTick = true
      try {
        await advance.call(this, now)
      } finally {
        unmeasuredTick = false
      }
      return
    }
    tickIntervalMs = this.options.tickMs
    const melee = attackPending?.(this) ?? false
    if (!melee) windupSeeded = false
    else if (!windupSeeded && seedWindup?.(this)) {
      windupSeeded = true
      seededAttacks++
    }
    const interval = previousTickAt === undefined ? undefined : now - previousTickAt
    previousTickAt = now
    const tick: Tick = (active = {
      ms: 0,
      map: this.mapId,
      nativeMovement: this.movement?.native === true,
      sameSector: 0,
      crossing: 0,
      travel: 0,
      melee,
      nativeMotionDrafts: 0,
      versionedOffsetDrafts: 0,
      versionedWordDrafts: 0,
      versionedTileDrafts: 0,
      missedStartSlots: interval === undefined ? 0 : Math.max(0, Math.floor(interval / tickIntervalMs) - 1),
      ...(interval === undefined
        ? {}
        : { startIntervalMs: interval, startDelayMs: Math.max(0, interval - tickIntervalMs) }),
    })
    const started = performance.now()
    if (profileStartMs !== undefined) {
      tick.profileOffsetMs = started - profileStartMs
      if (profileFolder) tick.profilePart = `${phase}-${profileParts.length}.cpuprofile`
    }
    try {
      await advance.call(this, now)
    } finally {
      tick.ms = performance.now() - started
      if (!tick.melee || seedWindup) {
        const pending = attackPending?.(this) ?? false
        tick.melee ||= pending
        if (!pending) windupSeeded = false
      }
      if (ticks.length < 10_000) ticks.push(tick)
      try {
        if (observeDialogue) {
          observeDialogue = false
          const scheduler = this.sourceSpellWorld?.animationSchedulerView()
          if (!scheduler) process.send?.({ type: 'alpha-bench-error', error: 'Sogg dialogue has no native scheduler' })
          else
            process.send?.({
              type: 'alpha-bench-dialogue-state',
              revision: this.revision,
              turning: scheduler.cells.some(
                cell => cell.lane === 'pc-turn' || (cell.lane === 'turn' && cell.subject === sogg),
              ),
            })
        }
        // Bound V8 profile size and serialize it in the authority. The desktop
        // IPC only carries filenames and tick windows for long replays.
        if (profileFolder && recording && profileStartMs !== undefined && performance.now() - profileStartMs >= 45_000)
          await stopProfilePart()
      } finally {
        active = undefined
      }
    }
  }

  const prepareMotion = prototype.preparePcMotionWorldCommit
  prototype.preparePcMotionWorldCommit = function (...args) {
    const result = Reflect.apply(prepareMotion, this, args)
    if (active) active.nativeMotionDrafts++
    return result
  }
  if (lightOwner) {
    const lights = lightOwner.prototype as {
      tryPrepareWalkOffsetFrame(...args: unknown[]): unknown
      tryPrepareWalkWordFrame(...args: unknown[]): unknown
      tryPrepareWalkTileFrame(...args: unknown[]): unknown
    }
    const prepareOffset = lights.tryPrepareWalkOffsetFrame
    lights.tryPrepareWalkOffsetFrame = function (...args) {
      const result = Reflect.apply(prepareOffset, this, args)
      if (result && active) active.versionedOffsetDrafts++
      return result
    }
    const prepareWord = lights.tryPrepareWalkWordFrame
    lights.tryPrepareWalkWordFrame = function (...args) {
      const result = Reflect.apply(prepareWord, this, args)
      if (result && active) active.versionedWordDrafts++
      return result
    }
    const prepareTile = lights.tryPrepareWalkTileFrame
    lights.tryPrepareWalkTileFrame = function (...args) {
      const result = Reflect.apply(prepareTile, this, args)
      if (result && active) active.versionedTileDrafts++
      return result
    }
  }

  const nativeArrival = prototype.nativePcArrival
  prototype.nativePcArrival = function (movement, from, to) {
    nativeArrival.call(this, movement, from, to)
    if (!active) return
    const sameSector =
      Math.floor(from[0] / 64) === Math.floor(to[0] / 64) && Math.floor(from[1] / 64) === Math.floor(to[1] / 64)
    if (sameSector) active.sameSector++
    else active.crossing++
  }

  const place = prototype.applyPlayerStep
  prototype.applyPlayerStep = function (from, to) {
    const start = performance.now()
    const result = place.call(this, from, to)
    if (active) {
      if (from.sectorX === to.sectorX && from.sectorY === to.sectorY) active.sameSector++
      else active.crossing++
      placements.push(performance.now() - start)
    }
    return result
  }

  const use = prototype.completePendingUse
  prototype.completePendingUse = function (...args) {
    const from = this.mapId
    const result = use.apply(this, args)
    if (active && this.mapId !== from) active.travel++
    return result
  }

  const checkpoint = prototype.checkpoint
  prototype.checkpoint = async function (command) {
    const result = await checkpoint.call(this, command)
    if (!result.ok) console.error('Desktop checkpoint rejected', command.type, result.code, this.checkpointFailure)
    if (result.ok && checkpointActorId && this.paused) {
      const { clockMs, actors } = this.resources.snapshot()
      const actor = actors.find(row => row.id === checkpointActorId)
      if (actor)
        checkpointResources.push({
          action: command.type,
          clockMs,
          actor,
          ...(campaign
            ? {
                campaign: readAlphaCampaignCheckpoint(
                  {
                    scripts: this.scripts.snapshot(),
                    originalSocial: this.originalSocial.snapshot(),
                    equipment: this.equipment.checkpointState(),
                    ...(sogg ? { character: this.progression.checkpointState() } : {}),
                  },
                  checkpointActorId,
                  sogg,
                ),
              }
            : {}),
        })
    }
    return result
  }

  process.on('message', (message: unknown) => {
    if (!message || typeof message !== 'object' || !('type' in message)) return
    void (async () => {
      if (message.type === 'alpha-bench-start') {
        previousTickAt = undefined
        if ('profile' in message && message.profile === true) {
          profiler = new Session()
          profiler.connect()
          await profiler.post('Profiler.enable')
          await profiler.post('Profiler.setSamplingInterval', { interval: 1000 })
          await startProfilePart()
        }
        recording = true
        process.send?.({ type: 'alpha-bench-started' })
      } else if (message.type === 'alpha-bench-dialogue' && recording && sogg) {
        // Inspect only at the end of the next measured authority tick.
        observeDialogue = true
      } else if (message.type === 'alpha-bench-stop') {
        recording = false
        let profile
        if (profiler && profileFolder) {
          await stoppingProfile
          if (profileStartMs !== undefined) await stopProfilePart()
        } else if (profiler) profile = (await profiler.post('Profiler.stop')).profile
        profiler?.disconnect()
        const limits = readFileSync('/proc/self/limits', 'utf8')
        const data = /^Max data size\s+(\d+)\s+(\d+)\s+bytes/m.exec(limits)
        process.send?.({
          type: 'alpha-bench-samples',
          ticks,
          placements,
          overlap,
          seededAttacks,
          profile,
          profileParts,
          checkpointResources,
          runtime: {
            node: process.version,
            tickIntervalMs,
            dataSoftBytes: Number(data?.[1]),
            dataHardBytes: Number(data?.[2]),
            argv: process.execArgv,
            heapLimitBytes: getHeapStatistics().heap_size_limit,
          },
        })
      }
    })().catch(error => process.send?.({ type: 'alpha-bench-error', error: String(error) }))
  })
}
