// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  assertOriginalSpellEyeCandyContent,
  readOriginalSpellEyeCandyNativeFacts,
  type OriginalSpellEyeCandyContent,
} from './OriginalSpellEyeCandyContent'
import { assertOriginalObjectLightContent, type OriginalObjectLightContent } from './OriginalObjectLightContent'
import {
  assertOriginalAnimEyeCandyContent,
  readOriginalDamageEyeCandyNativeFacts,
  type OriginalAnimEyeCandyContent,
} from './OriginalAnimEyeCandyContent'
import { originalCurrentAidCritterRace } from '../../shared/entity/OriginalCurrentAid'
import {
  setOriginalEyeCandyArtRotation,
  setOriginalEyeCandyArtScale,
  setOriginalEyeCandyArtFrame,
  originalEyeCandyArtFrame,
} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'

export const ORIGINAL_OVERLAY_CURRENT_WORD_PROFILE = 'source-overlay-current-words-v2' as const
export const ORIGINAL_TIMED_OVERLAY_CURRENT_WORD_PROFILE = 'source-overlay-current-words-v3' as const
export const ORIGINAL_OVERLAY_CURRENT_WORD_TARGET =
  'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
export interface OriginalOverlayPlayProvenance {
  readonly effectId: string
  readonly playSequence: number
  readonly beginAnimationMs: number
  readonly rotation: number
  readonly nativeScaleCode: number
  readonly catalogIdentity: string
  readonly definitionIdentity: string
  readonly nativeSpell?: Readonly<{ definitionId: 1136; playFlags: 0 | 1 }> | null
}
export interface OriginalOverlaySavedContinuation extends OriginalOverlayPlayProvenance {
  readonly actorId: string
  readonly fore: number
  readonly back: number
  readonly nextMs: number
  /** Damage is clocked by Goal45 in the common scheduler, never nextMs. */
  readonly nativeDamage: Readonly<{ definitionId: number }> | null
}
export interface OriginalOverlaySavedActor {
  readonly id: string
  readonly sourcePath: string
  readonly prototypeId: number
  readonly rawObjectId: string
  readonly documentSha256: string
  readonly prototypeSha256: string
  readonly fore: readonly number[]
  readonly back: readonly number[]
  readonly underlay: readonly number[]
  readonly foreOwners: readonly (string | null)[]
  readonly backOwners: readonly (string | null)[]
}
/** Private checkpoint data. No JS capabilities, public incarnations, delivery
 * queue or actor-percent policy is serialized. A parsed image grants no world. */
export interface OriginalOverlayCurrentWordSnapshot {
  readonly version: 2 | 3
  readonly profile: typeof ORIGINAL_OVERLAY_CURRENT_WORD_PROFILE | typeof ORIGINAL_TIMED_OVERLAY_CURRENT_WORD_PROFILE
  readonly mapId: string
  readonly sourceIdentity: string
  readonly catalogIdentity: string
  readonly definitionIdentity: string
  readonly damageCatalogIdentity: string | null
  readonly animationMs: number
  readonly fractionMs: number
  readonly sequence: number
  readonly actors: readonly OriginalOverlaySavedActor[]
  /** Native goal order is significant; repeated slot references are legal. */
  readonly continuations: readonly OriginalOverlaySavedContinuation[]
}
export interface OriginalOverlayCurrentWordLane extends OriginalOverlayPlayProvenance {
  readonly nativeDamage?: Readonly<{ definitionId: number }>
  readonly actorId: string
  readonly actorIncarnation: string
  readonly kind: 6 | 7
  readonly index: number
  readonly word: number
  readonly frame: number
}
const EMPTY = 0xffffffff
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Invalid source overlay snapshot: ${detail}`), {
    code: 'INVALID_SOURCE_OVERLAY_SNAPSHOT',
  })
}
const integer = (value: unknown, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max
const hash = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('plain own data required')
  const own = Reflect.ownKeys(value)
  if (own.length !== keys.length || own.some(key => typeof key !== 'string' || !keys.includes(key)))
    return fail('missing or unknown fields')
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) return fail('accessor field')
    result[key] = field.value
  }
  return result
}
function array(value: unknown, max: number, exact?: number): readonly unknown[] {
  if (
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > max ||
    (exact !== undefined && value.length !== exact) ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    return fail('bounded dense array required')
  return Array.from({ length: value.length }, (_, index) => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    return field && Object.hasOwn(field, 'value') ? field.value : fail('own array data required')
  })
}
const wordArray = (value: unknown, length: number): readonly number[] =>
  Object.freeze(
    array(value, length, length).map(word =>
      integer(word, 0xffffffff) ? word : fail('unsigned native word required'),
    ),
  )
const effect = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value)
const ownerArray = (value: unknown): readonly (string | null)[] =>
  Object.freeze(
    array(value, 7, 7).map(value => (value === null || effect(value) ? value : fail('lane effect identity'))),
  )

/** Strict source/content reader, separate from live allocation admission. Native
 * words are checked against the genuinely admitted content and each immutable
 * source CURRENT_AID. Pool restore must additionally authenticate the LIVE AID,
 * resources, maps, scripts, references and generation before installation. */
export function readOriginalOverlayCurrentWordSnapshot(
  input: unknown,
  spell: OriginalSpellEyeCandyContent,
  source: OriginalObjectLightContent,
  damage?: OriginalAnimEyeCandyContent,
): OriginalOverlayCurrentWordSnapshot {
  assertOriginalSpellEyeCandyContent(spell)
  assertOriginalObjectLightContent(source)
  if (damage) assertOriginalAnimEyeCandyContent(damage)
  const definition = spell.definition(150, 2),
    facts = readOriginalSpellEyeCandyNativeFacts(spell),
    row = data(input, [
      'version',
      'profile',
      'mapId',
      'sourceIdentity',
      'catalogIdentity',
      'definitionIdentity',
      'damageCatalogIdentity',
      'animationMs',
      'fractionMs',
      'sequence',
      'actors',
      'continuations',
    ])
  const timed = spell.definition(189, 2) !== null
  if (
    !definition ||
    facts.nativeFlags !== 0xab ||
    facts.nativeScale !== 4 ||
    definition.layers.length !== 2 ||
    !integer(definition.frameCount, 128) ||
    !definition.frameCount ||
    !integer(definition.fps, 1000) ||
    !definition.fps
  )
    return fail('selected native pair content required')
  const interval = Math.floor(1000 / definition.fps)
  if (
    !interval ||
    row.version !== (timed ? 3 : 2) ||
    row.profile !== (timed ? ORIGINAL_TIMED_OVERLAY_CURRENT_WORD_PROFILE : ORIGINAL_OVERLAY_CURRENT_WORD_PROFILE) ||
    row.sourceIdentity !== source.identity ||
    row.catalogIdentity !== spell.identity ||
    row.definitionIdentity !== definition.identity ||
    row.damageCatalogIdentity !== (damage?.identity ?? null) ||
    !integer(row.animationMs) ||
    typeof row.fractionMs !== 'number' ||
    !Number.isFinite(row.fractionMs) ||
    row.fractionMs < 0 ||
    row.fractionMs >= 1 ||
    !integer(row.sequence)
  )
    return fail('content, clock or sequence')
  const actorValues = array(row.actors, 4096)
  if (actorValues.length < 2) return fail('required spell actors absent')
  const actorIds = new Set<string>()
  const actors = actorValues.map((value, index): OriginalOverlaySavedActor => {
    const actor = data(value, [
        'id',
        'sourcePath',
        'prototypeId',
        'rawObjectId',
        'documentSha256',
        'prototypeSha256',
        'fore',
        'back',
        'underlay',
        'foreOwners',
        'backOwners',
      ]),
      id = index === 0 ? '0' : index === 1 ? ORIGINAL_OVERLAY_CURRENT_WORD_TARGET : actor.id,
      path = index === 0 ? '16086.json' : index === 1 ? ORIGINAL_OVERLAY_CURRENT_WORD_TARGET : actor.sourcePath
    if (
      typeof id !== 'string' ||
      typeof path !== 'string' ||
      !path ||
      path.length > 4096 ||
      actorIds.has(id) ||
      (index > 1 && (id !== path || id === '0' || id === ORIGINAL_OVERLAY_CURRENT_WORD_TARGET))
    )
      return fail('distinct retained source actor required')
    actorIds.add(id)
    const owner = source.owner(path)
    if (
      !owner ||
      actor.id !== id ||
      actor.sourcePath !== path ||
      (index < 2
        ? actor.prototypeId !== (index === 0 ? 16086 : 17190)
        : owner.kind !== 'source' || owner.type !== 'Npc') ||
      owner.prototypeId !== actor.prototypeId ||
      actor.rawObjectId !== owner.rawObjectId ||
      !hash(actor.documentSha256) ||
      actor.documentSha256 !== owner.converted.sha256 ||
      !hash(actor.prototypeSha256) ||
      actor.prototypeSha256 !== owner.converted.prototype?.sha256 ||
      row.mapId !== owner.mapId
    )
      return fail('exact selected source document/PRO join')
    const fore = wordArray(actor.fore, 7),
      back = wordArray(actor.back, 7),
      underlay = wordArray(actor.underlay, 4),
      foreOwners = ownerArray(actor.foreOwners),
      backOwners = ownerArray(actor.backOwners)
    if (underlay.some(word => word !== EMPTY)) return fail('underlay mutation is not admitted')
    if (
      index > 1 &&
      (back.some(word => word !== EMPTY) ||
        backOwners.some(owner => owner !== null) ||
        fore.every(word => word === EMPTY))
    )
      return fail('retained native actor needs actual foreground damage')
    return Object.freeze({
      id,
      sourcePath: path,
      prototypeId: actor.prototypeId as number,
      rawObjectId: actor.rawObjectId as string,
      documentSha256: actor.documentSha256,
      prototypeSha256: actor.prototypeSha256,
      fore,
      back,
      underlay,
      foreOwners,
      backOwners,
    })
  })
  const byActor = new Map(actors.map(actor => [actor.id, actor])),
    ids = new Map<string, OriginalOverlaySavedContinuation>()
  let previousSequence = 0
  const continuations = array(row.continuations, 512).map((value): OriginalOverlaySavedContinuation => {
    const c = data(value, [
        'actorId',
        'fore',
        'back',
        'nextMs',
        'effectId',
        'playSequence',
        'beginAnimationMs',
        'rotation',
        'nativeScaleCode',
        'catalogIdentity',
        'definitionIdentity',
        'nativeDamage',
        ...(timed ? ['nativeSpell'] : []),
      ]),
      actor = byActor.get(c.actorId as string),
      owner = actor && source.owner(actor.sourcePath),
      aid = owner?.currentAid,
      expectedScale =
        aid === undefined
          ? -1
          : aid >>> 28 === 2 && originalCurrentAidCritterRace(aid) === 0
            ? 3
            : aid >>> 28 === 13
              ? 4
              : -1
    if (
      !actor ||
      !owner ||
      !integer(c.fore, 6) ||
      !effect(c.effectId) ||
      ids.has(c.effectId) ||
      !integer(c.playSequence) ||
      c.playSequence <= previousSequence ||
      c.playSequence > (row.sequence as number) ||
      !integer(c.beginAnimationMs) ||
      c.beginAnimationMs > (row.animationMs as number)
    )
      return fail('continuation provenance')
    if (actor.id !== '0' && actor.id !== ORIGINAL_OVERLAY_CURRENT_WORD_TARGET && c.nativeDamage === null)
      return fail('retained native actor cannot borrow the spell target role')
    let nativeDamage: Readonly<{ definitionId: number }> | null = null
    let nativeSpell: Readonly<{ definitionId: 1136; playFlags: 0 | 1 }> | null = null
    if (timed && c.nativeSpell !== null) {
      const marker = data(c.nativeSpell, ['definitionId', 'playFlags'])
      if (c.nativeDamage !== null || marker.definitionId !== 1136 || (marker.playFlags !== 0 && marker.playFlags !== 1))
        return fail('native spell continuation')
      nativeSpell = Object.freeze({ definitionId: 1136, playFlags: marker.playFlags })
    }
    // A spell captures the live body direction when allocated.43EB30 later
    // turns that body independently; the original MOB direction is no invariant.
    // Every visible word below must still agree with this captured direction.
    const spellDefinition = nativeSpell ? spell.definition(189, 2)! : definition,
      spellInterval = Math.floor(1000 / spellDefinition.fps)
    if (c.nativeDamage !== null) {
      const marker = data(c.nativeDamage, ['definitionId'])
      // The actor has already joined its exact saved Source/PRO above. Both
      // controlled and NPC actors can own damage; live restore additionally
      // requires that actor's registered Goal45 and matching effect allocation.
      if (
        !damage ||
        !integer(marker.definitionId, 10) ||
        c.back !== -1 ||
        c.nextMs !== 0 ||
        c.rotation !== 0 ||
        (c.nativeScaleCode !== 1 && c.nativeScaleCode !== 3 && c.nativeScaleCode !== 4)
      )
        return fail('native damage continuation')
      const family = owner.currentAid >>> 28,
        body = family === 2 ? (owner.currentAid >>> 24) & 7 : family === 12 ? (owner.currentAid >>> 23) & 31 : -1,
        nativeScale =
          family === 2
            ? body === 1 || body === 2
              ? 1
              : body === 3
                ? 4
                : 3
            : family === 12
              ? body < 2
                ? 1
                : 3
              : family === 13
                ? 4
                : -1
      if (c.nativeScaleCode !== nativeScale) return fail('native damage scale differs from its source actor')
      const damageDefinition = damage.definition(marker.definitionId)
      if (
        !damageDefinition ||
        c.catalogIdentity !== damage.identity ||
        c.definitionIdentity !== damageDefinition.identity ||
        actor.fore[c.fore] === EMPTY ||
        actor.foreOwners[c.fore] !== c.effectId
      )
        return fail('native damage content or slot owner')
      nativeDamage = Object.freeze({ definitionId: marker.definitionId })
    } else if (
      !integer(c.back, 6) ||
      !integer(c.nextMs) ||
      c.nextMs <= (row.animationMs as number) ||
      c.nextMs > (row.animationMs as number) + spellInterval ||
      !integer(c.nextMs - (c.beginAnimationMs as number)) ||
      (c.nextMs - (c.beginAnimationMs as number)) % spellInterval !== 0 ||
      !integer(c.rotation, 7) ||
      c.nativeScaleCode !== expectedScale ||
      c.catalogIdentity !== spell.identity ||
      c.definitionIdentity !== spellDefinition.identity
    )
      return fail('continuation provenance or clock')
    const result: OriginalOverlaySavedContinuation = Object.freeze({
      actorId: actor.id,
      fore: c.fore,
      back: c.back as number,
      nextMs: c.nextMs as number,
      effectId: c.effectId,
      playSequence: c.playSequence,
      beginAnimationMs: c.beginAnimationMs,
      rotation: c.rotation as number,
      nativeScaleCode: c.nativeScaleCode as number,
      catalogIdentity: c.catalogIdentity as string,
      definitionIdentity: c.definitionIdentity as string,
      nativeDamage,
      ...(timed ? { nativeSpell } : {}),
    })
    previousSequence = c.playSequence
    ids.set(c.effectId, result)
    return result
  })
  for (const actor of actors)
    for (const [kind, words, owners] of [
      [6, actor.fore, actor.foreOwners],
      [7, actor.back, actor.backOwners],
    ] as const)
      for (let index = 0; index < 7; index++) {
        const word = words[index]!,
          ownerId = owners[index]!,
          c = ownerId === null ? null : ids.get(ownerId)
        if (word === EMPTY) {
          if (ownerId !== null) return fail('empty lane has presentation owner')
          continue
        }
        if (!c || c.actorId !== actor.id || (kind === 6 ? c.fore : c.back) !== index)
          return fail('visible lane has no exact retained play')
        if (word >>> 28 !== 14) return fail('non-EyeCandy visible word')
        const frame = originalEyeCandyArtFrame(word),
          visibleDefinition = c.nativeDamage
            ? damage!.definition(c.nativeDamage.definitionId)!
            : c.nativeSpell
              ? spell.definition(189, 2)!
              : definition,
          spellFacts = c.nativeSpell ? readOriginalSpellEyeCandyNativeFacts(spell, 189) : facts,
          baseWord = c.nativeDamage
            ? readOriginalDamageEyeCandyNativeFacts(damage!, c.nativeDamage.definitionId).foreWord
            : kind === 6
              ? spellFacts.foreWord
              : spellFacts.backWord
        if (
          (c.nativeDamage && kind !== 6) ||
          frame >= visibleDefinition.frameCount ||
          word !==
            setOriginalEyeCandyArtFrame(
              setOriginalEyeCandyArtScale(setOriginalEyeCandyArtRotation(baseWord, c.rotation), c.nativeScaleCode),
              frame,
              visibleDefinition.frameCount,
            )
        )
          return fail('unreachable native visible word')
      }
  return Object.freeze({
    version: timed ? 3 : 2,
    profile: timed ? ORIGINAL_TIMED_OVERLAY_CURRENT_WORD_PROFILE : ORIGINAL_OVERLAY_CURRENT_WORD_PROFILE,
    mapId: row.mapId as string,
    sourceIdentity: source.identity,
    catalogIdentity: spell.identity,
    definitionIdentity: definition.identity,
    damageCatalogIdentity: damage?.identity ?? null,
    animationMs: row.animationMs as number,
    fractionMs: row.fractionMs as number,
    sequence: row.sequence as number,
    actors: Object.freeze(actors),
    continuations: Object.freeze(continuations),
  })
}
