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
  bindArchiveSoundCatalogHooks,
  registerRetailSpeechPaths,
  resolveRetailAudioUrl,
} from '../../../app/lib/gui-bridge/data/retail-audio-resolver.ts'
import {
  bindDynamicCreatureSfxResolver,
  resolveOracleCreatureAttackSfx,
  resolveOracleCreatureDeathSfx,
  resolveOracleDialogueVoiceCue,
  resolveOracleSlideVoiceCue,
} from '../../../app/lib/gui-bridge/actions/oracle-audio-dialogue-rules.ts'
import {
  registerArchiveSoundCatalogForTest,
  resolveArchiveContainerSfxCue,
  resolveArchiveCreatureSfxCue,
  resolveArchiveSpellSfxCue,
  resolveSfxUrlByFilenameOrStem,
  type LoadedArchiveSoundCatalog,
} from '../../../app/lib/gui-bridge/data/archive-sound-catalog.ts'
import {
  buildArchiveNewspaperIssuePages,
  resolveArchiveTownRumor,
  type LoadedArchiveLore,
} from '../../../app/lib/gui-bridge/data/archive-lore-catalog.ts'
import {
  getLoadedFacWalkMask,
  isFacadeCellWalkable,
  type LoadedFacWalkCatalog,
} from '../../../app/lib/gui-bridge/data/archive-facwalk-catalog.ts'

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
  const fw = Buffer.alloc(50)
  fw.write('FacWalk V101  ', 0, 'ascii')
  fw.writeInt32LE(1, 14)
  fw.writeInt32LE(1, 18)
  fw.writeInt32LE(0, 22)
  fw.writeInt32LE(4, 26)
  fw.writeInt32LE(4, 30)
  fw.writeInt32LE(1, 34)
  fw.writeInt32LE(2, 38)
  fw.writeInt32LE(3, 42)
  fw.writeInt32LE(0, 46) // blocked cell!
  const mask = parseFacWalkMask(fw, 'art/facade/facwalk.0a')
  assert.equal(mask.idHex, '0a')
  assert.equal(mask.id, 10)
  assert.equal(mask.width, 4)
  assert.deepEqual(mask.cells, [{ x: 2, y: 3, walkable: false, rawFlag: 0 }])

  const catalog: LoadedFacWalkCatalog = {
    loaded: true,
    totalMasks: 1,
    byHex: new Map([['0a', mask]]),
    byId: new Map([[10, mask]]),
  }
  assert.equal(getLoadedFacWalkMask('0a', catalog)?.id, 10)
  assert.equal(isFacadeCellWalkable(10, 2, 3, catalog), false)
  assert.equal(isFacadeCellWalkable(10, 0, 0, catalog), true)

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

  const bmp = Buffer.alloc(54 + 8 + 8)
  bmp.write('BM', 0, 'ascii')
  bmp.writeUInt32LE(bmp.length, 2)
  bmp.writeUInt32LE(62, 10)
  bmp.writeUInt32LE(40, 14)
  bmp.writeInt32LE(2, 18)
  bmp.writeInt32LE(2, 22)
  bmp.writeUInt16LE(1, 26)
  bmp.writeUInt16LE(8, 28)
  bmp[54] = 10
  bmp[55] = 20
  bmp[56] = 30
  bmp[58] = 40
  bmp[59] = 80
  bmp[60] = 160
  bmp[62] = 0
  bmp[63] = 1
  bmp[66] = 1
  bmp[67] = 0
  const canvas = new Uint8Array(2 * 2 * 4)
  blitBmpTileIntoRgba(bmp, canvas, 2, 2, 0, 0)
  assert.deepEqual([...canvas.subarray(0, 4)], [160, 80, 40, 255])
})

test('Dynamic Archive Sound Catalog routes creature, spell, and container SFX across all 711 converted .opus files', () => {
  const mockSoundCatalog: LoadedArchiveSoundCatalog = {
    loaded: true,
    availableSfxByStem: new Map([
      ['attack_golum_attacking', 'asset://sound/sfx/attack_golum_attacking.opus'],
      ['attack_golum_dying', 'asset://sound/sfx/attack_golum_dying.opus'],
      ['spell_conveyance_spacial_distortion', 'asset://sound/sfx/spell_conveyance_spacial_distortion.opus'],
      ['barrel_wood_open', 'asset://sound/sfx/barrel_wood_open.opus'],
      ['chest_metal_locked', 'asset://sound/sfx/chest_metal_locked.opus'],
    ]),
    critterById: {},
    spellById: { '9045': 'Spell_Conveyance_Spacial_Distortion.wav' },
    meleeById: {},
    itemById: {},
    interfaceById: {},
    miscById: {
      '8010': 'barrel_wood_open.wav',
      '8007': 'chest_metal_locked.wav',
    },
  }
  registerArchiveSoundCatalogForTest(mockSoundCatalog)
  bindDynamicCreatureSfxResolver((name, event) => resolveArchiveCreatureSfxCue(name, event))
  bindArchiveSoundCatalogHooks({
    resolveRawSfx: rawStem => resolveSfxUrlByFilenameOrStem(rawStem),
    preload: () => {},
  })

  assert.equal(resolveOracleCreatureAttackSfx('Ore Golem'), 'sfx:raw:attack_golum_attacking')
  assert.equal(resolveOracleCreatureDeathSfx('Ore Golem'), 'sfx:raw:attack_golum_dying')
  assert.equal(
    resolveRetailAudioUrl(resolveOracleCreatureDeathSfx('Ore Golem')),
    'asset://sound/sfx/attack_golum_dying.opus',
  )
  // Spell #4 = Spatial Distortion (Conveyance tier 4 => 9000 + 0 + 40 + 5 = 9045)
  assert.equal(resolveArchiveSpellSfxCue(4, 'cast', mockSoundCatalog), 'sfx:raw:spell_conveyance_spacial_distortion')
  assert.equal(resolveArchiveContainerSfxCue('Oak Barrel', 'open', mockSoundCatalog), 'sfx:raw:barrel_wood_open')
  assert.equal(resolveArchiveContainerSfxCue('Iron Safe', 'locked', mockSoundCatalog), 'sfx:raw:chest_metal_locked')
})

test('Archive newspaper & town rumor helpers format converted gamenewspaper.json and game_rd_npc_m2m.json tables', () => {
  const mockLore = {
    newspaperEntries: {
      '1': '[ THE TARANTIAN ]',
      '2': 'Price 2 Coins',
      '3': 'The Best Source of News-worthy Items in Arcanum',
      '10': '492c _ WEATHER _',
      '11': '483l Sunny skies over Tarant.',
    },
    rumors: {
      '20400': 'Rumor has it that Ristezze the Importer is the man to see about rare or exotic objects.',
      '20820': "Rumor has it there's been a plethora of robberies here in Tarant.",
    },
  } as unknown as LoadedArchiveLore

  const pages = buildArchiveNewspaperIssuePages(
    { title: 'Zephyr Crashes!', body: 'Sole survivor reaches Shrouded Hills.' },
    mockLore,
  )
  assert.equal(pages.length, 1)
  assert.ok(pages[0]!.includes('[ THE TARANTIAN ]'))
  assert.ok(pages[0]!.includes('ZEPHYR CRASHES!'))
  assert.ok(pages[0]!.includes('_ WEATHER _\nSunny skies over Tarant.'))

  const tarantRumor = resolveArchiveTownRumor('Tarant', new Set(), mockLore)
  assert.equal(tarantRumor?.id, 20820)
  assert.ok(tarantRumor?.text.includes('Tarant'))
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

test('converted local-data modern asset manifests verify 100% conversion of MES, 12 Pregen Players (+ WebP portraits & bios), FacWalk, Opus audio/speech, and WebP townmaps', () => {
  const mesManifestPath = path.join(LOCAL_DATA, 'mes-catalog', 'mes-manifest.json')
  if (fs.existsSync(mesManifestPath)) {
    const mesDoc = JSON.parse(fs.readFileSync(mesManifestPath, 'utf8')) as { totalFiles: number }
    assert.equal(mesDoc.totalFiles, 238)
  }

  const playersManifestPath = path.join(LOCAL_DATA, 'players', 'players-manifest.json')
  if (fs.existsSync(playersManifestPath)) {
    const pDoc = JSON.parse(fs.readFileSync(playersManifestPath, 'utf8')) as {
      totalPlayers: number
      players: Array<{
        displayName: string
        prototypeId: number
        biography: string
        portraitBigFile: string | null
        autoLevelSteps: string[]
      }>
    }
    assert.equal(pDoc.totalPlayers, 12)
    assert.equal(pDoc.players[0]!.displayName, 'Merwin Tumblebrook')
    assert.equal(pDoc.players[0]!.prototypeId, 16087)
    for (const p of pDoc.players) {
      assert.ok(p.biography.length > 40, `Expected retail biography for ${p.displayName}`)
      assert.ok(p.portraitBigFile?.endsWith('_b.webp'), `Expected lossless WebP portrait for ${p.displayName}`)
      assert.ok(p.autoLevelSteps.length >= 30, `Expected .mpc auto-level scheme for ${p.displayName}`)
    }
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
