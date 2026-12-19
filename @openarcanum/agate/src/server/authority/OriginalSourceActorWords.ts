// SPDX-License-Identifier: GPL-3.0-or-later
import type AuthorityResources from './AuthorityResources'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type { AuthorityEntity } from './AuthorityTypes'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'

export interface OriginalSourceActorWords {
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly spellFlags: number
}
export interface OriginalSourceCombatState {
  readonly profile: 'authoritative-headless-native-audio-disabled-v1'
  /** Native audio is disabled on the authoritative server. Existing client
   * sound-scheme presentation is a separate backend, not these legacy globals. */
  /** No legacy target-filter list is active on this headless World. */
  readonly nativeEffectFilterEnabled: 0
  readonly nativeLocalPc: null
  readonly audioInitialized: 0
  readonly musicDisabled: 1
  /**005FF618/1C temporary item-trigger source, scoped to this World. */
  readonly itemTriggerSourceLow: number
  readonly itemTriggerSourceHigh: number
  readonly pcCritterFlags: number
  readonly musicChannels: readonly [0, 0]
  readonly musicActive: 0 | 1
  readonly musicResume: readonly [number, number]
  readonly trackHandle: number
  readonly loopHandle: number
}
export type OriginalSourceCombatWrite =
  | 'itemTriggerSourceLow'
  | 'itemTriggerSourceHigh'
  | 'pcCritterFlags'
  | 'musicActive'
  | 'musicResume0'
  | 'musicResume1'
  | 'trackHandle'
  | 'loopHandle'
export function createOriginalSourceCombatState(): OriginalSourceCombatState {
  return Object.freeze({
    profile: 'authoritative-headless-native-audio-disabled-v1',
    nativeEffectFilterEnabled: 0,
    nativeLocalPc: null,
    audioInitialized: 0,
    musicDisabled: 1,
    itemTriggerSourceLow: 0,
    itemTriggerSourceHigh: 0,
    pcCritterFlags: 0,
    musicChannels: Object.freeze([0, 0]) as readonly [0, 0],
    musicActive: 0,
    musicResume: Object.freeze([0, 0]) as readonly [number, number],
    trackHandle: 0xffffffff,
    loopHandle: 0xffffffff,
  })
}
const apply = Reflect.apply,
  get = WeakMap.prototype.get,
  set = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  worlds = new WeakMap<object, WeakRef<AuthorityOriginalSpellWorld>>()
type Methods = {
  pcOwners: (world: AuthorityOriginalSpellWorld) => { resources: AuthorityResources }
  owners: (
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
  ) => { resources: AuthorityResources }
  words: (
    world: AuthorityOriginalSpellWorld,
    resources: AuthorityResources,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ) => OriginalSourceActorWords
}
let defining: Methods | undefined
function methods(): Methods {
  if (!defining) {
    const module = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld')
    defining = Object.freeze({
      pcOwners: module.readAuthorityOriginalPcCombatInputOwners,
      owners: module.readAuthorityOriginalSourceAttackNativeOwners,
      words: module.readAuthorityOriginalSourceActorWords,
    })
  }
  return defining
}
/** Registry only discovers the actual world owner; no gameplay state lives in
 * this WeakMap. Defining World/Native metadata or the independently bound PC
 * factory authenticates the Resource pair before registration. A copied DTO
 * or prototype cannot supply another provider. */
export function bindOriginalSourceActorWordWorld(
  world: AuthorityOriginalSpellWorld,
  resources: AuthorityResources,
  native?: AuthorityOriginalAttackNative,
): void {
  const m = methods(),
    o = native ? m.owners(world, native) : m.pcOwners(world)
  if (o.resources !== resources) throw Error('Source actor words belong to another Resource owner')
  const previous = apply(get, worlds, [resources]) as WeakRef<AuthorityOriginalSpellWorld> | undefined
  if (previous && apply(deref, previous, []) !== world)
    throw Error('Resource owner already belongs to another Source word world')
  apply(set, worlds, [resources, new WeakRef(world)])
}
/** Undefined means there is no bound world, not that any actor was admitted.
 * Callers must first authenticate their Resource profile. Bound reads retain
 * the actual world's allocation/draft checks; retired worlds cannot fall back
 * silently to zero words. */
export function readBoundOriginalSourceActorWords(
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceActorWords | undefined {
  const ref =
    resources && typeof resources === 'object'
      ? (apply(get, worlds, [resources]) as WeakRef<AuthorityOriginalSpellWorld> | undefined)
      : undefined
  if (!ref) return undefined
  const world = apply(deref, ref, []) as AuthorityOriginalSpellWorld | undefined
  if (!world) throw Error('Source actor word world expired')
  return methods().words(world, resources, actor, draft)
}
