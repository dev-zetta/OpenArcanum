// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { SelectedObjectDetails, SelectedDetailIcon } from '../../shared/render/SelectedObjectDetails'
import type { AuthorityEntity } from './AuthorityTypes'
import {
  assertOriginalSelectedDetailContent,
  type OriginalSelectedDetailContent,
} from './OriginalSelectedDetailContent'
import { assertOriginalSelectedIconContent, type OriginalSelectedIconContent } from './OriginalSelectedIconContent'
import {
  displayOriginalPortalDetails,
  displayOriginalContainerDetails,
  displayOriginalSceneryDetails,
  OriginalSelectedDetailsError,
  type OriginalSelectedDetailsHost,
} from './OriginalSelectedDetails'
import {
  ConvertedSelectedDetailsError,
  readConvertedSelectedFlags,
  readConvertedSelectedCurrentHp,
  readConvertedSelectedMaximumHp,
  readConvertedSelectedLocked,
  readConvertedSelectedIcon,
} from './ConvertedSelectedDetails'

export interface AuthoritySelectedDetailsOptions {
  readonly entity: AuthorityEntity
  readonly observer: AuthorityEntity
  readonly text: string
  readonly assertCurrent: (entity: AuthorityEntity) => void
  readonly hour?: () => number
  readonly content: OriginalSelectedDetailContent | null
  readonly icons: OriginalSelectedIconContent | null
  readonly markTownmap?: (entity: AuthorityEntity) => void
}
const unsupported = (detail: string): never => {
  throw new OriginalSelectedDetailsError(detail)
}
function ownOptions(value: AuthoritySelectedDetailsOptions): AuthoritySelectedDetailsOptions {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return unsupported('explicit own authority detail options required')
  const required = ['entity', 'observer', 'text', 'assertCurrent', 'content', 'icons'],
    optional = ['hour', 'markTownmap'],
    copy: Record<string, unknown> = Object.create(null)
  if (!Reflect.ownKeys(value).every(key => typeof key === 'string' && [...required, ...optional].includes(key)))
    return unsupported('unexpected authority detail options')
  for (const key of [...required, ...optional.filter(key => Object.hasOwn(value, key))]) {
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property || !Object.hasOwn(property, 'value')) return unsupported('authority detail options must be own data')
    copy[key] = property.value
  }
  return copy as unknown as AuthoritySelectedDetailsOptions
}
function call(fn: unknown, args: readonly unknown[], name: string): void {
  if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn) || types.isGeneratorFunction(fn))
    return unsupported(`synchronous ${name} is required`)
  const result: unknown = Reflect.apply(fn, undefined, args)
  if (
    result &&
    types.isPromise(result) &&
    Object.getPrototypeOf(result) === Promise.prototype &&
    !Object.hasOwn(result, 'constructor')
  )
    void Promise.prototype.then.call(result, undefined, () => {})
  if (result !== undefined) return unsupported(`${name} must finish synchronously with no return value`)
}
function knownUnsupported(error: unknown): boolean {
  if (error instanceof OriginalSelectedDetailsError || error instanceof ConvertedSelectedDetailsError) return true
  // The branded suppliers deliberately report bounded unsupported input as
  // ordinary Error objects. Do not swallow unrelated callback/engine faults.
  return (
    error instanceof Error &&
    [
      'UNSUPPORTED_ORIGINAL_SELECTED_DETAILS',
      'UNSUPPORTED_ORIGINAL_SELECTED_ICONS',
      'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTES',
      'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTE_ICONS',
    ].includes(String(Reflect.get(error, 'code')))
  )
}

/** Modern owner-panel projection of the actual Portal/Container/Scenery
 * detail operations. Clear/name select this returned panel plus its enclosing
 * existing description field; no native window, renderer or full32 grant.
 * A known unsupported later stage keeps only the fields already completed.
 * Unexpected host faults propagate so callers retain committed-hook semantics.
 */
export function describeAuthoritySelectedObject(input: AuthoritySelectedDetailsOptions): SelectedObjectDetails | null {
  const options = ownOptions(input),
    review = (entity: AuthorityEntity) => call(options.assertCurrent, [entity], 'allocation review')
  review(options.entity)
  const type = options.entity.base.type
  if (type !== 'Portal' && type !== 'Container' && type !== 'Scenery') return null
  review(options.observer)
  let icon: SelectedDetailIcon | null = null,
    statusText: string | null = null,
    health: SelectedObjectDetails['health'] = null,
    unavailable = false,
    named = false
  const readers = { assertCurrent: review, ...(options.hour === undefined ? {} : { hour: options.hour }) },
    current = () => {
      review(options.entity)
    },
    host: OriginalSelectedDetailsHost<AuthorityEntity> = {
      clear() {
        current()
        icon = null
        statusText = null
        health = null
        named = false
      },
      icon(_source, target) {
        const index = readConvertedSelectedIcon(target, readers)
        if (!options.icons) return unsupported('source-backed selected icons are unavailable')
        assertOriginalSelectedIconContent(options.icons)
        const value = options.icons.icon(index)
        if (!value) return unsupported(`selected icon${index} is unavailable`)
        icon = value
      },
      name(value) {
        current()
        if (value !== options.text) return unsupported('detail name differs from the enclosing description')
        named = true
      },
      readFlags: (target, field) => readConvertedSelectedFlags(target, field, readers),
      locked: target => readConvertedSelectedLocked(target, readers),
      message(id) {
        current()
        if (!options.content) return unsupported('source-backed selected status messages are unavailable')
        assertOriginalSelectedDetailContent(options.content)
        const value = options.content.message(id)
        if (value === null) return unsupported(`selected status message${id} is unavailable`)
        return value
      },
      status(value) {
        current()
        statusText = value
      },
      currentHp: target => readConvertedSelectedCurrentHp(target, readers),
      maximumHp: target => readConvertedSelectedMaximumHp(target, readers),
      health(value) {
        current()
        health = Object.freeze({ current: value.current, maximum: value.maximum, text: value.text })
      },
      markTownmap(target) {
        current()
        call(options.markTownmap, [target], 'Scenery townmap marker')
      },
    }
  try {
    if (type === 'Portal') displayOriginalPortalDetails(options.observer, options.entity, options.text, host)
    else if (type === 'Container') displayOriginalContainerDetails(options.observer, options.entity, options.text, host)
    else {
      //555D80 intentionally leaves an existing display untouched on empty
      // description. A stateless response therefore supplies no new detail DTO.
      if (options.text === '') return null
      displayOriginalSceneryDetails(options.observer, options.entity, options.text, host)
    }
  } catch (error) {
    if (!knownUnsupported(error)) throw error
    unavailable = true
  }
  if (!unavailable && !named) return unsupported('the selected detail name stage did not complete')
  return Object.freeze({
    version: 1,
    objectType: type.toLowerCase() as SelectedObjectDetails['objectType'],
    status: unavailable ? 'unavailable' : 'ready',
    icon,
    statusText,
    health,
  })
}
