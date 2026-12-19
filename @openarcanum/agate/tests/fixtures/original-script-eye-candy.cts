// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')
const { ownedSelectedIconArt } =
  require('./original-selected-icons.cts') as import('./original-selected-icons.cts').OriginalSelectedIconFixtures
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const ids = [35, 36, 37, 38, 39, 40, 41, 42, 47]
function createScriptEyeCandyFixture(options: { palette1?: boolean; backFps?: number } = {}) {
  const files = new Map<string, Buffer>()
  const add = (path: string, bytes: Buffer, sourceEntry?: string) => {
    files.set(path, bytes)
    return { path, sha256: sha(bytes), ...(sourceEntry ? { sourceEntry } : {}) }
  }
  const rules = add(
    'source/FX/ScriptEyeCandy.mes',
    Buffer.from(
      ids
        .map(
          id =>
            `{${id}}{Art: 500, Palette: 1, Scale: ${id % 2 ? 100 : 50}%, Blend: Add, Sound: 24070, Flags: overlay_${id >= 37 && id <= 42 ? 'fb' : 'f'} | animates}\n`,
        )
        .join(''),
    ),
    'rules/ScriptEyeCandy.mes',
  )
  const names = add('source/FX/eye_candy.mes', Buffer.from('{500}{Owned}\n'), 'art/eye_candy/eye_candy.mes')
  const sound = add('source/FX/snd_spell.mes', Buffer.from('{24070}{}\n'), 'sound/snd_spell.mes')
  const art = (['F', 'B'] as const).map(kind => {
    let raw = ownedSelectedIconArt()
    raw.writeInt32LE(kind === 'B' && options.backFps ? options.backFps : 15, 4)
    // These nonzero source motion deltas are retained metadata. Native overlay
    // frame increment does not apply them to the actor's LOCATION/offset.
    raw.writeInt32LE(3, 132 + 1024 + 20)
    raw.writeInt32LE(-1, 132 + 1024 + 24)
    if (options.palette1) {
      const expanded = Buffer.alloc(raw.length + 1024)
      raw.copy(expanded, 0, 0, 132 + 1024)
      raw.copy(expanded, 132 + 2048, 132 + 1024)
      raw.copy(expanded, 132 + 1024, 132, 132 + 1024)
      expanded.writeUInt32LE(1, 16)
      expanded.writeUInt32LE(0x007799bb, 132 + 1024 + 4)
      raw = expanded
    }
    const sourceEntry = `art/eye_candy/Owned_${kind}.ART`,
      resourcePath = `Original/eye_candy/Owned_${kind}`
    const source = add(`source/FX/Owned_${kind}.art`, raw, sourceEntry),
      built = buildArtAtlases(raw, sourceEntry, resourcePath, { missingPalette: 'fallback-zero' })
    const meta = add(`Gfx/2D/${resourcePath}/Meta.json`, Buffer.from(JSON.stringify(built.meta)))
    const stages = built.sheets.map(sheet => ({
      rotation: ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'].indexOf(
        sheet.direction,
      ),
      palette: sheet.paletteSlot,
      stage: add(
        `Gfx/2D/${resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
        Buffer.from(JSON.stringify(sheet.stage)),
      ),
      texture: add(`Gfx/2D/${resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, Buffer.from(sheet.png)),
    }))
    return { source, resourcePath, meta, stages }
  })
  const document = {
    format: 'openarcanum-original-script-eye-candy',
    version: 1,
    profile: 'native-healing-eye-candy-v1',
    rules,
    names,
    sound,
    art,
  }
  const input = {
    format: 'openarcanum-original-script-eye-candy-inputs',
    version: 1,
    profile: 'native-healing-eye-candy-v1',
    rules,
    names,
    sound,
    art: art.map(({ source, resourcePath }) => ({ source, resourcePath })),
  }
  return {
    files,
    document,
    input,
    reader: {
      async readBytes(path: string) {
        return files.get(path)
      },
    },
  }
}
export interface ScriptEyeCandyFixtures {
  createScriptEyeCandyFixture: typeof createScriptEyeCandyFixture
}
module.exports = { createScriptEyeCandyFixture }
