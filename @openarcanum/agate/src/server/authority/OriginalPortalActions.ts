// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import AuthorityScripts from './AuthorityScripts'
import type DoorInteractions from './DoorInteractions'
import type InventoryOwnership from './InventoryOwnership'
import type OriginalConversationState from './OriginalConversationState'
import type OriginalCalendar from './OriginalCalendar'
import { originalDateTimeHour } from './OriginalCalendar'
import { originalPortalPermission, type OriginalPortalPermissionCode } from './OriginalPortalPermission'
import {
  readOriginalObjectLockSource,
  prepareOriginalObjectLockSourceReview,
  type OriginalObjectLockContent,
} from './OriginalObjectLockContent'
import type AuthoritySourceObjectLocks from './AuthoritySourceObjectLocks'
import { readSourceObjectLockFlags, assertSourceObjectLockBindings } from './AuthoritySourceObjectLocks'
import { originalKeyAccess, type OriginalKeyItem } from './OriginalKeyAccess'
import { originalFollowerDirection, originalFollowerRotation } from './OriginalFollowerPolicy'
import { originalNearPortalAdjacent, originalNearPortalLockBypass } from './OriginalFollowerNear'
import { originalNearTileOutdoor, originalNearTargetTileBlocked } from './OriginalFollowerWorld'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
import { position, samePosition, type AuthorityEntity, type AuthorityMap, type PendingUse } from './AuthorityTypes'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityOriginalNativePortalInvocation } from './AuthorityOriginalNpcPlanningImage'

const PORTAL_FLAGS = [
  'Locked',
  'Jammed',
  'MagicallyHeld',
  'NeverLocked',
  'AlwaysLocked',
  'LockedDay',
  'LockedNight',
  'Busted',
  'Sticky',
]
export interface OriginalPortalKeyItems {
  item(id: string): OriginalKeyItem
  review(id: string): PreparedScriptParticipant
}
interface Options {
  map: AuthorityMap
  doors: DoorInteractions
  scripts: AuthorityScripts
  ownership: InventoryOwnership
  social: OriginalConversationState
  calendar: OriginalCalendar | null
  packets: ReadonlyMap<number, boolean>
  noncombat(): boolean
  keys?: OriginalPortalKeyItems
  lockContent?: OriginalObjectLockContent
}
export type OriginalPortalOwnerBindings = Pick<Options, 'map' | 'doors' | 'scripts' | 'ownership' | 'social'>
function unsupported(detail: string): never {
  throw Object.assign(new Error(`Original portal action: ${detail}`), { code: 'ORIGINAL_PORTAL_ACTION_UNSUPPORTED' })
}
interface RouteOwner {
  readonly options: Options
  readonly descriptors: PropertyDescriptorMap
}
const routeOwners = new WeakMap<object, RouteOwner>()
const objectId = (entity: AuthorityEntity) => (entity.base.type === 'Pc' ? entity.id : entity.sourcePath)

/** Live source action binding. Native goal/permission ordering runs in one
 * ScriptEngine candidate. The modern movement layer supplies cardinal arrival
 * and an instant final frame; native AP accounting, raycasts and animation
 * queue duration remain separate engine milestones. */
export default class OriginalPortalActions {
  #sourceLocks: AuthoritySourceObjectLocks | null = null
  bindSourceLocks(owner: AuthoritySourceObjectLocks): void {
    if (this.#sourceLocks) unsupported('Source lock owner already bound')
    assertSourceObjectLockBindings(owner, this.options.map, this.options.scripts, this.options.lockContent)
    this.#sourceLocks = owner
  }
  readonly #lockReads = new WeakMap<ScriptTransactionDraft, Set<AuthorityEntity>>()
  #planningInvocation:
    | (ReturnType<typeof import('./AuthorityOriginalNpcPlanningImage').readAuthorityOriginalNativePortalInvocation> & {
        readonly draft: ScriptTransactionDraft
      })
    | null = null
  private readonly readSets = new WeakMap<
    ScriptTransactionDraft,
    { checks: (() => void)[]; off: Map<string, { entity: AuthorityEntity; expected: boolean }> }
  >()
  constructor(private readonly options: Options) {
    options.doors.enableOriginalActions()
    if (!types.isProxy(options))
      routeOwners.set(this, { options, descriptors: Object.getOwnPropertyDescriptors(options) })
  }

  private readSet(draft: ScriptTransactionDraft) {
    let state = this.readSets.get(draft)
    if (!state) {
      state = { checks: [], off: new Map() }
      this.readSets.set(draft, state)
      const captured = state,
        check = () => {
          for (const check of captured.checks) check()
        }
      // One participant holds all reached read guards. Repeated native
      // permission calls must not consume the engine's participant budget.
      draft.enlist({ apply: check, rollback() {}, preflightRollback: check })
    }
    return state
  }
  private check(draft: ScriptTransactionDraft, check: () => void): void {
    this.readSet(draft).checks.push(check)
  }
  private off(entity: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    const id = objectId(entity),
      state = this.readSet(draft),
      expected = draft.objectIsOff(id)
    let row = state.off.get(id)
    if (!row) {
      const previous = Object.getOwnPropertyDescriptor(entity, 'scriptOff'),
        baseline = entity.scriptOff ?? entity.base.flags.has('Off')
      if (previous && !('value' in previous)) unsupported('Off projection must be an own data field')
      row = { entity, expected }
      state.off.set(id, row)
      const captured = row
      this.check(draft, () => {
        const actual = Object.getOwnPropertyDescriptor(entity, 'scriptOff'),
          wanted =
            captured.expected === baseline
              ? previous
              : {
                  value: captured.expected,
                  writable: true,
                  configurable: true,
                  enumerable: previous?.enumerable ?? true,
                }
        if (
          actual?.value !== wanted?.value ||
          actual?.get !== wanted?.get ||
          actual?.set !== wanted?.set ||
          actual?.writable !== wanted?.writable ||
          actual?.enumerable !== wanted?.enumerable ||
          actual?.configurable !== wanted?.configurable ||
          (entity.scriptOff ?? entity.base.flags.has('Off')) !== captured.expected
        )
          unsupported('selected Off projection changed')
      })
    } else if (row.entity !== entity) unsupported('Off object allocation changed')
    row.expected = expected
    return expected
  }
  private refreshOff(draft: ScriptTransactionDraft): void {
    for (const [id, row] of this.readSet(draft).off) row.expected = draft.objectIsOff(id)
  }

  supports(id: string): boolean {
    const state = this.options.doors.states.get(id)
    return !!state && !!this.options.doors.sourcePortal(id, state.entity.map)
  }

  prepare(pending: PendingUse, actor: AuthorityEntity) {
    const { doors, scripts } = this.options
    if (
      actor.base.type === 'Pc' &&
      (actor.spell?.flags.hasAny(['Stoned', 'Polymorphed']) || actor.critter?.flags?.hasAny(['Stunned', 'Paralyzed']))
    ) {
      throw Object.assign(new Error('The original player click entry forbids Portal Use in this condition'), {
        code: 'ACTOR_UNAVAILABLE',
      })
    }
    doors.validateApproach(pending, actor, actor.map)
    const state = doors.states.get(pending.targetId)!
    return scripts.preparePortalGoal(state.id, actor, state.open ? 'close' : 'open', (draft, invoke) => {
      this.capture(actor, state.entity, draft)
      const call = (slot: 1 | 3) => {
        const allowed = invoke(slot)
        this.refreshOff(draft)
        return allowed
      }
      const available = () => !this.off(state.entity, draft) && !state.entity.base.flags.has('Destroyed')
      const actorAvailable = () => !this.off(actor, draft) && !actor.base.flags.hasAny(['Destroyed', 'Inventory'])
      const stationary = () => this.pose(actor, state.entity, draft)
      return {
        isPortal: () => {
          stationary()
          return state.entity.base.type === 'Portal' && available()
        },
        isClosedIdle: () => !state.open,
        isAvailable: available,
        actorCanOpen: () => {
          stationary()
          return actor.base.type === 'Pc' || this.options.packets.get(actor.npc?.aiData as number) === true
        },
        permission: () => this.permission(actor, state.entity, draft, () => call(3)) === 0,
        use: () => {
          stationary()
          if (!this.options.noncombat()) unsupported('native Use AP accounting during combat')
          const checkCombat = () => {
            if (!this.options.noncombat()) unsupported('noncombat action scope changed')
          }
          this.check(draft, checkCombat)
          if (!actorAvailable()) return false
          if (!this.useGeometry(actor, state.entity, draft)) return false
          return call(1)
        },
        canClose: () => available() && !state.entity.portal!.flags.has('MagicallyHeld'),
        queueAnimation: open => {
          stationary()
          if (!actorAvailable()) unsupported('actor became unavailable before the default frame')
          if (state.entity.portal!.flags.has('Busted')) unsupported('damaged Portal artwork lifecycle')
          if (!open) this.captureCloseOccupancy(actor.map, state.entity, draft)
          doors.stageGoalFrame(pending, actor, actor.map, open, draft)
        },
      }
    })
  }

  /** Near has a single permission call, never a Use hook or final frame. */
  preparePermission(actor: AuthorityEntity, portal: AuthorityEntity, rotation: number) {
    if (!this.supports(portal.sourcePath)) unsupported('unreviewed source Portal')
    return this.options.scripts.preparePortalPermission(portal.sourcePath, actor, (draft, unlock) => {
      this.capture(actor, portal, draft)
      return this.permission(
        actor,
        portal,
        draft,
        () => {
          const allowed = unlock()
          this.refreshOff(draft)
          return allowed
        },
        rotation,
      )
    })
  }

  /** Genuine source-route owner pairing, independent of any native callback. */
  assertRouteBindings(expected: Pick<Options, 'map' | 'doors' | 'scripts' | 'ownership' | 'social'>): void {
    const captured = routeOwners.get(this)
    if (
      !captured ||
      this.options !== captured.options ||
      Object.getPrototypeOf(this) !== OriginalPortalActions.prototype
    )
      unsupported('genuine Portal action owner required')
    for (const key of Reflect.ownKeys(routeMethodTable)) {
      if (key === 'constructor') continue
      const expected = Reflect.get(routeMethodTable, key) as PropertyDescriptor,
        actual = Object.getOwnPropertyDescriptor(OriginalPortalActions.prototype, key)
      if (
        Object.hasOwn(this, key) ||
        !actual ||
        actual.value !== expected.value ||
        actual.get !== expected.get ||
        actual.set !== expected.set ||
        actual.writable !== expected.writable ||
        actual.configurable !== expected.configurable ||
        actual.enumerable !== expected.enumerable
      )
        unsupported('Portal permission method was replaced')
    }
    const current = Object.getOwnPropertyDescriptors(this.options)
    if (Reflect.ownKeys(current).length !== Reflect.ownKeys(captured.descriptors).length)
      unsupported('Portal owner options changed')
    for (const key of Reflect.ownKeys(captured.descriptors)) {
      const before = Reflect.get(captured.descriptors, key) as PropertyDescriptor,
        after = Reflect.get(current, key) as PropertyDescriptor | undefined
      if (
        !Object.hasOwn(before, 'value') ||
        !after ||
        after.value !== before.value ||
        after.writable !== before.writable ||
        after.enumerable !== before.enumerable ||
        after.configurable !== before.configurable ||
        after.get !== before.get ||
        after.set !== before.set
      )
        unsupported('Portal permission supplier changed')
    }
    for (const key of ['map', 'doors', 'scripts', 'ownership', 'social'] as const)
      if (this.options[key] !== expected[key]) unsupported('Portal permission belongs to another source tuple')
  }
  /** Same-draft4AEB70. Source route admission supplies its exact controlled PC
   * only for genuine Scripts world authentication; the actual mover stays NPC. */
  permissionInDraft(
    actor: AuthorityEntity,
    portal: AuthorityEntity,
    rotation: number,
    draft: ScriptTransactionDraft,
    player: AuthorityEntity,
  ): OriginalPortalPermissionCode {
    return draft.guard(() => {
      if (!routeOwners.has(this) || !this.supports(portal.sourcePath)) unsupported('unreviewed source Portal route')
      if (!Number.isInteger(rotation) || rotation < 0 || rotation > 7)
        unsupported('native traversal direction required')
      this.capture(actor, portal, draft)
      return this.permission(
        actor,
        portal,
        draft,
        () => {
          const allowed = portalUnlockInDraft.call(this.options.scripts, portal.sourcePath, actor, player, draft)
          this.refreshOff(draft)
          return allowed
        },
        rotation,
      )
    })
  }
  /** The real Native image owns actor pose and complete Portal source facts.
   * Reuse4AEB70 and actual Unlock3 without freezing a moving actor as a Route
   * object or requiring an interactive Door controller for a Window Portal. */
  permissionFromNative(
    token: AuthorityOriginalNativePortalInvocation,
    draft: ScriptTransactionDraft,
  ): OriginalPortalPermissionCode {
    if (this.#planningInvocation) unsupported('Native Portal permission is nonreentrant')
    const read = (
        require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
      ).readAuthorityOriginalNativePortalInvocation,
      claim = read(token, this, draft)
    if (claim.operation !== 'permission') unsupported('Native Portal permission invocation required')
    routeBindings.call(this, claim.bindings)
    return draft.guard(() => {
      claim.validate()
      this.#planningInvocation = { ...claim, draft }
      try {
        const result = this.permission(
          claim.actor,
          claim.portal,
          draft,
          () => {
            const allowed = portalUnlockInDraft.call(
              this.options.scripts,
              claim.portal.sourcePath,
              claim.actor,
              claim.player,
              draft,
            )
            this.refreshOff(draft)
            claim.validate()
            return allowed
          },
          claim.rotation,
        )
        claim.validate()
        routeBindings.call(this, claim.bindings)
        return result
      } finally {
        this.#planningInvocation = null
      }
    })
  }
  /** Read-only default permission for an actual PC planning image. The image
   * has reserved the absent Unlock attachment; no script or Use is granted. */
  permissionFromPcPlanning(
    token: import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcPortalInvocation,
    draft: ScriptTransactionDraft,
  ): OriginalPortalPermissionCode {
    if (this.#planningInvocation) unsupported('Portal permission is nonreentrant')
    const claim = (
      require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
    ).readAuthorityOriginalPcPortalInvocation(token, this, draft)
    routeBindings.call(this, claim.bindings)
    return draft.guard(() => {
      claim.validate()
      this.#planningInvocation = { ...claim, draft }
      try {
        const result = this.permission(
          claim.actor,
          claim.portal,
          draft,
          () => {
            const allowed = portalUnlockInDraft.call(
              this.options.scripts,
              claim.portal.sourcePath,
              claim.actor,
              claim.player,
              draft,
            )
            this.refreshOff(draft)
            claim.validate()
            return allowed
          },
          claim.rotation,
        )
        claim.validate()
        routeBindings.call(this, claim.bindings)
        return result
      } finally {
        this.#planningInvocation = null
      }
    })
  }
  /** Separate capability from permission: only a retained PC image joined to
   * the defining World's selected428A10 scope may invoke the actual Use hook. */
  useFromPcItemUse(
    token: import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcPortalUseInvocation,
    draft: ScriptTransactionDraft,
  ): boolean {
    if (this.#planningInvocation) unsupported('PC Portal Use is nonreentrant')
    const claim = (
      require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
    ).readAuthorityOriginalPcPortalUseInvocation(token, this, draft)
    if (claim.operation !== 'use') unsupported('PC Portal Use invocation required')
    routeBindings.call(this, claim.bindings)
    return draft.guard(() => {
      claim.validate()
      this.#planningInvocation = { ...claim, draft }
      try {
        this.pose(claim.actor, claim.portal, draft)
        const allowed = portalUseInDraft.call(
          this.options.scripts,
          claim.portal.sourcePath,
          claim.actor,
          claim.player,
          draft,
        )
        this.refreshOff(draft)
        claim.validate()
        routeBindings.call(this, claim.bindings)
        return allowed
      } finally {
        this.#planningInvocation = null
      }
    })
  }
  /** Native428A10 has already performed4B7CD0 and425840. Only its selected,
   * token-bound Use scope can invoke the current attachment in this draft. */
  useFromNative(token: AuthorityOriginalNativePortalInvocation, draft: ScriptTransactionDraft): boolean {
    if (this.#planningInvocation) unsupported('Native Portal use is nonreentrant')
    const read = (
        require('./AuthorityOriginalNpcPlanningImage') as typeof import('./AuthorityOriginalNpcPlanningImage')
      ).readAuthorityOriginalNativePortalInvocation,
      claim = read(token, this, draft)
    if (claim.operation !== 'use') unsupported('Native Portal Use invocation required')
    routeBindings.call(this, claim.bindings)
    return draft.guard(() => {
      claim.validate()
      this.#planningInvocation = { ...claim, draft }
      try {
        this.pose(claim.actor, claim.portal, draft)
        const allowed = portalUseInDraft.call(
          this.options.scripts,
          claim.portal.sourcePath,
          claim.actor,
          claim.player,
          draft,
        )
        this.refreshOff(draft)
        claim.validate()
        routeBindings.call(this, claim.bindings)
        return allowed
      } finally {
        this.#planningInvocation = null
      }
    })
  }
  private pose(actor: AuthorityEntity, portal: AuthorityEntity, draft: ScriptTransactionDraft): void {
    const native = this.#planningInvocation
    if (native) {
      if (native.actor !== actor || native.portal !== portal || native.draft !== draft)
        unsupported('Native Portal invocation tuple changed')
      native.validate()
      // The explicit traversal direction makes the Native actor's physical
      // LOCATION unnecessary here. Its actual staged pose is owned by the
      // retained Native/Ground image, including later movement and undo.
      draft.stationaryObjectPose(objectId(actor))
      const pose = draft.stationaryObjectPose(objectId(portal))
      if (
        pose.mapId !== portal.map.id ||
        !samePosition([...pose.location], position(portal)) ||
        actor.map !== portal.map ||
        !sameAuthorityWorld(this.options.map, actor.map)
      )
        unsupported('Native Portal left its admitted map/pose')
      return
    }
    for (const entity of [actor, portal]) {
      const pose = draft.stationaryObjectPose(objectId(entity))
      if (pose.mapId !== entity.map.id || !samePosition([...pose.location], position(entity)))
        unsupported('pending placement is outside this action geometry')
    }
    if (actor.map !== portal.map || !sameAuthorityWorld(this.options.map, actor.map))
      unsupported('actor and Portal left their authority map')
  }

  private permission(
    actor: AuthorityEntity,
    portal: AuthorityEntity,
    draft: ScriptTransactionDraft,
    unlock: () => boolean,
    traversalRotation?: number,
  ): OriginalPortalPermissionCode {
    this.pose(actor, portal, draft)
    const portalFlags = () => {
      if (this.#sourceLocks) return readSourceObjectLockFlags(this.#sourceLocks, portal, draft)
      const content = this.options.lockContent
      if (content) {
        const source = readOriginalObjectLockSource(content, portal)
        if (!source || source.type !== 'Portal' || !source.lockable)
          unsupported('actual byte-backed Portal lock fields required')
        let held = this.#lockReads.get(draft)
        if (!held) {
          held = new Set()
          this.#lockReads.set(draft, held)
        }
        if (!held.has(portal)) {
          draft.enlist(prepareOriginalObjectLockSourceReview(content, portal))
          held.add(portal)
        }
        return source.fields.flags.value >>> 0
      }
      let value = 0
      for (const flag of portal.portal!.flags) {
        const bit = PORTAL_FLAGS.indexOf(flag)
        if (bit < 0) unsupported(`unreviewed Portal flag ${flag}`)
        value |= 2 ** bit
      }
      return value
    }
    return originalPortalPermission({
      readFlags: portalFlags,
      actorType: () => (actor.base.type === 'Pc' ? 15 : actor.base.type === 'Npc' ? 16 : -1),
      unlock,
      hasPcLeader: () => this.options.social.pcLeaderId(objectId(actor), draft) !== null,
      indoorToOutdoorBypass: () => {
        this.pose(actor, portal, draft)
        const raw = portal.visual!.getCurrent().rawId!
        const portalRotation = (raw >>> 11) & 7,
          adjacent = originalNearPortalAdjacent(position(portal), portalRotation)
        return originalNearPortalLockBypass({
          actorType: actor.base.type === 'Pc' ? 'pc' : 'npc',
          hasPcLeader:
            actor.base.type === 'Npc' ? this.options.social.pcLeaderId(objectId(actor), draft) !== null : undefined,
          alwaysLocked: false,
          portalRotation,
          traversalRotation:
            traversalRotation ?? originalFollowerRotation(originalFollowerDirection(position(actor), position(portal))),
          portalOutdoor: originalNearTileOutdoor(this.tile(actor.map, position(portal), draft)),
          adjacentOutdoor: originalNearTileOutdoor(this.tile(actor.map, adjacent, draft)),
        })
      },
      hour: () => {
        if (!this.options.calendar) unsupported('reviewed original calendar is unavailable')
        const calendar = this.options.calendar,
          before = JSON.stringify(calendar.snapshot())
        const check = () => {
          if (this.options.calendar !== calendar || JSON.stringify(calendar.snapshot()) !== before)
            unsupported('selected original calendar changed')
        }
        this.check(draft, check)
        return originalDateTimeHour(calendar.dateTimeAt(draft.gameClockMs()))
      },
      readKeyID: () => portal.portal!.keyID,
      hasKey: lockId => this.hasKey(actor, lockId, draft),
    })
  }

  private tile(map: AuthorityMap, point: readonly [number, number], draft: ScriptTransactionDraft): unknown {
    const tile = map.getTile(...point)
    originalNearTargetTileBlocked(tile)
    // Pin only the source floor projection, excluding mutable object buckets.
    const keys = ['type', 'originalArtId', 'outdoor', 'blocked', 'originalBlocking'] as const
    const fields = keys.map(key => ({
      key,
      value: Reflect.get(tile as object, key),
      descriptor: Object.getOwnPropertyDescriptor(tile as object, key),
    }))
    const blocking = Reflect.get(tile as object, 'originalBlocking') as object
    const blockingFields = Object.getOwnPropertyDescriptors(blocking)
    const check = () => {
      if (map.getTile(...point) !== tile) unsupported('selected source floor changed')
      for (const row of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(tile as object, row.key)
        if (
          Reflect.get(tile as object, row.key) !== row.value ||
          descriptor?.value !== row.descriptor?.value ||
          descriptor?.get !== row.descriptor?.get ||
          descriptor?.set !== row.descriptor?.set ||
          descriptor?.writable !== row.descriptor?.writable ||
          descriptor?.enumerable !== row.descriptor?.enumerable ||
          descriptor?.configurable !== row.descriptor?.configurable
        )
          unsupported('selected source floor metadata changed')
      }
      if (Reflect.ownKeys(blocking).length !== Reflect.ownKeys(blockingFields).length)
        unsupported('source floor blocking metadata changed')
      for (const key of Reflect.ownKeys(blockingFields)) {
        const before = Reflect.get(blockingFields, key) as PropertyDescriptor,
          after = Object.getOwnPropertyDescriptor(blocking, key)
        if (
          !after ||
          after.value !== before.value ||
          after.get !== before.get ||
          after.set !== before.set ||
          after.writable !== before.writable ||
          after.enumerable !== before.enumerable ||
          after.configurable !== before.configurable
        )
          unsupported('source floor blocking metadata changed')
      }
    }
    this.check(draft, check)
    return tile
  }

  private useGeometry(actor: AuthorityEntity, portal: AuthorityEntity, draft: ScriptTransactionDraft): boolean {
    const from = position(actor),
      to = position(portal)
    if (Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) !== 1) return false
    const map = actor.map
    if (
      originalNearTargetTileBlocked(this.tile(map, from, draft)) ||
      originalNearTargetTileBlocked(this.tile(map, to, draft))
    )
      return false
    const manager = map.entityManager
    const colliders = () =>
      [...manager.entities].filter(([, entity]) =>
        ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(entity.base.type),
      )
    const registryRows = colliders()
    const rows = registryRows.map(([, entity]) => ({
      entity,
      map: entity.map,
      base: entity.base,
      flags: entity.base.flags,
      values: JSON.stringify([...entity.base.flags]),
      location: entity.base.location,
      point: position(entity),
      portalOpen: entity.portalOpen,
    }))
    const blocked = rows.some(
      row =>
        row.entity !== actor &&
        row.entity !== portal &&
        row.map === map &&
        ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(row.base.type) &&
        samePosition(row.point, to) &&
        !row.flags.hasAny(['Destroyed', 'Inventory', 'NoBlock']) &&
        !this.off(row.entity, draft) &&
        !(row.base.type === 'Portal' && row.entity.portalOpen === true),
    )
    const check = () => {
      const current = colliders()
      if (
        map.entityManager !== manager ||
        current.length !== registryRows.length ||
        current.some(([id, entity], index) => id !== registryRows[index]![0] || entity !== registryRows[index]![1])
      )
        unsupported('Use collision registry changed')
      for (const row of rows)
        if (
          row.entity.map !== row.map ||
          row.entity.base !== row.base ||
          row.entity.base.flags !== row.flags ||
          JSON.stringify([...row.flags]) !== row.values ||
          row.entity.base.location !== row.location ||
          !samePosition(position(row.entity), row.point) ||
          (row.entity !== portal && row.entity.portalOpen !== row.portalOpen)
        )
          unsupported('Use collision geometry changed')
    }
    this.check(draft, check)
    return !blocked
  }

  private hasKey(actor: AuthorityEntity, lockId: number, draft: ScriptTransactionDraft): boolean {
    const { scripts, ownership, social, keys } = this.options
    scripts.engine.assertDraft(draft)
    const entity = (id: string) => {
      const row = authorityEntities(this.options.map).find(value => objectId(value) === id)
      if (!row || !sameAuthorityWorld(this.options.map, row.map)) unsupported(`unknown party inventory owner ${id}`)
      return row
    }
    const selected = new Map<string, string>()
    return originalKeyAccess(
      {
        actorType: id => {
          const type = entity(id).base.type
          if (type !== 'Pc' && type !== 'Npc') unsupported('key holder is not a critter')
          return type === 'Pc' ? 15 : 16
        },
        pcLeaderId: id => social.pcLeaderId(id, draft),
        leaderId: id => social.leaderId(id, draft),
        activeFollowers: id => social.activeFollowers(id, draft),
        inventory: id => {
          // Lazily enlist the existing sole ownership candidate, including
          // earlier transfers/destruction. Native lock0 never reads inventory.
          ownership.beginItemLifecycle(draft)
          const holder = entity(id),
            view = ownership.inventoryOwnerView(id, draft)
          if (view.entity !== holder) unsupported('key inventory holder allocation changed')
          for (const row of view.entries) selected.set(row.id, holder.sourcePath)
          return { count: view.inventoryIndex, entries: view.entries }
        },
        item: id => {
          const view = ownership.itemView(id, draft),
            holder = selected.get(id)
          if (
            !view ||
            view.destroyed ||
            !holder ||
            view.parent !== holder ||
            view.entity.map.entityManager.entities.get(view.entity.id) !== view.entity ||
            !sameAuthorityWorld(this.options.map, view.entity.map)
          )
            unsupported('key item/list ownership is not reciprocal')
          if (!['Key', 'KeyRing', 'Keyring'].includes(view.entity.base.type)) return { type: 'Other' }
          if (!keys) unsupported('fixed key source profile is unavailable')
          const review = keys.review(id)
          this.check(draft, () => {
            review.apply()
          })
          return keys.item(id)
        },
      },
      objectId(actor),
      lockId,
    )
  }

  private capture(actor: AuthorityEntity, portal: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.options.scripts.engine.assertDraft(draft)
    this.pose(actor, portal, draft)
    const sourceCheck = () => {
      if (!this.options.doors.sourcePortal(portal.sourcePath, portal.map)) unsupported('selected source Portal changed')
    }
    sourceCheck()
    this.check(draft, sourceCheck)
    const rows = [actor, portal].map(entity => ({
      entity,
      id: entity.id,
      sourcePath: entity.sourcePath,
      map: entity.map,
      base: entity.base,
      type: entity.base.type,
      prototype: entity.base.prototype,
      location: entity.base.location,
      point: position(entity),
      flags: entity.base.flags,
      baseFlags: JSON.stringify([...entity.base.flags]),
      portal: entity.portal,
      portalFlags: entity.portal?.flags,
      flagValues: entity.portal ? JSON.stringify([...entity.portal.flags]) : null,
      keyId: entity.portal?.keyID,
      npc: entity.npc,
      aiData: entity.npc?.aiData,
      spell: entity.spell,
      spellFlags: entity.spell?.flags,
      spellValues: entity.spell ? JSON.stringify([...entity.spell.flags]) : null,
      critter: entity.critter,
      critterFlags: entity.critter?.flags,
      critterValues: entity.critter?.flags
        ? JSON.stringify(
            [...entity.critter.flags].filter(
              flag => flag !== 'CheckReactionBad' && flag !== 'CheckAlignGood' && flag !== 'CheckAlignBad',
            ),
          )
        : null,
    }))
    const check = () => {
      for (const row of rows) {
        const entity = row.entity
        if (
          entity.id !== row.id ||
          entity.sourcePath !== row.sourcePath ||
          entity.map !== row.map ||
          entity.base !== row.base ||
          entity.map.entityManager.entities.get(entity.id) !== entity ||
          entity.base.type !== row.type ||
          entity.base.prototype !== row.prototype ||
          entity.base.location !== row.location ||
          !samePosition(position(entity), row.point) ||
          entity.base.flags !== row.flags ||
          JSON.stringify([...entity.base.flags]) !== row.baseFlags ||
          entity.portal !== row.portal ||
          entity.portal?.flags !== row.portalFlags ||
          (entity.portal ? JSON.stringify([...entity.portal.flags]) : null) !== row.flagValues ||
          entity.portal?.keyID !== row.keyId ||
          entity.npc !== row.npc ||
          entity.npc?.aiData !== row.aiData ||
          entity.spell !== row.spell ||
          entity.spell?.flags !== row.spellFlags ||
          (entity.spell ? JSON.stringify([...entity.spell.flags]) : null) !== row.spellValues ||
          entity.critter !== row.critter ||
          entity.critter?.flags !== row.critterFlags ||
          (entity.critter?.flags
            ? JSON.stringify(
                [...entity.critter.flags].filter(
                  flag => flag !== 'CheckReactionBad' && flag !== 'CheckAlignGood' && flag !== 'CheckAlignBad',
                ),
              )
            : null) !== row.critterValues
        )
          unsupported('selected action objects changed')
      }
    }
    this.check(draft, check)
  }

  private captureCloseOccupancy(map: AuthorityMap, portal: AuthorityEntity, draft: ScriptTransactionDraft): void {
    const registry = map.entityManager.entities,
      registryRows = [...registry],
      point = position(portal)
    const rows = [...registry.values()]
      .filter(
        entity =>
          entity !== portal &&
          entity.map === map &&
          entity.base &&
          ['Pc', 'Npc', 'Scenery', 'Container', 'Portal'].includes(entity.base.type),
      )
      .map(entity => {
        const flags = entity.base.flags,
          location = entity.base.location,
          current = position(entity),
          ignored = flags.hasAny(['Destroyed', 'Inventory', 'NoBlock'])
        // Capture the complete occupancy universe, but charge candidate Off
        // reads only for actual blockers at this Portal. Far poses/flags remain
        // guarded so a later entrant cannot invalidate this empty-tile result.
        return {
          entity,
          flags,
          values: JSON.stringify([...flags]),
          location,
          point: current,
          off: !ignored && samePosition(current, point) ? this.off(entity, draft) : undefined,
        }
      })
    if (rows.some(row => row.off === false)) unsupported('cannot close an occupied Portal tile')
    const check = () => {
      if (
        map.entityManager.entities !== registry ||
        registry.size !== registryRows.length ||
        [...registry].some(
          ([id, entity], index) => id !== registryRows[index]![0] || entity !== registryRows[index]![1],
        )
      )
        unsupported('close occupancy universe changed')
      for (const row of rows)
        if (
          registry.get(row.entity.id) !== row.entity ||
          row.entity.map !== map ||
          row.entity.base.flags !== row.flags ||
          JSON.stringify([...row.entity.base.flags]) !== row.values ||
          row.entity.base.location !== row.location ||
          !samePosition(position(row.entity), row.point) ||
          (row.off !== undefined && (row.entity.scriptOff ?? row.entity.base.flags.has('Off')) !== row.off)
        )
          unsupported('close occupancy changed')
    }
    this.check(draft, check)
  }
}

// Captured after initialization: own method shadows cannot grant route permission.
const routeMethodTable = Object.getOwnPropertyDescriptors(OriginalPortalActions.prototype)
const portalUnlockInDraft = AuthorityScripts.prototype.invokePortalUnlockInDraft
const portalUseInDraft = AuthorityScripts.prototype.invokePortalUseInDraft
const routeBindings = OriginalPortalActions.prototype.assertRouteBindings
const nativePermission = OriginalPortalActions.prototype.permissionFromNative
const nativeUse = OriginalPortalActions.prototype.useFromNative
export function invokeOriginalNativePortalPermission(
  owner: OriginalPortalActions,
  token: AuthorityOriginalNativePortalInvocation,
  draft: ScriptTransactionDraft,
): OriginalPortalPermissionCode {
  return Reflect.apply(nativePermission, owner, [token, draft])
}
export function invokeOriginalNativePortalUse(
  owner: OriginalPortalActions,
  token: AuthorityOriginalNativePortalInvocation,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(nativeUse, owner, [token, draft])
}
export function assertOriginalPortalRouteBindings(
  owner: OriginalPortalActions,
  expected: Pick<Options, 'map' | 'doors' | 'scripts' | 'ownership' | 'social'>,
): void {
  if (!routeOwners.has(owner)) unsupported('genuine Portal action owner required')
  routeBindings.call(owner, expected)
}

const pcPlanningPermission = OriginalPortalActions.prototype.permissionFromPcPlanning
export function invokeOriginalPcPlanningPortalPermission(
  owner: OriginalPortalActions,
  token: import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcPortalInvocation,
  draft: ScriptTransactionDraft,
): OriginalPortalPermissionCode {
  return Reflect.apply(pcPlanningPermission, owner, [token, draft])
}
const pcItemUsePortalUse = OriginalPortalActions.prototype.useFromPcItemUse
export function invokeOriginalPcItemUsePortalUse(
  owner: OriginalPortalActions,
  token: import('./AuthorityOriginalNpcPlanningImage').AuthorityOriginalPcPortalUseInvocation,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(pcItemUsePortalUse, owner, [token, draft])
}
