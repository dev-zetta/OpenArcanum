import type DoorInteractions from './DoorInteractions'
import type AuthorityScripts from './AuthorityScripts'
import type OriginalPortalActions from './OriginalPortalActions'
import {
  failure,
  position,
  samePosition,
  near,
  integer,
  type AuthorityMap,
  type AuthorityEntity,
  type AiDoorTarget,
  type Outcome,
  type Position,
  type AiDoorNavigation,
} from './AuthorityTypes'
import { findAiDoorPath } from './AiDoorPath'
import { sameAuthorityWorld } from './AuthorityWorldScope'

/** One synchronous server action shared by every autonomous movement intent.
 * Permission and route planning never edit a portal. Unlock/Use hooks and the
 * idempotent opening commit together; this action never toggles an open door. */
export default class AiDoorActions implements AiDoorNavigation {
  constructor(
    private readonly map: AuthorityMap,
    private readonly doors: DoorInteractions,
    private readonly scripts: AuthorityScripts,
    private readonly packets: ReadonlyMap<number, boolean>,
    private readonly mutated: () => void,
    private readonly original?: OriginalPortalActions,
  ) {}
  private actorPresent(actor: AuthorityEntity): boolean {
    return (
      this.map.entityManager.entities.get(actor.id) === actor &&
      actor.map === this.map &&
      actor.base.type === 'Npc' &&
      !actor.base.flags.hasAny(['Destroyed', 'Inventory']) &&
      !(actor.scriptOff ?? actor.base.flags.has('Off'))
    )
  }
  private permitted(actor: AuthorityEntity): boolean {
    return this.actorPresent(actor) && integer(actor.npc?.aiData) && this.packets.get(actor.npc.aiData) === true
  }
  /** Candidate validation must not use the live actor's Off bit or occupants:
   * both are replaced by the world checkpoint before the pending action runs. */
  canRestorePending(actor: AuthorityEntity, target: AiDoorTarget, candidateMap: AuthorityMap = actor.map): boolean {
    const state = this.doors.states.get(target.id)
    if (
      this.map.entityManager.entities.get(actor.id) !== actor ||
      candidateMap !== this.map ||
      !sameAuthorityWorld(this.map, actor.map) ||
      actor.base.type !== 'Npc' ||
      !integer(actor.npc?.aiData) ||
      this.packets.get(actor.npc.aiData) !== true ||
      !state ||
      state.entity.map !== this.map ||
      !this.doors.present(state) ||
      !samePosition(position(state.entity), target.location)
    )
      return false
    if (this.original?.supports(state.id)) return !!this.doors.sourcePortal(state.id, candidateMap)
    const policy = this.doors.policy(state)
    return !policy.code && !policy.locked
  }
  doorAt(_actor: AuthorityEntity, x: number, y: number): AiDoorTarget | null {
    const tile = this.map.getTile(x, y)
    const portals = tile?.Portal
    if (!portals || typeof portals !== 'object') return null
    const candidates = [...this.doors.states.values()].filter(
      state =>
        state.entity.map === this.map &&
        this.doors.present(state) &&
        state.entity.base.location.x === x &&
        state.entity.base.location.y === y &&
        portals[state.entity.id] === state.entity,
    )
    if (candidates.length !== 1) return null
    return { id: candidates[0].id, location: [x, y] }
  }
  canPlan(actor: AuthorityEntity, x: number, y: number): boolean {
    if (!this.permitted(actor)) return false
    const target = this.doorAt(actor, x, y),
      state = target && this.doors.states.get(target.id)
    if (!state) return false
    if (this.original?.supports(state.id)) {
      // Planning grants no permission and invokes no script. A reached Unlock
      // may alter party/key state; only arrival can evaluate that candidate.
      if (!this.doors.sourcePortal(state.id, this.map)) return false
    } else {
      const policy = this.doors.policy(state)
      if (policy.code || policy.locked) return false
    }
    const tile = this.map.getTile(x, y)
    if (!tile?.type || tile.blocked) return false
    // A door must not make a colocated wall, actor, crate or second portal
    // disappear from the planning grid. Off/NoBlock retain normal collision.
    for (const type of ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container']) {
      const bucket = tile[type]
      if (!bucket || typeof bucket !== 'object') continue
      for (const entity of Object.values(bucket) as AuthorityEntity[]) {
        if (
          entity === state.entity ||
          entity === actor ||
          entity.map !== this.map ||
          this.map.entityManager.entities.get(entity.id) !== entity ||
          entity.base.flags.hasAny(['Destroyed', 'Inventory']) ||
          (entity.scriptOff ?? entity.base.flags.has('Off'))
        )
          continue
        if (entity.base.type === 'Portal' && entity.portalOpen === false) return false
        if (!entity.base.flags.has('NoBlock') && !(entity.base.type === 'Portal' && entity.portalOpen === true))
          return false
      }
    }
    return true
  }
  findPath(
    actor: AuthorityEntity,
    origin: Position,
    target: Position,
    canOpen: boolean,
    arrivalRadius = 0,
    canTraverse?: (x: number, y: number) => boolean,
  ): Position[] {
    return findAiDoorPath(
      this.map,
      origin,
      target,
      (x, y) => canOpen && this.canPlan(actor, x, y),
      arrivalRadius,
      canTraverse,
    )
  }
  ensureOpen(actor: AuthorityEntity, target: AiDoorTarget): Outcome<{ opened: boolean }> {
    const state = this.doors.states.get(target.id)
    if (
      !state ||
      state.entity.map !== this.map ||
      !this.doors.present(state) ||
      !samePosition(position(state.entity), target.location)
    )
      return failure('TARGET_CHANGED', 'NPC door target changed')
    if (
      !this.actorPresent(actor) ||
      !near(position(actor), target.location) ||
      samePosition(position(actor), target.location)
    )
      return failure('OUT_OF_RANGE', 'NPC must stand beside the door')
    if (this.original?.supports(state.id)) {
      if (state.open) return { opened: false }
      let prepared: ReturnType<OriginalPortalActions['prepare']> | undefined
      try {
        prepared = this.original.prepare(
          { targetId: state.id, entity: state.entity, location: target.location, expectedOpen: false },
          actor,
        )
        prepared.transaction.commit()
      } catch (error) {
        prepared?.transaction.rollback()
        return failure('SCRIPT_FAULT', error instanceof Error ? error.message : String(error))
      }
      prepared.transaction.flushEffects()
      try {
        this.mutated()
      } catch (error) {
        console.error(
          'Committed NPC Portal publication failed:',
          error instanceof Error ? error.message : String(error),
        )
      }
      return prepared.result.outcome === 'queued'
        ? { opened: true }
        : failure('SCRIPT_VETO', 'NPC Portal goal suppressed opening')
    }
    if (!this.canPlan(actor, ...target.location))
      return failure('DOOR_DENIED', 'NPC packet or door policy forbids opening')
    if (state.open) return { opened: false }
    const prepared = this.doors.prepareApply(
      { targetId: state.id, entity: state.entity, location: target.location, expectedOpen: false },
      actor,
      this.map,
    )
    if (prepared.code !== undefined) return prepared
    let hooks: ReturnType<AuthorityScripts['prepareNpcDoor']> = null
    try {
      hooks = this.scripts.prepareNpcDoor(state.id, actor)
      hooks?.commit()
      const allowed =
        (!hooks || hooks.runDefault) &&
        this.canPlan(actor, ...target.location) &&
        this.scripts.canRunAi(actor.sourcePath)
      if (allowed) prepared.transaction.apply()
      // A completed veto retains permitted script effects, but consumes no
      // movement. Faults in either hook have already discarded the candidate.
      this.mutated()
      hooks?.flushEffects()
      return allowed ? { opened: true } : failure('SCRIPT_VETO', 'NPC door script or actor state suppressed opening')
    } catch (error) {
      prepared.transaction.rollback()
      hooks?.rollback()
      return failure('SCRIPT_FAULT', error instanceof Error ? error.message : String(error))
    }
  }
}
