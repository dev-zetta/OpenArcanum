// SPDX-License-Identifier: GPL-3.0-or-later
import type { SparseOverrideDomain } from '../modules/DatabaseOverrideMerger'
import type { ModOverlaySpec } from '../modules/ModuleManifest'

export type StudioSimMode = 'paused' | 'step' | 'playtest'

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

export interface StudioStatusSnapshot {
  readonly studioMode: boolean
  readonly simMode: StudioSimMode
  readonly paused: boolean
  readonly mapId: string
  readonly hasBaseline: boolean
  readonly baselineSavedAt: string | null
  readonly authoredEntityCount: number
  readonly revision: number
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
}
