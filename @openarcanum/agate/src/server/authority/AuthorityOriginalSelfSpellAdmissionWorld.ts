// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Flags from '../../shared/Flags'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import { activeAuthorityMap, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  originalSpellRangeAllows,
  originalSpellRayAllows,
  type OriginalSpellAdmissionHost,
  type OriginalSpellLocation,
} from './OriginalSpellAdmission'
import type {
  AuthorityOriginalSpellRangeInput,
  AuthorityOriginalSpellRayInput,
} from './AuthorityOriginalSpellAdmissionWorld'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export interface AuthorityOriginalSelfSpellAdmissionWorldOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly resources: AuthorityResources
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Authority original self spell admission: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SELF_SPELL_ADMISSION_WORLD',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length,
    'exact own-data input required',
  )
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'input accessor unsupported')
    result[key] = d.value
  }
  return result
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'unsigned native coordinate required',
  )
  return value
}
function location(value: unknown): OriginalSpellLocation {
  const row = data(value, ['low', 'high'])
  return Object.freeze({ low: word(row.low), high: word(row.high) })
}
const equal = (a: OriginalSpellLocation, b: OriginalSpellLocation) => a.low === b.low && a.high === b.high
const assertDraft = ScriptEngine.prototype.assertDraft,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve

/** Explicit owned-player self-target profile. It needs no source loaded-list
 * admission because the reached native456BC0 branch returns before querying.
 * No other target, LOCATION-only ray, owner lookup or clear-ray substitute is
 * provided. Resource/Manager/reference leases remain mandatory. */
export default class AuthorityOriginalSelfSpellAdmissionWorld {
  #options: AuthorityOriginalSelfSpellAdmissionWorldOptions | null
  constructor(options: AuthorityOriginalSelfSpellAdmissionWorldOptions) {
    this.#options = Object.freeze({
      ...data(options, ['manager', 'map', 'player', 'scripts', 'references', 'resources']),
    }) as unknown as AuthorityOriginalSelfSpellAdmissionWorldOptions
    this.#read()
  }
  #read(draft?: ScriptTransactionDraft): { at: OriginalSpellLocation; inventory: number; identity: string } {
    const o = this.#options
    check(o, 'owner disposed')
    check(
      !types.isProxy(o.manager) &&
        o.manager instanceof Manager &&
        !types.isProxy(o.player) &&
        o.player instanceof Entity &&
        o.map.entityManager === (o.manager as unknown) &&
        o.player.manager === o.manager &&
        o.manager.entities.get(o.player.id) === o.player &&
        o.player.id === '0' &&
        o.player.base.type === 'Pc' &&
        o.player.map === o.map &&
        activeAuthorityMap(o.map) === o.map &&
        sameAuthorityWorld(o.map, readAuthorityScriptsBindingMap(o.scripts, o.player)),
      'genuine current controlled player required',
    )
    const ref = handleFor.call(o.references, o.player),
      member = ref && resolve.call(o.references, ref)
    check(ref && member?.entity === o.player, 'current executable player reference required')
    check(
      readAuthorityResourceActor(o.resources, o.player, draft).profile === 'owned-combat',
      'explicit owned player resource profile required',
    )
    const at = Object.freeze({ low: word(o.player.base.location.y), high: word(o.player.base.location.x) }),
      flags = o.player.base.flags
    check(
      flags instanceof Flags && types.isSet(flags._set) && !types.isProxy(flags._set),
      'genuine player flags required',
    )
    const inventory = Set.prototype.has.call(flags._set, 'Inventory') ? 0x1000 : 0
    if (draft) {
      const pose = draft.stationaryObjectPose('0')
      check(
        pose.mapId === o.map.id &&
          pose.location[0] === at.high &&
          pose.location[1] === at.low &&
          draft.objectIsOff('0') === Set.prototype.has.call(flags._set, 'Off'),
        'staged player pose/Off requires full spatial admission',
      )
    }
    return { at, inventory, identity: JSON.stringify([ref.low, ref.high, o.map.id, at.low, at.high, inventory]) }
  }
  #operation(input: unknown, ray: boolean, draft?: ScriptTransactionDraft): boolean {
    const o = this.#options
    check(o, 'owner disposed')
    if (draft) assertDraft.call(o.scripts.engine, draft)
    const execute = () => {
      const current = this.#read(draft),
        row = data(input, ray ? ['parent', 'target', 'targetLocation'] : ['from', 'target', 'targetLocation', 'range']),
        at = location(row.targetLocation)
      check(
        row.target === o.player && (!ray || row.parent === o.player),
        'only the controlled player self-target is admitted',
      )
      check(
        equal(at, current.at) || (at.low === 0 && at.high === 0),
        'self capture LOCATION must be current or native zero',
      )
      const unreachable = () => fail('world-query and nonself delegates are outside this explicit profile'),
        host: OriginalSpellAdmissionHost<AuthorityEntity, object> = {
          sameActor: (a, b) => a === b,
          objectFlags: () => current.inventory,
          objectLocation: () => current.at,
          objectType: unreachable,
          objectOffsetX: unreachable,
          objectOffsetY: unreachable,
          currentArt: unreachable,
          spellFlags: unreachable,
          isDead: unreachable,
          portalOpen: unreachable,
          inventoryOwner: unreachable,
          artRotation: unreachable,
          wallPiece: unreachable,
          portalDamage: unreachable,
          pathMakeStraight: unreachable,
          locationXY: unreachable,
          locationAt: unreachable,
          rotationBetween: unreachable,
          locationInDirection: unreachable,
          queryLocation: unreachable,
          handles: unreachable,
          cleanupQuery: unreachable,
        }
      let result: boolean
      if (ray) result = originalSpellRayAllows({ parent: o.player, target: o.player, targetLocation: at }, host)
      else {
        const from = location(row.from)
        check(equal(from, current.at), 'range source must be current controlled player LOCATION')
        result = originalSpellRangeAllows(
          { from, target: o.player, targetLocation: at, range: row.range as number },
          host,
        )
      }
      if (draft) {
        const review = () =>
          check(this.#read().identity === current.identity, 'player admission inputs changed before installation')
        draft.enlist({ preflightApply: review, apply: review, rollback() {} })
      }
      return result
    }
    return draft ? draft.guard(execute) : execute()
  }
  rangeAllows(input: AuthorityOriginalSpellRangeInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(input, false, draft)
  }
  rayAllows(input: AuthorityOriginalSpellRayInput, draft?: ScriptTransactionDraft): boolean {
    return this.#operation(input, true, draft)
  }
  dispose(): void {
    this.#options = null
  }
}
