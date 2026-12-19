// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { CapturedOriginalNpcCopySource, StagedOriginalNpcCopy } from './OriginalNpcCopyEcs'
import type {
  AuthoritySpatialLifecycleOperation,
  AuthoritySpatialObjectState,
  AuthoritySpatialMove,
} from './AuthoritySpatialOperations'
import type { AuthorityRuntimeReferenceCandidate } from './AuthorityRuntimeReferences'

export interface AuthorityNpcSpatialPlan {
  readonly profile: 'authority-npc-spatial-plan-v1'
  readonly version: 1
}
export type AuthorityNpcSpatialOperation =
  AuthoritySpatialLifecycleOperation | { readonly kind: 'move'; readonly movement: AuthoritySpatialMove }
export interface ReadAuthorityNpcSpatialPlan {
  readonly mode: 'birth' | 'restore'
  readonly allocations: AuthorityRuntimeReferenceCandidate
  readonly operations: readonly AuthorityNpcSpatialOperation[]
}
type Point = readonly [number, number]
const TYPES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key Keyring Written Generic Pc Npc Trap'.split(
    ' ',
  )
const FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const DYNAMIC = 0x2000,
  WADING = 0x20000,
  FINAL_CLEAR = 0x400002
function fail(detail: string): never {
  throw Object.assign(new Error(`NPC spatial operations: ${detail}`), { code: 'UNSUPPORTED_NPC_SPATIAL_OPERATIONS' })
}
function point(value: unknown): Point {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every(v => Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff)
  )
    return fail('source signed32 point required')
  return Object.freeze([value[0], value[1]])
}
function flagWord(value: unknown): number {
  if (!Array.isArray(value) || new Set(value).size !== value.length) return fail('complete source flags required')
  let result = 0
  for (const name of value) {
    const bit = FLAGS.indexOf(name)
    if (bit < 0) return fail('unknown source flag')
    result = (result | (2 ** bit)) >>> 0
  }
  return result
}

/** Pure detached producer data, not a source/allocation capability. The birth
 * service alone mints its opaque plan and authenticates these actors against
 * its exact source scope plus the genuine prepared reference universe.
 *
 * Native406010 allocates the parent before descending inventory recursion;
 * each child Find attachment precedes rewriting its parent58, and the parent
 * attaches last.442260 sets Dynamic before inserting only the parent. Its
 * refresh2 changes Wading, then4421A0 calls43E770 even at equal LOCATION. The
 * generator's4BA720 clears Off/Invulnerable only after that move returns.
 * Other initialization/render/script side effects are not replayed here. */
export function buildAuthorityNpcSpatialOperations(options: {
  readonly source: CapturedOriginalNpcCopySource
  readonly graph: StagedOriginalNpcCopy
  readonly map: AuthorityMap
  readonly destination: Point
  readonly birthTileWading: boolean
}): readonly AuthorityNpcSpatialOperation[] {
  const { source, graph, map } = options,
    originals = [source.npc, ...source.children],
    actors = graph.objects
  if (
    source.children.length > 7 ||
    actors.length !== source.children.length + 1 ||
    graph.npc !== actors[0] ||
    graph.children.some((actor, index) => actor !== actors[index + 1]) ||
    typeof options.birthTileWading !== 'boolean'
  )
    return fail('exact direct construction source graph required')
  const states: AuthoritySpatialObjectState[] = originals.map((member, index) => {
    const raw = member.raw,
      base = raw.Base as Record<string, unknown>,
      item = raw.Item as Record<string, unknown> | undefined,
      visual = raw.Visual as { classes?: { current?: { rawId?: unknown } } } | undefined,
      actor = actors[index]!,
      type = TYPES.indexOf(base.type === 'KeyRing' ? 'Keyring' : String(base.type)),
      currentArtId = visual?.classes?.current?.rawId ?? null
    if (
      type < 0 ||
      graph.sourceCopies.get(member.sourceId) !== actor.id ||
      actor.sourcePath !== actor.id ||
      (currentArtId !== null &&
        (!Number.isInteger(currentArtId) || Number(currentArtId) < 0 || Number(currentArtId) > 0xffffffff))
    )
      return fail('source graph correspondence or current ART differs')
    const location = point(base.location),
      offset = point(base.offset),
      parent = index ? item?.parent : null
    if (index && parent !== source.npc.sourceId) return fail('direct source inventory parent required')
    return Object.freeze({
      map,
      location,
      offset,
      parent: parent as string | null,
      facts: Object.freeze({
        id: actor.id,
        type,
        baseFlags: flagWord(base.flags),
        screenOffset: offset,
        currentArtId: currentArtId as number | null,
      }),
    })
  })
  const destination = point(options.destination),
    parent = actors[0] as unknown as AuthorityEntity
  if (
    states[0]!.location.some((coordinate, axis) => coordinate !== destination[axis]) ||
    states[0]!.offset.some(value => value !== 0)
  ) {
    return fail('admitted generator requires the exact source LOCATION and zero parent offsets')
  }
  const operations: AuthorityNpcSpatialOperation[] = [],
    append = (operation: AuthorityNpcSpatialOperation) => operations.push(Object.freeze(operation)),
    facts = (index: number, next: AuthoritySpatialObjectState) => {
      append({ kind: 'facts', actor: actors[index] as unknown as AuthorityEntity, from: states[index]!, to: next })
      states[index] = next
    },
    withFlags = (index: number, flags: number) =>
      Object.freeze({ ...states[index]!, facts: Object.freeze({ ...states[index]!.facts, baseFlags: flags >>> 0 }) })
  append({ kind: 'admit', actor: parent, from: null, to: states[0]! })
  for (let index = actors.length - 1; index >= 1; index--) {
    const actor = actors[index] as unknown as AuthorityEntity
    append({ kind: 'admit', actor, from: null, to: states[index]! })
    append({ kind: 'find-attach', actor, from: states[index]!, to: states[index]! })
    facts(index, Object.freeze({ ...states[index]!, parent: parent.id }))
  }
  append({ kind: 'find-attach', actor: parent, from: states[0]!, to: states[0]! })
  facts(0, withFlags(0, states[0]!.facts.baseFlags | DYNAMIC))
  for (let index = actors.length - 1; index >= 1; index--)
    facts(index, withFlags(index, states[index]!.facts.baseFlags | DYNAMIC))
  append({
    kind: 'world-entry',
    actor: parent,
    from: states[0]!,
    to: states[0]!,
    loadedAt: Object.freeze({ map, location: destination }),
  })
  facts(
    0,
    withFlags(0, options.birthTileWading ? states[0]!.facts.baseFlags | WADING : states[0]!.facts.baseFlags & ~WADING),
  )
  const from = Object.freeze({ map, location: states[0]!.location, offset: states[0]!.offset }),
    to = Object.freeze({ map, location: destination, offset: Object.freeze([0, 0]) as Point })
  append({ kind: 'move', movement: Object.freeze({ actor: parent, from, to, reason: 'original-center' }) })
  facts(0, withFlags(0, states[0]!.facts.baseFlags & ~FINAL_CLEAR))
  return Object.freeze(operations)
}
