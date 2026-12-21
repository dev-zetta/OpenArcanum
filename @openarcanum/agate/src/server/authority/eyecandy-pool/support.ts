// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import Entity from '../../../shared/entity/Entity'
import Manager from '../../../shared/entity/Manager'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type {
  EyeCandyNamespace,
  EyeCandyPlaybackAction,
  EyeCandyPlaybackState,
  ScriptEyeCandyDefinition,
  ScriptEyeCandyState,
} from '../../../shared/render/ScriptEyeCandy'
import {
  assertOriginalScriptEyeCandyContent,
  type OriginalScriptEyeCandyContent,
} from '../OriginalScriptEyeCandyContent'
import {
  assertOriginalSpellEyeCandyContent,
  readOriginalSpellEyeCandyNativeFacts,
  readOriginalSpellEyeCandyArtMetadata,
  type OriginalSpellEyeCandyContent,
} from '../OriginalSpellEyeCandyContent'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyArtMetadata,
  type OriginalAnimEyeCandyContent,
} from '../OriginalAnimEyeCandyContent'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type { OriginalEyeCandyArtMetadata } from '../OriginalScriptEyeCandyContent'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import { activeAuthorityMap, authorityMapId, sameAuthorityWorld } from '../AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import Flags from '../../../shared/Flags'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityOriginalCurrentAid, {
  assertAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAid,
  readAuthorityOriginalCurrentAidPresentation,
  readAuthorityOriginalPcAidMap,
} from '../AuthorityOriginalCurrentAid'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import { originalCurrentAidRotation, originalCurrentAidCritterRace } from '../../../shared/entity/OriginalCurrentAid'
import {
  setOriginalEyeCandyArtRotation,
  setOriginalEyeCandyArtScale,
  setOriginalEyeCandyArtFrame,
  originalEyeCandyArtFrame,
  decodeOriginalEyeCandyArtId,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type AuthorityOriginalSourceRestorePhase,
} from '../AuthorityOriginalSourceRestore'
import {
  readOriginalOverlayPresentation,
  type OriginalOverlayPresentationState,
} from '../../../shared/render/OriginalOverlayPresentation'
import { readSourceEyeCandyScale, sourceEyeCandyDrawingPercent } from '../../../shared/render/ScriptEyeCandy'
import {
  readOriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordSnapshot,
  type OriginalOverlayCurrentWordLane,
  type OriginalOverlayPlayProvenance,
} from '../OriginalOverlayCurrentWordSnapshot'
import type AuthorityEyeCandyPool from '../AuthorityEyeCandyPool'

export { readOriginalOverlayCurrentWordSnapshot } from '../OriginalOverlayCurrentWordSnapshot'
export type {
  OriginalOverlayCurrentWordSnapshot,
  OriginalOverlayCurrentWordLane,
} from '../OriginalOverlayCurrentWordSnapshot'

export interface OriginalOverlayCurrentWordsOptions {
  readonly profile: 'selected-source-salve-current-words-v1'
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly currentAid: AuthorityOriginalCurrentAid
  readonly resources: AuthorityResources
  readonly scripts: AuthorityScripts
  readonly lights: AuthorityObjectLights
}
export interface OriginalOverlayCurrentWords {
  readonly fore: readonly number[]
  readonly back: readonly number[]
  readonly underlay: readonly number[]
  readonly animationMs: number
  readonly revision: number
}
export interface CurrentWords {
  fore: number[]
  back: number[]
  underlay: number[]
  foreOwners: (string | null)[]
  backOwners: (string | null)[]
}
export interface CurrentAllocation extends OriginalOverlayPlayProvenance {
  readonly actor: Actor
  readonly fore: number
  readonly back: number
  readonly interval: number
  readonly frameCount: number
  nextMs: number
  readonly nativeDamage?: Readonly<{ definitionId: number }>
}
export interface CurrentWorld {
  rows: Map<Actor, CurrentWords>
  allocations: CurrentAllocation[]
  animationMs: number
  fractionMs: number
  sequence: number
}
export interface CurrentDraft {
  readonly before: CurrentWorld
  readonly epoch: number
  readonly revision: number
  after: CurrentWorld
  corpseLifecycle?: Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>
  npcDestructionLifecycles?: readonly Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>[]
  readonly events: EyeCandyPlaybackAction[]
  readonly touched: Set<Actor>
  readonly destroyed: ReadonlyMap<Actor, boolean>
  phase: 'preparing' | 'sealed' | 'applied' | 'undone' | 'published' | 'discarded'
  receiptApplied: boolean
}
export interface CurrentFlags {
  readonly base: object
  readonly baseFlags: PropertyDescriptor | undefined
  readonly flags: Flags
  readonly storage: Set<string>
  readonly storageDescriptor: PropertyDescriptor | undefined
}
export const sourceLights = AuthorityObjectLights.prototype.assertSelectedSourceBindings
export const wordInvalidation = AuthorityObjectLights.prototype.stageOverlayWordInvalidation
export const sourcePath = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
export const EMPTY_WORD = 0xffffffff
export type NativeDamageRoutes = Pick<
  typeof import('../AuthorityOriginalSpellWorld'),
  | 'assertAuthorityOriginalDamageOverlayBinding'
  | 'assertAuthorityOriginalDamageOverlayActor'
  | 'readAuthorityOriginalDamageOverlayClaim'
  | 'readAuthorityOriginalDamageOverlayRestore'
  | 'publishAuthorityOriginalDamageOverlayRestore'
  | 'readAuthorityOriginalNativeDamageActorEnrollment'
>
export type NativeDamageRestoreRows = ReturnType<NativeDamageRoutes['readAuthorityOriginalDamageOverlayRestore']>
export let nativeDamageRoutes: NativeDamageRoutes | null = null
export function damageRoutes(): NativeDamageRoutes {
  if (!nativeDamageRoutes) {
    const m = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    nativeDamageRoutes = Object.freeze({
      assertAuthorityOriginalDamageOverlayBinding: m.assertAuthorityOriginalDamageOverlayBinding,
      assertAuthorityOriginalDamageOverlayActor: m.assertAuthorityOriginalDamageOverlayActor,
      readAuthorityOriginalDamageOverlayClaim: m.readAuthorityOriginalDamageOverlayClaim,
      readAuthorityOriginalDamageOverlayRestore: m.readAuthorityOriginalDamageOverlayRestore,
      publishAuthorityOriginalDamageOverlayRestore: m.publishAuthorityOriginalDamageOverlayRestore,
      readAuthorityOriginalNativeDamageActorEnrollment: m.readAuthorityOriginalNativeDamageActorEnrollment,
    })
  }
  return nativeDamageRoutes
}
export function descriptorEqual(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined
    ? b === undefined
    : b !== undefined &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
}
export function copyCurrentWorld(value: CurrentWorld): CurrentWorld {
  return {
    rows: new Map(
      [...value.rows].map(([actor, row]) => [
        actor,
        {
          fore: [...row.fore],
          back: [...row.back],
          underlay: [...row.underlay],
          foreOwners: [...row.foreOwners],
          backOwners: [...row.backOwners],
        },
      ]),
    ),
    allocations: value.allocations.map(row => ({ ...row })),
    animationMs: value.animationMs,
    fractionMs: value.fractionMs,
    sequence: value.sequence,
  }
}
export function occupiedWords(row: CurrentWords): readonly [boolean, boolean] {
  return [
    row.fore.some(word => word !== EMPTY_WORD) || row.back.some(word => word !== EMPTY_WORD),
    row.underlay.some(word => word !== EMPTY_WORD),
  ]
}

export interface AuthorityEyeCandyPoolWorldOptions {
  readonly map: AuthorityMap
  readonly actors: readonly { readonly id: string; readonly entity: AuthorityEntity }[]
  epoch(): number
  assertDraft(draft: ScriptTransactionDraft): void
}
export interface AuthorityEyeCandyPoolOptions extends AuthorityEyeCandyPoolWorldOptions {
  readonly script?: OriginalScriptEyeCandyContent
  readonly spell?: OriginalSpellEyeCandyContent
  /** Selected INITIAL source emptiness only; no current native word storage,
   * underlay mutation, source cleanup or persistence grant follows. */
  readonly originalEmptyOverlays?: OriginalObjectLightContent
  /** Private current source7/7/4 ledger; no checkpoint or kind8 playback grant. */
  readonly originalCurrentWords?: OriginalOverlayCurrentWordsOptions
}
export interface AuthorityEyeCandyPublicationContext {
  readonly epoch: number
  readonly revision: number
  readonly mapId: string
  readonly mapEpoch?: number
}
export type Content = OriginalScriptEyeCandyContent | OriginalSpellEyeCandyContent
export interface Actor {
  readonly id: string
  readonly entity: WeakRef<AuthorityEntity>
  readonly incarnation: string
  readonly initialOverlayOwner: OriginalObjectLightOwner | null
  validate(): AuthorityEntity
}
export interface Allocation {
  readonly actor: Actor
  readonly until: number
  readonly fore: number
  readonly back: number | null
}
export interface ActorSlots {
  readonly fore: (Allocation | null)[]
  readonly back: (Allocation | null)[]
}
export type Reservation = { readonly actor: Actor; readonly epoch: number; phase: 'prepared' | 'applied' } & (
  | { readonly namespace: EyeCandyNamespace; readonly definitionId: number }
  | { readonly namespace: 'overlay'; readonly kind: 6 | 7; readonly index: number }
)
export const owners = new WeakSet<object>()
export function fail(detail: string): never {
  throw Object.assign(new Error(`EyeCandy pool unavailable: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
export function clock(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
export function namespace(value: unknown): asserts value is EyeCandyNamespace {
  if (value !== 'script' && value !== 'spell') fail('explicit content namespace required')
}
// Separate closure factories: an object reader must not share the primitive
// fallback's captured value context, which would retain that same object.
export function weakObjectValue(reference: WeakRef<object>): () => unknown {
  return () => reference.deref()
}
export function primitiveValue(value: unknown): () => unknown {
  return () => value
}
export function weakValue(value: unknown): () => unknown {
  if (value && (typeof value === 'object' || typeof value === 'function')) return weakObjectValue(new WeakRef(value))
  return primitiveValue(value)
}
export function assertAuthorityEyeCandyPool(value: unknown): asserts value is AuthorityEyeCandyPool {
  if (!value || typeof value !== 'object' || !owners.has(value)) fail('genuine live world pool required')
}

/** One foreground[7]/background[7] owner across both content lists.
 *4CCF70 searches first-empty slots and never evicts an existing overlay.
 * The admitted paired layers share a single source deadline. Allocation and
 * the public sequence in the default transient profile occur only at committed publication; rollback grants no
 * slot. Initial empty storage, normalized clock and transient reset-on-epoch
 * remain explicit modern policies, independent of saved SCR/game time. The
 * optional source-empty admission authenticates INITIAL words only. Explicit
 * originalCurrentWords instead journals selected genuine source7/7/4 storage,
 * reversible flags/frame/clear and normalized clock through the common world
 * commit. It does not enable checkpoint restore or public underlay playback. */
