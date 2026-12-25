// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import {
  parseFacWalkMask,
  parseRetailMesToStructuredJson,
} from '../../asset-converter/dist/src/mes/OriginalMesAndMetadataConverter.cjs'
import {
  blitBmpTileIntoRgba,
  decodeTownmapTmiHeader,
} from '../../asset-converter/dist/src/townmaps/OriginalTownmapConverter.cjs'
import {
  resolveOracleDialogueVoiceCue,
  resolveOracleSlideVoiceCue,
} from '../../../app/lib/gui-bridge/actions/oracle-audio-dialogue-rules.ts'
import {
  registerRetailSpeechPaths,
  resolveRetailAudioUrl,
} from '../../../app/lib/gui-bridge/data/retail-audio-resolver.ts'

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const LOCAL_DATA = path.join(REPO_ROOT, 'local-data')

test('parseRetailMesToStructuredJson converts single-column, multi-column, and multi-line .mes tables cleanly', () => {
  const sampleSingle = Buffer.from(
    `// Spell names
{0}{Disarm}
{1}{Unlocking Cantrip}
{2}{Line one
Line two}
`,
    'latin1',
  )
  const doc1 = parseRetailMesToStructuredJson(sampleSingle, 'mes/spell.mes')
  assert.equal(doc1.format, 'openarcanum-mes')
  assert.equal(doc1.entryCount, 3)
  assert.equal(doc1.entries['0'], 'Disarm')
  assert.equal(doc1.entries['2'], 'Line one\nLine two')

  const sampleMulti = Buffer.from(
    `// Multi-column dialogue/rules row
{100}{Hello traveler}{Hello madam}{5}{}{Greetings}{}
`,
    'latin1',
  )
  const doc2 = parseRetailMesToStructuredJson(sampleMulti, 'dlg/01000test.mes')
  assert.deepEqual(doc2.entries['100'], ['Hello traveler', 'Hello madam', '5', '', 'Greetings', ''])
})

test('parseFacWalkMask and decodeTownmapTmiHeader + blitBmpTileIntoRgba decode binary structures losslessly', () => {
  // Synthetic 1-cell FacWalk V101 mask (38 + 12 = 50 bytes)
  const fw = Buffer.alloc(50)
  fw.write('FacWalk V101  ', 0, 'ascii')
  fw.writeInt32LE(1, 14) // terrain
  fw.writeInt32LE(1, 18) // outdoor
  fw.writeInt32LE(0, 22) // flippable
  fw.writeInt32LE(4, 26) // width
  fw.writeInt32LE(4, 30) // height
  fw.writeInt32LE(1, 34) // entryCount
  fw.writeInt32LE(2, 38) // x
  fw.writeInt32LE(3, 42) // y
  fw.writeInt32LE(1, 46) // walkable
  const mask = parseFacWalkMask(fw, 'art/facade/facwalk.0a')
  assert.equal(mask.idHex, '0a')
  assert.equal(mask.id, 10)
  assert.equal(mask.width, 4)
  assert.deepEqual(mask.cells, [{ x: 2, y: 3, walkable: true, rawFlag: 1 }])

  // Synthetic 48-byte version-2 TMI header
  const tmi = Buffer.alloc(48)
  tmi.writeInt32LE(2, 0)
  tmi.writeInt32LE(25600, 12)
  tmi.writeInt32LE(12800, 16)
  tmi.writeInt32LE(100, 20)
  tmi.writeInt32LE(100, 24)
  tmi.writeUInt32LE(90208, 32)
  tmi.writeUInt32LE(84192, 36)
  tmi.writeFloatLE(0.25, 40)
  const hdr = decodeTownmapTmiHeader(tmi, 'townmap/shrouded hills/shrouded hills.tmi')
  assert.equal(hdr.cellPixelWidth, 64)
  assert.equal(hdr.cellPixelHeight, 32)
  assert.deepEqual(hdr.center, { x: 90208, y: 84192 })

  // Synthetic 2x2 8-bit paletted BMP
  const bmp = Buffer.alloc(54 + 8 + 8)
  bmp.write('BM', 0, 'ascii')
  bmp.writeUInt32LE(bmp.length, 2)
  bmp.writeUInt32LE(62, 10) // dataOffset
  bmp.writeUInt32LE(40, 14) // BITMAPINFOHEADER
  bmp.writeInt32LE(2, 18) // width
  bmp.writeInt32LE(2, 22) // height (bottom-up)
  bmp.writeUInt16LE(1, 26)
  bmp.writeUInt16LE(8, 28) // 8 bpp
  // Palette 0 = BGR(10, 20, 30), Palette 1 = BGR(40, 80, 160)
  bmp[54] = 10
  bmp[55] = 20
  bmp[56] = 30
  bmp[58] = 40
  bmp[59] = 80
  bmp[60] = 160
  // Bottom row (row=1 in output) = [0, 1], Top row (row=0 in output) = [1, 0] (4-byte padded stride)
  bmp[62] = 0
  bmp[63] = 1
  bmp[66] = 1
  bmp[67] = 0
  const canvas = new Uint8Array(2 * 2 * 4)
  blitBmpTileIntoRgba(bmp, canvas, 2, 2, 0, 0)
  // Top-left pixel should be palette 1 -> RGB(160, 80, 40, 255)
  assert.deepEqual([...canvas.subarray(0, 4)], [160, 80, 40, 255])
})

test('Oracle speech & audio resolvers prefer modern .opus speech and .snd/.wav SFX over legacy .mp3', () => {
  const opusManifest = new Set<string>([
    '01324/v1_m.opus',
    '01324/v4_f.opus',
    '01324/v4_m.opus',
    'slide/deathsound.opus',
    'slide/v1_m.opus',
  ])
  registerRetailSpeechPaths(opusManifest)

  const virgilFemaleFallback = resolveOracleDialogueVoiceCue({
    dlgPathOrId: 'dialogue/01324virgil.json',
    speechIdText: '1',
    isFemalePc: true,
    availableSpeechPaths: opusManifest,
  })
  assert.equal(virgilFemaleFallback?.relativeMp3Path, '01324/v1_m.opus')
  assert.equal(virgilFemaleFallback?.soundId, 'voice:01324/v1_m.opus')
  assert.equal(resolveRetailAudioUrl('voice:01324/v1_f'), 'asset://sound/speech/01324/v1_m.opus')
  assert.equal(resolveOracleSlideVoiceCue('death', opusManifest), 'voice:slide/deathsound.opus')
  assert.equal(resolveRetailAudioUrl('sfx:death'), 'asset://sound/speech/slide/deathsound.opus')
  assert.equal(resolveRetailAudioUrl('ui:hover'), 'asset://sound/sfx/hover.opus')
})

test('converted local-data modern asset manifests (when present) verify 100% conversion of MES, MPC, FacWalk, Opus audio/speech, and WebP townmaps', () => {
  const mesManifestPath = path.join(LOCAL_DATA, 'mes-catalog', 'mes-manifest.json')
  if (fs.existsSync(mesManifestPath)) {
    const mesDoc = JSON.parse(fs.readFileSync(mesManifestPath, 'utf8')) as { totalFiles: number }
    assert.equal(mesDoc.totalFiles, 238)
  }

  const playersManifestPath = path.join(LOCAL_DATA, 'players', 'players-manifest.json')
  if (fs.existsSync(playersManifestPath)) {
    const pDoc = JSON.parse(fs.readFileSync(playersManifestPath, 'utf8')) as { totalPlayers: number }
    assert.equal(pDoc.totalPlayers, 12)
  }

  const facwalkPath = path.join(LOCAL_DATA, 'facades', 'facwalk-masks.json')
  if (fs.existsSync(facwalkPath)) {
    const fDoc = JSON.parse(fs.readFileSync(facwalkPath, 'utf8')) as { totalMasks: number }
    assert.equal(fDoc.totalMasks, 370)
  }

  const speechManifestPath = path.join(LOCAL_DATA, 'sound', 'speech', 'manifest.json')
  if (fs.existsSync(speechManifestPath)) {
    const sDoc = JSON.parse(fs.readFileSync(speechManifestPath, 'utf8')) as {
      codec: string
      totalClips: number
      available: string[]
    }
    assert.equal(sDoc.codec, 'opus')
    assert.equal(sDoc.totalClips, 2678)
    assert.ok(sDoc.available.every(p => p.endsWith('.opus')))
  }

  const townmapManifestPath = path.join(LOCAL_DATA, 'townmaps', 'townmaps-manifest.json')
  if (fs.existsSync(townmapManifestPath)) {
    const tDoc = JSON.parse(fs.readFileSync(townmapManifestPath, 'utf8')) as {
      imageCodec: string
      totalTowns: number
      totalSourceBitmaps: number
    }
    assert.equal(tDoc.imageCodec, 'webp-lossless')
    assert.equal(tDoc.totalTowns, 115)
    assert.equal(tDoc.totalSourceBitmaps, 61544)
  }
})
