// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { resolveOriginalVisualArt, applyOriginalVisualArtPresentation, parseArt, decodeCritterArtId } =
  require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')

export interface OwnedNpcAttackMotionAssetOptions {
  actorPath: string
  family: 17092 | 17208
  initialAid: number
  variant?: number
  combatStand?: boolean
  melee?: boolean
  missingArt?: Uint8Array
}

type MotionRole = readonly [name: string, weapon: number, animation: number]
const UNARMED_ROLES: readonly MotionRole[] = [
  ['UnarmedStand', 0, 0],
  ['UnarmedWalk', 0, 1],
  ['UnarmedRun', 0, 6],
]
const DEFAULT_COMBAT_ROLES: readonly MotionRole[] = [
  ['DefaultThrow', 1, 14],
  ['DefaultAttack', 1, 20],
  ['DefaultAttackLow', 1, 21],
]

function requestedRoles(family: 17092 | 17208, combatStand: boolean, melee: boolean): MotionRole[] {
  if (family === 17092) return [...UNARMED_ROLES, ['DefaultStand', 1, 0], ...DEFAULT_COMBAT_ROLES]
  const roles: MotionRole[] = [...UNARMED_ROLES, ['BowStand', 8, 0], ['BowWalk', 8, 1], ['BowRun', 8, 6]]
  if (combatStand || melee) roles.push(['DefaultStand', 1, 0])
  if (melee)
    roles.push(
      ...DEFAULT_COMBAT_ROLES,
      ['BowThrow', 8, 14],
      ['BowAttack', 8, 20],
      ['BowAttackLow', 8, 21],
      ['DaggerStand', 2, 0],
      ['DaggerWalk', 2, 1],
      ['DaggerRun', 2, 6],
      ['DaggerThrow', 2, 14],
      ['DaggerAttack', 2, 20],
      ['DaggerAttackLow', 2, 21],
    )
  return roles
}

function authoredArt(animation: number, variant: number, standFrames: number, combat: boolean): Buffer {
  const frames = animation === 0 ? standFrames : 3
  const totalFrames = frames * 8
  const frameHeaderStart = 132 + 4096
  const framePixelsStart = frameHeaderStart + totalFrames * 28
  const raw = Buffer.alloc(framePixelsStart + totalFrames * 4)
  const moving = animation !== 0 && !(combat && [14, 20, 21].includes(animation))
  raw.writeUInt32LE(moving ? 2 : 0, 0)
  raw.writeInt32LE(animation === 6 ? 20 : animation === 1 ? 17 : 6, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeInt32LE(frames - 1, 28)
  raw.writeInt32LE(frames, 32)
  for (let palette = 0; palette < 4; palette++) {
    raw.writeUInt32LE(1, 12 + palette * 4)
    raw.writeUInt32LE(0x112233 + palette * 0x110000, 132 + palette * 1024 + 17 * 4)
  }
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < frames; frame++) {
      const ordinal = rotation * frames + frame
      const at = frameHeaderStart + ordinal * 28
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(2, at + 4)
      raw.writeUInt32LE(4, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(2, at + 16)
      raw.writeInt32LE(animation === 0 ? 0 : rotation + frame + variant, at + 20)
      raw.writeInt32LE(animation === 0 ? 0 : -frame, at + 24)
      raw.fill(17, framePixelsStart + ordinal * 4, framePixelsStart + (ordinal + 1) * 4)
    }
  return raw
}

type AssetPin = { path: string; bytes: number; sha256: string }
type OwnedMotionAsset = {
  key: string
  sourceEntry: string
  source: AssetPin
  provenance: { owned: boolean }
  header: ReturnType<typeof parseArt>['header']
  paletteSlots: number[]
  storedRotations: 8
  resourcePath: string
  atlasReused: boolean
  files: AssetPin[]
}

/** Installs independently authored clips for an existing converted actor. */
function installOwnedNpcAttackMotionAssets(files: Map<string, Buffer>, options: OwnedNpcAttackMotionAssetOptions) {
  const {
    actorPath,
    family,
    initialAid,
    variant = 0,
    combatStand = false,
    melee = false,
    missingArt = Buffer.alloc(332),
  } = options
  const pin = (path: string, bytes: Uint8Array): AssetPin => ({
    path,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  })
  const actor = files.get(actorPath)
  if (!actor) throw Error(`Missing owned Source actor document: ${actorPath}`)
  const put = (path: string, input: Uint8Array | string): AssetPin => {
    const bytes = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input)
    files.set(path, bytes)
    return pin(path, bytes)
  }
  const missingRef = put('source/owned/art/missing.dat', missingArt)
  const builtAssets = new Map<string, OwnedMotionAsset>()
  const mes = new Map<string, ReadonlyMap<number, string>>()
  const roles = requestedRoles(family, combatStand, melee).map(([role, weapon, animation]) => {
    const requestedRawId = ((initialAid & ~(15 | (31 << 6))) | weapon | (animation << 6)) >>> 0
    const resolved = resolveOriginalVisualArt(requestedRawId, { mes, missingArt })
    const key = resolved.sourceEntry.toLowerCase()
    let asset = builtAssets.get(key)
    if (!asset) {
      const raw = authoredArt(animation, variant, role === 'DefaultStand' ? 5 : 1, family === 17092 || melee)
      const { header } = parseArt(raw, resolved.sourceEntry, { trailingData: 'preserve' })
      const built = buildArtAtlases(raw, resolved.sourceEntry, resolved.resourcePath)
      const resource = `Gfx/2D/${resolved.resourcePath}`
      const refs = [put(`${resource}/Meta.json`, JSON.stringify(built.meta))]
      for (const sheet of built.sheets) {
        const directory = `${resource}/${sheet.paletteSlot}/${sheet.direction}`
        refs.push(
          put(`${directory}/Stage.json`, JSON.stringify(sheet.stage)),
          put(`${directory}/Sprite.png`, sheet.png),
        )
      }
      asset = {
        key,
        sourceEntry: resolved.sourceEntry,
        source: put(`source/owned/${resolved.sourceEntry}`, raw),
        provenance: { owned: true },
        header,
        paletteSlots: [0, 1, 2, 3],
        storedRotations: 8,
        resourcePath: resolved.resourcePath,
        atlasReused: false,
        files: refs,
      }
      builtAssets.set(key, asset)
    }
    const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: asset.header.flags,
      storedRotations: asset.storedRotations,
      framesPerRotation: asset.header.framesPerRotation,
      paletteSlots: asset.paletteSlots,
      sourceSha256: asset.source.sha256,
    })
    return {
      role,
      requestedRawId,
      requestedFields: decodeCritterArtId(requestedRawId).fields,
      assetKey: key,
      resolvedVisual: presented.visual,
      resolution: presented.provenance,
    }
  })
  const rule = {
    format: 'openarcanum-private-original-source-attack-motion-assets',
    version: family === 17092 ? 4 : melee ? 5 : combatStand ? 2 : 1,
    status: 'ASSETS_ONLY_NO_MOTION_OR_ATTACK_PERMISSION',
    actor: pin(actorPath, actor),
    initialCurrentAid: initialAid,
    diagnostic: { owned: true },
    missingArt: missingRef,
    roles,
    assets: [...builtAssets.values()],
    palettePolicy: 'owned four palettes',
    sourceFlagsPreserved: true,
  }
  const rulePath = `rules/OriginalSourceAttackMotion${family}Assets.json`
  put(rulePath, JSON.stringify(rule))
  return { rule, rulePath }
}

export interface OwnedNpcAttackMotionArtFixtures {
  installOwnedNpcAttackMotionAssets: typeof installOwnedNpcAttackMotionAssets
}

module.exports = { installOwnedNpcAttackMotionAssets }
