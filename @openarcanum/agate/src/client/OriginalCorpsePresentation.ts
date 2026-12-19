// SPDX-License-Identifier: GPL-3.0-or-later
import Flags from '../shared/Flags'
import type Entity from '../shared/entity/Entity'
import Manager from '../shared/entity/Manager'

/** Session flags for explicit authoritative corpse and destruction markers.
 * Dead HP alone never implies Flat/NoBlock; destruction can affect a living
 * actor without installing either corpse flag. Original flags stay untouched. */
export default class OriginalCorpsePresentation {
  #restore: (() => void) | null = null
  #actor: Entity | null = null
  #installed: Flags | null = null
  #destroyed = false
  #corpse = false
  apply(actor: Entity, corpse: boolean, destroyed = false): void {
    if (
      this.#actor === actor &&
      (corpse || destroyed) &&
      corpse === this.#corpse &&
      destroyed === this.#destroyed &&
      actor.base.flags === this.#installed
    )
      return
    this.clear()
    if (!corpse && !destroyed) return
    const base = actor.base,
      original = base.flags,
      descriptor = Object.getOwnPropertyDescriptor(base, 'flags'),
      installed = new Flags(),
      lease = Reflect.apply(Manager.prototype.captureEntityAllocation, actor.manager, [actor])
    installed.set([...original])
    if (corpse) installed.add(['Flat', 'NoBlock'])
    if (destroyed) installed.add('Destroyed')
    this.#destroyed = destroyed
    this.#corpse = corpse
    // Component proxy assignment interprets objects as raw source documents.
    // Install this presentation instance as own DATA, retaining the original
    // descriptor for exact restoration rather than passing Flags to set(raw).
    Object.defineProperty(base, 'flags', {
      value: installed,
      writable: true,
      enumerable: descriptor?.enumerable ?? true,
      configurable: true,
    })
    this.#actor = actor
    this.#installed = installed
    this.#restore = () => {
      if (lease.isCurrent() && actor.base === base && base.flags === installed) {
        if (descriptor) Object.defineProperty(base, 'flags', descriptor)
        else Reflect.deleteProperty(base, 'flags')
        this.#refresh(actor)
      }
    }
    this.#refresh(actor)
  }
  clear(): void {
    const restore = this.#restore
    this.#restore = null
    this.#actor = null
    this.#installed = null
    this.#destroyed = false
    this.#corpse = false
    restore?.()
  }
  #refresh(actor: Entity): void {
    const sprite = actor.visual?.classes.current?.sprite
    if (sprite?.iso.parent) sprite.iso.parent.sortDirty = true
    sprite?.refreshTerrainPresentation()
  }
}
