// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import Sprite from './Sprite'
import type {
  OriginalNpcBodyPose,
  OriginalNpcAttackBodyPose,
  OriginalNpcNativeBodyPose,
} from '../shared/render/OriginalNpcBodyPose'
import { originalNpcBodySelection } from '../shared/render/OriginalNpcBodyPose'
import { ORIGINAL_ART_DIRECTIONS } from '../shared/ai/OriginalLocomotion'
import { snapshotVisual } from './SpriteVisual'

/** Detached selectors keep the imported source word and palette unchanged. */
export function originalNpcBodyVisual(entity: Entity, body: OriginalNpcBodyPose) {
  const visual = entity.visual?.classes.current
  if (body.profile === 'source-npc-body-v1') {
    const parts = body.resourcePath.split('/'),
      unique = body.sourceAid >>> 28 === 13
    if (
      entity.base.type !== 'Npc' ||
      entity.base.prototype !== body.prototypeId ||
      !visual ||
      visual.artIdentityVersion !== 1 ||
      visual.rawId !== body.sourceAid ||
      visual.type !== (unique ? 'UniqueNpc' : 'Critter') ||
      visual.resourcePath !== undefined ||
      visual.variant !== ((body.sourceAid >>> 4) & 3) ||
      (visual.palette !== undefined && visual.palette !== ((body.sourceAid >>> 4) & 3))
    )
      throw new Error('Authoritative NPC death body differs from loaded Source artwork')
    // Dynamic character paths are rebuilt from detached selectors. The generic
    // resourcePath field is deliberately reserved for Original/... static ART.
    return {
      ...snapshotVisual(visual),
      ...(unique
        ? { name: parts[1], shield: parts[2] }
        : { race: parts[1], gender: parts[2], armor: parts[3], shield: parts[4] }),
      ...originalNpcBodySelection(body),
      rawId: body.currentAid,
      authoritativeBodyContentIdentity: body.contentIdentity,
    }
  }
  const healer = body.profile === 'source-npc17102-healing-body-v1',
    human = body.profile === 'source-npc17092-attack-body-v1',
    palette = human ? (body.currentAid >>> 4) & 3 : healer ? 1 : 2,
    raw = visual?.rawId,
    initialAid = human
      ? typeof raw === 'number' &&
        Number.isInteger(raw) &&
        raw >= 0 &&
        raw <= 0xffffffff &&
        ((raw >>> 4) & 3) === palette &&
        (raw & ~((7 << 11) | (3 << 4))) >>> 0 === (0x28501820 & ~((7 << 11) | (3 << 4))) >>> 0
      : raw === (healer ? 0xd0102010 : 0x2a102020)
  if (
    entity.base.type !== 'Npc' ||
    entity.base.prototype !== (healer ? 17102 : human ? 17092 : 17208) ||
    !visual ||
    visual.artIdentityVersion !== 1 ||
    visual.resourcePath !== undefined ||
    !initialAid ||
    visual.shield !== 'None' ||
    visual.weapon !== 'Unarmed' ||
    visual.variant !== palette ||
    (visual.palette !== undefined && visual.palette !== palette) ||
    (healer
      ? visual.type !== 'UniqueNpc' || visual.name !== 'HumanTownsperson'
      : visual.type !== 'Critter' ||
        visual.race !== (human ? 'Human' : 'Gnome') ||
        visual.gender !== 'Male' ||
        visual.armor !== (human ? 'Robe' : 'Villager'))
  )
    throw new Error(
      healer
        ? 'Authoritative NPC body differs from loaded Source17102 artwork'
        : human
          ? 'Authoritative NPC body differs from loaded Source17092 artwork'
          : 'Authoritative NPC body differs from loaded Source17208 artwork',
    )
  const selection = originalNpcBodySelection(body)
  return {
    ...snapshotVisual(visual),
    ...selection,
    rawId: body.currentAid,
    authoritativeBodyContentIdentity: body.contentIdentity,
  }
}
export function originalNpcBodyClipReady(sprite: Sprite, body: OriginalNpcBodyPose): boolean {
  const selection = originalNpcBodySelection(body),
    meta = sprite.meta
  return (
    !sprite.loading &&
    meta?.authoritativeBodyContentIdentity === body.contentIdentity &&
    meta.animation === selection.animation &&
    (body.profile === 'source-npc17102-healing-body-v1' || meta.weapon === selection.weapon) &&
    (body.profile !== 'source-npc-body-v1' || sprite.path === body.resourcePath)
  )
}
export function applyOriginalNpcBodyFrame(sprite: Sprite, body: OriginalNpcBodyPose): void {
  if (!originalNpcBodyClipReady(sprite, body)) return
  if (
    sprite.totalFrames !== body.frameCount ||
    sprite.triggerFrame !== body.actionFrame ||
    (body.profile !== 'source-npc17102-healing-body-v1' && sprite.frameRate !== body.sourceFps)
  )
    throw new Error('Authoritative NPC body metadata differs from loaded ART')
  const selection = originalNpcBodySelection(body)
  sprite.stage = selection.stage
  sprite.setFrame(selection.frame)
}

// This cache records real atlas acquisition only. Every call still validates
// the current Source selectors and the caller's actual allocation/epoch.
const bodyClipPreparation = new WeakMap<Sprite, { identity: string; task: Promise<boolean> }>()
/** The fixed body profile declares exactly Stand and Pickpocket. Prepare their
 * genuine eight-direction assets before native-body readiness, without changing
 * the shown Sprite or inventing a future authoritative body/current word. */
export async function prepareOriginalNpcBodyClips(
  entity: Entity,
  body: OriginalNpcBodyPose,
  sprite: Sprite,
  stillCurrent: () => boolean,
): Promise<boolean> {
  if (body.profile !== 'source-npc17102-healing-body-v1')
    return prepareAttackBodyClip(entity, body, sprite, stillCurrent)
  originalNpcBodyVisual(entity, body)
  if (!stillCurrent() || sprite.iso.destroyed) return false
  const component = entity.visual!,
    visual = component.classes.current!,
    source = snapshotVisual(visual),
    sourceIdentity = JSON.stringify(source),
    scene = sprite.scene,
    loader = sprite.assetLoader,
    current = () => {
      if (
        !stillCurrent() ||
        sprite.iso.destroyed ||
        sprite.scene !== scene ||
        sprite.assetLoader !== loader ||
        entity.visual !== component ||
        component.classes.current !== visual
      )
        return false
      originalNpcBodyVisual(entity, body)
      if (JSON.stringify(snapshotVisual(visual)) !== sourceIdentity)
        throw new Error('Source NPC body selectors changed during clip acquisition')
      return true
    }
  const old = bodyClipPreparation.get(sprite)
  if (old?.identity === body.contentIdentity) {
    const ready = await old.task
    if (!ready || !current()) return false
    if (
      ['Stand', 'Pickpocket'].every(animation =>
        sprite.hasPreparedClip({ ...source, animation, frame: 0 }, body.contentIdentity),
      )
    )
      return current()
    bodyClipPreparation.delete(sprite) // actual atlas invalidation needs a new real preparation
  }
  const warm = new Sprite(sprite.scene),
    task = (async () => {
      try {
        for (const [animation, frames, actionFrame, fps] of [
          ['Stand', 1, 0, 6],
          ['Pickpocket', 9, 8, 7],
        ] as const) {
          if (!current()) return false
          // This is an asset selector from the imported class, not an authoritative
          // packet: rawId/current AID and the actual entity visual remain untouched.
          await warm.load({ ...source, animation, frame: 0 }, 0, current)
          if (!current() || !warm.artworkReady) return false
          const directions = Object.keys(warm.stages)
          if (
            directions.length !== 8 ||
            directions.some(name => !(ORIGINAL_ART_DIRECTIONS as readonly string[]).includes(name)) ||
            ORIGINAL_ART_DIRECTIONS.some(name => warm.stages[name]?.spritesheet?.totalFrames !== frames)
          )
            throw new Error('Source NPC body clip requires all eight captured directions and frame counts')
          if (warm.totalFrames !== frames || warm.triggerFrame !== actionFrame || warm.frameRate !== fps)
            throw new Error('Source NPC body clip differs from fixed captured ART metadata')
          if (!current()) return false
          sprite.retainPreparedClip(warm, body.contentIdentity)
          if (!current()) return false
        }
        return true
      } finally {
        if (!warm.iso.destroyed) warm.iso.destroy({ children: true })
      }
    })(),
    record = { identity: body.contentIdentity, task }
  bodyClipPreparation.set(sprite, record)
  try {
    const ready = await task
    if (!ready && bodyClipPreparation.get(sprite) === record) bodyClipPreparation.delete(sprite)
    return ready && current()
  } catch (error) {
    if (bodyClipPreparation.get(sprite) === record) bodyClipPreparation.delete(sprite)
    throw error
  }
}

interface AttackBodyPreparation {
  readonly frameCount: number
  readonly actionFrame: number
  readonly fps: number
  readonly task: Promise<boolean>
}
const attackBodyPreparations = new WeakMap<Sprite, { identity: string; clips: Map<string, AttackBodyPreparation> }>()
/** Materialize the selected retail supplier without changing the imported
 * visual. Server frames reuse real prepared clips, including weapon changes. */
async function prepareAttackBodyClip(
  entity: Entity,
  body: OriginalNpcAttackBodyPose | OriginalNpcNativeBodyPose,
  sprite: Sprite,
  stillCurrent: () => boolean,
): Promise<boolean> {
  const selected = originalNpcBodyVisual(entity, body)
  if (!stillCurrent() || sprite.iso.destroyed) return false
  const component = entity.visual!,
    visual = component.classes.current!,
    source = snapshotVisual(visual),
    sourceIdentity = JSON.stringify(source),
    scene = sprite.scene,
    loader = sprite.assetLoader,
    selection = originalNpcBodySelection(body),
    key = `${selection.weapon}/${selection.animation}/${body.profile === 'source-npc-body-v1' ? body.resourcePath : ''}`,
    current = () => {
      if (
        !stillCurrent() ||
        sprite.iso.destroyed ||
        sprite.scene !== scene ||
        sprite.assetLoader !== loader ||
        entity.visual !== component ||
        component.classes.current !== visual
      )
        return false
      originalNpcBodyVisual(entity, body)
      if (JSON.stringify(snapshotVisual(visual)) !== sourceIdentity)
        throw new Error('Source NPC body selectors changed during clip acquisition')
      return true
    }
  let cache = attackBodyPreparations.get(sprite)
  if (!cache || cache.identity !== body.contentIdentity) {
    cache = { identity: body.contentIdentity, clips: new Map() }
    attackBodyPreparations.set(sprite, cache)
  }
  const old = cache.clips.get(key)
  if (old) {
    if (old.frameCount !== body.frameCount || old.actionFrame !== body.actionFrame || old.fps !== body.sourceFps)
      throw new Error('NPC attack body metadata changed within content identity')
    const ready = await old.task
    if (!ready || !current()) return false
    if (sprite.hasPreparedClip(selected, body.contentIdentity)) return current()
    cache.clips.delete(key)
  }
  const activeCache = cache,
    warm = new Sprite(sprite.scene),
    task = (async () => {
      try {
        if (!current()) return false
        await warm.load({ ...selected, frame: 0 }, 0, current)
        if (!current() || !warm.artworkReady) return false
        const directions = Object.keys(warm.stages)
        if (
          directions.length !== 8 ||
          directions.some(name => !(ORIGINAL_ART_DIRECTIONS as readonly string[]).includes(name)) ||
          ORIGINAL_ART_DIRECTIONS.some(name => warm.stages[name]?.spritesheet?.totalFrames !== body.frameCount) ||
          warm.totalFrames !== body.frameCount ||
          warm.triggerFrame !== body.actionFrame ||
          warm.frameRate !== body.sourceFps
        )
          throw new Error('NPC attack body requires its complete original clip and metadata')
        if (!current()) return false
        sprite.retainPreparedClip(warm, body.contentIdentity)
        return current()
      } finally {
        if (!warm.iso.destroyed) warm.iso.destroy({ children: true })
      }
    })(),
    record = { frameCount: body.frameCount, actionFrame: body.actionFrame, fps: body.sourceFps, task }
  activeCache.clips.set(key, record)
  try {
    const ready = await task
    if (!ready && activeCache.clips.get(key) === record) activeCache.clips.delete(key)
    return ready && current()
  } catch (error) {
    if (activeCache.clips.get(key) === record) activeCache.clips.delete(key)
    throw error
  }
}
