// SPDX-License-Identifier: GPL-3.0-or-later
import { readBoundOriginalSourceActorWords } from './OriginalSourceActorWords'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { OriginalSourceActorWords } from './OriginalSourceActorWords'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityResources, {
  readAuthorityResourceActor,
  readAuthorityResourcePhysicalActorWords,
  type AuthorityResourceReading,
} from './AuthorityResources'
import type { AuthorityEntity } from './AuthorityTypes'

export interface OriginalSpellActorState {
  readonly type: 15 | 16
  readonly objectFlags: number
  readonly spellFlags: number
  readonly critterFlags: number
  readonly critterFlags2: number
  readonly hitPointDamage: number
  readonly sleeping: boolean
  readonly dead: boolean
  readonly location: Readonly<{ low: number; high: number }>
}
export interface OriginalSourceActorState extends OriginalSpellActorState {
  readonly resources: AuthorityResourceReading
}
// Keep the native bit identities in the same header-checked projection used by
// conversion. Current engine flags may differ from immutable source seed data.
const names = projectOriginalFlags('FLAGS', 0x7fffffff)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original spell actor state: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_SPELL_ACTOR' })
}

/** Selected neutral source actors only. Resource authentication reviews their
 * exact Manager/PRO/content lifetime and neutral source flag seeds. A paired
 * world supplies canonical current words independently of those seeds. Owned encounters cannot impersonate that profile.
 * HP damage comes from the canonical staged ledger, never Base.health.damage.
 * Native current resource is signed32(maximum-damage), so modular subtraction
 * recovers the exact damage word, including overflow, without saturation. */
export function readOriginalSpellActorState(
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSpellActorState {
  const reading = readAuthorityResourceActor(resources, actor, draft)
  if (reading.profile !== 'original-pc64' && reading.profile !== 'original-npc82-68')
    fail('selected genuine source resource profile required')
  return readState(resources, actor, reading, draft)
}
/** Shared Source dialogue/AI input. Every admitted Resource profile retains
 * its own PRO/MOB/effect/allocation proof. This is a read, not admission to the
 * separately selected spell, combat, AI or dialogue execution profiles. */
export function readOriginalSourceActorState(
  resources: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceActorState {
  const physical = readAuthorityResourcePhysicalActorWords(resources, actor, draft)
  const reading = readAuthorityResourceActor(resources, actor, draft)
  if (reading.profile === 'owned-combat') fail('genuine source resource profile required')
  return Object.freeze({ ...readState(resources, actor, reading, draft, physical), resources: reading })
}
function readState(
  resources: AuthorityResources,
  actor: AuthorityEntity,
  reading: AuthorityResourceReading,
  draft?: ScriptTransactionDraft,
  physical?: OriginalSourceActorWords,
): OriginalSpellActorState {
  const raw = createAuthorityRawPlanningData(),
    field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
  try {
    const base = field(actor, 'base'),
      flags = field(base, 'flags')
    let objectFlags = readAuthorityRawPlanningFlags(raw, flags, names)
    const id = field(actor, 'id') === '0' ? '0' : field(actor, 'sourcePath')
    if (typeof id !== 'string') fail('actual Source actor identity required')
    const off = draft ? draft.objectIsOff(id) : field(actor, 'scriptOff')
    if (off !== undefined && typeof off !== 'boolean') fail('current Script Off boolean required')
    if (off !== undefined) objectFlags = off ? (objectFlags | 2) >>> 0 : (objectFlags & ~2) >>> 0
    const pose = draft?.stationaryObjectPose(id),
      location = field(base, 'location'),
      map = field(actor, 'map'),
      mapId = field(map, 'id'),
      x = pose?.location[0] ?? field(location, 'x'),
      y = pose?.location[1] ?? field(location, 'y')
    if (
      (pose && pose.mapId !== mapId) ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      ![x, y].every(value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff)
    )
      fail('exact current native LOCATION required')
    const words =
      readBoundOriginalSourceActorWords(resources, actor, draft) ??
      physical ??
      readAuthorityResourcePhysicalActorWords(resources, actor, draft)
    assertAuthorityRawPlanningData(raw)
    return Object.freeze({
      type: reading.profile === 'original-pc64' ? 15 : 16,
      objectFlags,
      ...words,
      hitPointDamage: (reading.maxHitPoints - reading.hitPoints) | 0,
      sleeping: (words.critterFlags & 0x1000) !== 0,
      dead: reading.life === 'dead',
      location: Object.freeze({ low: y, high: x }),
    })
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}
