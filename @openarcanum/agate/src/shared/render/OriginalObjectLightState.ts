// SPDX-License-Identifier: GPL-3.0-or-later
/** Logical owner/node state for the source-backed object light service.
 * Renderer pointers, palettes, sector lists, timer admission and ECS leases
 * belong to its world host. This immutable reducer grants none of them.
 * Owner fields are instance overlays; imported PRO/MOB documents stay intact. */
export type OriginalObjectLightSlot = -1 | 0 | 1 | 2 | 3
export const ORIGINAL_OBJECT_LIGHT_SLOTS = Object.freeze([-1, 0, 1, 2, 3] as const)
export const ORIGINAL_OBJECT_LIGHT_FLAGS = Object.freeze({
  off: 0x1,
  dark: 0x2,
  animating: 0x4,
  indoor: 0x8,
  outdoor: 0x10,
  animationStartBlocked: 0x20,
  modified: 0x80,
  base: 0x08000000,
  overlay0: 0x10000000,
  overlay1: 0x20000000,
  overlay2: 0x40000000,
  overlay3: 0x80000000,
})
export interface OriginalObjectLightFields {
  readonly slot: OriginalObjectLightSlot
  readonly aid: number
  readonly flags: number
  /** Original object RRGGBB DWORD, not a native display-format color. */
  readonly color: number
}
export interface OriginalObjectLightNode {
  /** Modern owner-scoped allocation generation; never a native pointer. */
  readonly generation: number
  readonly aid: number
  readonly flags: number
  /** Cached RGB bytes, including the last ambient refresh. Clearing a follow
   * flag retains this color, rather than restoring the source custom color. */
  readonly color: number
  /** Runtime axes. The host performs source LOCATION transposition once. */
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
}
export interface OriginalObjectLightAmbient {
  readonly indoor: number
  readonly outdoor: number
}
export interface OriginalObjectLightState {
  readonly format: 'openarcanum-original-object-light-state'
  readonly version: 1
  readonly renderFlags: number
  readonly nextGeneration: number
  /** Base first, then overlay0,1,2,3. No omitted/default-inferred slots. */
  readonly fields: readonly OriginalObjectLightFields[]
  readonly nodes: readonly (OriginalObjectLightNode | null)[]
}
export class OriginalObjectLightStateError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_STATE'
  constructor(detail: string) {
    super(`Original object light state: ${detail}`)
    this.name = 'OriginalObjectLightStateError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalObjectLightStateError(detail)
}
const states = new WeakSet<object>()
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const sint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const word = (value: unknown): number => (uint(value) ? value : fail('unsigned DWORD required'))
const slotIndex = (slot: OriginalObjectLightSlot): number =>
  ORIGINAL_OBJECT_LIGHT_SLOTS.includes(slot) ? slot + 1 : fail('base or overlay0..3 slot required')
function data(input: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(input)))
    return fail('plain own data required')
  const actual = Reflect.ownKeys(input)
  if (actual.length !== keys.length || actual.some(key => typeof key !== 'string' || !keys.includes(key)))
    return fail('unexpected or missing data fields')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key)!
    if (!Object.hasOwn(descriptor, 'value')) return fail('accessors are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function array(input: unknown, length: number): readonly unknown[] {
  if (
    !Array.isArray(input) ||
    Object.getPrototypeOf(input) !== Array.prototype ||
    input.length !== length ||
    Reflect.ownKeys(input).length !== length + 1
  )
    return fail('exact dense array required')
  const result: unknown[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(input, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) return fail('own array data required')
    result.push(descriptor.value)
  }
  return result
}
function point(input: unknown, signed: boolean): readonly [number, number] {
  const values = array(input, 2)
  if (!values.every(signed ? sint : uint))
    return fail(signed ? 'signed DWORD offsets required' : 'unsigned LOCATION words required')
  return Object.freeze([values[0], values[1]]) as readonly [number, number]
}
function fields(input: unknown): readonly OriginalObjectLightFields[] {
  return Object.freeze(
    array(input, 5).map((entry, index) => {
      const row = data(entry, ['slot', 'aid', 'flags', 'color'])
      if (row.slot !== ORIGINAL_OBJECT_LIGHT_SLOTS[index]) return fail('fields must be base then overlay0..3')
      return Object.freeze({
        slot: ORIGINAL_OBJECT_LIGHT_SLOTS[index]!,
        aid: word(row.aid),
        flags: word(row.flags),
        color: word(row.color),
      })
    }),
  )
}
interface Draft {
  renderFlags: number
  nextGeneration: number
  fields: OriginalObjectLightFields[]
  nodes: (OriginalObjectLightNode | null)[]
}
function admitted(state: OriginalObjectLightState): void {
  if (!states.has(state)) return fail('uncaptured state; use create or restore')
}
function draft(state: OriginalObjectLightState): Draft {
  admitted(state)
  return {
    renderFlags: state.renderFlags,
    nextGeneration: state.nextGeneration,
    fields: [...state.fields],
    nodes: [...state.nodes],
  }
}
function finish(value: Draft): OriginalObjectLightState {
  const state: OriginalObjectLightState = Object.freeze({
    format: 'openarcanum-original-object-light-state',
    version: 1,
    renderFlags: value.renderFlags,
    nextGeneration: value.nextGeneration,
    fields: Object.freeze(value.fields),
    nodes: Object.freeze(value.nodes),
  })
  states.add(state)
  return state
}
export function createOriginalObjectLightState(
  input: readonly OriginalObjectLightFields[],
  renderFlags: number,
): OriginalObjectLightState {
  return finish({
    renderFlags: word(renderFlags),
    nextGeneration: 1,
    fields: [...fields(input)],
    nodes: [null, null, null, null, null],
  })
}
/** Private checkpoint intake. The owning authority separately checks the exact
 * owner/source universe, active allocations, clock and timer references. */
export function restoreOriginalObjectLightState(input: unknown): OriginalObjectLightState {
  const row = data(input, ['format', 'version', 'renderFlags', 'nextGeneration', 'fields', 'nodes'])
  if (
    row.format !== 'openarcanum-original-object-light-state' ||
    row.version !== 1 ||
    !Number.isSafeInteger(row.nextGeneration) ||
    (row.nextGeneration as number) < 1
  )
    return fail('unsupported state identity or allocation generation')
  const seen = new Set<number>(),
    nodes = array(row.nodes, 5).map(entry => {
      if (entry === null) return null
      const node = data(entry, ['generation', 'aid', 'flags', 'color', 'location', 'offset'])
      if (
        !Number.isSafeInteger(node.generation) ||
        (node.generation as number) < 1 ||
        (node.generation as number) >= (row.nextGeneration as number) ||
        seen.has(node.generation as number)
      )
        return fail('invalid or aliased node generation')
      seen.add(node.generation as number)
      const color = word(node.color)
      if (color > 0xffffff) return fail('node color requires three RGB bytes')
      const result = Object.freeze({
        generation: node.generation as number,
        aid: word(node.aid),
        flags: word(node.flags),
        color,
        location: point(node.location, false),
        offset: point(node.offset, true),
      })
      if (result.aid === 0xffffffff || ownerIndex(result.flags) === null)
        return fail('live node requires ART and an owner marker')
      return result
    })
  return finish({
    renderFlags: word(row.renderFlags),
    nextGeneration: row.nextGeneration as number,
    fields: [...fields(row.fields)],
    nodes,
  })
}
function marker(index: number): number {
  return index === 0 ? 0x08000000 : (0x10000000 << (index - 1)) >>> 0
}
/** Native first matching marker wins, even when a source flags word contains
 * several role bits. Storage slot and owner-writeback slot are independent. */
function ownerIndex(flags: number): number | null {
  for (let index = 0; index < 5; index++) if ((flags & marker(index)) !== 0) return index
  return null
}
function nodeAt(value: Draft, index: number): OriginalObjectLightNode {
  return value.nodes[index] ?? fail('light slot has no live node')
}
function writeOwner(
  value: Draft,
  node: OriginalObjectLightNode,
  field: 'aid' | 'flags' | 'color',
  input: number,
  required: boolean,
): void {
  const target = ownerIndex(node.flags)
  if (target === null) {
    if (required) return fail('unmarked owned-light writeback is unsafe in the original')
    return
  }
  value.fields[target] = Object.freeze({ ...value.fields[target]!, [field]: input })
}
function setAid(value: Draft, index: number, aid: number): void {
  const node = nodeAt(value, index),
    after = Object.freeze({ ...node, aid, flags: (node.flags | 0x80) >>> 0 })
  value.nodes[index] = after
  writeOwner(value, after, 'aid', aid, false)
}
function refreshColor(value: Draft, index: number, ambient: OriginalObjectLightAmbient): void {
  const node = nodeAt(value, index)
  const color =
    ((node.flags & 8) !== 0 ? word(ambient.indoor) : (node.flags & 0x10) !== 0 ? word(ambient.outdoor) : node.color) &
    0xffffff
  if (color !== node.color) value.nodes[index] = Object.freeze({ ...node, color })
}
function setFlags(value: Draft, index: number, input: number, ambient: OriginalObjectLightAmbient): void {
  const node = nodeAt(value, index)
  let flags = node.flags,
    requested = input
  // Outdoor first, Indoor second: requesting both selects Indoor.
  if ((requested & 0x10) !== 0) {
    flags = (flags & ~0x8) | 0x10
    requested &= ~0x10
  }
  if ((requested & 0x8) !== 0) {
    flags = (flags & ~0x10) | 0x8
    requested &= ~0x8
  }
  const after = Object.freeze({ ...node, flags: (flags | requested | 0x80) >>> 0 })
  value.nodes[index] = after
  writeOwner(value, after, 'flags', after.flags, true)
  if ((input & 0x18) !== 0) refreshColor(value, index, ambient)
}
function clearFlags(value: Draft, index: number, input: number, ambient: OriginalObjectLightAmbient): void {
  const node = nodeAt(value, index),
    after = Object.freeze({ ...node, flags: ((node.flags & ~input) | 0x80) >>> 0 })
  value.nodes[index] = after
  writeOwner(value, after, 'flags', after.flags, true)
  if ((input & 0x18) !== 0) refreshColor(value, index, ambient)
}
function customColor(value: Draft, index: number, input: number, ambient: OriginalObjectLightAmbient): void {
  if ((nodeAt(value, index).flags & 0x8) !== 0) clearFlags(value, index, 0x8, ambient)
  if ((nodeAt(value, index).flags & 0x10) !== 0) clearFlags(value, index, 0x10, ambient)
  const node = nodeAt(value, index),
    color = input & 0xffffff,
    after = Object.freeze({ ...node, color, flags: (node.flags | 0x80) >>> 0 })
  value.nodes[index] = after
  writeOwner(value, after, 'color', color, true)
}
function remove(value: Draft, index: number, ambient: OriginalObjectLightAmbient): void {
  const node = value.nodes[index]
  if (!node) return
  if ((node.flags & 0x4) !== 0) clearFlags(value, index, 0x4, ambient)
  value.nodes[index] = null
}
/** 004D9590 logical base/overlay synchronization. The world host performs
 * admitted ART/sector/resource work and commits state with its timer effects.
 * It must not infer that synchronize also relocates existing lights. */
export function synchronizeOriginalObjectLights(
  state: OriginalObjectLightState,
  location: readonly [number, number],
  offset: readonly [number, number],
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  admitted(state)
  const captured = state.renderFlags
  if ((captured & 0x80000000) !== 0) return state
  const position = point(location, false),
    displacement = point(offset, true),
    value = draft(state)
  for (let index = 0; index < 5; index++) {
    const current = value.fields[index]!
    if (current.aid === 0xffffffff) {
      remove(value, index, ambient)
      continue
    }
    if (!value.nodes[index]) {
      if (value.nextGeneration >= Number.MAX_SAFE_INTEGER) return fail('modern node allocation generation exhausted')
      value.nodes[index] = Object.freeze({
        generation: value.nextGeneration++,
        aid: current.aid,
        flags: (current.flags | marker(index)) >>> 0,
        color: current.color & 0xffffff,
        location: position,
        offset: displacement,
      })
      refreshColor(value, index, ambient)
    } else {
      // Color is captured before the reached setter sequence; each setter
      // writes owner fields through the node's current first role marker.
      setAid(value, index, current.aid)
      setFlags(value, index, value.fields[index]!.flags, ambient)
      customColor(value, index, current.color, ambient)
    }
  }
  value.renderFlags = (captured | 0x80000000) >>> 0
  return finish(value)
}
/** Commit only the node pose writes completed by the world host's movement
 * service. Native sector-list update can fail without writing a pose, so an
 * actor's destination alone is not proof that every light moved. The host
 * owns those lists/loaded-sector gates and their ordering separately. */
export function writeOriginalObjectLightPositions(
  state: OriginalObjectLightState,
  updates: readonly {
    readonly slot: OriginalObjectLightSlot
    readonly location: readonly [number, number]
    readonly offset: readonly [number, number]
  }[],
): OriginalObjectLightState {
  const value = draft(state),
    seen = new Set<number>()
  let changed = false
  if (!Array.isArray(updates) || updates.length > 5) return fail('bounded completed light position writes required')
  for (const update of updates) {
    const index = slotIndex(update.slot),
      node = nodeAt(value, index),
      position = point(update.location, false),
      displacement = point(update.offset, true)
    if (seen.has(index)) return fail('duplicate completed position slot')
    seen.add(index)
    if (
      node.location[0] === position[0] &&
      node.location[1] === position[1] &&
      node.offset[0] === displacement[0] &&
      node.offset[1] === displacement[1]
    )
      continue
    value.nodes[index] = Object.freeze({
      ...node,
      location: position,
      offset: displacement,
      flags: (node.flags | 0x80) >>> 0,
    })
    changed = true
  }
  return changed ? finish(value) : state
}
export function writeOriginalObjectLightRenderFlags(
  state: OriginalObjectLightState,
  renderFlags: number,
): OriginalObjectLightState {
  const value = draft(state)
  value.renderFlags = word(renderFlags)
  return finish(value)
}
export function setOriginalObjectLightFlags(
  state: OriginalObjectLightState,
  slot: OriginalObjectLightSlot,
  flags: number,
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  const value = draft(state)
  setFlags(value, slotIndex(slot), word(flags), ambient)
  return finish(value)
}
export function clearOriginalObjectLightFlags(
  state: OriginalObjectLightState,
  slot: OriginalObjectLightSlot,
  flags: number,
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  const value = draft(state)
  clearFlags(value, slotIndex(slot), word(flags), ambient)
  return finish(value)
}
export function setOriginalObjectLightColor(
  state: OriginalObjectLightState,
  slot: OriginalObjectLightSlot,
  color: number,
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  const value = draft(state)
  customColor(value, slotIndex(slot), word(color), ambient)
  return finish(value)
}
export function removeOriginalObjectLight(
  state: OriginalObjectLightState,
  slot: OriginalObjectLightSlot,
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  const value = draft(state)
  remove(value, slotIndex(slot), ambient)
  return finish(value)
}
/** 004DD720 after the host resolves native ART frame increment and its delta.
 * An unchanged AID does not apply offsets or set Modified. The owner pose stays
 * unchanged; only its AID field receives the writeback. */
export function advanceOriginalObjectLightFrame(
  state: OriginalObjectLightState,
  slot: OriginalObjectLightSlot,
  aid: number,
  frameOffset: readonly [number, number],
): OriginalObjectLightState {
  const value = draft(state),
    index = slotIndex(slot),
    node = nodeAt(value, index),
    nextAid = word(aid)
  if (nextAid === node.aid) return state
  if (nextAid === 0xffffffff) return fail('animation cannot produce absent ART')
  const delta = point(frameOffset, true)
  const after = Object.freeze({
    ...node,
    aid: nextAid,
    flags: (node.flags | 0x80) >>> 0,
    offset: Object.freeze([(node.offset[0] + delta[0]) | 0, (node.offset[1] + delta[1]) | 0]) as readonly [
      number,
      number,
    ],
  })
  value.nodes[index] = after
  writeOwner(value, after, 'aid', nextAid, false)
  return finish(value)
}
/** Native 004D8590 admission. The host sets Animating only after its event19
 * enqueue succeeds, in the same transaction. Clock2 is not the ordinary game
 * clock merely because the FPS interval is expressed in milliseconds. */
export function originalObjectLightAnimationInterval(
  node: OriginalObjectLightNode,
  fps: number,
  frameCount: number,
): number | null {
  if ((word(node.flags) & 0x24) !== 0) return null
  if (!uint(frameCount) || !uint(fps)) return fail('unsigned ART animation metadata required')
  if (frameCount <= 1) return null
  if (fps === 0) return fail('original animation would divide by zero FPS')
  return Math.floor(1000 / fps)
}
/** Logical RGB substage of 004DE390; no owner-field writeback occurs here.
 * Display-format conversion/palette ownership remain in the renderer host. */
export function refreshOriginalObjectLightColors(
  state: OriginalObjectLightState,
  ambient: OriginalObjectLightAmbient,
): OriginalObjectLightState {
  const value = draft(state)
  for (let index = 0; index < 5; index++) if (value.nodes[index]) refreshColor(value, index, ambient)
  return finish(value)
}
