// SPDX-License-Identifier: GPL-3.0-or-later
import {types} from 'node:util'
import {readBoundOriginalSourceActorWords} from './OriginalSourceActorWords'
import {projectOriginalFlags} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Flags from '../../shared/Flags'
import type {ScriptTransactionDraft} from '../../shared/scripting/ScriptApi'
import AuthorityResources, {readAuthorityResourceActor} from './AuthorityResources'
import type {AuthorityEntity} from './AuthorityTypes'

export interface OriginalSpellActorState {
  readonly type: 15 | 16
  readonly objectFlags: number
  readonly spellFlags: number
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly hitPointDamage: number
  readonly sleeping: false
  readonly dead: boolean
  readonly location: Readonly<{low: number; high: number}>
}
// Keep the native bit identities in the same header-checked projection used by
// conversion. Current engine flags may differ from immutable source seed data.
const names = projectOriginalFlags('FLAGS', 0x7fffffff)
const bits = new Map(names.map((name, index) => [name, 2 ** index]))
function fail(detail: string): never {throw Object.assign(new Error(`Original spell actor state: ${detail}`), {code: 'UNSUPPORTED_ORIGINAL_SPELL_ACTOR'})}

/** Selected neutral source actors only. Resource authentication reviews their
 * exact Manager/PRO/content lifetime and neutral source flag seeds. A paired
 * world supplies canonical current words independently of those seeds. Owned encounters cannot impersonate that profile.
 * HP damage comes from the canonical staged ledger, never Base.health.damage.
 * Native current resource is signed32(maximum-damage), so modular subtraction
 * recovers the exact damage word, including overflow, without saturation. */
export function readOriginalSpellActorState(resources: AuthorityResources, actor: AuthorityEntity, draft?: ScriptTransactionDraft): OriginalSpellActorState {
  const reading = readAuthorityResourceActor(resources, actor, draft)
  if (reading.profile !== 'original-pc64' && reading.profile !== 'original-npc82-68') fail('selected genuine source resource profile required')
  const flags = actor.base.flags
  // Prototype inheritance wraps legitimate Flags in the engine's Proxy.
  // Authenticate the resource allocation first, then read its real Set with
  // the intrinsic iterator; rejecting every Proxy would reject retail actors.
  if (!(flags instanceof Flags) || !types.isSet(flags._set) || types.isProxy(flags._set)) fail('genuine current object flags required')
  let objectFlags = 0
  for (const name of Set.prototype.values.call(flags._set)) {
    const bit = bits.get(name)
    if (bit === undefined) fail('unmapped current native object flag')
    objectFlags = (objectFlags | bit) >>> 0
  }
  const id = actor.id === '0' ? '0' : actor.sourcePath, off = draft ? draft.objectIsOff(id) : actor.scriptOff
  if (off !== undefined) objectFlags = off ? (objectFlags | 2) >>> 0 : (objectFlags & ~2) >>> 0
  const pose = draft?.stationaryObjectPose(id), mapId = actor.map.id,
    x = pose?.location[0] ?? actor.base.location.x, y = pose?.location[1] ?? actor.base.location.y
  if (pose && pose.mapId !== mapId || ![x, y].every(value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff)) fail('exact current native LOCATION required')
  const words=readBoundOriginalSourceActorWords(resources,actor,draft)??{spellFlags:0,critterFlags:0,critterFlags2:0}
  return Object.freeze({type: reading.profile === 'original-pc64' ? 15 : 16, objectFlags, ...words,
    hitPointDamage: (reading.maxHitPoints - reading.hitPoints) | 0, sleeping: false, dead: reading.life === 'dead',
    location: Object.freeze({low: y, high: x})})
}
