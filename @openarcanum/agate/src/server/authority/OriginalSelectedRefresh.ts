// SPDX-License-Identifier: GPL-3.0-or-later
/** Control flow from accepted0057CCF0/0057CD60,00553BE0 and00557370.
 * This is orchestration, not an admission capability: every reached detail,
 * requirement, field, input and script delegate must be supplied by its real host.
 * The separately named modern base-description hover does not implement these
 * delegates and must not advertise a complete native selected-refresh host. */
export interface OriginalSelectedDisplayHost<Object> {
  windowType(): number
  objectType(target: Object): number
  text(text: string): void
  portal(source: Object, target: Object, text: string): void
  container(source: Object, target: Object, text: string): void
  scenery(source: Object, target: Object, text: string): void
  item(source: Object, target: Object, text: string): void
  critter(source: Object, target: Object, text: string): void
}
export interface OriginalSelectedRequirementHost<Object, Location> {
  isNull(object: Object): boolean
  active(source: Object): boolean
  sameObject(source: Object, target: Object): boolean
  spellFlags(source: Object): number
  critterFlags(source: Object): number
  objectType(target: Object): number
  mode(): number
  hasDraggedItem(): boolean
  keyDown(scanCode: 0x38 | 0xb8 | 0x2a | 0x36): boolean
  dead(target: Object): boolean
  pcLeader(target: Object): Object
  localPc(object: Object): boolean
  location(target: Object): Location
  /** These preview integer requirements through004B7790. Its current turn
   * state can write the requirement and notify the AP display; none executes
   * the named gameplay operation.00557370 ignores each returned Boolean. */
  previewUseRequirement(source: Object, target: Object): boolean // 004B79A0
  previewAttackRequirement(source: Object, target: Object): boolean // 004B78D0
  previewPickupRequirement(source: Object, target: Object): boolean // 004B7A20
  previewMoveRequirement(source: Object, location: Location): boolean // 004B7830
  previewSpellRequirement(source: Object, target: Object): boolean // 004B7AA0
  previewSkillRequirement(source: Object, target: Object): boolean // 004B7AE0
}
export interface OriginalSelectedRefreshHost<Object, Location> {
  localPc(source: Object): boolean
  /** Resolve the CURRENT physical Examine0 slot. Successful effects are
   * committed even on SkipDefault; an empty slot returns true. */
  examine(source: Object, target: Object): boolean
  description(target: Object, source: Object): string
  readonly display: OriginalSelectedDisplayHost<Object>
  readonly requirements: OriginalSelectedRequirementHost<Object, Location>
}
export type OriginalSelectedRequirementKind = 'none' | 'use' | 'attack' | 'pick' | 'move' | 'spell' | 'skill'
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Original selected refresh: ${detail}`), { code: 'UNSUPPORTED_SELECTED_REFRESH' })
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    return fail('current integer field unavailable')
  return value
}
function bool(value: unknown): boolean {
  if (typeof value !== 'boolean') return fail('synchronous boolean service required')
  return value
}
function finish(value: unknown): void {
  if (value !== undefined) {
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    )
      void Promise.resolve(value).catch(() => {})
    fail('synchronous void delegate required')
  }
}
function description(value: unknown): string {
  if (typeof value !== 'string' || value.length > 1999 || value.includes('\0'))
    return fail('bounded current description required')
  return value
}
/** Exact553BE0 display dispatch. Chat mode3 suppresses only this display stage;
 * it does not suppress the later557370 requirement stage in the outer callback. */
export function displayOriginalSelected<Object>(
  source: Object,
  target: Object,
  text: string,
  host: OriginalSelectedDisplayHost<Object>,
): void {
  text = description(text)
  const window = integer(host.windowType())
  if (window === 3) return
  if (window !== 0) {
    finish(host.text(text))
    return
  }
  const type = integer(host.objectType(target))
  if (type === 0 || type === 4) return
  if (type === 1) finish(host.portal(source, target, text))
  else if (type === 2) finish(host.container(source, target, text))
  else if (type === 3) finish(host.scenery(source, target, text))
  else if (type >= 5 && type <= 14) finish(host.item(source, target, text))
  else if (type === 15 || type === 16) finish(host.critter(source, target, text))
  else finish(host.text(text))
}
/** Exact557370 reached checks and calls, including modifier reads whose result
 * is unused on object/portal/scenery attack paths. Dead-target/leader gates are
 * not replaced with a generic 'can interact' predicate. The selected kind
 * identifies the requirement preview, not an executed or accepted command. */
export function previewOriginalSelectedRequirement<Object, Location>(
  source: Object,
  target: Object,
  host: OriginalSelectedRequirementHost<Object, Location>,
): OriginalSelectedRequirementKind {
  if (bool(host.isNull(source)) || !bool(host.active(source)) || bool(host.sameObject(source, target))) return 'none'
  const spellFlags = integer(host.spellFlags(source)),
    critterFlags = integer(host.critterFlags(source))
  if ((spellFlags & 0x10000) !== 0 || (critterFlags & 0x60) !== 0) return 'none'
  const type = integer(host.objectType(target)),
    mode = integer(host.mode())
  if (mode === 1) {
    bool(host.previewSpellRequirement(source, target))
    return 'spell'
  }
  if (mode === 2) {
    bool(host.previewSkillRequirement(source, target))
    return 'skill'
  }
  if (mode !== 0 || bool(host.hasDraggedItem())) return 'none'
  const key = (code: 0x38 | 0xb8 | 0x2a | 0x36) => bool(host.keyDown(code))
  const alt = () => key(0x38) || key(0xb8)
  const attackRequirement = (): OriginalSelectedRequirementKind => {
    bool(host.previewAttackRequirement(source, target))
    return 'attack'
  }
  const useRequirement = (): OriginalSelectedRequirementKind => {
    bool(host.previewUseRequirement(source, target))
    return 'use'
  }
  const shiftThenAttackRequirement = (): OriginalSelectedRequirementKind => {
    if (!key(0x2a)) key(0x36)
    return attackRequirement()
  }
  if (type === 0 || type === 1 || type === 3) {
    if (alt()) return shiftThenAttackRequirement()
    return (spellFlags & 0x20000) !== 0 ? 'none' : useRequirement()
  }
  if (type === 2) {
    if ((spellFlags & 0x20000) !== 0) return 'none'
    return alt() ? shiftThenAttackRequirement() : useRequirement()
  }
  if (type >= 5 && type <= 14) {
    if ((spellFlags & 0x20000) !== 0) return 'none'
    bool(host.previewPickupRequirement(source, target))
    return 'pick'
  }
  if (type === 15 || type === 16) {
    if (bool(host.dead(target))) return alt() ? useRequirement() : 'none'
    // Native writes only12 or13 to the temporary selection code here. Later
    // comparisons against0F/26/51/03 are unreachable on this exact path.
    if (!key(0x2a)) key(0x36)
    const leader = host.pcLeader(target)
    if (bool(host.localPc(leader)) && !key(0x38)) return 'none'
    return attackRequirement()
  }
  if (type === 17) {
    bool(host.previewMoveRequirement(source, host.location(target)))
    return 'move'
  }
  return 'none'
}
/** Same source/selected references survive earlier callbacks. Host delegates
 * resolve their current fields/maps/attachments at each reached stage. A later
 * failure does not undo earlier committed Examine or display effects. */
export function refreshOriginalSelected<Object, Location>(
  source: Object,
  target: Object,
  host: OriginalSelectedRefreshHost<Object, Location>,
): Readonly<{ runDefault: boolean; text: string | null; requirement: OriginalSelectedRequirementKind }> {
  if (!bool(host.localPc(source))) return Object.freeze({ runDefault: false, text: null, requirement: 'none' })
  if (!bool(host.examine(source, target))) return Object.freeze({ runDefault: false, text: null, requirement: 'none' })
  const text = description(host.description(target, source))
  displayOriginalSelected(source, target, text, host.display)
  const requirement = previewOriginalSelectedRequirement(source, target, host.requirements)
  return Object.freeze({ runDefault: true, text, requirement })
}
