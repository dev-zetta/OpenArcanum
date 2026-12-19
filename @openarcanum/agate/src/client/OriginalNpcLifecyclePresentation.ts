// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import Manager from '../shared/entity/Manager'
import type { SnapshotNpc } from './ClientNpcTypes'
import type { ResourcesSnapshot } from './ClientResourcesTypes'
import OriginalCorpsePresentation from './OriginalCorpsePresentation'
import type Sprite from './Sprite'

/** Validate duplicate public life projections before changing a map, entity or
 * sprite. Animation never supplies life; Resources and the explicit marker do. */
export function validateOriginalNpcLifecycles(
  rows: readonly SnapshotNpc[],
  resources: ResourcesSnapshot | undefined | null,
): void {
  for (const row of rows)
    if (row.sourceLifecycle) {
      const resource = resources?.actors.find(actor => actor.id === row.id)
      if (!resource || resource.life !== row.sourceLifecycle.life)
        throw new Error('Authoritative NPC lifecycle differs from Resources')
    }
}
export function validateCorpseLootTargets(
  targets: readonly { id: string; kind: string; location: readonly number[] }[] | undefined,
  rows: readonly SnapshotNpc[],
): void {
  const seen = new Set<string>()
  for (const target of targets ?? [])
    if (target.kind === 'corpse') {
      const npc = rows.find(row => row.id === target.id),
        life = npc?.sourceLifecycle
      if (
        seen.has(target.id) ||
        !life ||
        life.life !== 'dead' ||
        !life.corpseApplied ||
        life.destroyed ||
        target.location.length !== 2 ||
        target.location.some((v, i) => v !== npc!.location[i]) ||
        'items' in target ||
        'quantity' in target
      )
        throw Error('Corpse action requires its current completed public NPC lifecycle without private contents')
      seen.add(target.id)
    }
}
interface RecordEntry {
  readonly actor: Entity
  readonly base: Entity['base']
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly originalLife: PropertyDescriptor | undefined
  readonly originalLifecycle: PropertyDescriptor | undefined
  readonly corpse: OriginalCorpsePresentation
  life: NonNullable<SnapshotNpc['sourceLifecycle']>['life']
  lifecycle: NonNullable<SnapshotNpc['sourceLifecycle']>
  hidden?: Readonly<{ sprite: Sprite; visible: boolean; renderable: boolean }>
}
/** Client-session overlays only. No script state, damage, timers or actor word
 * is writable here. The existing corpse helper owns a detached Flags instance. */
export default class OriginalNpcLifecyclePresentation {
  readonly #actors = new Map<string, RecordEntry>()
  apply(
    rows: readonly SnapshotNpc[],
    entities: ReadonlyMap<string, Entity>,
    resources: ResourcesSnapshot | undefined | null,
  ): void {
    validateOriginalNpcLifecycles(rows, resources)
    const selected = rows.filter(row => row.sourceLifecycle),
      ids = new Set(selected.map(row => row.id))
    // Complete allocation checks before mutating any member of the roster.
    for (const row of selected) {
      const actor = entities.get(row.id)
      if (
        !actor ||
        actor.sourcePath !== row.id ||
        actor.base.type !== 'Npc' ||
        !Reflect.apply(Manager.prototype.captureEntityAllocation, actor.manager, [actor]).isCurrent()
      )
        throw new Error('Authoritative NPC lifecycle lost its current allocation')
    }
    for (const [id, record] of this.#actors)
      if (
        !ids.has(id) ||
        entities.get(id) !== record.actor ||
        !record.lease.isCurrent() ||
        record.actor.base !== record.base
      ) {
        this.#clear(record)
        this.#actors.delete(id)
      }
    for (const row of selected) {
      const actor = entities.get(row.id)!,
        state = row.sourceLifecycle!
      let record = this.#actors.get(row.id)
      if (!record) {
        record = {
          actor,
          base: actor.base,
          lease: Reflect.apply(Manager.prototype.captureEntityAllocation, actor.manager, [actor]),
          originalLife: Object.getOwnPropertyDescriptor(actor, 'combatLife'),
          originalLifecycle: Object.getOwnPropertyDescriptor(actor, 'originalNpcLifecycle'),
          corpse: new OriginalCorpsePresentation(),
          life: state.life,
          lifecycle: state,
        }
        this.#actors.set(row.id, record)
      }
      Object.defineProperty(actor, 'combatLife', {
        value: state.life,
        writable: true,
        enumerable: true,
        configurable: true,
      })
      record.life = state.life
      Object.defineProperty(actor, 'originalNpcLifecycle', {
        value: state,
        writable: true,
        enumerable: true,
        configurable: true,
      })
      record.lifecycle = state
      record.corpse.apply(actor, state.corpseApplied, state.destroyed)
    }
    this.refreshSprites()
  }
  /** Also called after async artwork acquisition. The same Source actor may
   * become destroyed while its original sprite is still loading. */
  refreshSprites(): void {
    for (const row of this.#actors.values()) {
      if (!row.lease.isCurrent() || row.actor.base !== row.base) continue
      const sprite = row.actor.visual?.classes.current?.sprite
      if (row.hidden && row.hidden.sprite !== sprite) row.hidden = undefined
      if (!sprite || sprite.iso.destroyed) continue
      if (row.lifecycle.destroyed) {
        row.hidden ??= Object.freeze({ sprite, visible: sprite.iso.visible, renderable: sprite.iso.renderable })
        sprite.iso.visible = false
        sprite.iso.renderable = false
      } else this.#restoreSprite(row)
    }
  }
  #restoreSprite(row: RecordEntry): void {
    const hidden = row.hidden
    row.hidden = undefined
    if (
      hidden &&
      row.lease.isCurrent() &&
      row.actor.base === row.base &&
      row.actor.visual?.classes.current?.sprite === hidden.sprite &&
      !hidden.sprite.iso.destroyed
    ) {
      const excluded =
        row.actor.scriptOff === true || row.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory'])
      if (hidden.sprite.iso.visible === false) hidden.sprite.iso.visible = hidden.visible && !excluded
      if (hidden.sprite.iso.renderable === false) hidden.sprite.iso.renderable = hidden.renderable && !excluded
    }
  }
  unavailableTarget(id: string): boolean {
    const row = this.#actors.get(id)
    // A retained row cannot grant an action against a retired/reused object.
    return (
      !!row &&
      (!row.lease.isCurrent() ||
        row.actor.sourcePath !== id ||
        row.actor.base !== row.base ||
        row.lifecycle.destroyed ||
        row.life !== 'conscious')
    )
  }
  corpseLootTarget(id: string): boolean {
    const row = this.#actors.get(id)
    return (
      !!row &&
      row.lease.isCurrent() &&
      row.actor.sourcePath === id &&
      row.actor.base === row.base &&
      row.life === 'dead' &&
      row.lifecycle.corpseApplied &&
      !row.lifecycle.destroyed &&
      row.actor.scriptOff !== true &&
      !row.base.flags.hasAny(['Off', 'DontDraw', 'Destroyed', 'Inventory'])
    )
  }
  clear(): void {
    for (const row of this.#actors.values()) this.#clear(row)
    this.#actors.clear()
  }
  #clear(row: RecordEntry): void {
    row.corpse.clear()
    this.#restoreSprite(row)
    if (
      row.lease.isCurrent() &&
      row.actor.base === row.base &&
      Object.getOwnPropertyDescriptor(row.actor, 'combatLife')?.value === row.life
    ) {
      if (row.originalLife) Object.defineProperty(row.actor, 'combatLife', row.originalLife)
      else Reflect.deleteProperty(row.actor, 'combatLife')
    }
    if (
      row.lease.isCurrent() &&
      row.actor.base === row.base &&
      Object.getOwnPropertyDescriptor(row.actor, 'originalNpcLifecycle')?.value === row.lifecycle
    ) {
      if (row.originalLifecycle) Object.defineProperty(row.actor, 'originalNpcLifecycle', row.originalLifecycle)
      else Reflect.deleteProperty(row.actor, 'originalNpcLifecycle')
    }
  }
}
