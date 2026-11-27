// SPDX-License-Identifier: GPL-3.0-or-later
import {Session} from 'node:inspector/promises'
import {getHeapStatistics} from 'node:v8'
import {readFileSync} from 'node:fs'

type CampaignState = {
  scripts: {engine: {shared: {flags: Record<string, number>}; attachments: Record<string, {flags: number}>}}
  originalSocial: {reaction: unknown} | null
  equipment: {slots: readonly {slot: string; itemId: string | null}[]} | null
}

export function readAlphaCampaignCheckpoint(state: CampaignState, actor: string) {
  return {
    completedDialogue: state.scripts.engine.shared.flags['arcanum:2132'] ?? 0,
    dialogueAttachment: state.scripts.engine.attachments[actor + '#9'],
    reaction: state.originalSocial?.reaction,
    equipment: state.equipment,
  }
}

type Tick = {ms: number; sameSector: number; crossing: number; travel: number; melee: boolean; profileOffsetMs?: number}
type Position = {sectorX: number; sectorY: number}
type MeasuredAuthority = {
  mapId: string
  options: {tickMs: number}
  advanceSimulationAsync(now: number): Promise<void>
  applyPlayerStep(from: Position, to: Position): void
  completePendingUse(...args: unknown[]): unknown
  checkpoint(command: {type: string}): Promise<{ok: boolean; code?: string}>
  checkpointFailure: readonly string[]
  paused: boolean
  resources: {snapshot(): {clockMs: number; actors: readonly {id: string}[]}}
  originalSocial: {snapshot(): CampaignState['originalSocial']}
  scripts: {snapshot(): CampaignState['scripts']}
  equipment: {checkpointState(): CampaignState['equipment']}
}
const ticks: Tick[] = []
const placements: number[] = []
let recording = false
let overlap = 0
let active: Tick | undefined
let profiler: Session | undefined
let profileStartMs: number | undefined
let tickIntervalMs: number | undefined

export function instrumentAlphaDesktopAuthority(server: {prototype: unknown}, attackPending?: (authority: unknown) => boolean,
  seedWindup?: (authority: unknown) => boolean, checkpointActorId?: string, campaign?: boolean) {
  const prototype = server.prototype as MeasuredAuthority
  let windupSeeded = false, seededAttacks = 0
  const checkpointResources: {action: string; clockMs: number; actor: {id: string}; campaign?: ReturnType<typeof readAlphaCampaignCheckpoint>}[] = []
  const advance = prototype.advanceSimulationAsync
  prototype.advanceSimulationAsync = async function(now) {
    if (!recording || active) {
      if (recording) overlap++
      return advance.call(this, now)
    }
    tickIntervalMs = this.options.tickMs
    const melee = attackPending?.(this) ?? false
    if (!melee) windupSeeded = false
    else if (!windupSeeded && seedWindup?.(this)) {windupSeeded = true; seededAttacks++}
    const tick: Tick = active = {ms: 0, sameSector: 0, crossing: 0, travel: 0, melee}
    const started = performance.now()
    if (profileStartMs !== undefined) tick.profileOffsetMs = started - profileStartMs
    try { await advance.call(this, now) }
    finally {
      tick.ms = performance.now() - started
      if (!tick.melee || seedWindup) {
        const pending = attackPending?.(this) ?? false
        tick.melee ||= pending
        if (!pending) windupSeeded = false
      }
      if (ticks.length < 10_000) ticks.push(tick)
      active = undefined
    }
  }

  const place = prototype.applyPlayerStep
  prototype.applyPlayerStep = function(from, to) {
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
  prototype.completePendingUse = function(...args) {
    const from = this.mapId
    const result = use.apply(this, args)
    if (active && this.mapId !== from) active.travel++
    return result
  }

  const checkpoint = prototype.checkpoint
  prototype.checkpoint = async function(command) {
    const result = await checkpoint.call(this, command)
    if (!result.ok) console.error('Desktop checkpoint rejected', command.type, result.code, this.checkpointFailure)
    if (result.ok && checkpointActorId && this.paused) {
      const {clockMs, actors} = this.resources.snapshot()
      const actor = actors.find(row => row.id === checkpointActorId)
      if (actor) checkpointResources.push({action: command.type, clockMs, actor, ...(campaign ? {
        campaign: readAlphaCampaignCheckpoint({scripts: this.scripts.snapshot(), originalSocial: this.originalSocial.snapshot(),
          equipment: this.equipment.checkpointState()}, checkpointActorId),
      } : {})})
    }
    return result
  }

  process.on('message', (message: unknown) => {
    if (!message || typeof message !== 'object' || !('type' in message)) return
    void (async () => {
      if (message.type === 'alpha-bench-start') {
        if ('profile' in message && message.profile === true) {
          profiler = new Session()
          profiler.connect()
          await profiler.post('Profiler.enable')
          await profiler.post('Profiler.setSamplingInterval', {interval: 1000})
          const beforeStart = performance.now()
          await profiler.post('Profiler.start')
          profileStartMs = (beforeStart + performance.now()) / 2
        }
        recording = true
        process.send?.({type: 'alpha-bench-started'})
      } else if (message.type === 'alpha-bench-stop') {
        recording = false
        const profile = profiler ? (await profiler.post('Profiler.stop')).profile : undefined
        profiler?.disconnect()
        const limits = readFileSync('/proc/self/limits', 'utf8')
        const data = /^Max data size\s+(\d+)\s+(\d+)\s+bytes/m.exec(limits)
        process.send?.({type: 'alpha-bench-samples', ticks, placements, overlap, seededAttacks, profile, checkpointResources, runtime: {
          node: process.version, tickIntervalMs, dataSoftBytes: Number(data?.[1]), dataHardBytes: Number(data?.[2]),
          argv: process.execArgv, heapLimitBytes: getHeapStatistics().heap_size_limit,
        }})
      }
    })().catch(error => process.send?.({type: 'alpha-bench-error', error: String(error)}))
  })
}
