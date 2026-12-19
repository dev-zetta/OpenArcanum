// SPDX-License-Identifier: GPL-3.0-or-later
import {
  probeOriginalFollowerNear,
  orderOriginalNearObjects,
  OriginalNearUnsupportedError,
  type OriginalNearObject,
  type OriginalNearPortalPermission,
} from './OriginalFollowerNear'
import {
  integer,
  record,
  position,
  type AuthorityEntity,
  type AuthorityMap,
  type Position,
  type Flags,
} from './AuthorityTypes'
import type { OriginalFollowerServices } from './AuthorityAi'

const TYPES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key Keyring Written Generic Pc Npc Trap'.split(
    ' ',
  )
const BASE_FLAGS =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const SPELL_FLAGS =
  'Invisible Floating BodyOfAir BodyOfEarth BodyOfFire BodyOfWater DetectingMagic DetectingAlignment DetectingTraps DetectingInvisible Shielded AntiMagicShell BondsOfMagic FullReflection Summoned Illusion Stoned Polymorphed Mirrored Shrunk Passwalled WaterWalking MagneticInversion Charmed Entangled SpokenWithDead TempusFugit MindControlled Drunk Enshrouded Familiar HardenedHands'.split(
    ' ',
  )
const SCENERY_FLAGS =
  'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
    ' ',
  )
function unsupported(id: string | null, detail: string): never {
  throw new OriginalNearUnsupportedError(id, detail)
}
function bits(flags: Flags | undefined, names: readonly string[], id: string): number {
  if (!flags) return unsupported(id, 'missing source flag component')
  let result = 0
  for (const flag of flags) {
    const bit = names.indexOf(flag)
    if (bit < 0) return unsupported(id, `unreviewed flag ${flag}`)
    result = (result | (2 ** bit)) >>> 0
  }
  return result
}

/** Ground projection retains all native causes. Never ask the combined map
 * occupancy function here: a critter/container is a typed traversal blocker,
 * not an original target floor/facade blocking flag. */
export function originalNearTargetTileBlocked(value: unknown): boolean {
  if (
    !record(value) ||
    !integer(value.originalArtId) ||
    value.originalArtId < 0 ||
    value.originalArtId > 0xffffffff ||
    ![0, 11].includes(value.originalArtId >>> 28) ||
    !record(value.originalBlocking)
  )
    return unsupported(null, 'missing original target floor identity/blocking causes')
  const block = value.originalBlocking
  if (
    typeof block.sectorMask !== 'boolean' ||
    typeof block.artBlocked !== 'boolean' ||
    typeof block.grounded !== 'boolean' ||
    typeof block.ignoringOrdinaryTileNames !== 'boolean' ||
    !integer(block.associatedTileFlags) ||
    block.associatedTileFlags < 0 ||
    block.associatedTileFlags > 0xffffffff ||
    block.grounded !== (block.sectorMask || block.artBlocked) ||
    value.blocked !== block.grounded
  )
    return unsupported(null, 'inconsistent original target floor blocking')
  const facade = value.originalArtId >>> 28 === 11
  const artBlocked = facade ? (value.originalArtId & 1) === 0 : (block.associatedTileFlags & 1) !== 0
  if (
    block.artBlocked !== artBlocked ||
    block.ignoringOrdinaryTileNames !== (facade ? block.grounded : block.sectorMask) ||
    block.artCause !== (artBlocked ? (facade ? 'facade-not-walkable' : 'tile-name-block') : null) ||
    value.type !== (facade ? 'Facade' : 'Tile')
  )
    return unsupported(null, 'original target floor causes contradict its packed art/flags')
  return block.grounded
}
export function originalNearTileOutdoor(value: unknown): boolean {
  originalNearTargetTileBlocked(value)
  if (
    !record(value) ||
    !integer(value.originalArtId) ||
    typeof value.outdoor !== 'boolean' ||
    value.outdoor !== (((value.originalArtId >>> (value.originalArtId >>> 28 === 11 ? 25 : 8)) & 1) !== 0)
  )
    return unsupported(null, 'missing or inconsistent original portal floor type')
  return value.outdoor
}

interface Services {
  canOpen(actor: AuthorityEntity): boolean
  sourceOffset(entity: AuthorityEntity): Position | null
  portalPermission(actor: AuthorityEntity, portal: AuthorityEntity, rotation: number): OriginalNearPortalPermission
  /** An already-maintained COMPLETE physical bucket, including rows excluded
   * later by the native query. Null explicitly selects the existing modern
   * loading policy; a failed admitted query must throw, never fall back. */
  loadedObjectsAt?(location: Position): readonly AuthorityEntity[] | null
}

/** Runtime ECS insertion history is retained as the stable tie break. Native
 * lazy sector load history is not recoverable from eagerly loaded JSON. The
 * reviewed raw key/insertion rules are applied inside the Near kernel. */
export function createOriginalFollowerWorld(map: AuthorityMap, services: Services): OriginalFollowerServices {
  const id = (entity: AuthorityEntity) =>
    entity.base.type === 'Pc' && entity.id === '0' ? entity.id : entity.sourcePath
  const project = (entity: AuthorityEntity): OriginalNearObject => {
    const type = TYPES.indexOf(entity.base.type === 'KeyRing' ? 'Keyring' : entity.base.type)
    if (type < 0) return unsupported(id(entity), 'unreviewed original object type')
    const offset =
      services.sourceOffset(entity) ??
      (entity.base.offset ? ([entity.base.offset.x, entity.base.offset.y] as Position) : null)
    if (!offset || !offset.every(integer)) return unsupported(id(entity), 'missing exact screen offset')
    let baseFlags = bits(entity.base.flags, BASE_FLAGS, id(entity))
    if (typeof entity.scriptOff === 'boolean') baseFlags = (entity.scriptOff ? baseFlags | 2 : baseFlags & ~2) >>> 0
    let dead: boolean | undefined
    if (type === 15 || type === 16) {
      if (entity.combatLife) dead = entity.combatLife === 'dead'
      else if (entity.base.health?.damage === 0) dead = false
      // Positive HP_DAMAGE requires reviewed effective max HP/life state.
      // Leave absent so the kernel rejects it only if this critter is tested.
    }
    return {
      id: id(entity),
      type,
      baseFlags,
      spellFlags: entity.spell ? bits(entity.spell.flags, SPELL_FLAGS, id(entity)) : 0,
      screenOffset: offset,
      currentArtId: entity.visual?.getCurrent().rawId ?? null,
      ...(type === 3 ? { sceneryFlags: bits(entity.scenery?.flags, SCENERY_FLAGS, id(entity)) } : {}),
      ...(type === 15 || type === 16 ? { dead } : {}),
      ...(type === 1 ? { portalOpen: entity.portalOpen } : {}),
    }
  }
  const objectsAt = (location: Position): OriginalNearObject[] => {
    const tile = map.getTile(...location),
      rows: OriginalNearObject[] = []
    if (!tile) return unsupported(null, 'Near edge has no loaded original tile')
    for (const entity of map.entityManager.entities.values()) {
      if (entity.map !== map || entity.base.location.x !== location[0] || entity.base.location.y !== location[1])
        continue
      const bucket = tile[entity.base.type]
      if (!bucket || typeof bucket !== 'object' || bucket[entity.id] !== entity) continue
      rows.push(project(entity))
    }
    return rows
  }
  return {
    nearProbe(actor, leader, direction, workingLocation) {
      if (actor.map !== map || leader.map !== map || !actor.critter || !actor.spell)
        return unsupported(id(actor), 'unreviewed actor/leader world or components')
      const visual = actor.visual?.getCurrent()
      // Native45F570 accepts family2, or selected familyC monsters. FamilyD
      // UniqueNpc returns false before the monster selector, even for a human
      // appearance. Keep unsupported monster branches explicit.
      const canJump =
        visual?.type === 'Critter'
          ? true
          : visual?.type === 'UniqueNpc' &&
              integer(visual.rawId) &&
              visual.rawId >= 0 &&
              visual.rawId <= 0xffffffff &&
              visual.rawId >>> 28 === 13
            ? false
            : unsupported(id(actor), 'unreviewed canJump body family')
      return probeOriginalFollowerNear(
        {
          id: id(actor),
          location: workingLocation ?? position(actor),
          spellFlags: bits(actor.spell.flags, SPELL_FLAGS, id(actor)),
          canOpen: services.canOpen(actor),
          canJump,
        },
        { id: id(leader), location: position(leader) },
        direction,
        {
          inBounds: point =>
            point.every(integer) &&
            point[0] >= 0 &&
            point[1] >= 0 &&
            point[0] < map.width * 64 &&
            point[1] < map.height * 64,
          targetTileBlocked: point => originalNearTargetTileBlocked(map.getTile(...point)),
          objectsAt,
          ...(services.loadedObjectsAt
            ? {
                loadedObjectsAt: (location: Position) => {
                  const bucket = services.loadedObjectsAt!(location)
                  if (bucket === null) return orderOriginalNearObjects(objectsAt(location))
                  return bucket.map(entity => {
                    if (
                      entity.map !== map ||
                      map.entityManager.entities.get(entity.id) !== entity ||
                      entity.base.location.x !== location[0] ||
                      entity.base.location.y !== location[1]
                    ) {
                      return unsupported(id(entity), 'maintained loaded bucket has a foreign or moved allocation')
                    }
                    return project(entity)
                  })
                },
              }
            : {}),
          portalPermission: (_actor, portal, rotation) => {
            const entity = [...map.entityManager.entities.values()].find(entity => id(entity) === portal.id)
            return entity ? services.portalPermission(actor, entity, rotation) : 'unsupported'
          },
        },
      )
    },
  }
}
