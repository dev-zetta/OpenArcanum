// SPDX-License-Identifier: GPL-3.0-or-later
/** Original 45E180 / 4AA8C0 / 45E040 orchestration. These synchronous ports
 * grant no Source actor, party, timer, animation or transaction authority. */
import { types } from 'node:util'

interface RemovalGuard {
  guard<T>(body: () => T): T
}

export interface OriginalCritterRemovalHost extends RemovalGuard {
  objectType(actor: string): number
  /** Full 4BA1E0, including its separate legacy-network owner when enabled. */
  removeNetworkPlayer(actor: string): number
  /** Full 4AA8C0; the original caller forces mode 1. */
  resumeWaitingFollower(actor: string, mode: 1): void
  /** Full 45E040; reads the leader again after resuming the follower. */
  removeFollower(actor: string): void
}

export interface OriginalWaitingFollowerHost extends RemovalGuard {
  objectType(actor: string): number
  multiplayerFlags(): number
  leader(actor: string): string | null
  npcFlags(actor: string): number
  /** 4AD950: zero permits recruitment; a nonzero reason leaves waiting intact. */
  recruitmentReason(actor: string, leader: string, mode: 0): number
  /** 406D40 write, distinct from the 4EFDD0 follower-removal write. */
  setNpcFlags(actor: string, flags: number): void
  setLeader(actor: string, leader: null): void
  /** 45BFF0(type17, 4AAA30), matching this actual actor's waiting events. */
  cancelWaitingEvents(actor: string, nativeType: 17): void
  /** Full 45DE90; its return value does not suppress the caller's later work. */
  recruitFollower(actor: string, previousLeader: string, mode: number): number
}

export interface OriginalFollowerRemovalHost extends RemovalGuard {
  leader(actor: string): string | null
  /** Original 459EA0. The host owns all reached nested effects. */
  beforeFollowerRemoval(actor: string): void
  followerCount(leader: string): number
  followerAt(leader: string, index: number): string | null
  setFollower(leader: string, index: number, follower: string | null): void
  removeFollowerEntry(leader: string, index: number): void
  setLeader(actor: string, leader: null): void
  /** Original 424070(actor, priority5, 0, 1), with its ignored native result. */
  interruptAnimation(actor: string, priority: 5, argument: 0, mode: 1): number
  /** Original 436FA0. */
  refreshAnimation(actor: string): void
  npcFlags(actor: string): number
  /** Original 4EFDD0 write. */
  setNpcFlags(actor: string, flags: number): void
  /** Original 4EE190. */
  finishPartyChange(): void
  isConcealed(actor: string): number
  setConcealed(actor: string, value: 0): void
}

function fail(detail: string): never {
  throw Object.assign(new Error('Original Critter removal: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_CRITTER_REMOVAL',
  })
}

const own = Object.getOwnPropertyDescriptor
const apply = Reflect.apply
const nativePromise = Promise
const promisePrototype = Promise.prototype
const then = Promise.prototype.then
const speciesGetter = own(Promise, Symbol.species)!.get

/** Inspect ordinary own ports without invoking accessors or proxy traps. */
function call(host: RemovalGuard, name: string, args: unknown[] = []): unknown {
  if (!host || typeof host !== 'object' || types.isProxy(host)) fail('ordinary native ports required')
  const descriptor = own(host, name)
  if (
    !descriptor ||
    !Object.hasOwn(descriptor, 'value') ||
    typeof descriptor.value !== 'function' ||
    types.isProxy(descriptor.value) ||
    types.isAsyncFunction(descriptor.value)
  )
    fail('synchronous native port required: ' + name)
  const value: unknown = apply(descriptor.value, host, args)
  if (types.isPromise(value)) {
    // Observe an ordinary rejected Promise without executing foreign species
    // suppliers; no Promise may stand in for a synchronous original result.
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const constructor = own(value, 'constructor'),
        base = own(promisePrototype, 'constructor')
      const species = own(nativePromise, Symbol.species)
      if (
        (!constructor || (Object.hasOwn(constructor, 'value') && constructor.value === nativePromise)) &&
        base &&
        Object.hasOwn(base, 'value') &&
        base.value === nativePromise &&
        species?.get === speciesGetter
      ) {
        apply(then, value, [undefined, () => {}])
      }
    }
    fail('synchronous native result required: ' + name)
  }
  return value
}

function signed32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native result required')
  return value
}

function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    fail('native DWORD required')
  }
  return value
}

function identity(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)) {
    fail('bounded actor identity required')
  }
  return value
}

function reference(value: unknown): string | null {
  return value === null ? null : identity(value)
}

function write(host: RemovalGuard, name: string, args: unknown[] = []): void {
  if (call(host, name, args) !== undefined) fail('void native mutation required: ' + name)
}

function guarded<T>(host: RemovalGuard, body: () => T): T {
  let entered = false,
    completed = false,
    replayed = false
  let expected: T
  const result = call(host, 'guard', [
    () => {
      if (entered) {
        replayed = true
        fail('native guard replay')
      }
      entered = true
      expected = body()
      completed = true
      return expected
    },
  ])
  if (!entered || !completed || replayed || result !== expected!) fail('actual synchronous native guard required')
  return expected!
}

/** 45E180 captures TYPE once. For NPCs, resume waiting FIRST, then remove the
 * current relationship. It returns 1 regardless of the PC helper's result. */
export function removeOriginalCritter(host: OriginalCritterRemovalHost, actor: string): 0 | 1 {
  return guarded(host, () => {
    identity(actor)
    const type = signed32(call(host, 'objectType', [actor]))
    if (type === 15) {
      signed32(call(host, 'removeNetworkPlayer', [actor]))
      return 1
    }
    if (type !== 16) return 0
    write(host, 'resumeWaitingFollower', [actor, 1])
    write(host, 'removeFollower', [actor])
    return 1
  })
}

/** 4AA8C0 resumes a waiting follower. The captured leader is passed to 45DE90
 * AFTER clearing NPC_LEADER and cancelling type17 events. It is not detachment.
 * Only mode0 checks recruitment eligibility; other signed modes are forwarded. */
export function resumeOriginalWaitingFollower(host: OriginalWaitingFollowerHost, actor: string, mode: number): void {
  guarded(host, () => {
    identity(actor)
    signed32(mode)
    if (signed32(call(host, 'objectType', [actor])) !== 16) return
    const network = word(call(host, 'multiplayerFlags'))
    if ((network & 1) !== 0 && (network & 2) === 0) return
    const leader = reference(call(host, 'leader', [actor]))
    if (leader === null || (word(call(host, 'npcFlags', [actor])) & 8) === 0) return
    if (mode === 0 && signed32(call(host, 'recruitmentReason', [actor, leader, 0])) !== 0) return
    const flags = word(call(host, 'npcFlags', [actor]))
    write(host, 'setNpcFlags', [actor, (flags & ~8) >>> 0])
    write(host, 'setLeader', [actor, null])
    write(host, 'cancelWaitingEvents', [actor, 17])
    signed32(call(host, 'recruitFollower', [actor, leader, mode]))
  })
}

/** 45E040 removes only the first matching entry, shifting CRITTER_FOLLOWER_IDX
 * in original order. Missing membership still clears the relationship and
 * runs its callbacks. All writes belong to the host's enclosing transaction. */
export function removeOriginalFollower(host: OriginalFollowerRemovalHost, actor: string): void {
  guarded(host, () => {
    identity(actor)
    const leader = reference(call(host, 'leader', [actor]))
    if (leader === null) return
    write(host, 'beforeFollowerRemoval', [actor])
    const count = signed32(call(host, 'followerCount', [leader]))
    // Explicit execution bound, not an inferred original capacity. Oversized
    // lists fault the same transaction instead of silently truncating it.
    if (count > 4096) fail('follower list exceeds supported execution bound')
    for (let index = 0; index < count; index++) {
      if (reference(call(host, 'followerAt', [leader, index])) !== actor) continue
      for (let slot = index; slot < count - 1; slot++) {
        const next = reference(call(host, 'followerAt', [leader, slot + 1]))
        write(host, 'setFollower', [leader, slot, next])
      }
      write(host, 'removeFollowerEntry', [leader, count - 1])
      break
    }
    write(host, 'setLeader', [actor, null])
    signed32(call(host, 'interruptAnimation', [actor, 5, 0, 1]))
    write(host, 'refreshAnimation', [actor])
    const flags = word(call(host, 'npcFlags', [actor]))
    if ((flags & 0x400) !== 0) write(host, 'setNpcFlags', [actor, (flags & ~0x400) >>> 0])
    write(host, 'finishPartyChange')
    if (signed32(call(host, 'isConcealed', [actor])) !== 0) write(host, 'setConcealed', [actor, 0])
  })
}
