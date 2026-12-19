// SPDX-License-Identifier: GPL-3.0-or-later
import {
  ORIGINAL_ART_DIRECTIONS,
  validateOriginalLocomotionProfile,
  type OriginalLocomotionClip,
  type OriginalLocomotionProfile,
} from '../../shared/ai/OriginalLocomotion'
import {
  deriveReviewedOriginalOrdinaryStats,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { integer, record, type AuthorityEntity } from './AuthorityTypes'

export interface OriginalMotionReader {
  loadJsonFile(path: string): Promise<unknown>
}
function invalid(detail: string): never {
  throw new Error(`Original follower locomotion content: ${detail}`)
}
const signed = (value: unknown): value is number => integer(value) && value >= -2147483648 && value <= 2147483647

/** Read converter-preserved ART motion through the authority asset loader so
 * the exact clip JSON participates in checkpoint content identity. Palette0
 * supplies motion; palette selection changes pixels, not these source deltas. */
export async function loadOriginalMotionClip(
  reader: OriginalMotionReader,
  resource: string,
): Promise<OriginalLocomotionClip> {
  if (!/^Critter\/[A-Za-z]+\/[A-Za-z]+\/[A-Za-z]+\/[A-Za-z]+\/[A-Za-z]+\/(Walk|Run)$/.test(resource))
    invalid('noncanonical source clip path')
  const meta = await reader.loadJsonFile(`Gfx/2D/${resource}/Meta.json`)
  if (
    !record(meta) ||
    !integer(meta.frameRate) ||
    meta.frameRate < 1 ||
    meta.frameRate > 0xffffffff ||
    !integer(meta.frameCount) ||
    meta.frameCount < 1 ||
    meta.frameCount > 32 ||
    meta.stageCount !== 8 ||
    meta.sourceFlags !== 2 ||
    meta.animated !== true ||
    !Array.isArray(meta.paletteSlots) ||
    !meta.paletteSlots.includes(0)
  )
    invalid(`missing or unsupported ${resource} ART metadata`)
  const frameCount = meta.frameCount as number
  const motions = []
  for (const direction of ORIGINAL_ART_DIRECTIONS) {
    const stage = await reader.loadJsonFile(`Gfx/2D/${resource}/0/${direction}/Stage.json`)
    if (!record(stage) || !record(stage.frames) || Object.keys(stage.frames).length !== frameCount)
      invalid(`incomplete ${resource}/${direction} frames`)
    const frames = stage.frames as Record<string, unknown>,
      deltas: (readonly [number, number])[] = []
    for (let frame = 0; frame < frameCount; frame++) {
      const row = frames[`${resource}/0/${direction}/${frame}`]
      if (!record(row) || !record(row.delta) || !signed(row.delta.x) || !signed(row.delta.y))
        invalid(`missing signed ART motion ${resource}/${direction}/${frame}`)
      deltas.push(Object.freeze([row.delta.x, row.delta.y]) as readonly [number, number])
    }
    motions.push(Object.freeze(deltas))
  }
  return Object.freeze({ rawFps: meta.frameRate as number, motions: Object.freeze(motions) })
}

/** This opt-in is intentionally the reviewed ordinary Sogg profile. General
 * polymorph, equipment, spell speed and other body families require their own
 * source stat/effect and art-identity review before receiving this policy. */
export async function loadOriginalFollowerLocomotion(
  catalog: OriginalSocialCatalog,
  entity: AuthorityEntity,
  reader: OriginalMotionReader,
): Promise<OriginalLocomotionProfile> {
  const source = originalSocialActor(catalog, entity.sourcePath),
    stats = deriveReviewedOriginalOrdinaryStats(catalog, entity.sourcePath)
  const aid = originalSocialInt(source, 'CURRENT_AID') >>> 0,
    visual = entity.visual?.getCurrent()
  if (
    source.type !== 'Npc' ||
    source.prototype !== 17256 ||
    entity.base.type !== source.type ||
    entity.base.prototype !== source.prototype ||
    stats.profile !== 'source-sogg82-71' ||
    aid !== 0x2b100800 ||
    visual?.artIdentityVersion !== 1 ||
    visual.type !== 'Critter' ||
    visual.race !== 'HalfOgre' ||
    visual.gender !== 'Male' ||
    visual.armor !== 'Villager' ||
    visual.shield !== 'None' ||
    visual.weapon !== 'Unarmed' ||
    visual.stage !== ORIGINAL_ART_DIRECTIONS[(aid >>> 11) & 7] ||
    !signed(entity.base.offset?.x) ||
    !signed(entity.base.offset?.y)
  )
    invalid('unreviewed actor/art/effect/initial-pose combination')
  const dexterity = stats.stats[1]!,
    speed = Math.min(100, Math.max(1, dexterity + (dexterity >= 20 ? 5 : 0)))
  const root = 'Critter/HalfOgre/Male/Villager/None/Unarmed'
  const walk = await loadOriginalMotionClip(reader, `${root}/Walk`),
    run = await loadOriginalMotionClip(reader, `${root}/Run`)
  return validateOriginalLocomotionProfile({
    semantics: 'reviewed-ordinary-critter-v1',
    standingAid: aid,
    bodyType: (aid >>> 24) & 7,
    speed,
    clips: { walk, run },
  })
}
