// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')

const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const resourceRoot = 'Critter/Human/Male/Underwear/None/Unarmed'
type AssetWriter = (name: string, raw: Uint8Array | string) => { path: string; sha256: string }

/** Small authored indexed surfaces with source-format centers and deltas. */
function pcMotionArt(fps: number, changed = 0): Buffer {
  const count = 3,
    frames = count * 8,
    head = 132 + 1024
  const raw = Buffer.alloc(head + frames * 28 + frames * 4)
  raw.writeUInt32LE(2, 0)
  raw.writeUInt32LE(fps, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(count, 32)
  raw.writeUInt32LE(0x00112233, 132 + 17 * 4)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < count; frame++) {
      const ordinal = rotation * count + frame,
        at = head + ordinal * 28
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(2, at + 4)
      raw.writeUInt32LE(4, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(2, at + 16)
      raw.writeInt32LE(rotation + frame + 1 + (rotation === 7 && frame === 2 ? changed : 0), at + 20)
      raw.writeInt32LE(-frame, at + 24)
      raw.fill(17, head + frames * 28 + ordinal * 4, head + frames * 28 + (ordinal + 1) * 4)
    }
  return raw
}

function pcCombatArt(): Buffer {
  const count = 5,
    frames = 8 * count,
    head = 132 + 4 * 1024
  const raw = Buffer.alloc(head + frames * 28 + frames * 4)
  raw.writeUInt32LE(5, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(4, 28)
  raw.writeInt32LE(count, 32)
  for (let palette = 0; palette < 4; palette++) {
    raw.writeUInt32LE(1, 12 + palette * 4)
    raw.writeUInt32LE(0x00112233 + palette, 132 + palette * 1024 + 17 * 4)
  }
  for (let index = 0; index < frames; index++) {
    const at = head + index * 28
    raw.writeUInt32LE(2, at)
    raw.writeUInt32LE(2, at + 4)
    raw.writeUInt32LE(4, at + 8)
    raw.writeInt32LE(1, at + 12)
    raw.writeInt32LE(2, at + 16)
    raw.fill(17, head + frames * 28 + index * 4, head + frames * 28 + (index + 1) * 4)
  }
  return raw
}

function writePcCombatStand(put: AssetWriter) {
  const raw = pcCombatArt(),
    sourceEntry = 'art/critter/hmm/hmmuwxba.ART'
  const resource = 'Critter/Human/Male/Underwear/None/Default/Stand'
  const built = buildArtAtlases(raw, sourceEntry, resource)
  return {
    source: { ...put('source/OriginalPcMotion/hmmuwxba.ART', raw), sourceEntry },
    meta: put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => {
      const prefix = `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}`
      return {
        palette: sheet.paletteSlot,
        rotation: directions.indexOf(sheet.direction),
        stage: put(`${prefix}/Stage.json`, JSON.stringify(sheet.stage)),
        texture: put(`${prefix}/Sprite.png`, sheet.png),
      }
    }),
  }
}

/** Supply verified-format motion inputs for an authored 16086 PRO. */
function addOwnedPcMotionAssets(
  files: Map<string, Buffer>,
  prototypeSha256: string,
  options: { combatStand?: boolean; walkDeltaChange?: number } = {},
) {
  const put: AssetWriter = (name, raw) => {
    const value = typeof raw === 'string' ? Buffer.from(raw, 'utf8') : Buffer.from(raw)
    files.set(name, value)
    return { path: name, sha256: createHash('sha256').update(value).digest('hex') }
  }
  const missingArt = {
    ...put('source/OriginalPcMotion/missing.dat', Buffer.alloc(332)),
    sourceEntry: 'art/missing.dat',
  }
  function writeMovementClip(gait: 'Walk' | 'Run', fps: number, code: 'b' | 'g', changed?: number) {
    const basename = `hmmuwxa${code}.ART`,
      sourceEntry = `art/critter/hmm/${basename}`,
      resource = `${resourceRoot}/${gait}`
    const raw = pcMotionArt(fps, changed),
      built = buildArtAtlases(raw, sourceEntry, resource)
    return {
      source: { ...put(`source/OriginalPcMotion/${basename}`, raw), sourceEntry },
      meta: put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
      stages: built.sheets.map(sheet => {
        const prefix = `Gfx/2D/${resource}/0/${sheet.direction}`
        return {
          rotation: directions.indexOf(sheet.direction),
          stage: put(`${prefix}/Stage.json`, JSON.stringify(sheet.stage)),
          texture: put(`${prefix}/Sprite.png`, sheet.png),
        }
      }),
    }
  }
  const document = {
    format: 'openarcanum-original-pc-motion',
    version: options.combatStand ? 2 : 1,
    profile: 'selected-source-pc16086-walk-run-content-v1',
    actorId: '16086.json',
    prototypeSha256,
    missingArt,
    clips: {
      walk: writeMovementClip('Walk', 17, 'b', options.walkDeltaChange),
      run: writeMovementClip('Run', 20, 'g'),
      ...(options.combatStand ? { combatStand: writePcCombatStand(put) } : {}),
    },
  }
  const writeManifest = () => put('rules/OriginalPcMotion.json', JSON.stringify(document))
  writeManifest()
  return { document, put, writeManifest }
}

export interface OriginalPcMotionAssetFixtures {
  addOwnedPcMotionAssets: typeof addOwnedPcMotionAssets
  writePcCombatStand: typeof writePcCombatStand
  pcCombatArt: typeof pcCombatArt
  directions: typeof directions
  resourceRoot: typeof resourceRoot
}
module.exports = { addOwnedPcMotionAssets, writePcCombatStand, pcCombatArt, directions, resourceRoot }
