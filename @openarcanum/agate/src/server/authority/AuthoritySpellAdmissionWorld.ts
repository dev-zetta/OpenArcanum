// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import AuthorityOriginalSpellAdmissionWorld, {
  type AuthorityOriginalSpellRangeInput,
  type AuthorityOriginalSpellRayInput,
} from './AuthorityOriginalSpellAdmissionWorld'
import AuthorityEditorSpellAdmissionWorld from './AuthorityEditorSpellAdmissionWorld'
import type Manager from '../../shared/entity/Manager'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
export type AuthoritySpellAdmissionWorld = AuthorityOriginalSpellAdmissionWorld | AuthorityEditorSpellAdmissionWorld
export type AuthoritySpellAdmissionMode = 'native' | 'editor-occupancy'
const nativeAssert = AuthorityOriginalSpellAdmissionWorld.prototype.assertBindings,
  nativeRange = AuthorityOriginalSpellAdmissionWorld.prototype.rangeAllows,
  nativeRay = AuthorityOriginalSpellAdmissionWorld.prototype.rayAllows,
  editorAssert = AuthorityEditorSpellAdmissionWorld.prototype.assertBindings,
  editorRange = AuthorityEditorSpellAdmissionWorld.prototype.rangeAllows,
  editorRay = AuthorityEditorSpellAdmissionWorld.prototype.rayAllows
function mode(value: AuthoritySpellAdmissionWorld): AuthoritySpellAdmissionMode {
  if (value && typeof value === 'object' && !types.isProxy(value)) {
    const p = Object.getPrototypeOf(value)
    if (p === AuthorityOriginalSpellAdmissionWorld.prototype) return 'native'
    if (p === AuthorityEditorSpellAdmissionWorld.prototype) return 'editor-occupancy'
  }
  throw Object.assign(new Error('Genuine native or explicit editor spell admission owner required'), {
    code: 'UNSUPPORTED_SPELL_ADMISSION_WORLD',
  })
}
/** Captured genuine class methods reach private brands/lifetime checks. A
 * copied facade, shadowed instance method, Self owner, Proxy or subclass
 * cannot inject a host decision or substitute an owned resource policy. */
export function assertAuthoritySpellAdmissionBindings(
  value: AuthoritySpellAdmissionWorld,
  manager: Manager,
  map: AuthorityMap,
  player: AuthorityEntity,
  scripts: AuthorityScripts,
  resources: AuthorityResources,
  scope: 'active' | 'retained' = 'active',
): AuthoritySpellAdmissionMode {
  const selected = mode(value)
  Reflect.apply(selected === 'native' ? nativeAssert : editorAssert, value, [
    manager,
    map,
    player,
    scripts,
    resources,
    scope,
  ])
  return selected
}
export function authoritySpellRangeAllows(
  value: AuthoritySpellAdmissionWorld,
  input: AuthorityOriginalSpellRangeInput,
  draft?: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(mode(value) === 'native' ? nativeRange : editorRange, value, [input, draft])
}
export function authoritySpellRayAllows(
  value: AuthoritySpellAdmissionWorld,
  input: AuthorityOriginalSpellRayInput,
  draft?: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(mode(value) === 'native' ? nativeRay : editorRay, value, [input, draft])
}
