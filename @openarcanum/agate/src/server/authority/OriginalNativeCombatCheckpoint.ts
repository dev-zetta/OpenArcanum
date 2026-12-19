// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { readOriginalBloodGoalState, type OriginalBloodGoalState } from './OriginalBloodGoalRun'
import { readOriginalPcDeathCheckpoint, type OriginalPcDeathCheckpoint } from './OriginalPcDeathCheckpoint'
import { readOriginalNpcDeathCheckpoint, type OriginalNpcDeathCheckpoint } from './OriginalNpcDeathCheckpoint'
import type { OriginalDeathGoalState } from './OriginalDeathGoalRun'
import {
  readOriginalBloodBodiesCheckpoint,
  readOriginalBloodDecays,
  type OriginalBloodBodiesCheckpoint,
  type OriginalBloodDecayCheckpoint,
} from './OriginalBloodCheckpoint'
import OriginalAnimationScheduler, {
  prepareOriginalAnimationSchedulerCheckpointRestore,
  disposeOriginalAnimationScheduler,
  type OriginalAnimationSavedCell,
  type OriginalAnimationSchedulerCheckpoint,
} from './OriginalAnimationScheduler'
import {
  readOriginalAttackGoalState,
  type OriginalAttackGoalState,
  type OriginalAttackHandle,
} from './OriginalAttackGoalRun'
import { readOriginalStunGoalState, type OriginalStunGoalState } from './OriginalStunGoalRun'
import { readOriginalFidgetGoalState, type OriginalFidgetGoalState } from './OriginalFidgetGoalRun'
import { readOriginalProjectileGoalState, type OriginalProjectileGoalState } from './OriginalProjectileGoalRun'
import { readOriginalDamageAnimationGoal, type OriginalDamageAnimationGoalState } from './OriginalDamageAnimationGoal'
import type { OriginalInitializedActorGoalData } from './OriginalActorGoalData'
import type { OriginalNotificationWrites } from './OriginalNotificationReferences'
import type { OriginalSourceCombatState } from './OriginalSourceActorWords'
import type { AuthorityOriginalAttackNativeActorState } from './AuthorityOriginalAttackNative'
import type { ProjectileBirthDeclaration } from './AuthorityProjectileBirths'
import type { OriginalPcMotionNativeCheckpoint } from './AuthorityOriginalPcMotion'
import { isOriginalPcActionStack } from './OriginalPcActionStack'
import { readOriginalNpcImpactMemory, type OriginalNpcImpactMemory } from './OriginalNpcImpactMemory'
import { readOriginalNpcReactionState, type OriginalNpcReactionState } from './OriginalNpcReactionState'
import { readOriginalNpcExperienceState, type OriginalNpcExperienceState } from './OriginalNpcExperience'
import { readOriginalNpcAttackLifecycle } from './OriginalNpcAttackLifecycle'

/** DATA only. None of these saved identities grants an allocation, a Source
 * reference, a scheduler key, or permission to execute a native callback. */
export interface OriginalAttackPayloadCheckpoint {
  readonly revision: number
  readonly activeGoals: number
  readonly goal: null | Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalAttackGoalState
    targetId: string | null
    operands: readonly OriginalNativeCombatReference[]
    pendingInitial: boolean
    goalFlags: 0
  }>
}
export interface OriginalNativeCombatReference {
  readonly id: string
  readonly handle: OriginalAttackHandle
}
export interface OriginalProjectileBodyCheckpoint {
  readonly declaration: ProjectileBirthDeclaration
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly baseFlags: readonly string[]
  readonly currentAid: number
  readonly flagsCombat: number
  readonly flagsCombatDamage: number
  readonly hitLoc: number
  readonly parentWeaponId: string | null
}
export interface OriginalProjectileBodiesCheckpoint {
  readonly contentIdentity: string
  readonly nextSequence: number
  readonly identityFloor: number
  readonly bodies: readonly OriginalProjectileBodyCheckpoint[]
}
export interface OriginalBloodGoalCheckpoint {
  readonly cell: OriginalAnimationSavedCell | null
  readonly state: OriginalBloodGoalState
  readonly initialState: OriginalBloodGoalState
  readonly initialData: OriginalInitializedActorGoalData
  readonly notifications: readonly OriginalNotificationWrites[]
  readonly decays: readonly OriginalBloodDecayCheckpoint[]
}
export interface OriginalNativeCombatCheckpoint {
  readonly version: 25
  readonly profile: 'original-native-combat-checkpoint-v25'
  readonly sourceActorId: string
  readonly playerId: string
  readonly pcFateFlags: number
  readonly actorWords: AuthorityOriginalAttackNativeActorState
  readonly combat: OriginalSourceCombatState
  readonly pcAid: Readonly<{
    currentAid: number
    revision: number
    prone: boolean
    fidget: OriginalAnimationSavedCell | null
    stun: OriginalAnimationSavedCell | null
    strike: OriginalAnimationSavedCell | null
    knockdown: OriginalAnimationSavedCell | null
  }>
  readonly pcMotion: OriginalPcMotionNativeCheckpoint
  readonly pcDeath: OriginalPcDeathCheckpoint | null
  readonly npcKnockdown: Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalAttackGoalState
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    initialDueNative: number
  }> | null
  readonly npcDeath: OriginalNpcDeathCheckpoint | null
  readonly damageCatalogIdentity: string | null
  readonly projectileDelayMs: number | null
  readonly scheduler: OriginalAnimationSchedulerCheckpoint
  readonly references: readonly OriginalNativeCombatReference[]
  readonly npcImpactMemory: OriginalNpcImpactMemory
  readonly npcReactions: OriginalNpcReactionState
  readonly npcExperience: OriginalNpcExperienceState
  readonly attack: OriginalAttackPayloadCheckpoint
  /** Retained PC action DATA. Actual owners and keys join only during restore. */
  readonly pcAttacks: readonly Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalAttackGoalState
    targetId: string | null
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    operands: readonly OriginalNativeCombatReference[]
  }>[]
  readonly npcAttacks: readonly Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalAttackGoalState
    targetId: string
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    initialDueNative: number
  }>[]
  readonly portals: readonly Readonly<{
    id: string
    originalAid: number
    currentAid: number
    setFlags: number
    clearFlags: number
    renderClearMask: number
    revision: number
    cells: readonly Readonly<{
      cell: OriginalAnimationSavedCell
      state: OriginalAttackGoalState
      initialData: OriginalInitializedActorGoalData
      notifications: readonly OriginalNotificationWrites[]
      activeGoals: number
    }>[]
  }>[]
  readonly stuns: readonly Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalStunGoalState
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    initialDueNative: number
  }>[]
  readonly fidgets: readonly Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalFidgetGoalState
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    initialDueNative: number
  }>[]
  readonly projectiles: readonly Readonly<{
    cell: OriginalAnimationSavedCell | null
    state: OriginalProjectileGoalState
    initialState: OriginalProjectileGoalState
    initialData: OriginalInitializedActorGoalData
    notifications: readonly OriginalNotificationWrites[]
    initialDueNative: number
  }>[]
  readonly damage: readonly Readonly<{
    cell: OriginalAnimationSavedCell
    state: OriginalDamageAnimationGoalState
    effectId: string
    notifications: readonly OriginalNotificationWrites[]
  }>[]
  readonly blood: readonly OriginalBloodGoalCheckpoint[]
  readonly bloodBodies: OriginalBloodBodiesCheckpoint | null
  readonly projectileBodies: OriginalProjectileBodiesCheckpoint
}

const own = Object.getOwnPropertyDescriptor,
  keys = Reflect.ownKeys,
  proto = Object.getPrototypeOf,
  freeze = Object.freeze,
  isProxy = types.isProxy,
  has = Object.hasOwn
function fail(detail: string): never {
  throw Object.assign(new Error('Original native combat checkpoint: ' + detail), {
    code: 'INVALID_ORIGINAL_NATIVE_COMBAT_CHECKPOINT',
  })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function integer(v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  check(typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max, 'bounded integer required')
  return v
}
const u32 = (v: unknown) => integer(v, 0, 0xffffffff),
  i32 = (v: unknown) => integer(v, -0x80000000, 0x7fffffff)
function text(v: unknown): asserts v is string {
  check(typeof v === 'string' && v.length > 0 && v.length <= 4096, 'bounded nonempty identity required')
}
function nullableText(v: unknown): void {
  if (v !== null) text(v)
}
/** Never JSON.stringify an untrusted image: toJSON/getters/proxies are code.
 * Bounds include the216 physical path banks and4096 live scheduler events. */
function clone(input: unknown, budget = { nodes: 2000000, chars: 4 * 1024 * 1024 }, depth = 0): any {
  check(--budget.nodes >= 0 && depth <= 24, 'checkpoint exceeds DATA bounds')
  if (input === null || typeof input === 'boolean') return input
  if (typeof input === 'number') {
    check(Number.isFinite(input), 'finite number required')
    return input
  }
  if (typeof input === 'string') {
    budget.chars -= input.length
    check(input.length <= 4096 && budget.chars >= 0, 'checkpoint exceeds string bounds')
    return input
  }
  check(input && typeof input === 'object' && !isProxy(input), 'own DATA required')
  if (Array.isArray(input)) {
    check(proto(input) === Array.prototype && input.length <= 50000, 'bounded ordinary array required')
    const k = keys(input)
    check(k.length === input.length + 1, 'dense array without extra fields required')
    const out: any[] = []
    for (let i = 0; i < input.length; i++) {
      const d = own(input, String(i))
      check(d && has(d, 'value') && d.enumerable, 'array own DATA required')
      out[i] = clone(d.value, budget, depth + 1)
    }
    return freeze(out)
  }
  check(proto(input) === Object.prototype || proto(input) === null, 'ordinary DATA record required')
  const out = Object.create(null)
  for (const k of keys(input)) {
    check(typeof k === 'string' && k.length <= 128, 'bounded string field required')
    const d = own(input, k)
    check(d && has(d, 'value') && d.enumerable, 'enumerable own DATA required')
    out[k] = clone(d.value, budget, depth + 1)
  }
  return freeze(out)
}
function fields(v: any, required: readonly string[], optional: readonly string[] = []): void {
  check(v && typeof v === 'object' && !Array.isArray(v), 'record required')
  for (const k of required) check(has(v, k), 'missing field ' + k)
  for (const k of keys(v))
    check(typeof k === 'string' && (required.includes(k) || optional.includes(k)), 'unknown field ' + String(k))
}
function array(v: any, max: number): asserts v is any[] {
  check(Array.isArray(v) && v.length <= max, 'bounded array required')
}
function handle(v: any, nonnull = false): void {
  fields(v, ['low', 'high'])
  u32(v.low)
  u32(v.high)
  check(!nonnull || v.low !== 0 || v.high !== 0, 'nonnull object handle required')
}
function pair(v: any, signed = false): void {
  array(v, 2)
  check(v.length === 2, 'coordinate pair required')
  for (const n of v) signed ? i32(n) : u32(n)
}
const handleKey = (v: OriginalAttackHandle) => v.low + ':' + v.high
const sameHandle = (a: OriginalAttackHandle, b: OriginalAttackHandle) => a.low === b.low && a.high === b.high
const sameCell = (a: OriginalAnimationSavedCell, b: OriginalAnimationSavedCell) =>
  a.slot === b.slot &&
  a.generation === b.generation &&
  a.allocationSerial === b.allocationSerial &&
  a.lane === b.lane &&
  a.subject === b.subject
const dataKeys = [
  0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42,
]
function goalData(v: any, goal: 0 | 2 | 4 | 7 | 18 | 36 | 40 | 53 | 57 | 62 | 63): void {
  fields(v, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
  handle(v.self, true)
  check(v.nativeByteLength === 376 && v.goalType === goal, 'initialized goal DATA required')
  fields(v.knownWords, dataKeys.map(String))
  for (const k of dataKeys) u32(v.knownWords[k])
  check(
    v.knownWords[0] === goal && v.knownWords[2] === v.self.low && v.knownWords[3] === v.self.high,
    'goal/self DATA words differ',
  )
}
function process(v: any, attack = false): void {
  if (v === null) return
  fields(v, [
    'phase',
    'origin',
    'callbacks',
    attack ? 'animationMs' : 'animationNative',
    attack ? 'eventMs' : 'eventNative',
    'scheduleBase',
    'control',
    'delay',
    'yielding',
    'reverseChecked',
    ...(attack ? ['cleanupIndex'] : []),
  ])
}
function goal(v: any, kind: 'attack' | 'fidget' | 'stun' | 'projectile' | 'blood' | 'damage', pc = false): void {
  fields(v, [
    'profile',
    'actorId',
    'active',
    'flags',
    'currentState',
    'frameIntervalMs',
    'dueNative',
    'process',
    kind === 'attack' ? 'frames' : 'data',
    ...(kind === 'projectile' || kind === 'blood' || kind === 'damage' ? ['rootPresent'] : []),
    ...(kind === 'stun' ? ['cycles'] : []),
  ])
  process(v.process, kind === 'attack')
  if (kind === 'attack') {
    array(v.frames, 8)
    // PC action ownership is checked below. The numeric kernel alone still
    // does not enroll an NPC item-use or Vault payload in this Source profile.
    for (const f of v.frames) check(pc || f.goal !== 40, 'item-use40 requires its defining Source checkpoint owner')
    for (const f of v.frames) check(pc || f.goal !== 14, 'vault14 requires its defining Source motion/checkpoint owner')
    for (const f of v.frames) {
      fields(
        f,
        [
          'goal',
          'self',
          'target',
          'block',
          'scratch',
          'parent',
          'word',
          'previousWord',
          'rangeData',
          'hitLocation',
          'soundId',
        ],
        ['animationAid', 'targetTile', 'turnDirection', 'nativeWords'],
      )
      handle(f.self, true)
      handle(f.target)
      for (const k of ['block', 'scratch', 'parent']) if (f[k] !== null) handle(f[k])
      if (has(f, 'targetTile')) handle(f.targetTile)
      if (has(f, 'nativeWords')) {
        check(
          f.nativeWords && typeof f.nativeWords === 'object' && !Array.isArray(f.nativeWords),
          'native frame DWORD record required',
        )
        for (const key of Object.keys(f.nativeWords)) {
          check(/^(?:[4-9]|[12][0-9]|3[0-9]|4[0-3])$/.test(key), 'copied frame DWORD offset4..43 required')
          u32(f.nativeWords[key])
        }
      }
    }
    readOriginalAttackGoalState(v)
  } else if (kind === 'stun') {
    goalData(v.data, 57)
    i32(v.cycles)
    readOriginalStunGoalState(v)
  } else if (kind === 'fidget') {
    goalData(v.data, 2)
    readOriginalFidgetGoalState(v)
  } else if (kind === 'projectile') {
    goalData(v.data, 36)
    readOriginalProjectileGoalState(v)
  } else if (kind === 'blood') {
    goalData(v.data, 0)
    readOriginalBloodGoalState(v)
  } else {
    fields(v.data, ['self', 'definitionId', 'artWord', 'foreIndex', 'flags', 'soundId', 'soundHandle'])
    handle(v.data.self, true)
    readOriginalDamageAnimationGoal(v)
  }
}
function notifications(v: any): void {
  array(v, 5)
  check(v.length === 5, 'five native operand notifications required')
  for (const n of v) {
    fields(n, ['currentHandle', 'knownBytes'])
    handle(n.currentHandle)
    check(
      n.knownBytes && typeof n.knownBytes === 'object' && !Array.isArray(n.knownBytes),
      'sparse notification DATA required',
    )
    for (const k of keys(n.knownBytes)) {
      check(
        typeof k === 'string' && /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < 36,
        'notification reserved tail is not written',
      )
      integer(n.knownBytes[k], 0, 255)
    }
  }
}
function validateBloodGoals(rows: unknown, max: number): asserts rows is readonly OriginalBloodGoalCheckpoint[] {
  array(rows, max)
  const ids = new Set<string>()
  for (const b of rows) {
    fields(b, ['cell', 'state', 'initialState', 'initialData', 'notifications', 'decays'])
    goal(b.state, 'blood')
    goal(b.initialState, 'blood')
    goalData(b.initialData, 0)
    readOriginalBloodDecays(b.decays)
    const id = b.state.actorId
    check(!ids.has(id) && b.initialState.actorId === id, 'blood initial/current identity differs')
    ids.add(id)
    check(
      b.initialState.active &&
        b.initialState.rootPresent &&
        b.initialState.flags === 1 &&
        b.initialState.currentState === 0 &&
        b.initialState.process === null &&
        b.initialState.dueNative >= 5,
      'blood initial goal0 state differs',
    )
    for (const d of [b.initialData, b.initialState.data, b.state.data]) {
      check(sameHandle(d.self, b.initialData.self), 'blood self operand differs')
      for (const k of dataKeys) check(d.knownWords[k] === b.initialData.knownWords[k], 'blood initialized DATA changed')
      for (const k of [4, 6, 8, 10])
        check(d.knownWords[k] === 0 && d.knownWords[k + 1] === 0, 'blood extra operands require their defining owners')
    }
    if (b.cell !== null) {
      fields(b.cell, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
      integer(b.cell.slot, 0, 215)
      integer(b.cell.generation, 1)
      integer(b.cell.allocationSerial)
      check(b.cell.lane === 'blood' && b.cell.subject === id, 'blood cell lane/subject differs')
    } else
      check(
        !b.state.active && !b.state.rootPresent && b.state.process === null,
        'retired blood has an active continuation',
      )
    notifications(b.notifications)
    for (let i = 0; i < 5; i++)
      check(
        sameHandle(b.notifications[i]!.currentHandle, {
          low: b.initialData.knownWords[2 + i * 2]!,
          high: b.initialData.knownWords[3 + i * 2]!,
        }),
        'blood notification operand differs',
      )
  }
}
export function readOriginalBloodGoalCheckpoints(input: unknown, max: number): readonly OriginalBloodGoalCheckpoint[] {
  check(Array.isArray(input) && !isProxy(input) && input.length <= max, 'bounded ordinary blood goal array required')
  const rows: unknown = clone(input, { nodes: 4096, chars: 8192 })
  validateBloodGoals(rows, max)
  return rows
}
export function assertOriginalBloodGoalBodies(
  rows: readonly OriginalBloodGoalCheckpoint[],
  bodies: OriginalBloodBodiesCheckpoint | null,
): void {
  check(rows.length === (bodies?.bodies.length ?? 0), 'blood body/payload census differs')
  for (const body of bodies?.bodies ?? []) {
    const row = rows.find(b => b.state.actorId === body.declaration.id)
    check(
      row && ((body.currentAid ^ row.initialData.knownWords[18]!) & 0xfff83fff) === 0,
      'blood ART operand/body differs',
    )
    if (body.baseFlags.includes('Destroyed'))
      check(
        !row.state.active && !row.state.rootPresent && row.state.process === null,
        'destroyed blood retains an active animation',
      )
  }
}
function projectileBodies(bodies: OriginalProjectileBodiesCheckpoint): void {
  fields(bodies, ['contentIdentity', 'nextSequence', 'identityFloor', 'bodies'])
  text(bodies.contentIdentity)
  integer(bodies.nextSequence, 1, 4097)
  integer(bodies.identityFloor, bodies.nextSequence, 4097)
  array(bodies.bodies, 4096)
  let previous = 0
  for (const b of bodies.bodies) {
    fields(b, [
      'declaration',
      'location',
      'offset',
      'baseFlags',
      'currentAid',
      'flagsCombat',
      'flagsCombatDamage',
      'hitLoc',
      'parentWeaponId',
    ])
    const d = b.declaration
    fields(d, ['id', 'sequence', 'contentIdentity', 'basicPrototypeId', 'prototypeId', 'mapId', 'location'])
    text(d.mapId)
    integer(d.sequence, 1, 4096)
    check(
      d.sequence > previous &&
        d.sequence < bodies.nextSequence &&
        d.id === 'authority:projectile:' + d.sequence &&
        d.contentIdentity === bodies.contentIdentity &&
        d.basicPrototypeId === 5028 &&
        d.prototypeId === 5048,
      'projectile birth recipe differs',
    )
    previous = d.sequence
    pair(d.location)
    pair(b.location)
    pair(b.offset, true)
    u32(b.currentAid)
    u32(b.flagsCombat)
    u32(b.flagsCombatDamage)
    i32(b.hitLoc)
    nullableText(b.parentWeaponId)
    array(b.baseFlags, 64)
    const flags = new Set<string>()
    for (const f of b.baseFlags) {
      text(f)
      check(!flags.has(f), 'duplicate projectile flag')
      flags.add(f)
    }
  }
}
/** A body image is only input data. The actual birth owner must authenticate
 * its catalog, terrain, recipe and retained/new allocation before installation.
 * Sequence gaps are reserved future identities after a rewind, never reuse. */
export function readOriginalProjectileBodiesCheckpoint(input: unknown): OriginalProjectileBodiesCheckpoint {
  const result = clone(input) as OriginalProjectileBodiesCheckpoint
  projectileBodies(result)
  return result
}
/** Parse a detached, versioned image. A separate genuine World restore must
 * reacquire allocations and close every saved identity before installation. */
export function readOriginalNativeCombatCheckpoint(input: unknown): OriginalNativeCombatCheckpoint {
  const raw = clone(input)
  check(raw && typeof raw === 'object' && !Array.isArray(raw), 'record required')
  const base = [
    'version',
    'profile',
    'sourceActorId',
    'playerId',
    'pcFateFlags',
    'actorWords',
    'combat',
    'pcAid',
    'pcMotion',
    'pcDeath',
    'npcDeath',
    'npcKnockdown',
    'damageCatalogIdentity',
    'projectileDelayMs',
    'scheduler',
    'references',
    'npcImpactMemory',
    'npcReactions',
    'npcExperience',
    'attack',
    'pcAttacks',
    'npcAttacks',
    'portals',
    'fidgets',
    'stuns',
    'projectiles',
    'damage',
    'projectileBodies',
    'blood',
    'bloodBodies',
  ]
  const s = raw as OriginalNativeCombatCheckpoint
  check(s.version === 25 && s.profile === 'original-native-combat-checkpoint-v25', 'unsupported version/profile')
  fields(raw, base)
  const pcDeath = s.pcDeath === null ? null : readOriginalPcDeathCheckpoint(s.pcDeath)
  if (pcDeath) check(pcDeath.actorId === s.playerId, 'PC death actor differs')
  const npcDeath = s.npcDeath === null ? null : readOriginalNpcDeathCheckpoint(s.npcDeath)
  if (npcDeath)
    check(
      npcDeath.actorId !== s.playerId && npcDeath.actorId !== s.sourceActorId,
      'NPC death must belong to its separate declared defender',
    )
  readOriginalNpcImpactMemory(s.npcImpactMemory)
  readOriginalNpcReactionState(s.npcReactions)
  readOriginalNpcExperienceState(s.npcExperience)
  text(s.sourceActorId)
  text(s.playerId)
  nullableText(s.damageCatalogIdentity)
  if (s.projectileDelayMs !== null) u32(s.projectileDelayMs)
  const a = s.actorWords
  fields(a, ['currentAid', 'critterFlags', 'critterFlags2', 'spellFlags', 'screenOffset', 'location', 'revision'])
  u32(a.currentAid)
  u32(a.critterFlags)
  u32(a.critterFlags2)
  u32(a.spellFlags)
  pair(a.screenOffset, true)
  handle(a.location)
  integer(a.revision)
  u32(s.pcFateFlags)
  const pcAid = s.pcAid
  fields(pcAid, ['currentAid', 'revision', 'prone', 'fidget', 'stun', 'strike', 'knockdown'])
  u32(pcAid.currentAid)
  integer(pcAid.revision)
  check(
    typeof pcAid.prone === 'boolean' && (!pcAid.prone || pcAid.knockdown !== null),
    'prone body requires its retired origin',
  )
  const pcAnimation = (pcAid.currentAid >>> 6) & 31,
    pcFrame = (pcAid.currentAid >>> 14) & 31
  const pcMotion = s.pcMotion,
    activeMotion = pcMotion.profile === 'selected-source-pc16086-native-checkpoint-v1'
  check(
    (pcAid.currentAid & ~0x7ffc1) >>> 0 === 0x28000000 &&
      (pcAnimation === 0 ||
        pcAnimation === 23 ||
        (activeMotion && (pcAnimation === 1 || pcAnimation === 6 || pcAnimation === 13)) ||
        pcDeath?.aidBound ||
        (pcAid.knockdown !== null && (pcAnimation === 7 || pcAnimation === 8)) ||
        (pcAid.strike !== null && (pcAnimation === 20 || pcAnimation === 21))),
    'native PC standing/stunned/death/strike/motion body required',
  )
  check(
    [pcAid.fidget, pcAid.stun, pcAid.strike, pcAid.knockdown].filter(cell => cell !== null).length <= 1,
    'PC animation provenance must be exclusive',
  )
  if (activeMotion)
    check(
      (pcAnimation === 1 || pcAnimation === 6 || pcAnimation === 13) &&
        !pcDeath &&
        pcAid.fidget === null &&
        pcAid.stun === null &&
        pcAid.strike === null &&
        pcAid.knockdown === null,
      'active PC motion requires exclusive movement word provenance',
    )
  else if (pcDeath)
    check(
      pcAid.fidget === null &&
        pcAid.stun === null &&
        pcAid.strike === null &&
        (pcAid.knockdown === null ||
          (pcDeath.result.outcome === 'vetoed' && (pcAnimation === 7 || pcAnimation === 8))) &&
        pcDeath.currentAid === pcAid.currentAid &&
        pcDeath.aidRevision === pcAid.revision,
      'PC death word/provenance differs',
    )
  else if (pcAid.knockdown !== null)
    check(pcAnimation === 7 || pcAnimation === 8, 'native PC knockdown requires FallDown/GetUp')
  else if (pcAid.strike !== null)
    check(
      (pcAid.currentAid & 1) !== 0 && (pcAnimation === 0 || pcAnimation === 20 || pcAnimation === 21),
      'native PC strike requires its ready unarmed word',
    )
  else if (pcAnimation === 23)
    check(
      (pcAid.currentAid & 1) !== 0 && pcAid.stun !== null && pcAid.fidget === null,
      'native PC Stunned requires its stun allocation',
    )
  else {
    check(pcAid.stun === null, 'standing PC cannot retain stun word provenance')
    check((pcAid.currentAid & 1) !== 0 || pcFrame === 0, 'noncombat PC standing frame must be zero')
    check(pcFrame === 0 || pcAid.fidget !== null, 'native PC frame requires its fidget allocation')
  }
  if (pcDeath?.result.outcome === 'completed')
    check((s.combat.pcCritterFlags & 0x40000) === 0, 'default PC death must complete its combat exit')
  if (pcDeath?.result.outcome === 'vetoed' && (pcAid.currentAid & 1) !== 0)
    check(
      (s.combat.pcCritterFlags & 0x40000) !== 0 &&
        ((pcAid.knockdown !== null && (pcAnimation === 7 || pcAnimation === 8)) ||
          (pcAid.knockdown === null && pcAnimation === 0 && pcFrame === 0)),
      'vetoed ready body requires actual combat mode and its knockdown or standing pose',
    )
  fields(pcMotion, [
    'version',
    'profile',
    'contentIdentity',
    'mapId',
    'sourcePath',
    'revision',
    'location',
    'screenOffset',
    ...(activeMotion ? ['locomotionDirection', 'cell', 'word', 'frameIntervalMs', 'frameStartGameMs'] : []),
  ])
  check(
    (activeMotion
      ? pcMotion.version === 1
      : pcMotion.version === 2 && pcMotion.profile === 'selected-source-pc16086-idle-checkpoint-v2') &&
      pcMotion.sourcePath === '16086.json' &&
      typeof pcMotion.contentIdentity === 'string' &&
      /^[0-9a-f]{64}$/.test(pcMotion.contentIdentity),
    'native PC motion identity required',
  )
  text(pcMotion.mapId)
  integer(pcMotion.revision)
  pair(pcMotion.location)
  check(
    pcMotion.location.every(n => n <= 0x7fffffff),
    'native PC location exceeds signed coordinate range',
  )
  pair(pcMotion.screenOffset, true)
  if (!activeMotion)
    check(
      pcMotion.screenOffset.every(n => n === 0),
      'Native idle PC requires its centered physical owner',
    )
  if (activeMotion) {
    const m = pcMotion as Extract<
      OriginalPcMotionNativeCheckpoint,
      { profile: 'selected-source-pc16086-native-checkpoint-v1' }
    >
    pair(m.screenOffset, true)
    integer(m.locomotionDirection, 0, 7)
    u32(m.word)
    integer(m.frameIntervalMs, 1, 0xffffffff)
    integer(m.frameStartGameMs)
    check(m.word === pcAid.currentAid, 'native PC motion/current word differs')
  }
  const c = s.combat
  fields(c, [
    'profile',
    'nativeEffectFilterEnabled',
    'nativeLocalPc',
    'audioInitialized',
    'musicDisabled',
    'itemTriggerSourceLow',
    'itemTriggerSourceHigh',
    'pcCritterFlags',
    'musicChannels',
    'musicActive',
    'musicResume',
    'trackHandle',
    'loopHandle',
  ])
  check(
    c.profile === 'authoritative-headless-native-audio-disabled-v1' &&
      c.nativeEffectFilterEnabled === 0 &&
      c.nativeLocalPc === null &&
      c.audioInitialized === 0 &&
      c.musicDisabled === 1,
    'headless combat policy differs',
  )
  u32(c.itemTriggerSourceLow)
  u32(c.itemTriggerSourceHigh)
  u32(c.pcCritterFlags)
  pair(c.musicChannels)
  check(
    c.musicChannels.every(n => n === 0),
    'native music channels must be disabled',
  )
  integer(c.musicActive, 0, 1)
  pair(c.musicResume)
  u32(c.trackHandle)
  u32(c.loopHandle)
  // Reuse the exact common scheduler parser. Its disposable numeric cells do
  // not become Source keys and none of its opaque keys is returned here.
  const numeric = new OriginalAnimationScheduler()
  try {
    const prepared = prepareOriginalAnimationSchedulerCheckpointRestore(numeric, s.scheduler)
    prepared.discard()
  } finally {
    disposeOriginalAnimationScheduler(numeric)
  }
  const refs = new Map<string, string>(),
    ids = new Map<string, string>()
  const reference = (r: OriginalNativeCombatReference) => {
    fields(r, ['id', 'handle'])
    text(r.id)
    handle(r.handle, true)
    const k = handleKey(r.handle)
    check(!refs.has(k) && !ids.has(r.id), 'duplicate object identity/handle')
    refs.set(k, r.id)
    ids.set(r.id, k)
  }
  array(s.references, 16384)
  for (const r of s.references) reference(r)
  check(ids.has(s.sourceActorId) && ids.has(s.playerId), 'actor/player references required')
  for (const row of s.npcImpactMemory.actors) {
    check(row.id !== s.playerId && ids.has(row.id), 'NPC memory owner Reference required')
    for (const id of [row.lastAttackerId, ...row.hostileIds])
      check(id === null || ids.has(id), 'NPC memory target Reference required')
  }
  for (const row of s.npcReactions.actors) {
    check(row.id !== s.playerId && ids.has(row.id), 'NPC reaction owner Reference required')
    for (const id of [row.combatFocusId, row.fleeingFromId])
      check(id === null || ids.has(id), 'NPC reaction target Reference required')
  }
  for (const row of s.npcExperience.actors)
    check(row.id !== s.playerId && ids.has(row.id), 'NPC experience owner Reference required')
  const resolve = (h: OriginalAttackHandle | null, id?: string) => {
    if (h === null || (h.low === 0 && h.high === 0)) return
    const found = refs.get(handleKey(h))
    check(found !== undefined && (id === undefined || found === id), 'unresolved or mismatched object handle')
  }
  resolve({ low: c.itemTriggerSourceLow, high: c.itemTriggerSourceHigh })
  const covered = new Set<number>()
  const link = (
    cell: OriginalAnimationSavedCell,
    state:
      | OriginalAttackGoalState
      | OriginalFidgetGoalState
      | OriginalStunGoalState
      | OriginalProjectileGoalState
      | OriginalBloodGoalState
      | OriginalDamageAnimationGoalState
      | OriginalDeathGoalState,
    lane: string,
  ) => {
    fields(cell, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    const actual = s.scheduler.cells.find(c => sameCell(c, cell))
    check(
      actual && cell.lane === lane && cell.subject === state.actorId && !covered.has(cell.slot),
      'missing, duplicate or mismatched native cell',
    )
    covered.add(cell.slot)
    check(
      s.scheduler.physicalScratch[cell.slot]!.frameIntervalMs === state.frameIntervalMs,
      'native frame interval differs from its physical slot',
    )
    const selected = s.scheduler.inFlight,
      ownsSelected =
        !!selected &&
        selected.slot === cell.slot &&
        selected.generation === cell.generation &&
        selected.allocationSerial === cell.allocationSerial
    check(
      !state.process || state.process.origin === 'external' || ownsSelected,
      'native continuation lost its selected event',
    )
    check(!ownsSelected || state.process !== null, 'selected native event lost its continuation')
    if (!state.process) {
      const queued = [...s.scheduler.main, ...s.scheduler.pending].filter(
        e => e.slot === cell.slot && e.generation === cell.generation && e.allocationSerial === cell.allocationSerial,
      )
      check(
        state.active && queued.length === 1 && queued[0]!.dueNative === state.dueNative,
        'scheduled native payload lost its exact deadline',
      )
    } else if (state.process.origin !== 'external') {
      const eventTime = 'eventMs' in state.process ? state.process.eventMs : state.process.eventNative
      check(selected && eventTime === selected.dueNative, 'native continuation selected-event time differs')
    }
  }
  const initialized = (d: OriginalInitializedActorGoalData, id: string) => {
    resolve(d.self, id)
    for (const k of [4, 6, 8, 10]) resolve({ low: d.knownWords[k]!, high: d.knownWords[k + 1]! })
  }
  const notify = (rows: readonly OriginalNotificationWrites[]) => {
    notifications(rows)
    for (const n of rows) resolve(n.currentHandle)
  }
  if (pcDeath?.goal) {
    const g = pcDeath.goal
    initialized(g.initialData, s.playerId)
    initialized(g.state.data, s.playerId)
    notify(g.notifications)
    if (g.cell) link(g.cell, g.state, 'death')
  }
  if (npcDeath) {
    check(
      ids.has(npcDeath.actorId) && (npcDeath.killerId === null || ids.has(npcDeath.killerId)),
      'NPC death actors require saved References',
    )
    const g = npcDeath.goal
    if (g) {
      initialized(g.initialData, npcDeath.actorId)
      initialized(g.state.data, npcDeath.actorId)
      notify(g.notifications)
      if (g.cell) link(g.cell, g.state, 'death')
    }
  }
  const attack = s.attack
  fields(attack, ['revision', 'activeGoals', 'goal'])
  integer(attack.revision)
  integer(attack.activeGoals)
  if (attack.goal) {
    const g = attack.goal
    fields(g, ['cell', 'state', 'targetId', 'operands', 'pendingInitial', 'goalFlags'])
    goal(g.state, 'attack')
    check(g.state.actorId === s.sourceActorId, 'Attack actor differs')
    nullableText(g.targetId)
    check(typeof g.pendingInitial === 'boolean' && g.goalFlags === 0, 'Attack initial/goal flags required')
    link(g.cell, g.state, 'attack')
    array(g.operands, 8)
    for (const r of g.operands) {
      fields(r, ['id', 'handle'])
      text(r.id)
      handle(r.handle, true)
      resolve(r.handle, r.id)
    }
    check(
      g.operands.some(r => r.id === s.sourceActorId) && (!g.targetId || g.operands.some(r => r.id === g.targetId)),
      'retained Attack operands required',
    )
    for (const f of g.state.frames) {
      resolve(f.self, s.sourceActorId)
      resolve(f.target)
      resolve(f.block)
      resolve(f.scratch)
      resolve(f.parent)
    }
  } else check(attack.activeGoals === 0, 'idle Attack retained active goals')
  array(s.pcAttacks, 2)
  check(
    s.pcAttacks.filter(
      row =>
        row.cell.lane === 'attack' ||
        row.cell.lane === 'item-use' ||
        row.cell.lane === 'pc-turn' ||
        row.cell.lane === 'pc-move',
    ).length <= 1 && s.pcAttacks.filter(row => row.cell.lane === 'knockdown').length <= 1,
    'one retained PC action per family required',
  )
  for (const row of s.pcAttacks) {
    fields(row, ['cell', 'state', 'targetId', 'initialData', 'notifications', 'operands'])
    goal(row.state, 'attack', true)
    if (row.cell.lane === 'pc-move')
      check(
        row.initialData.goalType === 4 || row.initialData.goalType === 7,
        'native PC movement4/7 constructor required',
      )
    goalData(
      row.initialData,
      row.cell.lane === 'pc-move'
        ? (row.initialData.goalType as 4 | 7)
        : row.cell.lane === 'pc-turn'
          ? 53
          : row.cell.lane === 'knockdown'
            ? row.initialData.goalType === 63
              ? 63
              : 62
            : row.cell.lane === 'item-use'
              ? 40
              : 18,
    )
    nullableText(row.targetId)
    check(
      row.state.actorId === s.playerId && row.initialData.knownWords[28] === 0,
      'PC attack requires its actual player constructor',
    )
    const state = row.state,
      finishing =
        !state.active &&
        state.flags === 0 &&
        state.frames.length === 0 &&
        state.process?.phase === 'post-interrupt' &&
        state.process.origin === 'event' &&
        state.process.reverseChecked &&
        state.process.cleanupIndex === -1 &&
        state.process.callbacks > 0,
      ending =
        finishing ||
        (state.active &&
          state.frames.length === 0 &&
          (state.flags & 2) !== 0 &&
          state.process?.origin === 'event' &&
          ['cancel-events', 'reverse-cleanup', 'finish'].includes(state.process.phase))
    const knockdown = row.cell.lane === 'knockdown',
      itemUse = row.cell.lane === 'item-use',
      kind =
        row.cell.lane === 'pc-move'
          ? 'pc-move'
          : row.cell.lane === 'pc-turn'
            ? 'pc-turn'
            : knockdown
              ? 'knockdown'
              : itemUse
                ? 'item-use'
                : 'attack'
    check(
      ending || (state.active && isOriginalPcActionStack(kind, state.frames)),
      'unsupported retained PC action stack',
    )
    if (kind === 'pc-turn') {
      check(row.targetId === null, 'PC turn has only its self operand')
      integer(row.initialData.knownWords[30], 0, 7)
      for (const frame of state.frames)
        check(
          frame.turnDirection === row.initialData.knownWords[30],
          'PC turn direction differs from its initialized request',
        )
    }
    if (kind === 'pc-move') {
      check(row.targetId === null, 'PC movement has only its self operand')
      check(
        (pcAid.currentAid & 1) === 0 || (s.combat.pcCritterFlags & 0x40000) !== 0,
        'PC movement ready artwork requires saved combat mode',
      )
      if (row.initialData.goalType === 4)
        check(row.initialData.knownWords[16] === 0xffffffff, 'Run4 must retain initialized frame40')
      for (const frame of state.frames)
        check(frame.targetTile !== undefined, 'PC movement frame requires its actual LOCATION')
    }
    if (knockdown) {
      check(row.targetId === null, 'knockdown has only its self operand')
      if (state.flags & 0x10)
        check(
          pcAid.knockdown !== null && sameCell(row.cell, pcAid.knockdown),
          'running knockdown lost its word provenance',
        )
      if (pcAid.knockdown !== null && pcAnimation === 8)
        check(state.frames.at(-1)?.goal === 63, 'GetUp word requires its actual63 frame')
    }
    check(
      state.process === null || state.process.origin === 'event',
      'PC attack external/budget continuation requires its defining owner',
    )
    check(
      row.targetId === null ||
        (itemUse
          ? ids.has(row.targetId)
          : row.targetId !== s.sourceActorId &&
            row.targetId !== s.playerId &&
            s.npcReactions.actors.some(actor => actor.id === row.targetId)),
      'PC action target requires its actual enrollment',
    )
    check(
      (pcDeath === null || (knockdown && pcDeath.result.outcome === 'vetoed')) &&
        pcAid.fidget === null &&
        pcAid.stun === null &&
        !s.fidgets.some(row => row.state.actorId === s.playerId) &&
        !s.stuns.some(row => row.state.actorId === s.playerId),
      'PC attack requires its exclusive actor animation',
    )
    link(row.cell, row.state, kind)
    initialized(row.initialData, s.playerId)
    notify(row.notifications)
    array(row.operands, 8)
    const operands = new Set<string>()
    for (const r of row.operands) {
      fields(r, ['id', 'handle'])
      text(r.id)
      handle(r.handle, true)
      resolve(r.handle, r.id)
      const key = handleKey(r.handle)
      check(!operands.has(key), 'duplicate PC retained operand')
      operands.add(key)
    }
    const retained = (h: OriginalAttackHandle | null) => {
      resolve(h)
      if (h && (h.low || h.high)) check(operands.has(handleKey(h)), 'PC action operand lost its retained allocation')
    }
    const target = { low: row.initialData.knownWords[4]!, high: row.initialData.knownWords[5]! }
    check(
      row.targetId === null ? target.low === 0 && target.high === 0 : target.low !== 0 || target.high !== 0,
      'PC attack target identity/presence differs',
    )
    resolve(target, row.targetId ?? undefined)
    for (const k of [2, 4, 6, 8, 10]) {
      const h = { low: row.initialData.knownWords[k]!, high: row.initialData.knownWords[k + 1]! }
      retained(h)
      if (!itemUse && k >= 6)
        check(h.low === 0 && h.high === 0, 'PC attack extra operands require their defining owners')
    }
    for (const frame of row.state.frames) {
      resolve(frame.self, s.playerId)
      resolve(frame.target, row.targetId ?? undefined)
      for (const h of [frame.self, frame.target, frame.block, frame.scratch, frame.parent]) retained(h)
      check(
        sameHandle(frame.self, row.initialData.self) && sameHandle(frame.target, target),
        'PC action retained frame operands differ',
      )
    }
    for (let i = 0; i < 5; i++)
      check(
        sameHandle(row.notifications[i]!.currentHandle, {
          low: row.initialData.knownWords[2 + i * 2]!,
          high: row.initialData.knownWords[3 + i * 2]!,
        }),
        'PC attack notification operand differs',
      )
  }
  if (activeMotion) {
    const m = pcMotion as Extract<
      OriginalPcMotionNativeCheckpoint,
      { profile: 'selected-source-pc16086-native-checkpoint-v1' }
    >
    fields(m.cell, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    const row = s.pcAttacks.find(row => sameCell(row.cell, m.cell)),
      scratch = row ? s.scheduler.physicalScratch[row.cell.slot] : null
    check(
      row &&
        (row.cell.lane === 'attack' || row.cell.lane === 'item-use' || row.cell.lane === 'pc-move') &&
        row.state.frames.some(
          (frame: OriginalAttackGoalState['frames'][number]) =>
            frame.goal === 61 ||
            frame.goal === 14 ||
            (row.cell.lane === 'pc-move' && (frame.goal === 4 || frame.goal === 7)),
        ) &&
        scratch,
      'active PC motion lost its common path owner',
    )
    check(
      row.state.frameIntervalMs === m.frameIntervalMs && scratch.frameIntervalMs === m.frameIntervalMs,
      'active PC motion timing differs from its common slot',
    )
    check(
      pcAnimation !== 13 ||
        row.state.frames.some((frame: OriginalAttackGoalState['frames'][number]) => frame.goal === 14),
      'PC Vault word lost its actual Vault frame',
    )
  }
  if (pcDeath?.result.outcome === 'vetoed' && (pcAid.currentAid & 1) !== 0 && pcAnimation === 0)
    check(s.pcAttacks.length === 0, 'vetoed ready Stand cannot borrow a live PC action')
  if (pcAid.strike !== null) {
    fields(pcAid.strike, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    check(
      s.pcAttacks.some(
        row =>
          row.targetId !== null &&
          row.state.frames.length === 1 &&
          row.state.frames[0]!.goal === 19 &&
          sameCell(row.cell, pcAid.strike!),
      ),
      'PC strike word lost its actual attack allocation',
    )
  }
  if (pcAid.knockdown !== null) {
    fields(pcAid.knockdown, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    if (pcAid.prone) {
      integer(pcAid.knockdown.slot, 0, 215)
      integer(pcAid.knockdown.generation, 1)
      integer(pcAid.knockdown.allocationSerial)
      check(
        pcAid.knockdown.generation <= s.scheduler.slotGenerations[pcAid.knockdown.slot]! &&
          pcAid.knockdown.allocationSerial < s.scheduler.nextAllocationSerial &&
          pcAid.knockdown.lane === 'knockdown' &&
          pcAid.knockdown.subject === s.playerId &&
          pcAnimation === 7 &&
          !activeMotion &&
          s.pcAttacks.length === 0 &&
          !s.scheduler.cells.some(row => sameCell(row, pcAid.knockdown!)),
        'prone body must retain a retired62 origin, never a live allocation',
      )
    } else
      check(
        s.pcAttacks.some(
          row =>
            row.cell.lane === 'knockdown' &&
            [62, 63].includes(row.initialData.goalType) &&
            sameCell(row.cell, pcAid.knockdown!),
        ),
        'PC knockdown word lost its actual allocation',
      )
  }
  if (pcDeath?.fallOrigin) {
    const origin = pcDeath.fallOrigin.cell,
      isOrigin = (row: Pick<OriginalAnimationSavedCell, 'slot' | 'generation' | 'allocationSerial'>) =>
        row.slot === origin.slot &&
        row.generation === origin.generation &&
        row.allocationSerial === origin.allocationSerial
    check(
      origin.generation <= s.scheduler.slotGenerations[origin.slot]! &&
        origin.allocationSerial < s.scheduler.nextAllocationSerial &&
        !s.scheduler.cells.some(isOrigin) &&
        ![...s.scheduler.main, ...s.scheduler.pending, ...(s.scheduler.inFlight ? [s.scheduler.inFlight] : [])].some(
          isOrigin,
        ),
      'inherited fallen death body requires its retired knockdown allocation',
    )
  }
  if (s.pcAttacks.length === 2)
    check(
      s.pcAttacks.some(
        row =>
          row.cell.lane === 'attack' &&
          ((row.state.flags & 2) !== 0 ||
            (!row.state.active &&
              row.state.flags === 0 &&
              row.state.frames.length === 0 &&
              row.state.process?.phase === 'post-interrupt' &&
              row.state.process.origin === 'event' &&
              row.state.process.reverseChecked &&
              row.state.process.cleanupIndex === -1 &&
              row.state.process.callbacks > 0)),
      ),
      'coexisting PC attack must be marked for deferred retirement',
    )
  if (s.npcKnockdown !== null) {
    const row = s.npcKnockdown
    fields(row, ['cell', 'state', 'initialData', 'notifications', 'initialDueNative'])
    goal(row.state, 'attack')
    goalData(row.initialData, 62)
    integer(row.initialDueNative)
    const id = row.state.actorId
    check(
      id !== s.sourceActorId && id !== s.playerId && s.npcReactions.actors.some(a => a.id === id),
      'NPC knockdown needs its separate enrolled actor',
    )
    check(
      row.state.process === null || row.state.process.origin === 'event',
      'NPC knockdown external continuation needs its defining interruption owner',
    )
    const finishing =
      row.state.frames.length === 0 &&
      row.state.process?.origin === 'event' &&
      (((row.state.flags & 2) !== 0 &&
        ['cancel-events', 'reverse-cleanup', 'finish'].includes(row.state.process.phase)) ||
        (!row.state.active && row.state.flags === 0 && row.state.process.phase === 'post-interrupt'))
    check(
      finishing || (row.state.active && row.state.frames.length === 1 && [62, 63].includes(row.state.frames[0]!.goal)),
      'NPC knockdown needs its actual62/63 lifecycle',
    )
    initialized(row.initialData, id)
    notify(row.notifications)
    link(row.cell, row.state, 'knockdown')
    for (const frame of row.state.frames) {
      resolve(frame.self, id)
      check(
        sameHandle(frame.self, row.initialData.self) &&
          frame.target.low === 0 &&
          frame.target.high === 0 &&
          frame.block === null &&
          frame.scratch === null &&
          frame.parent === null,
        'NPC knockdown needs self and original null operands',
      )
    }
    for (let i = 0; i < 5; i++) {
      const h = { low: row.initialData.knownWords[2 + i * 2]!, high: row.initialData.knownWords[3 + i * 2]! }
      check(i === 0 || (h.low === 0 && h.high === 0), 'NPC knockdown cannot borrow another actor')
      check(sameHandle(row.notifications[i]!.currentHandle, h), 'NPC knockdown notification differs')
    }
  }
  array(s.npcAttacks, 216)
  const defenders = new Set<string>()
  for (const row of s.npcAttacks) {
    fields(row, ['cell', 'state', 'targetId', 'initialData', 'notifications', 'initialDueNative'])
    goal(row.state, 'attack')
    goalData(row.initialData, 18)
    integer(row.initialDueNative)
    text(row.targetId)
    check(
      row.targetId === s.sourceActorId || row.targetId === s.playerId,
      'defender target requires the primary NPC or controlled PC role',
    )
    const id = row.state.actorId
    check(
      id !== s.sourceActorId &&
        id !== s.playerId &&
        !defenders.has(id) &&
        s.npcReactions.actors.some(actor => actor.id === id),
      'defender attack requires a unique enrolled NPC',
    )
    // Registration DATA remains Attack18 when423D10/4238F6 replaces the
    // live frame with Attack19. Neither replacement changes operand identity.
    defenders.add(id)
    readOriginalNpcAttackLifecycle(row.state)
    check(row.initialData.knownWords[0x1c] === 0, 'defender frame flags require their runtime owner')
    link(row.cell, row.state, 'attack')
    initialized(row.initialData, id)
    notify(row.notifications)
    for (const frame of row.state.frames) {
      resolve(frame.self, id)
      resolve(frame.target, row.targetId)
      check(
        frame.block === null && frame.scratch === null && frame.parent === null,
        'defender extra operands require their runtime owners',
      )
    }
    const target = { low: row.initialData.knownWords[4]!, high: row.initialData.knownWords[5]! }
    check(target.low !== 0 || target.high !== 0, 'defender initial target required')
    resolve(target, row.targetId)
    for (const frame of row.state.frames)
      check(
        frame.self.low === row.initialData.self.low &&
          frame.self.high === row.initialData.self.high &&
          frame.target.low === target.low &&
          frame.target.high === target.high,
        'defender initial operands differ',
      )
    for (let i = 0; i < 5; i++)
      check(
        sameHandle(row.notifications[i]!.currentHandle, {
          low: row.initialData.knownWords[2 + i * 2]!,
          high: row.initialData.knownWords[3 + i * 2]!,
        }),
        'defender notification operand differs',
      )
  }
  array(s.fidgets, 216)
  const fidgetActors = new Set<string>()
  for (const f of s.fidgets) {
    fields(f, ['cell', 'state', 'initialData', 'notifications', 'initialDueNative'])
    goal(f.state, 'fidget')
    goalData(f.initialData, 2)
    const id = f.state.actorId
    check(
      (id === s.playerId || (id !== s.sourceActorId && s.npcReactions.actors.some(actor => actor.id === id))) &&
        !fidgetActors.has(id) &&
        sameHandle(f.state.data.self, f.initialData.self),
      'fidget actor differs',
    )
    fidgetActors.add(id)
    integer(f.initialDueNative)
    link(f.cell, f.state, 'fidget')
    initialized(f.state.data, id)
    initialized(f.initialData, id)
    notify(f.notifications)
    for (let i = 0; i < 5; i++)
      check(
        sameHandle(f.notifications[i]!.currentHandle, {
          low: f.initialData.knownWords[2 + i * 2]!,
          high: f.initialData.knownWords[3 + i * 2]!,
        }),
        'fidget notification operand differs',
      )
    if (id !== s.playerId)
      for (const data of [f.initialData, f.state.data])
        for (const k of [4, 6, 8, 10])
          check(
            data.knownWords[k] === 0 && data.knownWords[k + 1] === 0,
            'defender fidget extra operands require their defining owners',
          )
  }
  if (pcAid.fidget !== null) {
    fields(pcAid.fidget, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    check(
      s.fidgets.some(row => row.state.actorId === s.playerId && sameCell(row.cell, pcAid.fidget!)),
      'native PC fidget allocation differs',
    )
  }
  array(s.stuns, 216)
  if (pcDeath)
    check(
      !fidgetActors.has(s.playerId) && !s.stuns.some(row => row.state.actorId === s.playerId),
      'PC death requires its exclusive actor animation',
    )
  const stunActors = new Set<string>()
  for (const f of s.stuns) {
    fields(f, ['cell', 'state', 'initialData', 'notifications', 'initialDueNative'])
    goal(f.state, 'stun')
    goalData(f.initialData, 57)
    integer(f.initialDueNative)
    const id = f.state.actorId,
      isPc = id === s.playerId
    check(
      !stunActors.has(id) && (isPc || (id !== s.sourceActorId && s.npcReactions.actors.some(row => row.id === id))),
      'stun requires a unique actual PC or enrolled NPC',
    )
    stunActors.add(id)
    check(
      f.state.process === null || f.state.process.origin === 'event',
      'stun external continuation requires its defining owner',
    )
    if (isPc && f.state.flags & 0x10) check(pcAid.stun !== null, 'running PC stun lost its word provenance')
    check(
      !fidgetActors.has(id) && sameHandle(f.state.data.self, f.initialData.self),
      'stun requires its exclusive actor and self',
    )
    if (!isPc)
      check(
        !s.npcAttacks.some(row => row.state.actorId === id) &&
          s.npcKnockdown?.state.actorId !== id &&
          !(s.npcDeath !== null && s.npcDeath.actorId === id && s.npcDeath.result.outcome === 'completed'),
        'NPC stun has competing primary animation',
      )
    for (const key of dataKeys)
      check(f.state.data.knownWords[key] === f.initialData.knownWords[key], 'stun initialized DATA changed')
    for (const k of [4, 6, 8, 10])
      check(
        f.initialData.knownWords[k] === 0 && f.initialData.knownWords[k + 1] === 0,
        'stun extra operands require their defining owners',
      )
    link(f.cell, f.state, 'stun')
    initialized(f.state.data, id)
    initialized(f.initialData, id)
    notify(f.notifications)
    for (let i = 0; i < 5; i++)
      check(
        sameHandle(f.notifications[i]!.currentHandle, {
          low: f.initialData.knownWords[2 + i * 2]!,
          high: f.initialData.knownWords[3 + i * 2]!,
        }),
        'stun notification operand differs',
      )
  }
  check((c.pcCritterFlags & 0x20) === 0 || stunActors.has(s.playerId), 'PC stun flag has no actual payload')
  for (const actor of s.npcReactions.actors)
    check((actor.critterFlags & 0x20) === 0 || stunActors.has(actor.id), 'NPC stun flag has no actual payload')
  if (pcAid.stun !== null) {
    fields(pcAid.stun, ['slot', 'generation', 'allocationSerial', 'lane', 'subject'])
    check(
      s.stuns.some(row => row.state.actorId === s.playerId && sameCell(row.cell, pcAid.stun!)),
      'native PC stun allocation differs',
    )
  }
  const projectileIds = new Set<string>()
  array(s.projectiles, 4096)
  for (const p of s.projectiles) {
    fields(p, ['cell', 'state', 'initialState', 'initialData', 'notifications', 'initialDueNative'])
    goal(p.state, 'projectile')
    goal(p.initialState, 'projectile')
    goalData(p.initialData, 36)
    integer(p.initialDueNative)
    const id = p.state.actorId
    check(
      !projectileIds.has(id) &&
        p.initialState.actorId === id &&
        sameHandle(p.state.data.self, p.initialData.self) &&
        sameHandle(p.initialState.data.self, p.initialData.self),
      'projectile initial/current identity differs',
    )
    projectileIds.add(id)
    if (p.cell) link(p.cell, p.state, 'projectile')
    else check(!p.state.active && p.state.process === null, 'retired projectile has an active continuation')
    initialized(p.state.data, id)
    initialized(p.initialState.data, id)
    initialized(p.initialData, id)
    notify(p.notifications)
    // Goal36 copies source/target into distinct native operand cells. A
    // critical miss changes the recipient to the attacker, while Attack18/19
    // keeps its original target. Do not recover projectile roles from Attack.
    const words = p.initialData.knownWords,
      recipient = refs.get(handleKey({ low: words[4]!, high: words[5]! }))
    // This codec verifies DATA and immutable operand coherence. The actual
    // World authenticates a third recipient against its private declared NPC
    // target binding on capture, restore and execution. Neither membership in
    // this saved Reference table nor the current Attack target grants that role.
    check(typeof recipient === 'string' && recipient !== id, 'projectile recipient Reference required')
    for (const data of [p.initialData, p.initialState.data, p.state.data]) {
      const w = data.knownWords
      check(
        w[6] === 0 && w[7] === 0 && w[4] === words[4] && w[5] === words[5] && w[8] === words[4] && w[9] === words[5],
        'projectile recipient/auxiliary roles differ',
      )
      resolve({ low: w[10]!, high: w[11]! }, s.sourceActorId)
      check(w[10] !== 0 || w[11] !== 0, 'projectile firing source is required')
    }
    for (let i = 0; i < 5; i++)
      check(
        p.notifications[i]!.currentHandle.low === words[2 + i * 2] &&
          p.notifications[i]!.currentHandle.high === words[3 + i * 2],
        'projectile notification differs from its initialized operand',
      )
  }
  validateBloodGoals(s.blood, 4096)
  for (const b of s.blood) {
    const id = b.state.actorId
    check(id !== s.playerId && id !== s.sourceActorId, 'blood requires its own identity')
    for (const data of [b.initialData, b.initialState.data, b.state.data]) initialized(data, id)
    if (b.cell) link(b.cell, b.state, 'blood')
    notify(b.notifications)
  }
  const effects = new Set<string>()
  array(s.damage, 216)
  for (const d of s.damage) {
    fields(d, ['cell', 'state', 'effectId', 'notifications'])
    goal(d.state, 'damage')
    text(d.effectId)
    check(
      !effects.has(d.effectId) &&
        (d.state.actorId === s.playerId ||
          d.state.actorId === s.sourceActorId ||
          s.npcReactions.actors.some(actor => actor.id === d.state.actorId)) &&
        s.damageCatalogIdentity !== null,
      'damage identity/catalog differs',
    )
    effects.add(d.effectId)
    link(d.cell, d.state, 'damage')
    resolve(d.state.data.self, d.state.actorId)
    notify(d.notifications)
  }
  const portalIds = new Set<string>()
  array(s.portals, 16384)
  for (const p of s.portals) {
    fields(p, ['id', 'originalAid', 'currentAid', 'setFlags', 'clearFlags', 'renderClearMask', 'revision', 'cells'])
    text(p.id)
    check(ids.has(p.id), 'canonical Portal Reference required')
    check(!portalIds.has(p.id) && p.id !== s.playerId && p.id !== s.sourceActorId, 'unique Portal identity required')
    portalIds.add(p.id)
    for (const value of [p.originalAid, p.currentAid, p.setFlags, p.clearFlags, p.renderClearMask]) u32(value)
    integer(p.revision)
    array(p.cells, 216)
    check(
      p.originalAid >>> 28 === 3 && (p.currentAid & ~0x7c000) === (p.originalAid & ~0x7c000),
      'Portal source artwork differs',
    )
    if ((p.originalAid & 0x400) === 0)
      check(
        ((p.originalAid >>> 14) & 31) <= 1 &&
          ((p.currentAid >>> 14) & 31) <= 1 &&
          ((p.setFlags | p.clearFlags) & ~0x420) === 0,
        'Window frame/flag domain differs',
      )
    check(
      (p.setFlags & ~0x430) === 0 &&
        (p.clearFlags & ~0x430) === 0 &&
        (p.setFlags & p.clearFlags) === 0 &&
        (p.renderClearMask === 0 || p.renderClearMask === 0x08000000),
      'Portal flag domain differs',
    )
    for (const payload of p.cells) {
      fields(payload, ['cell', 'state', 'initialData', 'notifications', 'activeGoals'])
      integer(payload.activeGoals, 0, 1)
      const d = payload.initialData
      fields(d, ['nativeByteLength', 'goalType', 'self', 'knownWords'])
      handle(d.self, true)
      check(d.nativeByteLength === 376 && (d.goalType === 70 || d.goalType === 71), 'Portal initialized DATA required')
      for (const key of Object.keys(d.knownWords)) {
        check(/^(?:0|2|3|[4-9]|[12][0-9]|3[0-9]|4[0-3])$/.test(key), 'Portal DATA offset required')
        u32(d.knownWords[Number(key)])
      }
      check(
        d.knownWords[0] === d.goalType &&
          d.knownWords[2] === d.self.low &&
          d.knownWords[3] === d.self.high &&
          d.knownWords[28] === 0,
        'Portal initialized identities/flags differ',
      )
      initialized(d, p.id)
      resolve({ low: d.knownWords[10]!, high: d.knownWords[11]! }, s.sourceActorId)
      notify(payload.notifications)
      for (let i = 0; i < 5; i++)
        check(
          sameHandle(payload.notifications[i]!.currentHandle, {
            low: d.knownWords[2 + i * 2]!,
            high: d.knownWords[3 + i * 2]!,
          }),
          'Portal notification differs',
        )
      goal(payload.state, 'attack')
      check(
        payload.state.actorId === p.id &&
          payload.state.frames.every(
            (f: OriginalAttackGoalState['frames'][number]) => f.goal === 70 || f.goal === 71 || f.goal === 72,
          ),
        'Portal continuation goal differs',
      )
      link(payload.cell, payload.state, 'portal')
      check(payload.activeGoals === payload.state.frames.length, 'Portal active-goal contribution differs')
      for (const f of payload.state.frames) {
        resolve(f.self, p.id)
        resolve(f.target)
        resolve(f.block)
        resolve(f.scratch)
        resolve(f.parent)
        check(f.animationAid === d.knownWords[18], 'Portal frame artwork operand differs')
      }
    }
  }
  if (npcDeath?.result.outcome === 'completed')
    check(
      !s.npcKnockdown || s.npcKnockdown.state.actorId !== npcDeath.actorId,
      'completed death cannot retain knockdown',
    )
  if (npcDeath?.result.outcome === 'completed')
    check(
      !s.npcAttacks.some(row => row.state.actorId === npcDeath.actorId) &&
        !s.fidgets.some(row => row.state.actorId === npcDeath.actorId) &&
        !s.scheduler.cells.some(row => row.lane === 'turn' && row.subject === npcDeath.actorId),
      'completed NPC death requires its exclusive body animation',
    )
  for (const cell of s.scheduler.cells) {
    // Numeric storage cannot confer a Source role without the matching payload.
    if (cell.lane === 'item-use')
      check(covered.has(cell.slot), 'item-use40 requires its defining Source checkpoint owner')
    if (
      [
        'attack',
        'pc-turn',
        'knockdown',
        'item-use',
        'fidget',
        'stun',
        'death',
        'projectile',
        'blood',
        'damage',
        'portal',
      ].includes(cell.lane)
    )
      check(covered.has(cell.slot), 'native scheduler cell has no payload')
  }
  const bodies = s.projectileBodies
  projectileBodies(bodies)
  const bodyIds = new Set<string>()
  for (const b of bodies.bodies) {
    fields(b, [
      'declaration',
      'location',
      'offset',
      'baseFlags',
      'currentAid',
      'flagsCombat',
      'flagsCombatDamage',
      'hitLoc',
      'parentWeaponId',
    ])
    const d = b.declaration
    check(projectileIds.has(d.id) && !bodyIds.has(d.id), 'projectile body/payload census differs')
    bodyIds.add(d.id)
    if (b.parentWeaponId !== null) check(ids.has(b.parentWeaponId), 'projectile weapon Reference required')
    const p = s.projectiles.find(p => p.state.actorId === d.id)!
    check(!!p.cell || b.baseFlags.includes('Destroyed'), 'retired projectile needs its Destroyed body')
    const w = p.initialData.knownWords,
      recipient = refs.get(handleKey({ low: w[4]!, high: w[5]! }))
    if (recipient === s.sourceActorId)
      check((b.flagsCombat & 8) !== 0, 'self-recipient projectile requires its critical-miss flag')
  }
  check(bodyIds.size === projectileIds.size, 'missing projectile body')
  assertOriginalBloodGoalBodies(
    s.blood,
    s.bloodBodies === null ? null : readOriginalBloodBodiesCheckpoint(s.bloodBodies),
  )
  return s
}
