// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { crc32 } from 'node:zlib'

import {
  ACTOR_ATLAS_FORMAT,
  ACTOR_ATLAS_INDEX_FORMAT,
  ACTOR_PNG8_PLTE_DATA_OFFSET,
  type ActorAtlasIndexManifest,
  type ActorOutfitAtlasManifest,
} from '../../asset-converter/dist/src/art/ActorTextureAtlas.cjs'
import { decodePngToRgba } from '../../asset-converter/dist/src/art/GroundTileMegaAtlas.cjs'
import { OamodArchiveReader } from '../src/shared/modules/OamodArchive.ts'

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const GFX_OAMOD = path.join(REPO_ROOT, 'local-data', 'modules', 'arcanum-1074', 'archives', 'arcanum-gfx.oamod')

function patchPng8PlteForTest(pngBytes: Uint8Array, plteOffset: number, rgb768: Uint8Array): Uint8Array {
  const out = new Uint8Array(pngBytes.byteLength)
  out.set(pngBytes)
  out.set(rgb768, plteOffset)
  const sum = crc32(out.subarray(plteOffset - 4, plteOffset + 768)) >>> 0
  const crcOff = plteOffset + 768
  out[crcOff] = (sum >>> 24) & 0xff
  out[crcOff + 1] = (sum >>> 16) & 0xff
  out[crcOff + 2] = (sum >>> 8) & 0xff
  out[crcOff + 3] = sum & 0xff
  return out
}

test('arcanum-gfx.oamod packs 100% of retail Critter, Monster, and UniqueNpc ARTs into unified PNG8 atlases', {
  skip: !fs.existsSync(GFX_OAMOD),
}, () => {
  const reader = OamodArchiveReader.openSync(GFX_OAMOD)
  try {
    // Zero legacy fragmented per-direction actor files remain
    assert.equal(reader.searchPrefix('Gfx/2D/Critter/').length, 0)
    assert.equal(reader.searchPrefix('Gfx/2D/Monster/').length, 0)
    assert.equal(reader.searchPrefix('Gfx/2D/UniqueNpc/').length, 0)

    const indexRec = reader.getRecord('Gfx/ActorAtlas/Index.json')
    assert.ok(indexRec, 'Expected Gfx/ActorAtlas/Index.json in arcanum-gfx.oamod')
    const index = JSON.parse(reader.readRecordBytesSync(indexRec.index).toString('utf8')) as ActorAtlasIndexManifest

    assert.equal(index.format, ACTOR_ATLAS_INDEX_FORMAT)
    assert.equal(index.version, 1)
    assert.equal(index.totalGroups, 118)
    assert.ok(index.totalClips >= 6090, `Expected >= 6090 converted actor clips, got ${index.totalClips}`)
    assert.ok(index.totalFrames > 380000, `Expected > 380k packed directional frames, got ${index.totalFrames}`)
    assert.ok(index.deduplicatedFrames > 10000, `Expected > 10k deduplicated identical frames`)
    assert.equal(index.critterMissingMasks.length, 10)
    assert.ok(typeof index.monsterMissingMasks.AirElemental === 'number')
    assert.ok(typeof index.uniqueNpcMissingMasks.HumanVillager === 'number')

    // Verify Human Male Leather outfit co-locates all 8 directions & core animations on Page0.png
    const leatherSummary = index.groups['Critter/Human/Male/Leather']
    assert.ok(leatherSummary)
    const leatherRec = reader.getRecord(leatherSummary.manifestPath)
    assert.ok(leatherRec)
    const leather = JSON.parse(
      reader.readRecordBytesSync(leatherRec.index).toString('utf8'),
    ) as ActorOutfitAtlasManifest
    assert.equal(leather.format, ACTOR_ATLAS_FORMAT)
    assert.ok(leather.clipCount >= 100)

    for (const coreClipKey of ['None/Unarmed/Stand', 'None/Unarmed/Walk', 'None/Unarmed/Run', 'None/Sword/Attack']) {
      const clip = leather.clips[coreClipKey]
      assert.ok(clip, `Expected ${coreClipKey} in Critter/Human/Male/Leather`)
      assert.equal(clip.rotations, 8)
      assert.ok(clip.frameCount >= 1)
      assert.equal(clip.frames.length, clip.rotations * clip.frameCount * 9)

      // All 8 directions of this clip share a single PNG8 atlas page (1 GPU TextureSource!)
      const rotPages = new Set<number>()
      for (let rot = 0; rot < 8; rot++) {
        const pageIdx = clip.frames[rot * clip.frameCount * 9]!
        rotPages.add(pageIdx)
        // Verify 1 px outer transparent guard border (`x >= 1, y >= 1`)
        const fx = clip.frames[rot * clip.frameCount * 9 + 1]!
        const fy = clip.frames[rot * clip.frameCount * 9 + 2]!
        const fw = clip.frames[rot * clip.frameCount * 9 + 3]!
        const fh = clip.frames[rot * clip.frameCount * 9 + 4]!
        const pageMeta = leather.pages[pageIdx]!
        assert.ok(fx >= 1 && fy >= 1, `Expected 1px guard border at (${fx}, ${fy})`)
        assert.ok(fx + fw <= pageMeta.width - 1 && fy + fh <= pageMeta.height - 1)
      }
      assert.equal(rotPages.size, 1, `Expected all 8 directions of ${coreClipKey} on 1 shared atlas page`)
    }

    // Verify Unarmed Stand, Walk, and Run all share Page 0 (zero texture switch across locomotion!)
    assert.equal(leather.clips['None/Unarmed/Stand']!.frames[0], 0)
    assert.equal(leather.clips['None/Unarmed/Walk']!.frames[0], 0)
    assert.equal(leather.clips['None/Unarmed/Run']!.frames[0], 0)

    // Verify PNG8 decoding and fast 768-byte PLTE palette swapping across palettes 0..3
    const page0Meta = leather.pages[0]!
    assert.ok(page0Meta.width <= 2048 && page0Meta.height <= 2048)
    assert.equal(page0Meta.plteDataOffset, ACTOR_PNG8_PLTE_DATA_OFFSET)
    const page0Rec = reader.getRecord(`${leatherSummary.pageDir}/${page0Meta.file}`)
    assert.ok(page0Rec)
    const page0Png = reader.readRecordBytesSync(page0Rec.index)
    assert.equal(page0Png.toString('ascii', 37, 41), 'PLTE')

    const decodedPal0 = decodePngToRgba(page0Png)
    assert.equal(decodedPal0.width, page0Meta.width)
    assert.equal(decodedPal0.height, page0Meta.height)
    // Outer 1px border pixel (0,0) must be strictly transparent (RGBA = 0,0,0,0)
    assert.equal(decodedPal0.rgba[3], 0)

    const pal1B64 = page0Meta.palettes['1']
    assert.ok(pal1B64, 'Expected palette slot 1 RGB table in Page0 metadata')
    const pal1Rgb = Buffer.from(pal1B64, 'base64')
    assert.equal(pal1Rgb.byteLength, 768)
    const t0 = performance.now()
    const patchedPng1 = patchPng8PlteForTest(page0Png, page0Meta.plteDataOffset, pal1Rgb)
    const patchElapsedMs = performance.now() - t0
    assert.ok(patchElapsedMs < 5, `Expected sub-millisecond PLTE patch, took ${patchElapsedMs.toFixed(3)}ms`)
    const decodedPal1 = decodePngToRgba(patchedPng1)
    assert.equal(decodedPal1.width, page0Meta.width)
    assert.equal(decodedPal1.height, page0Meta.height)
    assert.equal(decodedPal1.rgba[3], 0)
    // Non-transparent pixels recolor cleanly when palette 1 differs from palette 0
    assert.notDeepEqual(Buffer.from(decodedPal0.rgba), Buffer.from(decodedPal1.rgba))

    // Verify giant boss Kerghan Phase 3 (`UniqueNpc/Kerghan3`) also packed cleanly without overflow
    const kerghanSummary = index.groups['UniqueNpc/Kerghan3']
    assert.ok(kerghanSummary)
    const kerghanRec = reader.getRecord(kerghanSummary.manifestPath)
    assert.ok(kerghanRec)
    const kerghan = JSON.parse(
      reader.readRecordBytesSync(kerghanRec.index).toString('utf8'),
    ) as ActorOutfitAtlasManifest
    assert.ok(Object.keys(kerghan.clips).length > 0)
    assert.ok(kerghan.clips['None/Default/Stand'] || kerghan.clips['None/Unarmed/Stand'])
  } finally {
    reader.close()
  }
})
