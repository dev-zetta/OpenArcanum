// SPDX-License-Identifier: GPL-3.0-or-later
/**43CCA0 shared object cleanup and its Critter15/16 prefix. Numeric ports
 * confer no Source allocation, Script, animation or transaction permission. */
import { types } from 'node:util'
export interface OriginalObjectDestructionHost {
  guard<T>(body: () => T): T
  editorMode(): boolean
  objectFlags(): number
  objectType(): number
  destroyHook(): boolean
  processingAllowed(): boolean
  multiplayerFlags(): number
  notifyRemoteDestruction(): void
  enterProcessing(): void
  redrawBeforeDestruction(): void
  cancelAnimations(): number
  stopSpells(): void
  notifyDestroyed(): void
  releasePresentation(): void
  setObjectFlags(flags: number): void
  leaveProcessing(): void
}
/** Full Critter prefix, before the common animation/spell/presentation tail. */
export interface OriginalCritterDestructionHost extends OriginalObjectDestructionHost {
  /** Full45E180; ignored integer return does not suppress later cleanup. */
  removeCritter(): number
  /** Full4AD7D0, cancelling matching type10 events. */
  cancelCritterAiEvents(): void
  /**4C1110 reads NPC_REACTION_PC_IDX[0], not NPC_LEADER. */
  firstReactionPc(): string | null
  /** Optional460A20 game-module callback with its original mode0. */
  notifyReactionPc(pc: string, mode: 0): void
  /** Complete4639E0 with native mode1, not ordinary463860 spill. */
  spillInvulnerableInventory(mode: 1): void
}
function fail(s: string): never {
  throw Object.assign(new Error('Original object destruction: ' + s), {
    code: 'UNSUPPORTED_ORIGINAL_OBJECT_DESTRUCTION',
  })
}
const own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function call(
  h: OriginalObjectDestructionHost,
  name: keyof OriginalCritterDestructionHost,
  args: unknown[] = [],
): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('ordinary native ports required')
  const d = own(h, name)
  if (
    !d ||
    !has(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous native port required: ' + name)
  const v = apply(d.value, h, args)
  if (types.isPromise(v)) {
    if (!types.isProxy(v) && Object.getPrototypeOf(v) === promisePrototype) {
      const c = own(v, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(then, v, [undefined, () => {}])
    }
    fail('synchronous native result required: ' + name)
  }
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 0xffffffff) fail('native DWORD required')
  return v
}
function bool(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('native predicate required')
  return v
}
function write(
  h: OriginalObjectDestructionHost,
  name: keyof OriginalCritterDestructionHost,
  args: unknown[] = [],
): void {
  if (call(h, name, args) !== undefined) fail('void native mutation required: ' + name)
}
/** Destroyed/veto return before processing. The ignored cancellation result
 * does not suppress later cleanup. Mark Destroyed LAST, from a fresh word:
 * cancellation can recursively destroy this object through goal36 cleanup. */
function destroyOriginalTypedObject(h: OriginalObjectDestructionHost, expectedType: 3 | 4 | 'critter'): void {
  let invoked = false,
    completed = false
  const value = call(h, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      if (bool(call(h, 'editorMode'))) fail('editor positioning needs its separate owner')
      if (word(call(h, 'objectFlags')) & 1) {
        completed = true
        return
      }
      if (!bool(call(h, 'destroyHook'))) {
        completed = true
        return
      }
      if (!bool(call(h, 'processingAllowed')) && (word(call(h, 'multiplayerFlags')) & 2) !== 0)
        write(h, 'notifyRemoteDestruction')
      write(h, 'enterProcessing')
      write(h, 'redrawBeforeDestruction')
      const type = word(call(h, 'objectType'))
      if (expectedType === 'critter') {
        if (type !== 15 && type !== 16) fail('actual Critter type15 or16 required')
        const removed = call(h, 'removeCritter')
        if (typeof removed !== 'number' || !Number.isInteger(removed) || removed < -0x80000000 || removed > 0x7fffffff)
          fail('native Critter removal result required')
        write(h, 'cancelCritterAiEvents')
        if (type === 16) {
          const pc = call(h, 'firstReactionPc')
          if (pc !== null) {
            if (typeof pc !== 'string' || !pc || pc.length > 2048 || /[\x00-\x1f\x7f]/.test(pc))
              fail('bounded reaction-PC identity required')
            write(h, 'notifyReactionPc', [pc, 0])
          }
        }
        write(h, 'spillInvulnerableInventory', [1])
      } else if (type !== expectedType)
        fail(expectedType === 4 ? 'actual projectile type4 required' : 'actual Scenery type3 required')
      const cancelled = call(h, 'cancelAnimations')
      if (typeof cancelled !== 'number' || !Number.isInteger(cancelled)) fail('native cancellation result required')
      write(h, 'stopSpells')
      write(h, 'notifyDestroyed')
      write(h, 'releasePresentation')
      write(h, 'setObjectFlags', [(word(call(h, 'objectFlags')) | 1) >>> 0])
      write(h, 'leaveProcessing')
      completed = true
    },
  ])
  if (!invoked || !completed || value !== undefined) fail('actual synchronous native guard required')
}

/** Numeric ports confer no Source or type3/type4 allocation authority. */
export function destroyOriginalProjectile(h: OriginalObjectDestructionHost): void {
  destroyOriginalTypedObject(h, 4)
}
export function destroyOriginalScenery(h: OriginalObjectDestructionHost): void {
  destroyOriginalTypedObject(h, 3)
}

/** Full43CCA0 Critter15/16 branch. Destroy2 can veto before Critter cleanup;
 * original TYPE is read once after redraw and retained across callbacks. */
export function destroyOriginalCritter(h: OriginalCritterDestructionHost): void {
  destroyOriginalTypedObject(h, 'critter')
}
