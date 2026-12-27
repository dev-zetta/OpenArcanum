// SPDX-License-Identifier: GPL-3.0-or-later
import type { NpcAiDecisionExplanation, PathLosProbeResult } from './AiPacketCatalog'
import type { SparseOverrideDomain } from '../modules/DatabaseOverrideMerger'
import type { ModOverlaySpec } from '../modules/ModuleManifest'

export type StudioSimMode = 'paused' | 'step' | 'live-docked' | 'playtest'

export interface StudioEntityTransform {
  readonly entityId: string
  readonly tile: readonly [number, number]
  readonly offset?: readonly [number, number]
  readonly rotation?: number
}

export interface StudioSectorTilePatch {
  readonly lx: number
  readonly ly: number
  readonly tile: Record<string, unknown>
}

export interface StudioSectorRoofPatch {
  readonly rx: number
  readonly ry: number
  readonly roof: Record<string, unknown> | null
}

export interface StudioScriptDiagnostic {
  readonly severity: 'error' | 'warn' | 'info'
  readonly message: string
  readonly line?: number
  readonly column?: number
}

export interface StudioWorldClockState {
  readonly day: number
  readonly hour: number
  readonly minute: number
  readonly timeScale: number
  readonly clockLabel: string
  readonly phase: 'dawn' | 'day' | 'dusk' | 'night'
  readonly shopsOpen: boolean
  readonly lightFactor: number
  readonly outdoorAmbientRgb: readonly [number, number, number]
  readonly indoorAmbientRgb: readonly [number, number, number]
}

export type StudioTimelineEventKind = 'combat' | 'spotted' | 'flee' | 'door' | 'spell' | 'script' | 'quest' | 'schedule'

export interface StudioTimelineEventPin {
  readonly seq: number
  readonly frameIndex: number
  readonly elapsedSec: number
  readonly clockLabel: string
  readonly kind: StudioTimelineEventKind
  readonly actorId?: string
  readonly label: string
  readonly tile?: readonly [number, number]
}

export interface StudioTimelineKeyframeMeta {
  readonly index: number
  readonly elapsedSec: number
  readonly clockLabel: string
  readonly revision: number
  readonly byteSize: number
}

export interface StudioTimelineSummary {
  readonly keyframeCount: number
  readonly maxKeyframes: number
  readonly currentFrameIndex: number
  readonly totalBytes: number
  readonly maxBytes: number
  readonly durationSec: number
  readonly keyframes: readonly StudioTimelineKeyframeMeta[]
  readonly events: readonly StudioTimelineEventPin[]
}

export interface StudioLiveActorTelemetry {
  readonly entityId: string
  readonly label: string
  readonly subType: string
  readonly prototypeId: number
  readonly tile: readonly [number, number]
  readonly rotation: number
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
  readonly perception: number
  readonly reaction: number
  readonly alignment: number
  readonly aiPacketId: number
  readonly aiIntent: string
  readonly schedulePhase: 'day-work' | 'night-rest' | 'patrol' | 'combat'
  readonly targetId: string | null
  readonly hostile: boolean
  readonly standpointDay?: readonly [number, number]
  readonly standpointNight?: readonly [number, number]
  readonly waypointCount: number
}

export type StudioAuthorityRequest =
  | { readonly type: 'studio:get-status' }
  | { readonly type: 'studio:set-sim-mode'; readonly mode: StudioSimMode }
  | { readonly type: 'studio:snapshot-baseline' }
  | { readonly type: 'studio:reset-baseline' }
  | {
      readonly type: 'studio:switch-map'
      readonly mapId: string
      readonly location?: readonly [number, number]
    }
  | {
      readonly type: 'studio:set-mod-overlays'
      readonly overlays: readonly ModOverlaySpec[]
    }
  | {
      readonly type: 'studio:poll-live-telemetry'
      readonly selectedEntityId?: string
      readonly centerTile?: readonly [number, number]
      readonly radiusTiles?: number
      readonly sinceEventSeq?: number
    }
  | {
      readonly type: 'studio:set-world-clock'
      readonly hour: number
      readonly minute?: number
      readonly day?: number
      readonly timeScale?: number
    }
  | { readonly type: 'studio:get-timeline' }
  | { readonly type: 'studio:scrub-timeline'; readonly frameIndex: number }
  | {
      readonly type: 'editor:inspect-entity'
      readonly entityId: string
    }
  | {
      readonly type: 'editor:spawn-entity'
      readonly entityId?: string
      readonly subType: string
      readonly prototypeId: number
      readonly tile: readonly [number, number]
      readonly offset?: readonly [number, number]
      readonly rotation?: number
      readonly doc?: Record<string, unknown>
    }
  | {
      readonly type: 'editor:transform-entities'
      readonly moves: readonly StudioEntityTransform[]
    }
  | {
      readonly type: 'editor:update-entity-components'
      readonly entityId: string
      readonly patch: Record<string, unknown>
    }
  | {
      readonly type: 'editor:delete-entities'
      readonly entityIds: readonly string[]
    }
  | {
      readonly type: 'editor:patch-sector'
      readonly mapId: string
      readonly sectorX: number
      readonly sectorY: number
      readonly tiles?: readonly StudioSectorTilePatch[]
      readonly roofs?: readonly StudioSectorRoofPatch[]
      readonly lights?: readonly Record<string, unknown>[]
    }
  | {
      readonly type: 'editor:update-navigation'
      readonly mapId: string
      readonly jumpPoints?: readonly Record<string, unknown>[]
      readonly tileScripts?: readonly Record<string, unknown>[]
      readonly waypoints?: Readonly<{
        readonly entityId: string
        readonly points: ReadonlyArray<readonly [number, number]>
      }>
    }
  | {
      readonly type: 'editor:apply-db-override'
      readonly domain: SparseOverrideDomain
      readonly recordKey: string
      readonly patch: Record<string, unknown> | null
    }
  | {
      readonly type: 'editor:tune-ai-packet'
      readonly packetId: number
      readonly patch: Record<string, unknown> | null
    }
  | {
      readonly type: 'editor:ai-sandbox'
      readonly action: 'spawn-dummy' | 'provoke' | 'calm'
      readonly entityId?: string
      readonly tile?: readonly [number, number]
    }
  | {
      readonly type: 'editor:probe-path-los'
      readonly from: readonly [number, number]
      readonly to: readonly [number, number]
      readonly canOpenDoors?: boolean
    }
  | {
      readonly type: 'editor:reload-script'
      readonly scriptId: string
      readonly tsSource: string
      readonly dryRun?: boolean
    }
  | {
      readonly type: 'editor:reload-dialogue'
      readonly dialogueId: string
      readonly doc: Record<string, unknown>
    }
  | {
      readonly type: 'editor:update-map-settings'
      readonly mapId: string
      readonly settings: Record<string, unknown>
    }
  | {
      readonly type: 'editor:reload-moddable-rules'
      readonly sparseOverrides?: Readonly<Record<string, Readonly<Record<string, Record<string, unknown>>>>>
    }
  | {
      readonly type: 'editor:set-quest-state'
      readonly questId: number
      readonly state: number
      readonly heroLevel?: number
      readonly forceRedeem?: boolean
    }
  | {
      readonly type: 'editor:spawn-encounter-preview'
      readonly encounterId: string
      readonly tile?: readonly [number, number]
      readonly provoke?: boolean
    }

export interface StudioQuestStateTransitionReport {
  readonly questId: number
  readonly prevState: number
  readonly state: number
  readonly status: 'unknown' | 'mentioned' | 'accepted' | 'achieved' | 'completed' | 'botched'
  readonly title: string
  readonly xpAwarded: number
  readonly alignmentDelta: number
  readonly followerWarnings: readonly string[]
  readonly newspaperHeadline: { readonly title: string; readonly body: string; readonly reputation?: string } | null
}

export interface StudioStatusSnapshot {
  readonly studioMode: boolean
  readonly simMode: StudioSimMode
  readonly paused: boolean
  readonly mapId: string
  readonly hasBaseline: boolean
  readonly baselineSavedAt: string | null
  readonly authoredEntityCount: number
  readonly revision: number
  readonly worldClock?: StudioWorldClockState
  readonly dvrKeyframeCount?: number
}

export interface StudioAuthorityReply {
  readonly ok: boolean
  readonly error?: string
  readonly code?: string
  readonly status?: StudioStatusSnapshot
  readonly entity?: {
    readonly entityId: string
    readonly subType: string
    readonly prototypeId: number
    readonly mapId: string
    readonly tile: readonly [number, number]
    readonly offset: readonly [number, number]
    readonly rotation: number
    readonly doc: Record<string, unknown>
  }
  readonly scriptDiagnostics?: readonly StudioScriptDiagnostic[]
  readonly entryPoints?: readonly number[]
  readonly resetDurationMs?: number
  readonly worldClock?: StudioWorldClockState
  readonly timeline?: StudioTimelineSummary
  readonly liveActors?: readonly StudioLiveActorTelemetry[]
  readonly selectedAiExplanation?: NpcAiDecisionExplanation | null
  readonly probeReport?: PathLosProbeResult
  readonly questStateReport?: StudioQuestStateTransitionReport
  readonly spawnedEncounterEntityIds?: readonly string[]
  readonly rulesVersionEpoch?: number
}
