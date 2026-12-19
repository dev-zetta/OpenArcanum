// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
const active = new WeakSet<ScriptEngine>(),
  assertDraft = ScriptEngine.prototype.assertDraft,
  apply = Reflect.apply,
  then = Promise.prototype.then,
  promisePrototype = Promise.prototype,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, species)!.get,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn
function fail(): never {
  throw Object.assign(new Error('Original TakingDamage requires a synchronous Boolean callback'), {
    code: 'UNSUPPORTED_ORIGINAL_TAKING_DAMAGE',
  })
}
/** 5FC26C, scoped to the actual world's engine. This server-only service
 * shares recursion suppression across PC, NPC and projectile coordinators.
 * A nested damage operation proceeds but does not reenter event23. */
export function runOriginalTakingDamageHook(
  engine: ScriptEngine,
  draft: ScriptTransactionDraft,
  body: () => boolean,
): boolean {
  apply(assertDraft, engine, [draft])
  return draft.guard(() => {
    if (active.has(engine)) return true
    if (typeof body !== 'function' || types.isProxy(body) || types.isAsyncFunction(body)) fail()
    active.add(engine)
    try {
      const result: unknown = body()
      if (types.isPromise(result)) {
        if (!types.isProxy(result) && Object.getPrototypeOf(result) === promisePrototype) {
          const c = own(result, 'constructor'),
            b = own(promisePrototype, 'constructor'),
            s = own(NativePromise, species)
          if (
            (!c || (has(c, 'value') && c.value === NativePromise)) &&
            b &&
            has(b, 'value') &&
            b.value === NativePromise &&
            s?.get === speciesGetter
          )
            apply(then, result, [undefined, () => {}])
        }
        fail()
      }
      if (typeof result !== 'boolean') fail()
      return result
    } finally {
      active.delete(engine)
    }
  })
}
