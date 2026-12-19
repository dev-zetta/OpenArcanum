// SPDX-License-Identifier: GPL-3.0-or-later
/** Reached control flow from accepted555EC0/556040/555D80/550770 C and ASM.
 * This pure orchestration supplies no field, allocation, icon, lock or UI
 * authority. The live host must implement each reached synchronous service.
 * Item/Critter detail and the outer selected/requirement callback remain
 * separate; a modern base description is not a replacement for those stages. */
export type OriginalSelectedDetailFlagField = 0x13 | 0x2e | 0x38 | 0x45
export type OriginalSelectedStatusMessage = 9 | 10 | 26 | 27
export interface OriginalSelectedHealth {
  readonly current: number
  readonly maximum: number
  readonly text: string
}
export interface OriginalSelectedDetailsHost<Object> {
  clear(): void
  /** Actual553D10 selection and its reached image/portrait presentation. */
  icon(source: Object, target: Object): void
  name(text: string, layout: 'ordinary' | 'scenery'): void
  readFlags(target: Object, field: OriginalSelectedDetailFlagField): number
  /** Actual441D40 state, including its reached hour/override decisions. */
  locked(target: Object): boolean
  /** Current source intgame.mes lookup; no hardcoded English fallback. */
  message(id: OriginalSelectedStatusMessage): string
  status(text: string): void
  /** Actual43D600 and43D5A0 current getters, not authored combat vitals. */
  currentHp(target: Object): number
  maximumHp(target: Object): number
  health(value: OriginalSelectedHealth): void
  /** Actual564AF0 effect, distinct from visited-cell discovery. */
  markTownmap(target: Object): void
}
export interface OriginalSelectedTextHost {
  feedbackRegistered(): boolean
  feedback(type: 6, text: string): void
  uiCreated(): boolean
  centeredText(text: string): void
}
export class OriginalSelectedDetailsError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SELECTED_DETAILS'
  constructor(message: string) {
    super(`Original selected details: ${message}`)
    this.name = 'OriginalSelectedDetailsError'
  }
}
const fail = (message: string): never => {
  throw new OriginalSelectedDetailsError(message)
}
function synchronous(value: unknown): unknown {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('synchronous service required')
  }
  return value
}
function text(value: unknown): string {
  synchronous(value)
  if (typeof value !== 'string' || value.length > 1999 || value.includes('\0'))
    return fail('bounded current text required')
  return value
}
function word(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    return fail('current flag DWORD required')
  return value >>> 0
}
function signed(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    return fail('current signed HP required')
  return value
}
function boolean(value: unknown): boolean {
  synchronous(value)
  return typeof value === 'boolean' ? value : fail('current Boolean required')
}
function effect(value: unknown): void {
  if (synchronous(value) !== undefined) fail('synchronous void effect required')
}
function method<Host, Key extends keyof Host>(host: Host, key: Key): Host[Key] {
  if (!host || typeof host !== 'object' || typeof host[key] !== 'function')
    return fail(`missing ${String(key)} service`)
  return host[key]
}
function begin<Object>(
  source: Object,
  target: Object,
  value: string,
  layout: 'ordinary' | 'scenery',
  host: OriginalSelectedDetailsHost<Object>,
): void {
  effect(method(host, 'clear').call(host))
  effect(method(host, 'icon').call(host, source, target))
  effect(method(host, 'name').call(host, value, layout))
}
function health<Object>(target: Object, host: OriginalSelectedDetailsHost<Object>): void {
  // Native calls current first, then maximum independently. Do not cache a
  // prior maximum across callbacks or clamp negative/zero current values.
  const current = signed(method(host, 'currentHp').call(host, target))
  const maximum = signed(method(host, 'maximumHp').call(host, target))
  effect(method(host, 'health').call(host, Object.freeze({ current, maximum, text: `${current}/${maximum}` })))
}
function status<Object>(target: Object, field: 0x2e | 0x38, host: OriginalSelectedDetailsHost<Object>): void {
  const flags = word(method(host, 'readFlags').call(host, target, field))
  const id: OriginalSelectedStatusMessage =
    flags & 2 ? 26 : flags & 4 ? 27 : boolean(method(host, 'locked').call(host, target)) ? 9 : 10
  const value = text(method(host, 'message').call(host, id))
  effect(method(host, 'status').call(host, value))
}
/** Exact555EC0 ordering: Portal always reaches both HP getters. Earlier
 * completed effects survive any later getter/presentation fault. */
export function displayOriginalPortalDetails<Object>(
  source: Object,
  target: Object,
  value: string,
  host: OriginalSelectedDetailsHost<Object>,
): void {
  value = text(value)
  begin(source, target, value, 'ordinary', host)
  status(target, 0x2e, host)
  health(target, host)
}
/** Exact556040: Invulnerable is read AFTER status presentation and suppresses
 * HP only. It does not suppress clear/icon/name/status. */
export function displayOriginalContainerDetails<Object>(
  source: Object,
  target: Object,
  value: string,
  host: OriginalSelectedDetailsHost<Object>,
): void {
  value = text(value)
  begin(source, target, value, 'ordinary', host)
  status(target, 0x38, host)
  if (!(word(method(host, 'readFlags').call(host, target, 0x13)) & 0x400000)) health(target, host)
}
/** Exact555D80: empty description leaves the entire previous display intact.
 * Marker flags are read only after the optional HP stage has completed. The
 * same source/target references survive earlier callbacks moving either one. */
export function displayOriginalSceneryDetails<Object>(
  source: Object,
  target: Object,
  value: string,
  host: OriginalSelectedDetailsHost<Object>,
): void {
  value = text(value)
  if (!value) return
  begin(source, target, value, 'scenery', host)
  if (!(word(method(host, 'readFlags').call(host, target, 0x13)) & 0x400000)) health(target, host)
  if (word(method(host, 'readFlags').call(host, target, 0x45)) & 8)
    effect(method(host, 'markTownmap').call(host, target))
}
/** Exact550770 callback/created-window alternatives. A registered feedback
 * callback prevents even the uiCreated query; an absent UI performs no draw. */
export function displayOriginalSelectedText(value: string, host: OriginalSelectedTextHost): void {
  value = text(value)
  if (boolean(method(host, 'feedbackRegistered').call(host))) effect(method(host, 'feedback').call(host, 6, value))
  else if (boolean(method(host, 'uiCreated').call(host))) effect(method(host, 'centeredText').call(host, value))
}
