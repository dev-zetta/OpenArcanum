// SPDX-License-Identifier: GPL-3.0-or-later
import { originalCurrentAidArmor } from '../../shared/entity/OriginalCurrentAid'

export interface OriginalActorSoundLocation {
  readonly low: number
  readonly high: number
}
/** Numeric004F0ED0 only. Actual current-PC selection, Source identities,
 * candidate pose/current AID and saved native RNG belong to the caller.
 * Playback0041B930 occurs AFTER this lookup, including when audio is muted. */
export interface OriginalActorSoundHost {
  guard<T>(action: () => T): T
  objectType(actorId: string): number
  currentPc(): string | null
  /** Base FLAGS0x13, read on the current PC, not the mover's SPELL_FLAGS14. */
  objectFlags(actorId: string): number
  soundEffect?(actorId: string): number
  currentAid?(actorId: string): number
  location?(actorId: string): OriginalActorSoundLocation
  terrainSoundType?(location: OriginalActorSoundLocation): number
  random?(minimum: number, maximum: number): number
}
const terrainBases = Object.freeze([2904, 2912, 2916, 2920, 2928, 2932])
function unsupported(detail: string): never {
  throw Object.assign(new Error('Original actor sound: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ACTOR_SOUND' })
}
function synchronous<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    unsupported('native sound facts must complete synchronously')
  }
  return value
}
function integer(value: unknown, minimum: number, maximum: number, description: string): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum)
    unsupported(description)
  return value
}
const word = (value: unknown) => integer(value, 0, 0xffffffff, 'unsigned32 native word required'),
  signed = (value: unknown) => integer(value, -0x80000000, 0x7fffffff, 'signed32 sound selector/effect required')
function actor(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    unsupported('actual actor identity required')
  return value
}
function reached<T extends (...args: never[]) => unknown>(value: T | undefined, name: string): T {
  if (typeof value !== 'function') unsupported('missing reached ' + name + ' capability')
  return value
}
/** Native −1 refusals do not draw RNG. Every successful selector7 draws once;
 * non7 selectors return SOUND_EFFECT0x21 +selector with signed32 wrap. */
export function lookupOriginalActorSound(
  host: OriginalActorSoundHost,
  actorId: string | null,
  selector: number,
): number {
  if (!host || typeof host.guard !== 'function') unsupported('shared script draft guard required')
  return synchronous(
    host.guard(() => {
      const event = signed(selector)
      if (actorId === null) return -1
      const id = actor(actorId),
        type = word(host.objectType(id))
      if (type !== 15 && type !== 16) return -1
      const current = synchronous(host.currentPc())
      if (current === null) return -1
      if (word(host.objectFlags(actor(current))) & 2) return -1
      if (event !== 7) return (signed(reached(host.soundEffect, 'SOUND_EFFECT0x21').call(host, id)) + event) | 0
      const armor = originalCurrentAidArmor(word(reached(host.currentAid, 'current AID').call(host, id)))
      let base: number
      if (armor === 4 || armor === 6) base = 2900
      else {
        const at = synchronous(reached(host.location, 'candidate location').call(host, id))
        if (!at || typeof at !== 'object') unsupported('native tile location required')
        const tile = Object.freeze({ low: word(at.low), high: word(at.high) }),
          material = integer(
            reached(host.terrainSoundType, 'tile sound metadata').call(host, tile),
            0,
            5,
            'tile sound material is outside the six-entry native table',
          )
        base = terrainBases[material]!
        if (armor === 3 && (material === 5 || material === 3 || material === 0)) base += 4
      }
      return (
        base +
        integer(reached(host.random, 'saved native RNG').call(host, 0, 3), 0, 3, 'native footstep draw must be0..3')
      )
    }),
  )
}
