// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored original-format bytes for the owned workshop. No
// installation, retail fixture, extracted source record or artwork is read.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const PILE_ART_PATH = 'Original/container/workshop_pile'
const PILE_RAW_ID = 0x70000000
interface IndexedFrame {
  width: number
  height: number
  pixels: Uint8Array
}
interface SourceFile {
  path: string
  sha256: string
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

function objectId(type: number, prototype = 0) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(type)
  bytes.writeUInt32LE(prototype, 8)
  return formats.decodeOriginalObjectId(bytes)
}
function prototypeBytes() {
  const schema = formats.ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === 'Container')!
  const fields: Record<string, any> = {}
  for (const section of schema.sections)
    for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  // The intake's reviewed3023 profile keeps these native fields exact. Its
  // Locked+NeverLocked flags do not grant access, destruction or transfer.
  Object.assign(fields, {
    CURRENT_AID: PILE_RAW_ID,
    AID: PILE_RAW_ID,
    SHADOW: -1,
    DESTROYED_AID: -1,
    LIGHT_AID: -1,
    FLAGS: 0x404430,
    CONTAINER_FLAGS: 9,
    BLIT_ALPHA: 255,
    BLIT_SCALE: 100,
    BLIT_COLOR: 0xffffff,
    NAME: 9017,
    DESCRIPTION: 9017,
    HP_PTS: 10,
    MATERIAL: 2,
  })
  const record: any = {
    format: 'openarcanum-original-object',
    storage: 'prototype',
    version: 119,
    sourceEntry: 'proto/003043 - Owned Workshop Pile.pro',
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype: 3043,
    type: 'Container',
    typeId: schema.typeId,
    prototypeId: objectId(-1),
    serializedId: objectId(1, 3043),
    fieldCount: null,
    fields,
    fieldSpans: {},
    sections: schema.sections.map(section => ({
      name: section.name,
      source: { offset: 0, length: 0 },
      mask: Array.from({ length: Math.ceil(section.fields.length / 32) }, (_, index) => {
        const count = Math.min(32, section.fields.length - index * 32)
        return count === 32 ? 0xffffffff : 2 ** count - 1
      }),
    })),
  }
  const bytes = formats.encodeOriginalObject(record)
  return { bytes, record: formats.parseOriginalPrototype(bytes, record.sourceEntry) }
}
function artBytes(
  frame: IndexedFrame,
  palette: readonly (readonly number[])[],
  hotspot: readonly [number, number],
): Buffer {
  if (
    !Number.isSafeInteger(frame.width) ||
    frame.width < 1 ||
    frame.width > 256 ||
    !Number.isSafeInteger(frame.height) ||
    frame.height < 1 ||
    frame.height > 256 ||
    frame.pixels.length !== frame.width * frame.height ||
    palette.length < 2 ||
    palette.length > 256 ||
    palette.some(
      (rgba, index) =>
        rgba.length !== 4 ||
        rgba.some(value => !Number.isInteger(value) || value < 0 || value > 255) ||
        rgba[3] !== (index === 0 ? 0 : 255),
    ) ||
    frame.pixels.some(index => index >= palette.length)
  )
    throw new Error('Invalid bounded owned pile artwork')
  const header = Buffer.alloc(132)
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(1, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeInt32LE(1, 32)
  const colors = Buffer.alloc(1024)
  for (const [index, rgba] of palette.entries())
    colors.writeUInt32LE(((rgba[0]! << 16) | (rgba[1]! << 8) | rgba[2]!) >>> 0, index * 4)
  const descriptor = Buffer.alloc(28)
  descriptor.writeInt32LE(frame.width, 0)
  descriptor.writeInt32LE(frame.height, 4)
  descriptor.writeInt32LE(frame.pixels.length, 8)
  descriptor.writeInt32LE(hotspot[0], 12)
  descriptor.writeInt32LE(hotspot[1], 16)
  return Buffer.concat([header, colors, descriptor, Buffer.from(frame.pixels)])
}

/** Returns deterministic source data only. The production loader is responsible
 * for branding, source admission and exact loaded-prototype comparison. */
function createWorkshopPileSource(
  mapId: string,
  location: readonly [number, number],
  frame: IndexedFrame,
  palette: readonly (readonly number[])[],
  hotspot: readonly [number, number],
) {
  if (
    typeof mapId !== 'string' ||
    !mapId ||
    mapId.includes('/') ||
    location.length !== 2 ||
    location.some(value => !Number.isInteger(value) || value < 0 || value >= 64)
  )
    throw new Error('Owned pile source requires a tile in sector0')
  const files = new Map<string, Buffer>()
  const put = (path: string, value: unknown): SourceFile => {
    const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  const prototype = prototypeBytes(),
    artEntry = 'art/container/workshop_pile.ART',
    art = artBytes(frame, palette, hotspot)
  const source = put('source/pile-builder/3043.pro', prototype.bytes),
    facts = put('source/pile-builder/3043.facts.json', prototype.record)
  const container = put(
    'source/pile-builder/container.mes',
    Buffer.from('// Authored workshop Container table.\n{0}{workshop_pile.ART}\n', 'ascii'),
  )
  const artwork = put('source/pile-builder/workshop_pile.ART', art)
  const resolved = formats.resolveOriginalVisualArt(PILE_RAW_ID, {
    mes: new Map([['art/container/container.mes', new Map([[0, 'workshop_pile.ART']])]]),
  })
  const parsed = formats.parseArt(art, artEntry),
    presented = formats.applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: parsed.header.flags,
      storedRotations: parsed.storedRotations,
      framesPerRotation: parsed.header.framesPerRotation,
      paletteSlots: parsed.palettes.map(row => row.slot),
      sourceSha256: parsed.sha256,
    })
  const atlasMetadata = {
    frameRate: parsed.header.fps,
    triggerFrame: parsed.header.actionFrame,
    animated: (parsed.header.flags & 2) !== 0,
    imageExtension: 'png',
    sourceFlags: parsed.header.flags,
    stageCount: parsed.storedRotations,
    frameCount: parsed.header.framesPerRotation,
    paletteSlots: parsed.palettes.map(row => row.slot),
  }
  const runtime = formats.projectOriginalEntity(prototype.record, prototype.record, {
    mapName: 'ContainerBirths',
    prototype: true,
    resolveArt: rawId => {
      if (rawId !== PILE_RAW_ID) throw new Error('Unexpected owned pile artwork')
      return presented.visual
    },
  }).document
  runtime.Base!.location = [0, 0]
  runtime.Container!.inventory = []
  put('Prototypes/Container/3043.json', runtime)
  const descriptor = {
    format: 'openarcanum-original-container-birth-content',
    version: 1,
    profile: 'original-junk-pile-3023-v1',
    prototype: { basicPrototypeId: 3023, prototypeId: 3043, source, facts },
    visualSources: { container, arts: [{ rawId: PILE_RAW_ID, sourceEntry: artEntry, file: artwork }] },
  }
  put('rules/OriginalContainerBirths.json', descriptor)
  // VersionAA0004 SEC: no lights/roof/tile scripts, zero sector-script header,
  // metadata and block mask, no MOBs. The explicit v1 declaration admits only
  // this birth point, even though the authored raw sector contains all tiles.
  const sector = Buffer.alloc(4 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 512 + 4)
  for (let index = 0; index < 4096; index++) sector.writeUInt32LE(0x80, 4 + index * 4)
  sector.writeUInt32LE(1, 4 + 4096 * 4)
  sector.writeUInt32LE(0xaa0004, 8 + 4096 * 4)
  const sectorFile = { ...put('source/pile-builder/0.sec', sector), sourceEntry: 'maps/workshop/0.sec' }
  const tileNames = {
    ...put(
      'source/pile-builder/tilename.mes',
      Buffer.from('// Authored dry terrain metadata.\n{0}{wrk 5}\n{200}{wrk 5}\n', 'ascii'),
    ),
    sourceEntry: 'art/ground/tilename.mes',
  }
  put('rules/OriginalItemBirthTerrain.json', {
    format: 'openarcanum-original-item-birth-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    tiles: [{ mapId, location: [...location], sector: sectorFile, tileNames }],
  })
  return { files, descriptor, runtime, artEntry, rawId: PILE_RAW_ID, resourcePath: PILE_ART_PATH, atlasMetadata }
}
module.exports = { createWorkshopPileSource, PILE_ART_PATH, PILE_RAW_ID }
export type WorkshopPileSource = typeof createWorkshopPileSource
